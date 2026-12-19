import time

import httpx

GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search"
FORECAST_URL = "https://api.open-meteo.com/v1/forecast"

# Codes météo WMO -> (libellé, icône)
WMO = {
    0: ("Ciel dégagé", "☀️"),
    1: ("Plutôt dégagé", "🌤️"),
    2: ("Partiellement nuageux", "⛅"),
    3: ("Couvert", "☁️"),
    45: ("Brouillard", "🌫️"),
    48: ("Brouillard givrant", "🌫️"),
    51: ("Bruine légère", "🌦️"),
    53: ("Bruine", "🌦️"),
    55: ("Bruine forte", "🌦️"),
    56: ("Bruine verglaçante", "🌧️"),
    57: ("Bruine verglaçante", "🌧️"),
    61: ("Pluie légère", "🌧️"),
    63: ("Pluie", "🌧️"),
    65: ("Forte pluie", "🌧️"),
    66: ("Pluie verglaçante", "🌧️"),
    67: ("Pluie verglaçante", "🌧️"),
    71: ("Neige légère", "🌨️"),
    73: ("Neige", "🌨️"),
    75: ("Forte neige", "❄️"),
    77: ("Grains de neige", "🌨️"),
    80: ("Averses", "🌦️"),
    81: ("Averses", "🌧️"),
    82: ("Fortes averses", "⛈️"),
    85: ("Averses de neige", "🌨️"),
    86: ("Fortes averses de neige", "❄️"),
    95: ("Orage", "⛈️"),
    96: ("Orage et grêle", "⛈️"),
    99: ("Orage et grêle", "⛈️"),
}

HOURS_SHOWN = 24
FORECAST_DAYS = 7


def _wmo(code) -> tuple[str, str]:
    return WMO.get(code, ("Inconnu", "❔"))


class WeatherService:
    """Météo d'un lieu donné par coordonnées, ou par nom de ville géocodé."""

    def __init__(self, city: str, cache_minutes: int = 10, latitude: float | None = None, longitude: float | None = None):
        self.city = city
        self.latitude = latitude
        self.longitude = longitude
        self.ttl = cache_minutes * 60
        self._places: dict[str, dict] = {}
        self._cache: dict[str, tuple[float, dict]] = {}

    def search(self, query: str, count: int = 6) -> list[dict]:
        try:
            with httpx.Client(timeout=10) as client:
                r = client.get(GEOCODING_URL, params={"name": query, "count": count, "language": "fr"})
                r.raise_for_status()
                results = r.json().get("results") or []
        except httpx.HTTPError:
            return []
        return [
            {
                "name": p["name"],
                "region": p.get("admin1", ""),
                "country": p.get("country", ""),
                "latitude": p["latitude"],
                "longitude": p["longitude"],
            }
            for p in results
        ]

    def _locate(self, client: httpx.Client, lat, lon, name) -> dict:
        if lat is not None and lon is not None:
            return {"name": name or f"{lat:.2f}, {lon:.2f}", "latitude": lat, "longitude": lon}
        if self.latitude is not None and self.longitude is not None:
            return {"name": self.city, "latitude": self.latitude, "longitude": self.longitude}
        if self.city not in self._places:
            r = client.get(GEOCODING_URL, params={"name": self.city, "count": 1, "language": "fr"})
            r.raise_for_status()
            results = r.json().get("results")
            if not results:
                raise ValueError(f"Ville introuvable : {self.city}")
            self._places[self.city] = results[0]
        return self._places[self.city]

    def current(self, lat: float | None = None, lon: float | None = None, name: str | None = None) -> dict:
        key = f"{lat}|{lon}" if lat is not None and lon is not None else "default"
        cached = self._cache.get(key)
        if cached and time.time() - cached[0] < self.ttl:
            return cached[1]
        try:
            with httpx.Client(timeout=10) as client:
                place = self._locate(client, lat, lon, name)
                r = client.get(
                    FORECAST_URL,
                    params={
                        "latitude": place["latitude"],
                        "longitude": place["longitude"],
                        "current": "temperature_2m,apparent_temperature,wind_speed_10m,wind_direction_10m,"
                        "weather_code,relative_humidity_2m,precipitation,pressure_msl,cloud_cover,is_day",
                        "hourly": "temperature_2m,weather_code,precipitation_probability",
                        "daily": "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,"
                        "precipitation_sum,wind_speed_10m_max,uv_index_max,sunrise,sunset",
                        "forecast_days": FORECAST_DAYS,
                        "timezone": "auto",
                    },
                )
                r.raise_for_status()
                data = r.json()
                cur, daily, hourly = data["current"], data["daily"], data["hourly"]
        except (httpx.HTTPError, ValueError, KeyError):
            # En cas d'échec réseau, on ressert la dernière valeur connue ou null.
            return cached[1] if cached else {"city": name or self.city, "available": False}

        label, icon = _wmo(cur["weather_code"])
        start = next((i for i, t in enumerate(hourly["time"]) if t >= cur["time"][:13] + ":00"), 0)
        end = start + HOURS_SHOWN
        result = {
            "available": True,
            "city": place["name"],
            "country": place.get("country", ""),
            "latitude": place["latitude"],
            "longitude": place["longitude"],
            "timezone": data.get("timezone", ""),
            "temperature": cur["temperature_2m"],
            "feels_like": cur["apparent_temperature"],
            "wind": cur["wind_speed_10m"],
            "wind_dir": cur.get("wind_direction_10m"),
            "pressure": cur.get("pressure_msl"),
            "clouds": cur.get("cloud_cover"),
            "is_day": bool(cur.get("is_day", 1)),
            "label": label,
            "icon": icon,
            "humidity": cur["relative_humidity_2m"],
            "precipitation": cur["precipitation"],
            "hourly": [
                {"time": t, "temp": tp, "rain": pr, "icon": _wmo(c)[1]}
                for t, tp, pr, c in zip(
                    hourly["time"][start:end],
                    hourly["temperature_2m"][start:end],
                    hourly["precipitation_probability"][start:end],
                    hourly["weather_code"][start:end],
                )
            ],
            "daily": [
                {
                    "date": d,
                    "max": mx,
                    "min": mn,
                    "icon": _wmo(c)[1],
                    "label": _wmo(c)[0],
                    "rain": pr,
                    "rain_sum": ps,
                    "wind": w,
                    "uv": uv,
                    "sunrise": sr,
                    "sunset": ss,
                }
                for d, mx, mn, c, pr, ps, w, uv, sr, ss in zip(
                    daily["time"],
                    daily["temperature_2m_max"],
                    daily["temperature_2m_min"],
                    daily["weather_code"],
                    daily["precipitation_probability_max"],
                    daily["precipitation_sum"],
                    daily["wind_speed_10m_max"],
                    daily["uv_index_max"],
                    daily["sunrise"],
                    daily["sunset"],
                )
            ],
        }
        self._cache[key] = (time.time(), result)
        if len(self._cache) > 32:  # évite une croissance sans fin si on change souvent de lieu
            oldest = min(self._cache, key=lambda k: self._cache[k][0])
            del self._cache[oldest]
        return result
