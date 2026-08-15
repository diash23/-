# 在 Windows PowerShell 里整段一次粘贴。不要一行一行回车。
$d = [Environment]::GetFolderPath('Desktop')
$html = Join-Path $d 'schedule.html'
$ics = Join-Path $d 'game-time.ics'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$wc = New-Object Net.WebClient
$wc.Encoding = [Text.Encoding]::UTF8
$wc.DownloadFile('https://raw.githubusercontent.com/diash23/-/cursor/game-dev-schedule-a0dd/game-schedule/schedule.html', $html)
$wc.DownloadFile('https://raw.githubusercontent.com/diash23/-/cursor/game-dev-schedule-a0dd/game-schedule/game-time.ics', $ics)
Write-Host "已保存: $html"
Write-Host "已保存: $ics"
Invoke-Item $html
