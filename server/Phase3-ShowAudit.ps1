param(
  [int]$Last = 20
)

$ErrorActionPreference = "Stop"

. (Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) "Phase3-Common.ps1")

$appRoot = Get-AppRoot
$auditPath = Join-Path $appRoot "data\audit-log.jsonl"

if (-not (Test-Path $auditPath)) {
  Write-Host "No audit log found yet." -ForegroundColor Yellow
  exit 0
}

$lines = Get-Content -Path $auditPath
if ($lines.Count -eq 0) {
  Write-Host "Audit log is empty." -ForegroundColor Yellow
  exit 0
}

$slice = $lines
if ($Last -gt 0 -and $lines.Count -gt $Last) {
  $slice = $lines[($lines.Count - $Last)..($lines.Count - 1)]
}

$entries = New-Object System.Collections.Generic.List[object]
foreach ($line in $slice) {
  if ([string]::IsNullOrWhiteSpace($line)) { continue }
  try {
    $entries.Add(($line | ConvertFrom-Json))
  } catch {
    $entries.Add([pscustomobject]@{ type = "INVALID_JSON"; raw = $line })
  }
}

$entries | ConvertTo-Json -Depth 40 | Write-Host
