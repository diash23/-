@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 每日做游戏 · 到点提醒
echo 可选：到点弹窗提醒。需要 Python。关掉本窗口则提醒停止。
echo 日程本身请用「开始做游戏.bat」或双击「每日做游戏.html」。
echo.
python planner.py
if errorlevel 1 py -3 planner.py
if errorlevel 1 (
  echo 没有 Python 也没关系，直接双击「每日做游戏.html」就能用。
  pause
)
