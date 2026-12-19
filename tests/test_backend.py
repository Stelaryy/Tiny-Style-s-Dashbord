from fastapi.testclient import TestClient

from backend.config import load_config
from backend.server import create_app
from backend.system import snapshot


def test_snapshot_contract():
    s = snapshot()
    assert {"host", "cpu", "ram", "disks", "battery"} <= s.keys()
    assert 0 <= s["cpu"]["percent"] <= 100


def test_config_defaults(tmp_path):
    config = load_config(tmp_path / "absent.toml")
    assert config["server"]["port"] == 8080


def test_api_system_and_frontend():
    client = TestClient(create_app(load_config()))
    assert client.get("/api/system").status_code == 200
    assert "Tiny-Style" in client.get("/").text


def test_weather_rejects_invalid_coordinates():
    client = TestClient(create_app(load_config()))
    assert client.get("/api/weather?lat=999&lon=0").status_code == 422
    assert client.get("/api/geocode?q=a").status_code == 422
