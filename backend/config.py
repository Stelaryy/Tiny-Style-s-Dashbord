import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

DEFAULTS = {
    "server": {"host": "127.0.0.1", "port": 8080},
    "weather": {"city": "Paris", "cache_minutes": 10},
    "refresh": {"system_seconds": 1},
}


def load_config(path: Path | None = None) -> dict:
    path = path or ROOT / "config.toml"
    config = {section: dict(values) for section, values in DEFAULTS.items()}
    if path.exists():
        with open(path, "rb") as f:
            for section, values in tomllib.load(f).items():
                config.setdefault(section, {}).update(values)
    return config
