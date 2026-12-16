import pytest

from backend import prefs


def test_prefs_roundtrip(tmp_path):
    path = tmp_path / "prefs.json"
    assert prefs.load(path) == {}
    prefs.save({"accent": "#4ade80", "hidden": ["storage"]}, path)
    assert prefs.load(path)["hidden"] == ["storage"]


def test_prefs_rejects_oversized(tmp_path):
    with pytest.raises(ValueError):
        prefs.save({"x": "a" * (prefs.MAX_BYTES + 1)}, tmp_path / "prefs.json")
