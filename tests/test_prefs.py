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



def test_wallpaper_validation(tmp_path):
    import pytest
    from backend import wallpaper

    with pytest.raises(ValueError):
        wallpaper.save(b'not an image', tmp_path)
    png = b'\x89PNG\r\n\x1a\n' + b'0' * 20
    assert wallpaper.save(png, tmp_path).name == 'wallpaper.png'
    assert wallpaper.find(tmp_path) is not None
    wallpaper.clear(tmp_path)
    assert wallpaper.find(tmp_path) is None
