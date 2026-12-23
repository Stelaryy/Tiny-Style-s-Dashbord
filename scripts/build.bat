@echo off
REM Génère dist\TinyStylesDashboard.exe (demande les droits administrateur au lancement).
cd /d "%~dp0.."
REM Regénère frontend\tailwind.css si Node est installé (le fichier généré est aussi versionné).
where npm >nul 2>nul && (call npm install --no-audit --no-fund && call npm run build:css)
python -m pip install pyinstaller
python -m PyInstaller --noconfirm --onefile --windowed --uac-admin ^
  --name TinyStylesDashboard ^
  --add-data "frontend;frontend" --add-data "libs;libs" ^
  --collect-submodules winrt --collect-all webview ^
  main.py
REM Ne pas écraser un config.toml déjà personnalisé.
if not exist dist\config.toml copy /y config.example.toml dist\config.toml
