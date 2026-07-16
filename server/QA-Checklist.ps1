param(
  [switch]$Strict
)

$ErrorActionPreference = "Stop"

$serverRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$appRoot = Split-Path -Parent $serverRoot

function Run-Step {
  param(
    [string]$Name,
    [scriptblock]$Body
  )
  try {
    & $Body | Out-Null
    Write-Host ("[OK] " + $Name) -ForegroundColor Green
    return @{ name = $Name; ok = $true; err = $null }
  } catch {
    Write-Host ("[FAIL] " + $Name + " :: " + $_.Exception.Message) -ForegroundColor Red
    return @{ name = $Name; ok = $false; err = $_.Exception.Message }
  }
}

$results = @()
$results += Run-Step "Phase2 schema validation" {
  powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $serverRoot "Validate-Phase2Config.ps1")
  if ($LASTEXITCODE -ne 0) { throw "Validate-Phase2Config failed." }
}
$results += Run-Step "Healthcheck" {
  powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $serverRoot "HealthCheck.ps1")
  if ($LASTEXITCODE -ne 0) { throw "HealthCheck failed." }
}
$results += Run-Step "Core files present" {
  $req = @(
    (Join-Path $appRoot "www\index.html"),
    (Join-Path $appRoot "www\data\catalog-data.js"),
    (Join-Path $appRoot "www\data\phase2-rules.json"),
    (Join-Path $appRoot "www\data\phase2-branches.json"),
    (Join-Path $appRoot "www\data\phase2-notes-data.js"),
    (Join-Path $appRoot "www\data\app-version.js")
  )
  foreach ($f in $req) {
    if (-not (Test-Path $f)) { throw "Missing: $f" }
  }
}
$results += Run-Step "Template branch count >= 17" {
  $raw = Get-Content (Join-Path $appRoot "www\data\catalog-data.js") -Raw
  $json = ($raw.Substring($raw.IndexOf("{"), $raw.LastIndexOf("};") - $raw.IndexOf("{") + 1) | ConvertFrom-Json)
  $count = @($json.branchTemplates.PSObject.Properties.Name).Count
  if ($count -lt 17) { throw "branchTemplates count is $count (expected >=17)" }
}

$failed = @($results | Where-Object { -not $_.ok })
if ($failed.Count -gt 0) {
  Write-Host "QA CHECKLIST: FAILED" -ForegroundColor Red
  exit 1
}

Write-Host "QA CHECKLIST: OK" -ForegroundColor Green
exit 0
