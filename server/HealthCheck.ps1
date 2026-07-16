param(
  [switch]$Strict
)

$ErrorActionPreference = "Stop"

function Read-CatalogJson {
  param([string]$CatalogJsPath)
  if (-not (Test-Path $CatalogJsPath)) { throw "Missing file: $CatalogJsPath" }
  $raw = Get-Content -Path $CatalogJsPath -Raw
  $pi = $raw.IndexOf("window.QUOTE_BUILDER_DATA =")
  if ($pi -lt 0) { throw "Invalid catalog-data.js (prefix not found)." }
  $start = $raw.IndexOf("{", $pi)
  $end = $raw.LastIndexOf("};")
  if ($end -lt 0) { $end = $raw.LastIndexOf("}") }
  if ($start -lt 0 -or $end -lt $start) { throw "Invalid catalog-data.js (JSON bounds)." }
  return ($raw.Substring($start, $end - $start + 1) | ConvertFrom-Json)
}

$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$www = Join-Path $root "www"
$data = Join-Path $root "data"

$catalogPath = Join-Path $www "data\catalog-data.js"
$rulesPath = Join-Path $www "data\phase2-rules.json"
$notesPath = Join-Path $www "data\phase2-notes-data.js"
$branchesPath = Join-Path $www "data\phase2-branches.json"

$errors = New-Object System.Collections.Generic.List[string]
$warnings = New-Object System.Collections.Generic.List[string]

foreach ($f in @($catalogPath,$rulesPath,$notesPath,$branchesPath)) {
  if (-not (Test-Path $f)) { $errors.Add("Missing required file: $f") }
}

$obj = $null
if ($errors.Count -eq 0) {
  try {
    $obj = Read-CatalogJson -CatalogJsPath $catalogPath
  } catch {
    $errors.Add($_.Exception.Message)
  }
}

if ($null -ne $obj) {
  if ($null -eq $obj.priceCatalog) { $errors.Add("priceCatalog missing.") }
  if ($null -eq $obj.branchTemplates) { $errors.Add("branchTemplates missing.") }
  if ($null -eq $obj.dealershipTemplates) { $warnings.Add("dealershipTemplates missing.") }

  if ($null -ne $obj.priceCatalog) {
    $skuCount = @($obj.priceCatalog.PSObject.Properties.Name).Count
    if ($skuCount -lt 100) { $warnings.Add("Low SKU count detected: $skuCount") }
  }

  if ($null -ne $obj.branchTemplates) {
    $branches = @($obj.branchTemplates.PSObject.Properties.Name)
    if ($branches.Count -lt 10) {
      $warnings.Add("Low branch template count: $($branches.Count)")
    }
    foreach ($b in $branches) {
      $arr = @($obj.branchTemplates.$b)
      if ($arr.Count -eq 0) { $warnings.Add("Branch $b has 0 templates.") }
    }
  }
}

try {
  if (-not (Test-Path $data)) { New-Item -ItemType Directory -Path $data -Force | Out-Null }
  $probe = Join-Path $data "healthcheck.tmp"
  "ok" | Set-Content -Path $probe -Encoding UTF8
  Remove-Item $probe -Force
} catch {
  $errors.Add("Data folder is not writable: $data")
}

if ($errors.Count -gt 0) {
  Write-Host "HEALTHCHECK: FAILED" -ForegroundColor Red
  $errors | ForEach-Object { Write-Host (" - " + $_) -ForegroundColor Red }
  if ($warnings.Count -gt 0) {
    Write-Host "Warnings:" -ForegroundColor Yellow
    $warnings | ForEach-Object { Write-Host (" - " + $_) -ForegroundColor Yellow }
  }
  exit 1
}

Write-Host "HEALTHCHECK: OK" -ForegroundColor Green
if ($warnings.Count -gt 0) {
  Write-Host "Warnings:" -ForegroundColor Yellow
  $warnings | ForEach-Object { Write-Host (" - " + $_) -ForegroundColor Yellow }
  if ($Strict) { exit 2 }
}
exit 0
