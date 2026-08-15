@echo off
chcp 65001 >nul
cd /d "%~dp0"

set "DEST=%USERPROFILE%\Desktop"
copy /Y "%~dp0schedule.html" "%DEST%\schedule.html" >nul
copy /Y "%~dp0game-time.ics" "%DEST%\做游戏时间.ics" >nul
copy /Y "%~dp0remind.vbs" "%DEST%\每日做游戏提醒.vbs" >nul

echo 已复制到桌面：schedule.html
echo 再双击桌面上的「做游戏时间.ics」，导入系统日历（每天 20:00-21:30）。
echo.

start "" msedge "%DEST%\schedule.html"
if errorlevel 1 start "" "%DEST%\schedule.html"

schtasks /Create /F /TN "每日做游戏" /TR "wscript.exe \"%DEST%\每日做游戏提醒.vbs\"" /SC DAILY /ST 20:00 >nul 2>&1
if errorlevel 1 (
  echo 日历提醒请双击「做游戏时间.ics」。系统到点弹窗需要以管理员运行本文件才会创建。
) else (
  echo 已创建 Windows 每天 20:00 的弹窗任务「每日做游戏」。
)

echo.
pause
