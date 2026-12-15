import asyncio

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.concurrency import run_in_threadpool
from fastapi.staticfiles import StaticFiles

from . import system
from .config import ROOT, load_config
from .weather import WeatherService


def create_app(config: dict | None = None) -> FastAPI:
    config = config or load_config()
    app = FastAPI(title="Tiny-Style's Dashboard")
    weather = WeatherService(config["weather"]["city"], config["weather"]["cache_minutes"])
    interval = config["refresh"]["system_seconds"]

    @app.get("/api/system")
    def get_system():
        return system.snapshot()

    @app.get("/api/weather")
    def get_weather():
        return weather.current()

    @app.websocket("/ws")
    async def ws_system(ws: WebSocket):
        await ws.accept()
        try:
            while True:
                await ws.send_json(await run_in_threadpool(system.snapshot))
                await asyncio.sleep(interval)
        except WebSocketDisconnect:
            pass

    app.mount("/", StaticFiles(directory=ROOT / "frontend", html=True), name="frontend")
    return app
