import sys
import tomllib
from pathlib import Path

# Ressources embarquées (frontend, libs) ; en .exe elles sont extraites dans _MEIPASS.
ROOT = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent.parent))
# config.toml reste modifiable à côté du .exe.
APP_DIR = Path(sys.executable).parent if getattr(sys, "frozen", False) else ROOT

DEFAULTS = {
    "server": {"host": "127.0.0.1", "port": 8080},
    "weather": {"city": "Paris", "cache_minutes": 10},
    "refresh": {"system_seconds": 1},
}


def load_config(path: Path | None = None) -> dict:
    path = path or APP_DIR / "config.toml"
    config = {section: dict(values) for section, values in DEFAULTS.items()}
    if path.exists():
        with open(path, "rb") as f:
            for section, values in tomllib.load(f).items():
                config.setdefault(section, {}).update(values)
    return config
