param(
  [string]$Actor = $env:USERNAME
)

$ErrorActionPreference = "Stop"
. (Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) "Phase3-Common.ps1")

$appRoot = Get-AppRoot
$backupsRoot = Join-Path $appRoot "updates\applied_backups"
$catalogPath = Join-Path $appRoot "www\data\catalog-data.js"
$rulesPath = Join-Path $appRoot "www\data\phase2-rules.json"

if (-not (Test-Path $backupsRoot)) {
  throw "No applied_backups folder found."
}

$last = Get-ChildItem -Path $backupsRoot -Directory |
  Where-Object { $_.Name -like "phase3_*" } |
  Sort-Object LastWriteTime -Descending |
  Select-Object -First 1

if ($null -eq $last) {
  throw "No phase3 backup folders found."
}

$srcCatalog = Join-Path $last.FullName "catalog-data.js"
$srcRules = Join-Path $last.FullName "phase2-rules.json"

if (-not (Test-Path $srcCatalog)) {
  throw "Backup catalog not found in: $($last.FullName)"
}

Copy-Item -Path $srcCatalog -Destination $catalogPath -Force
if (Test-Path $srcRules) {
  Copy-Item -Path $srcRules -Destination $rulesPath -Force
}

Add-AuditLog -AppRoot $appRoot -Entry @{
  type = "ROLLBACK_LAST_PHASE3"
  timestamp = (Get-Date).ToString("s")
  actor = $Actor
  sourceBackup = $last.FullName
}

Write-Host "ROLLBACK: OK" -ForegroundColor Green
Write-Host ("SOURCE: " + $last.FullName) -ForegroundColor Cyan
exit 0

