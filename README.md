# Tiny-Style's Dashboard

Dashboard Python affichant l'heure, la météo, la musique, les températures CPU/GPU et la vitesse des ventilateurs.

## Lancement

```bash
pip install -r requirements.txt
copy config.example.toml config.toml
python main.py
```

## Structure

```
Tiny-Styles-Dashboard/
├── main.py                # point d'entrée
├── Cahier-des-charge.md   # suivi du projet
├── config.example.toml    # modèle de configuration
├── backend/               # agent Python (sensors, media, ...)
├── frontend/              # index.html, style.css, app.js, assets/
├── libs/                  # DLL tierces (LibreHardwareMonitor)
├── tests/                 # tests pytest
├── docs/architecture.md
└── scripts/build.bat      # génère le .exe
```