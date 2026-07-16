$ErrorActionPreference = "SilentlyContinue"

$serverRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$appRoot = Split-Path -Parent $serverRoot
$pidPath = Join-Path $appRoot "data\server.pid"

if (-not (Test-Path $pidPath)) {
  Write-Host "No running server PID file found."
  exit 0
}

$pidText = Get-Content -Path $pidPath -Raw
$pid = 0
[void][int]::TryParse($pidText, [ref]$pid)

if ($pid -gt 0) {
  Stop-Process -Id $pid -Force -ErrorAction SilentlyContinue
}

Remove-Item -Path $pidPath -Force -ErrorAction SilentlyContinue
Write-Host "MIAMI TRAILER QUOTE server stopped."

