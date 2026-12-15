# Architecture

```
┌───────────────┐   HTTP/JSON   ┌────────────────┐
│ frontend/     │ <───────────> │ backend/       │
│ HTML/CSS/JS   │               │ agent Python   │
└───────────────┘               └───────┬────────┘
                                        │
              ┌────────────┬────────────┼────────────┐
           système      météo       sensors.py    media.py
                                  (libs/ LHM DLL)
```

- `main.py` charge `config.toml`, lance le serveur local et ouvre le frontend.
- Le frontend interroge périodiquement le backend et met à jour l'affichage.
- `sensors.py` lit les températures/ventilateurs via LibreHardwareMonitor (`libs/`).
- `media.py` récupère la musique en cours.
