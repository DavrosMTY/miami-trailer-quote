$ErrorActionPreference = "Stop"

$serverRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$appRoot = Split-Path -Parent $serverRoot
$incoming = Join-Path $appRoot "updates\incoming"
$backupRoot = Join-Path $appRoot "updates\applied_backups"
$wwwRoot = Join-Path $appRoot "www"
$settingsPath = Join-Path $appRoot "data\settings.json"

if (-not (Test-Path $incoming)) {
  New-Item -ItemType Directory -Path $incoming | Out-Null
}
if (-not (Test-Path $backupRoot)) {
  New-Item -ItemType Directory -Path $backupRoot | Out-Null
}

$files = Get-ChildItem -Path $incoming -File -Recurse -ErrorAction SilentlyContinue
if (-not $files -or $files.Count -eq 0) {
  Write-Host "No files in updates\incoming. Nothing to apply."
  exit 0
}

$stamp = Get-Date -Format "yyyy-MM-dd_HH-mm-ss"
$backup = Join-Path $backupRoot $stamp
New-Item -ItemType Directory -Path $backup | Out-Null

foreach ($f in $files) {
  $relative = $f.FullName.Substring($incoming.Length).TrimStart('\','/')
  $target = Join-Path $wwwRoot $relative
  $targetDir = Split-Path -Parent $target
  if (-not (Test-Path $targetDir)) {
    New-Item -ItemType Directory -Path $targetDir -Force | Out-Null
  }
  $backupTarget = Join-Path $backup $relative
  $backupDir = Split-Path -Parent $backupTarget
  if (-not (Test-Path $backupDir)) {
    New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
  }
  if (Test-Path $target) {
    Copy-Item -LiteralPath $target -Destination $backupTarget -Force
  }
  Copy-Item -LiteralPath $f.FullName -Destination $target -Force
  Remove-Item -LiteralPath $f.FullName -Force
  Write-Host "Updated: $relative"
}

$settings = @{ version = "1.0.0"; lastUpdated = "" }
if (Test-Path $settingsPath) {
  $raw = Get-Content -Path $settingsPath -Raw
  if (-not [string]::IsNullOrWhiteSpace($raw)) {
    $settings = $raw | ConvertFrom-Json -Depth 20
  }
}
$settings.lastUpdated = (Get-Date).ToString("s")
($settings | ConvertTo-Json -Depth 20) | Set-Content -Path $settingsPath -Encoding UTF8

Write-Host "Content update completed."
