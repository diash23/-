# 在你自己的电脑上：开始菜单搜索 PowerShell，打开后整段粘贴回车。
# 会把日程页放到桌面并打开。

$ErrorActionPreference = "Stop"
$dest = Join-Path $env:USERPROFILE "Desktop\schedule.html"
$url = "https://raw.githubusercontent.com/diash23/-/cursor/game-dev-schedule-a0dd/game-schedule/schedule.html"
Invoke-WebRequest -Uri $url -OutFile $dest -UseBasicParsing
$ics = Join-Path $env:USERPROFILE "Desktop\game-time.ics"
Invoke-WebRequest -Uri "https://raw.githubusercontent.com/diash23/-/cursor/game-dev-schedule-a0dd/game-schedule/game-time.ics" -OutFile $ics -UseBasicParsing
Start-Process $dest
Write-Host "已经放到桌面：schedule.html"
Write-Host "请再双击桌面上的 game-time.ics，导入每天 20:00 的日历提醒。"
