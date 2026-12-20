@echo off
cd /d "%~dp0"
python -u preview_lan.py
if errorlevel 1 pause
