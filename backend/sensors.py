"""Températures CPU/GPU et ventilateurs via LibreHardwareMonitor (droits administrateur requis)."""
import threading
import time

from .config import ROOT

LIBS = ROOT / "libs"
_CACHE_SECONDS = 1.0

_lock = threading.Lock()
_computer = None
_error: str | None = None
_cache: dict | None = None
_cached_at = 0.0


def _init() -> None:
    global _computer, _error
    try:
        try:
            from pythonnet import load

            load("netfx")
        except RuntimeError:
            pass  # runtime déjà chargé (par pywebview)
        import clr

        clr.AddReference(str(LIBS / "LibreHardwareMonitorLib.dll"))
        from LibreHardwareMonitor.Hardware import Computer

        computer = Computer()
        computer.IsCpuEnabled = True
        computer.IsGpuEnabled = True
        computer.IsMotherboardEnabled = True
        computer.IsControllerEnabled = True
        computer.Open()
        _computer = computer
    except Exception as exc:
        _error = f"{type(exc).__name__}: {exc}"


def _walk(hardware):
    hardware.Update()
    yield hardware
    for sub in hardware.SubHardware:
        yield from _walk(sub)


def _pick_temp(sensors: list[tuple[str, float]]) -> float | None:
    if not sensors:
        return None
    for key in ("package", "tctl", "tdie", "core"):
        for name, value in sensors:
            if key in name.lower():
                return value
    return max(value for _, value in sensors)


def _read() -> dict:
    cpu_temps, gpu_temps, fans = [], [], []
    for top in _computer.Hardware:
        for hw in _walk(top):
            kind = str(hw.HardwareType)
            for s in hw.Sensors:
                if s.Value is None:
                    continue
                stype, value = str(s.SensorType), float(s.Value)
                if stype == "Temperature" and kind == "Cpu":
                    cpu_temps.append((str(s.Name), value))
                elif stype == "Temperature" and kind.startswith("Gpu"):
                    gpu_temps.append((str(s.Name), value))
                elif stype == "Fan":
                    fans.append({"name": str(s.Name), "rpm": round(value)})
    return {
        "available": True,
        "cpu_temp": _pick_temp(cpu_temps),
        "gpu_temp": _pick_temp(gpu_temps),
        "cpu_temps": [{"name": n, "value": v} for n, v in cpu_temps],
        "gpu_temps": [{"name": n, "value": v} for n, v in gpu_temps],
        "fans": fans,
    }


def _unavailable(reason: str | None) -> dict:
    return {
        "available": False,
        "reason": reason,
        "cpu_temp": None,
        "gpu_temp": None,
        "cpu_temps": [],
        "gpu_temps": [],
        "fans": [],
    }


def read_sensors() -> dict:
    """Ne lève jamais : renvoie available=False avec la raison si les capteurs sont illisibles."""
    global _cache, _cached_at
    with _lock:
        if _cache is not None and time.time() - _cached_at < _CACHE_SECONDS:
            return _cache
        if _computer is None and _error is None:
            _init()
        if _computer is None:
            result = _unavailable(_error)
        else:
            try:
                result = _read()
            except Exception as exc:
                result = _unavailable(str(exc))
        _cache, _cached_at = result, time.time()
        return result
