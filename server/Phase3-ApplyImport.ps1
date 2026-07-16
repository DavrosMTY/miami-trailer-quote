param(
  [string]$StageId,
  [string]$Actor = $env:USERNAME,
  [switch]$PruneMissingItems
)

$ErrorActionPreference = "Stop"

. (Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) "Phase3-Common.ps1")

$appRoot = Get-AppRoot
$wwwDir = Join-Path $appRoot "www"
$catalogPath = Join-Path $wwwDir "data\catalog-data.js"
$rulesPath = Join-Path $wwwDir "data\phase2-rules.json"
$stagingRoot = Join-Path $appRoot "updates\staging"

if ([string]::IsNullOrWhiteSpace($StageId)) {
  $dirs = @(Get-ChildItem -Path $stagingRoot -Directory -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending)
  if ($dirs.Count -eq 0) {
    throw "No staging folders found. Run Phase3-PreviewImport first."
  }
  $StageId = $dirs[0].Name
}

$stageDir = Join-Path $stagingRoot $StageId
if (-not (Test-Path $stageDir)) {
  throw "Stage folder not found: $stageDir"
}

$previewPath = Join-Path $stageDir "preview-report.json"
if (-not (Test-Path $previewPath)) {
  throw "Missing preview-report.json in stage folder. Run preview first."
}

$itemsPath = Join-Path $stageDir "items-import.json"
$templatesPath = Join-Path $stageDir "templates-import.json"
$inspectionPath = Join-Path $stageDir "inspection-import.json"

if (-not (Test-Path $itemsPath) -and -not (Test-Path $templatesPath) -and -not (Test-Path $inspectionPath)) {
  throw "No import files found in stage ($StageId)."
}

$stamp = New-Stamp
$backupRoot = Join-Path $appRoot ("updates\applied_backups\phase3_" + $stamp)
Ensure-Dir $backupRoot

$backupCatalog = Join-Path $backupRoot "catalog-data.js"
$backupRules = Join-Path $backupRoot "phase2-rules.json"
Copy-Item -Path $catalogPath -Destination $backupCatalog -Force
if (Test-Path $rulesPath) {
  Copy-Item -Path $rulesPath -Destination $backupRules -Force
}

$dataObj = Get-QuoteBuilderDataObject -CatalogDataJsPath $catalogPath
$branchCodes = Get-BranchCodesFromCatalog -CatalogDataObject $dataObj
$summary = @{
  items = $null
  templates = $null
  inspection = $null
}

if (Test-Path $itemsPath) {
  $itemsImportObj = Read-JsonFile -Path $itemsPath
  if ($null -eq $itemsImportObj) { throw "items-import.json is invalid or empty." }

  $importMap = @{}
  foreach ($p in $itemsImportObj.PSObject.Properties) {
    $importMap[$p.Name] = $p.Value
  }

  $existingSkuSet = @{}
  foreach ($p in $dataObj.priceCatalog.PSObject.Properties) { $existingSkuSet[$p.Name] = $true }

  $added = 0
  $updated = 0
  foreach ($sku in $importMap.Keys) {
    $incoming = $importMap[$sku]
    $node = @{
      description = [string]$incoming.description
      category = [string]$incoming.category
      prices = @{}
    }
    foreach ($bc in $branchCodes) {
      if ($null -ne $incoming.prices.PSObject.Properties[$bc]) {
        $node.prices[$bc] = Parse-Number $incoming.prices.PSObject.Properties[$bc].Value
      } elseif ($null -ne $incoming.prices[$bc]) {
        $node.prices[$bc] = Parse-Number $incoming.prices[$bc]
      } else {
        $node.prices[$bc] = 0.0
      }
    }

    if ($existingSkuSet.ContainsKey($sku)) { $updated++ } else { $added++ }
    $dataObj.priceCatalog | Add-Member -NotePropertyName $sku -NotePropertyValue $node -Force
    $existingSkuSet[$sku] = $true
  }

  $pruned = 0
  if ($PruneMissingItems) {
    $toRemove = New-Object System.Collections.Generic.List[string]
    foreach ($p in $dataObj.priceCatalog.PSObject.Properties) {
      if (-not $importMap.ContainsKey($p.Name)) {
        $toRemove.Add($p.Name)
      }
    }
    foreach ($sku in $toRemove) {
      $dataObj.priceCatalog.PSObject.Properties.Remove($sku)
      $pruned++
    }
  }

  $summary.items = @{
    added = $added
    updated = $updated
    pruned = $pruned
    pruneMode = [bool]$PruneMissingItems
  }
}

