"""Musique en cours via l'API média Windows (SMTC), quel que soit le lecteur."""
_manager = None

UNAVAILABLE = {"available": False}


async def _session():
    global _manager
    from winrt.windows.media.control import (
        GlobalSystemMediaTransportControlsSessionManager as Manager,
    )

    if _manager is None:
        _manager = await Manager.request_async()
    return _manager.get_current_session()


async def current() -> dict:
    """Ne lève jamais : renvoie available=False si rien ne joue ou si l'API est absente."""
    try:
        from winrt.windows.media.control import (
            GlobalSystemMediaTransportControlsSessionPlaybackStatus as Status,
        )

        session = await _session()
        if session is None:
            return UNAVAILABLE
        props = await session.try_get_media_properties_async()
        playing = session.get_playback_info().playback_status == Status.PLAYING
        return {
            "available": True,
            "title": props.title,
            "artist": props.artist,
            "album": props.album_title,
            "playing": playing,
            "has_cover": props.thumbnail is not None,
        }
    except Exception:
        return UNAVAILABLE


async def cover() -> tuple[bytes, str] | None:
    try:
        from winrt.windows.storage.streams import DataReader

        session = await _session()
        if session is None:
            return None
        props = await session.try_get_media_properties_async()
        if props.thumbnail is None:
            return None
        stream = await props.thumbnail.open_read_async()
        reader = DataReader(stream)
        await reader.load_async(stream.size)
        data = bytearray(stream.size)
        reader.read_bytes(data)
        return bytes(data), stream.content_type or "image/jpeg"
    except Exception:
        return None


async def control(action: str) -> bool:
    try:
        session = await _session()
        if session is None:
            return False
        actions = {
            "play_pause": session.try_toggle_play_pause_async,
            "next": session.try_skip_next_async,
            "previous": session.try_skip_previous_async,
        }
        return bool(await actions[action]())
    except Exception:
        return False
