# Tiny-Style's Dashboard

Dashboard Python affichant l'heure, la météo, la musique, les températures CPU/GPU et la vitesse des ventilateurs.

## Lancement

```bash
pip install -r requirements.txt
copy config.example.toml config.toml
python main.py
```

## Prérequis capteurs (températures, ventilateurs)

- Lancer l'application en **administrateur**.
- Installer le pilote **PawnIO** (`winget install namazso.PawnIO`), requis par LibreHardwareMonitor.
- Les DLL de [LibreHardwareMonitor](https://github.com/LibreHardwareMonitor/LibreHardwareMonitor/releases) (`LibreHardwareMonitorLib.dll` et dépendances) vont dans `libs/` (non versionnées).

Sans ces prérequis, le reste du dashboard fonctionne et la carte « Capteurs » indique qu'elle est indisponible.

## Configuration

`config.toml` : port du serveur local, ville de la météo (ou `latitude` / `longitude` pour un lieu exact), fréquence de rafraîchissement. Le lieu de la météo, la disposition des cartes, l'apparence, les alarmes et les fuseaux de l'horloge se règlent depuis le menu et sont enregistrés dans `prefs.json` (à côté de l'exe). Le thème se change via les variables en haut de `frontend/style.css`.

## Générer le .exe

```bash
scripts\build.bat
```

Produit `dist/TinyStylesDashboard.exe` (droits administrateur demandés au lancement) et `dist/config.toml`.

## Tests

```bash
python -m pytest
```

## Structure

```
Tiny-Styles-Dashboard/
├── main.py                # point d'entrée
├── Cahier-des-charge.md   # suivi du projet
├── config.example.toml    # modèle de configuration
├── backend/               # agent Python (sensors, media, ...)
├── frontend/              # index.html, style.css, app.js (données), clock.js (horloge), layout.js (menu, disposition)
├── libs/                  # DLL tierces (LibreHardwareMonitor)
├── tests/                 # tests pytest
├── docs/architecture.md
└── scripts/build.bat      # génère le .exe
```