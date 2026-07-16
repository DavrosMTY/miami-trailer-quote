param(
  [string]$Actor = $env:USERNAME
)

$ErrorActionPreference = "Stop"
. (Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) "Phase3-Common.ps1")

$appRoot = Get-AppRoot
$updatesRoot = Join-Path $appRoot "updates"
$dailyRoot = Join-Path $updatesRoot "daily_backups"
Ensure-Dir $updatesRoot
Ensure-Dir $dailyRoot

$day = Get-Date -Format "yyyy-MM-dd"
$dest = Join-Path $dailyRoot $day

if (Test-Path $dest) {
  Write-Host "DAILY BACKUP: SKIPPED (already exists for today)" -ForegroundColor Yellow
  Write-Host ("PATH: " + $dest) -ForegroundColor Yellow
  exit 0
}

Ensure-Dir $dest

$exclude = @(
  (Join-Path $updatesRoot "daily_backups"),
  (Join-Path $updatesRoot "applied_backups"),
  (Join-Path $updatesRoot "staging")
)

$args = @(
  $appRoot,
  $dest,
  "/E","/R:1","/W:1","/NFL","/NDL","/NP","/XF","server.pid"
)
foreach ($xd in $exclude) {
  $args += "/XD"
  $args += $xd
}

& robocopy @args | Out-Null
$rc = $LASTEXITCODE
if ($rc -ge 8) {
  throw "Robocopy failed with exit code $rc"
}

Add-AuditLog -AppRoot $appRoot -Entry @{
  type = "DAILY_BACKUP"
  timestamp = (Get-Date).ToString("s")
  actor = $Actor
  path = $dest
}

Write-Host "DAILY BACKUP: OK" -ForegroundColor Green
Write-Host ("PATH: " + $dest) -ForegroundColor Cyan
exit 0

