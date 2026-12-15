import platform

import psutil

from .sensors import read_sensors

# Premier appel : amorce la mesure du CPU pour que les suivants soient non bloquants.
psutil.cpu_percent(None)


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
                "percent": usage.percent,
            }
        )
    return disks


def _battery() -> dict | None:
    battery = psutil.sensors_battery()
    if battery is None:
        return None
    return {"percent": battery.percent, "plugged": battery.power_plugged}


def snapshot() -> dict:
    ram = psutil.virtual_memory()
    return {
        "host": platform.node(),
        "cpu": {"percent": psutil.cpu_percent(None)},
        "ram": {"percent": ram.percent, "used": ram.used, "total": ram.total},
        "disks": _disks(),
        "battery": _battery(),
        "sensors": read_sensors(),
    }
