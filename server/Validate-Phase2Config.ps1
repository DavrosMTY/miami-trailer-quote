$ErrorActionPreference = "Stop"

$serverRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$appRoot = Split-Path -Parent $serverRoot
$www = Join-Path $appRoot "www"

function Read-JsonFile {
  param([string]$Path)
  if (-not (Test-Path $Path)) { return $null }
  $raw = Get-Content -Path $Path -Raw
  if ([string]::IsNullOrWhiteSpace($raw)) { return $null }
  return $raw | ConvertFrom-Json
}

function Is-Obj($v) { return $null -ne $v -and ($v -is [pscustomobject] -or $v -is [hashtable]) }

$errors = New-Object System.Collections.Generic.List[string]

$branchesPath = Join-Path $www "data\phase2-branches.json"
$rulesPath = Join-Path $www "data\phase2-rules.json"
$notesPath = Join-Path $www "data\phase2-notes-data.js"
$catalogPath = Join-Path $www "data\catalog-data.js"

if (-not (Test-Path $catalogPath)) { $errors.Add("Missing data\catalog-data.js") }
if (-not (Test-Path $branchesPath)) { $errors.Add("Missing data\phase2-branches.json") }
if (-not (Test-Path $rulesPath)) { $errors.Add("Missing data\phase2-rules.json") }
if (-not (Test-Path $notesPath)) { $errors.Add("Missing data\phase2-notes-data.js") }

if (Test-Path $branchesPath) {
  try {
    $b = Read-JsonFile -Path $branchesPath
    if (-not (Is-Obj $b)) { $errors.Add("phase2-branches.json root must be object") }
    else {
      foreach ($k in @("BRANCH_CONFIG","BRANCH_OFFICIAL_WEBSITES","BRANCH_GOOGLE_MAPS_URLS","BRANCH_TIMEZONE_BY_CODE","BRANCH_LOCATION_LABELS","DEALERSHIP_CITY_CODE_BY_BRANCH")) {
        if ($null -ne $b.$k -and -not (Is-Obj $b.$k)) { $errors.Add("phase2-branches.json: $k must be object") }
      }
    }
  } catch {
    $errors.Add("phase2-branches.json invalid JSON: $($_.Exception.Message)")
  }
}

if (Test-Path $rulesPath) {
  try {
    $r = Read-JsonFile -Path $rulesPath
    if (-not (Is-Obj $r)) { $errors.Add("phase2-rules.json root must be object") }
    else {
      foreach ($k in @("DEALERSHIP_RULES","DEALERSHIP_RTG","DEALERSHIP_NOTES_RAW","DEALERSHIP_NOTE_LABEL","DEALERSHIP_INSPECTION_2026_NOTES","DEALERSHIP_NAS_TRAILER_PRICE_BY_FT","DEALERSHIP_DEN_TRAILER_REAL_PRICE_BY_FT","DEALERSHIP_DEN_TRAILER_REAL_PRICE_PATIO_BY_FT","DEALERSHIP_TANK_SKU_BY_RULE")) {
        if ($null -ne $r.$k -and -not (Is-Obj $r.$k)) { $errors.Add("phase2-rules.json: $k must be object") }
      }
      if ($null -ne $r.DEALERSHIP_DEN_EPICOR_PLUS) {
        $num = 0
        if (-not [double]::TryParse([string]$r.DEALERSHIP_DEN_EPICOR_PLUS, [ref]$num)) {
          $errors.Add("phase2-rules.json: DEALERSHIP_DEN_EPICOR_PLUS must be number")
        }
      }
    }
  } catch {
    $errors.Add("phase2-rules.json invalid JSON: $($_.Exception.Message)")
  }
}

if (Test-Path $notesPath) {
  try {
    $raw = Get-Content -Path $notesPath -Raw
    if ($raw -notmatch "window\.PHASE2_NOTES_DATA\s*=") {
      $errors.Add("phase2-notes-data.js must assign window.PHASE2_NOTES_DATA")
    }
  } catch {
    $errors.Add("phase2-notes-data.js read error: $($_.Exception.Message)")
  }
}

if ($errors.Count -gt 0) {
  Write-Host "PHASE2 VALIDATION: FAILED" -ForegroundColor Red
  $errors | ForEach-Object { Write-Host (" - " + $_) -ForegroundColor Red }
  exit 1
}

Write-Host "PHASE2 VALIDATION: OK" -ForegroundColor Green
exit 0
