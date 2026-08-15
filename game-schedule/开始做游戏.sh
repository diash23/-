#!/usr/bin/env bash
cd "$(dirname "$0")"
# 没有 xdg-open 时退回 python
if command -v xdg-open >/dev/null 2>&1; then
  xdg-open "schedule.html"
elif command -v open >/dev/null 2>&1; then
  open "schedule.html"
else
  python3 planner.py
fi
