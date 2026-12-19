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
- **`GET /api/weather`** : météo actuelle, 24 h et 7 jours, mise en cache 10 minutes côté serveur. Paramètres facultatifs `lat`, `lon`, `name` ; sans eux, le lieu de `config.toml` est utilisé.
- **`GET /api/geocode?q=`** : recherche de villes (nom, région, pays, coordonnées).
- **`GET` / `PUT /api/prefs`** : préférences de l'interface (`prefs.json`, 20 Ko maximum).
- **`GET /api/media`**, **`GET /api/media/cover`**, **`POST /api/media/{play_pause|next|previous}`** : musique en cours et contrôles.
- **`GET /api/system`** : le même snapshot système en REST (sans `media`).

## Modules

| Module | Rôle | Dépendance |
|---|---|---|
| `config.py` | Charge `config.toml` (à côté du `.exe`) ; `ROOT` pointe vers les ressources embarquées | `tomllib` |
| `system.py` | CPU, RAM, disques, batterie | psutil |
| `sensors.py` | Températures CPU/GPU, ventilateurs. Ne lève jamais d'exception | LibreHardwareMonitor (`libs/`), pythonnet, pilote PawnIO |
| `weather.py` | Géocodage (ville ou coordonnées) puis météo ; garde la dernière valeur en cas d'échec réseau | Open-Meteo, httpx |
| `prefs.py` | Lecture/écriture atomique de `prefs.json` | |
| `media.py` | Titre, artiste, pochette, contrôles | `winrt-*` |

## Exécution

- `main.py` démarre uvicorn dans un thread, puis ouvre la fenêtre pywebview ; sans pywebview, il ouvre le navigateur.
- Le `.exe` (`scripts/build.bat`) demande les droits administrateur : LibreHardwareMonitor en a besoin pour lire les capteurs.
- En `--windowed`, `stdout`/`stderr` valent `None` : uvicorn est lancé avec `log_config=None`.
