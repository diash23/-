@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 每日做游戏
echo.
echo  每日做游戏 — 请保持这个窗口开着
echo  浏览器会打开日程页；到点会弹窗提醒你坐下。
echo.
python planner.py
if errorlevel 1 py -3 planner.py
if errorlevel 1 (
  echo.
  echo  没有找到 Python。请先安装 Python 3，安装时勾选 Add python.exe to PATH。
  echo  https://www.python.org/downloads/
  echo.
  pause
)
