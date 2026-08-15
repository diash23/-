Set sh = CreateObject("WScript.Shell")
desktop = sh.SpecialFolders("Desktop")
html = desktop & "\schedule.html"
If CreateObject("Scripting.FileSystemObject").FileExists(html) = False Then
  html = desktop & "\每日做游戏.html"
End If
sh.Popup "现在是做游戏的时间。" & vbCrLf & vbCrLf & "坐下 90 分钟，只做一件能玩到的改动。", 20, "每日做游戏", 64
If CreateObject("Scripting.FileSystemObject").FileExists(html) Then
  sh.Run "cmd /c start msedge """ & html & """", 0, False
End If
