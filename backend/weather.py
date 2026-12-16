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
    61: ("Pluie légère", "🌧️"),
    63: ("Pluie", "🌧️"),
    65: ("Forte pluie", "🌧️"),
    71: ("Neige légère", "🌨️"),
    73: ("Neige", "🌨️"),
    75: ("Forte neige", "❄️"),
    80: ("Averses", "🌦️"),
    81: ("Averses", "🌧️"),
    82: ("Fortes averses", "⛈️"),
    95: ("Orage", "⛈️"),
    96: ("Orage et grêle", "⛈️"),
    99: ("Orage et grêle", "⛈️"),
}


class WeatherService:
    def __init__(self, city: str, cache_minutes: int = 10):
        self.city = city
        self.ttl = cache_minutes * 60
        self._place: dict | None = None
        self._cache: dict | None = None
        self._cached_at = 0.0

    def _locate(self, client: httpx.Client) -> dict:
        if self._place is None:
            r = client.get(GEOCODING_URL, params={"name": self.city, "count": 1, "language": "fr"})
            r.raise_for_status()
            results = r.json().get("results")
            if not results:
                raise ValueError(f"Ville introuvable : {self.city}")
            self._place = results[0]
        return self._place

    def current(self) -> dict:
        if self._cache and time.time() - self._cached_at < self.ttl:
            return self._cache
        try:
            with httpx.Client(timeout=10) as client:
                place = self._locate(client)
                r = client.get(
                    FORECAST_URL,
                    params={
                        "latitude": place["latitude"],
                        "longitude": place["longitude"],
                        "current": "temperature_2m,apparent_temperature,wind_speed_10m,weather_code,relative_humidity_2m,precipitation",
                        "daily": "weather_code,temperature_2m_max,temperature_2m_min",
                        "forecast_days": 5,
                        "timezone": "auto",
                    },
                )
                r.raise_for_status()
                data = r.json()
                cur, daily = data["current"], data["daily"]
        except (httpx.HTTPError, ValueError, KeyError):
            # En cas d'échec réseau, on ressert la dernière valeur connue ou null.
            return self._cache or {"city": self.city, "available": False}
        label, icon = WMO.get(cur["weather_code"], ("Inconnu", "❔"))
        self._cache = {
            "available": True,
            "city": place["name"],
            "temperature": cur["temperature_2m"],
            "feels_like": cur["apparent_temperature"],
            "wind": cur["wind_speed_10m"],
            "label": label,
            "icon": icon,
            "humidity": cur["relative_humidity_2m"],
            "precipitation": cur["precipitation"],
            "daily": [
                {"date": d, "max": mx, "min": mn, "icon": WMO.get(c, ("", "❔"))[1]}
                for d, mx, mn, c in zip(
                    daily["time"],
                    daily["temperature_2m_max"],
                    daily["temperature_2m_min"],
                    daily["weather_code"],
                )
            ],
        }
        self._cached_at = time.time()
        return self._cache
