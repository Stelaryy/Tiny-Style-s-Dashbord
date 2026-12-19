import json
from pathlib import Path

from .config import APP_DIR

PATH = APP_DIR / "prefs.json"
MAX_BYTES = 20_000


def load(path: Path = PATH) -> dict:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return data if isinstance(data, dict) else {}


def save(data: dict, path: Path = PATH) -> None:
    text = json.dumps(data, ensure_ascii=False, indent=2)
    if len(text.encode("utf-8")) > MAX_BYTES:
        raise ValueError("Préférences trop volumineuses")
    # Écriture atomique : un arrêt en cours d'écriture ne corrompt pas prefs.json.
    tmp = path.with_suffix(".tmp")
    tmp.write_text(text, encoding="utf-8")
    tmp.replace(path)
