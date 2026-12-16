"""Point d'entrée de Tiny-Style's Dashboard."""
import ctypes
import threading
import time
import webbrowser

import uvicorn

from backend.config import load_config
from backend.server import create_app


def _fatal(message: str) -> None:
    # En .exe --windowed il n'y a pas de console : on affiche une boîte de dialogue.
    ctypes.windll.user32.MessageBoxW(0, message, "Tiny-Style's Dashboard", 0x10)


def main() -> None:
    config = load_config()
    host, port = config["server"]["host"], config["server"]["port"]
    url = f"http://{host}:{port}"

    # log_config=None : en .exe --windowed, stdout/stderr valent None et le logging uvicorn plante.
    server = uvicorn.Server(
        uvicorn.Config(create_app(config), host=host, port=port, log_config=None)
    )
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()
    while not server.started:
        if not thread.is_alive():
            _fatal(f"Impossible de démarrer le serveur sur le port {port} (déjà utilisé ?).")
            return
        time.sleep(0.05)

    try:
        import webview

        webview.create_window("Tiny-Style's Dashboard", url, width=1100, height=700)
        webview.start()
    except ImportError:
        # Sans pywebview, on ouvre le navigateur et on garde le serveur actif.
        webbrowser.open(url)
        thread.join()

    server.should_exit = True


if __name__ == "__main__":
    main()
