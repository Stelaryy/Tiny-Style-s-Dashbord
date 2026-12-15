@echo off
REM Génère le .exe avec PyInstaller.
pip install pyinstaller
pyinstaller --noconfirm --onefile --name TinyStylesDashboard --add-data "frontend;frontend" main.py
