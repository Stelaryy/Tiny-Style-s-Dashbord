# Architecture

```
┌───────────────┐  REST + WebSocket  ┌──────────────────────┐
│ frontend/     │ <────────────────> │ backend/ (FastAPI)   │
│ HTML/CSS/JS   │                    │                      │
└───────────────┘                    │ server.py   routes   │
        ▲                            │ system.py   psutil   │
        │ fenêtre pywebview          │ sensors.py  LHM      │
   main.py ── lance uvicorn ───────> │ weather.py  Open-Meteo│
                                     │ media.py    WinRT    │
                                     └──────────────────────┘
```

## Flux de données

- **WebSocket `/ws`** (1 fois par seconde) : un snapshot JSON `host`, `cpu`, `ram`, `disks`, `battery`, `sensors`, `media`. Tout champ peut être `null` ; l'interface ne plante pas.
- **`GET /api/weather`** : météo actuelle, mise en cache 10 minutes côté serveur.
- **`GET /api/media`**, **`GET /api/media/cover`**, **`POST /api/media/{play_pause|next|previous}`** : musique en cours et contrôles.
- **`GET /api/system`** : le même snapshot système en REST (sans `media`).

## Modules

| Module | Rôle | Dépendance |
|---|---|---|
| `config.py` | Charge `config.toml` (à côté du `.exe`) ; `ROOT` pointe vers les ressources embarquées | `tomllib` |
| `system.py` | CPU, RAM, disques, batterie | psutil |
| `sensors.py` | Températures CPU/GPU, ventilateurs. Ne lève jamais d'exception | LibreHardwareMonitor (`libs/`), pythonnet, pilote PawnIO |
| `weather.py` | Géocodage de la ville puis météo ; garde la dernière valeur en cas d'échec réseau | Open-Meteo, httpx |
| `media.py` | Titre, artiste, pochette, contrôles | `winrt-*` |

## Exécution

- `main.py` démarre uvicorn dans un thread, puis ouvre la fenêtre pywebview ; sans pywebview, il ouvre le navigateur.
- Le `.exe` (`scripts/build.bat`) demande les droits administrateur : LibreHardwareMonitor en a besoin pour lire les capteurs.
- En `--windowed`, `stdout`/`stderr` valent `None` : uvicorn est lancé avec `log_config=None`.
