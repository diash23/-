#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""每日做游戏 — 在电脑上安排每天做游戏的时间。

双击「开始做游戏.bat」，或在本目录运行：

    python planner.py

保持这个窗口开着：到了你定的时间会弹窗提醒。
浏览器会打开日程页，用来看今天做什么、计时、打卡。
"""

from __future__ import annotations

import json
import sys
import threading
import time
import webbrowser
from datetime import datetime
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
STATE_FILE = ROOT / "state.json"
HOST = "127.0.0.1"
PORT = 8765
FOCUS_NAMES = {
    "build": "做能玩的切片",
    "polish": "冻结功能，只打磨",
    "feedback": "把网页发给人玩",
    "fix": "只改重复出现的一处",
    "review": "写十行复盘",
    "free": "自由安排",
}


def load_state() -> dict:
    if not STATE_FILE.exists():
        return {}
    try:
        return json.loads(STATE_FILE.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, fmt: str, *args) -> None:
        sys.stdout.write("[页] " + (fmt % args) + "\n")

    def do_GET(self) -> None:
        if self.path.split("?", 1)[0] == "/api/state":
            body = json.dumps(load_state(), ensure_ascii=False).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        super().do_GET()

    def do_PUT(self) -> None:
        if self.path.split("?", 1)[0] != "/api/state":
            self.send_error(404)
            return
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length)
        try:
            data = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            self.send_error(400, "invalid json")
            return
        STATE_FILE.write_text(
            json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        self.send_response(204)
        self.end_headers()


def weekday_monday_first(now: datetime) -> int:
    return now.weekday() + 1


def today_plan(state: dict, now: datetime) -> dict | None:
    days = state.get("days") or {}
    plan = days.get(str(weekday_monday_first(now))) or days.get(weekday_monday_first(now))
    if not isinstance(plan, dict) or not plan.get("enabled"):
        return None
    return plan


def today_log(state: dict, now: datetime) -> dict:
    key = now.strftime("%Y-%m-%d")
    logs = state.get("logs") or {}
    log = logs.get(key) or {}
    return log if isinstance(log, dict) else {}


def parse_hhmm(value: str) -> tuple[int, int] | None:
    try:
        hour, minute = value.split(":")
        return int(hour), int(minute)
    except (AttributeError, ValueError):
        return None


def should_remind(state: dict, now: datetime, last_key: str | None) -> str | None:
    if not state.get("initialized"):
        return None
    plan = today_plan(state, now)
    if not plan:
        return None
    log = today_log(state, now)
    if log.get("status") in {"done", "rest"}:
        return None
    parsed = parse_hhmm(str(plan.get("start") or "20:00"))
    if not parsed:
        return None
    start_h, start_m = parsed
    start_minutes = start_h * 60 + start_m
    now_minutes = now.hour * 60 + now.minute
    snooze_until = state.get("snoozeUntil")
    if isinstance(snooze_until, (int, float)) and time.time() * 1000 < snooze_until:
        return None
    if now_minutes == start_minutes - 5:
        key = f"{now.date()}-pre"
        return key if key != last_key else None
    if now_minutes == start_minutes:
        key = f"{now.date()}-now"
        return key if key != last_key else None
    return None


def popup(title: str, message: str) -> None:
    def _show() -> None:
        try:
            import tkinter as tk

            root = tk.Tk()
            root.title(title)
            root.attributes("-topmost", True)
            root.resizable(False, False)
            frame = tk.Frame(root, padx=24, pady=18)
            frame.pack()
            tk.Label(frame, text=title, font=("Microsoft YaHei", 14, "bold")).pack(anchor="w")
            tk.Label(
                frame,
                text=message,
                justify="left",
                wraplength=360,
                font=("Microsoft YaHei", 11),
            ).pack(anchor="w", pady=(8, 14))
            tk.Button(frame, text="打开日程", command=lambda: (open_page(), root.destroy())).pack(
                side="left", padx=(0, 8)
            )
            tk.Button(frame, text="知道了", command=root.destroy).pack(side="left")
            root.mainloop()
        except Exception as exc:  # noqa: BLE001
            sys.stdout.write(f"\n*** {title}\n{message}\n({exc})\n")

    threading.Thread(target=_show, daemon=True).start()


def open_page() -> None:
    webbrowser.open(f"http://{HOST}:{PORT}/")


def reminder_loop(stop: threading.Event) -> None:
    last_key = None
    while not stop.wait(20):
        state = load_state()
        now = datetime.now()
        key = should_remind(state, now, last_key)
        if not key:
            continue
        last_key = key
        plan = today_plan(state, now) or {}
        focus = FOCUS_NAMES.get(str(plan.get("focus") or "free"), "做游戏")
        start = plan.get("start") or "20:00"
        minutes = plan.get("minutes") or 90
        if key.endswith("pre"):
            title = "五分钟后开始做游戏"
            message = f"{start} 开始，今天：{focus}，共 {minutes} 分钟。把网页版准备好。"
        else:
            title = "现在是做游戏的时间"
            message = f"坐下 {minutes} 分钟。今天：{focus}。不要先刷别的。"
        sys.stdout.write(f"\n[提醒] {title} — {message}\n")
        popup(title, message)
        open_page()


def pick_port(start: int) -> int:
    import socket

    for port in range(start, start + 12):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
            sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            try:
                sock.bind((HOST, port))
            except OSError:
                continue
            return port
    raise RuntimeError("找不到可用端口")


def main() -> int:
    global PORT
    no_open = "--no-open" in sys.argv
    PORT = pick_port(PORT)
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    stop = threading.Event()
    threading.Thread(target=server.serve_forever, daemon=True).start()
    threading.Thread(target=reminder_loop, args=(stop,), daemon=True).start()

    url = f"http://{HOST}:{PORT}/"
    sys.stdout.write(
        "每日做游戏\n"
        f"日程页：{url}\n"
        "请保持这个窗口开着。到了你定的时间会弹窗，并打开浏览器。\n"
        "关掉本窗口，当天的到点提醒就会停。\n\n"
    )
    if not no_open:
        open_page()
    try:
        while True:
            time.sleep(0.5)
    except KeyboardInterrupt:
        sys.stdout.write("\n已退出。\n")
    finally:
        stop.set()
        server.shutdown()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
