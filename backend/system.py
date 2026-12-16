import platform

import psutil

from .sensors import read_sensors

# Premier appel : amorce la mesure du CPU pour que les suivants soient non bloquants.
psutil.cpu_percent(None)
psutil.cpu_percent(None, percpu=True)


def _disks() -> list[dict]:
    disks = []
    for part in psutil.disk_partitions(all=False):
        if "cdrom" in part.opts or not part.fstype:
            continue
        try:
            usage = psutil.disk_usage(part.mountpoint)
        except OSError:
            continue
        disks.append(
            {
                "name": part.mountpoint,
                "total": usage.total,
                "used": usage.used,
                "free": usage.free,
                "fstype": part.fstype,
                "percent": usage.percent,
            }
        )
    return disks


def _battery() -> dict | None:
    battery = psutil.sensors_battery()
    if battery is None:
        return None
    # secsleft est négatif quand la durée est inconnue ou illimitée.
    secs = battery.secsleft if battery.secsleft >= 0 else None
    return {"percent": battery.percent, "plugged": battery.power_plugged, "secsleft": secs}


def _cpu() -> dict:
    freq = psutil.cpu_freq()
    return {
        "percent": psutil.cpu_percent(None),
        "cores": psutil.cpu_percent(None, percpu=True),
        "logical": psutil.cpu_count(logical=True),
        "physical": psutil.cpu_count(logical=False),
        "freq_mhz": round(freq.current) if freq else None,
    }


def _ram() -> dict:
    ram, swap = psutil.virtual_memory(), psutil.swap_memory()
    return {
        "percent": ram.percent,
        "used": ram.used,
        "total": ram.total,
        "swap": {"percent": swap.percent, "used": swap.used, "total": swap.total},
    }


def snapshot() -> dict:
    return {
        "host": platform.node(),
        "cpu": _cpu(),
        "ram": _ram(),
        "disks": _disks(),
        "battery": _battery(),
        "sensors": read_sensors(),
    }
