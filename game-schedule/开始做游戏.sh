#!/usr/bin/env bash
cd "$(dirname "$0")"
# 没有 xdg-open 时退回 python
if command -v xdg-open >/dev/null 2>&1; then
  xdg-open "每日做游戏.html"
elif command -v open >/dev/null 2>&1; then
  open "每日做游戏.html"
else
  python3 planner.py
fi