if (Test-Path $templatesPath) {
  $templatesImport = Read-JsonFile -Path $templatesPath
  if ($null -eq $templatesImport) { throw "templates-import.json is invalid or empty." }
  if ($null -eq $dataObj.branchTemplates) {
    $dataObj | Add-Member -NotePropertyName "branchTemplates" -NotePropertyValue @{} -Force
  }
  if ($null -eq $dataObj.dealershipTemplates) {
    $dataObj | Add-Member -NotePropertyName "dealershipTemplates" -NotePropertyValue @{} -Force
  }

  $updatedBranches = New-Object System.Collections.Generic.List[string]
  $templateCount = 0
  foreach ($bp in $templatesImport.PSObject.Properties) {
    $branch = $bp.Name
    $templates = $bp.Value
    $templateCount += @($templates).Count
    $dataObj.branchTemplates | Add-Member -NotePropertyName $branch -NotePropertyValue $templates -Force
    $dataObj.dealershipTemplates | Add-Member -NotePropertyName $branch -NotePropertyValue $templates -Force
    $updatedBranches.Add($branch)
  }

  $summary.templates = @{
    updatedBranches = @($updatedBranches)
    updatedBranchCount = $updatedBranches.Count
    importedTemplateCount = $templateCount
  }
}

$inspectionApplied = $false
if (Test-Path $inspectionPath) {
  $inspectionImport = Read-JsonFile -Path $inspectionPath
  if ($null -eq $inspectionImport) { throw "inspection-import.json is invalid or empty." }

  $rulesObj = Read-JsonFile -Path $rulesPath
  if ($null -eq $rulesObj) { $rulesObj = @{} }
  if ($null -eq $rulesObj.DEALERSHIP_INSPECTION_2026_NOTES) {
    $rulesObj | Add-Member -NotePropertyName "DEALERSHIP_INSPECTION_2026_NOTES" -NotePropertyValue @{} -Force
  }

  $changed = 0
  foreach ($p in $inspectionImport.PSObject.Properties) {
    $branch = $p.Name
    $note = [string]$p.Value
    $rulesObj.DEALERSHIP_INSPECTION_2026_NOTES | Add-Member -NotePropertyName $branch -NotePropertyValue $note -Force
    $changed++
  }

  Write-JsonFile -Path $rulesPath -Data $rulesObj
  $inspectionApplied = $true
  $summary.inspection = @{
    appliedBranchCount = $changed
    branches = @($inspectionImport.PSObject.Properties.Name)
  }
}

Save-QuoteBuilderDataObject -CatalogDataJsPath $catalogPath -DataObject $dataObj

$auditEntry = @{
  type = "PHASE3_APPLY"
  timestamp = (Get-Date).ToString("s")
  actor = $Actor
  stageId = $StageId
  backup = @{
    folder = $backupRoot
    catalog = $backupCatalog
    rules = if ($inspectionApplied) { $backupRules } else { $null }
  }
  summary = $summary
}
Add-AuditLog -AppRoot $appRoot -Entry $auditEntry

Write-Host "PHASE3 APPLY: OK" -ForegroundColor Green
Write-Host ("STAGE: " + $StageId) -ForegroundColor Cyan
Write-Host ("BACKUP: " + $backupRoot) -ForegroundColor Cyan
($summary | ConvertTo-Json -Depth 20) | Write-Host
