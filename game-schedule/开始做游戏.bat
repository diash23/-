@echo off
chcp 65001 >nul
cd /d "%~dp0"
start "" msedge "%~dp0schedule.html"
if errorlevel 1 start "" "%~dp0schedule.html"
