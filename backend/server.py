import asyncio

from fastapi import Body, FastAPI, HTTPException, Response, WebSocket, WebSocketDisconnect
from fastapi.concurrency import run_in_threadpool
from fastapi.staticfiles import StaticFiles

from . import media, prefs, system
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

    @app.get("/api/prefs")
    def get_prefs():
        return prefs.load()

    @app.put("/api/prefs")
    def put_prefs(data: dict = Body(...)):
        try:
            prefs.save(data)
        except ValueError as exc:
            raise HTTPException(413, str(exc))
        return {"ok": True}

    @app.get("/api/media")
    async def get_media():
        return await media.current()

    @app.get("/api/media/cover")
    async def get_cover():
        result = await media.cover()
        if result is None:
            raise HTTPException(404)
        data, content_type = result
        return Response(data, media_type=content_type, headers={"Cache-Control": "no-store"})

    @app.post("/api/media/{action}")
    async def control_media(action: str):
        if action not in ("play_pause", "next", "previous"):
            raise HTTPException(404)
        return {"ok": await media.control(action)}

    @app.websocket("/ws")
    async def ws_system(ws: WebSocket):
        await ws.accept()
        try:
            while True:
                snapshot = await run_in_threadpool(system.snapshot)
                snapshot["media"] = await media.current()
                await ws.send_json(snapshot)
                await asyncio.sleep(interval)
        except WebSocketDisconnect:
            pass

    app.mount("/", StaticFiles(directory=ROOT / "frontend", html=True), name="frontend")
    return app
