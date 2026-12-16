@echo off
REM Génère dist\TinyStylesDashboard.exe (demande les droits administrateur au lancement).
cd /d "%~dp0.."
python -m pip install pyinstaller
python -m PyInstaller --noconfirm --onefile --windowed --uac-admin ^
  --name TinyStylesDashboard ^
  --add-data "frontend;frontend" --add-data "libs;libs" ^
  --collect-submodules winrt --collect-all webview ^
  main.py
copy /y config.example.toml dist\config.toml
