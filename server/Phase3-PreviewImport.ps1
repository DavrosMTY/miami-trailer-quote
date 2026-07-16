param(
  [string]$ItemsWorkbook,
  [string]$TemplatesWorkbook,
  [string]$InspectionWorkbook,
  [string]$Actor = $env:USERNAME,
  [string]$StageId
)

$ErrorActionPreference = "Stop"

. (Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) "Phase3-Common.ps1")

$appRoot = Get-AppRoot
$wwwDir = Join-Path $appRoot "www"
$catalogPath = Join-Path $wwwDir "data\catalog-data.js"
$rulesPath = Join-Path $wwwDir "data\phase2-rules.json"

if ([string]::IsNullOrWhiteSpace($ItemsWorkbook) -and [string]::IsNullOrWhiteSpace($TemplatesWorkbook) -and [string]::IsNullOrWhiteSpace($InspectionWorkbook)) {
  throw "Provide at least one workbook path: -ItemsWorkbook, -TemplatesWorkbook, or -InspectionWorkbook"
}

$dataObj = Get-QuoteBuilderDataObject -CatalogDataJsPath $catalogPath
$branchCodes = Get-BranchCodesFromCatalog -CatalogDataObject $dataObj
if ($branchCodes.Count -eq 0) {
  throw "Could not detect branch codes from current catalog-data.js"
}

$stagingRoot = Join-Path $appRoot "updates\staging"
Ensure-Dir $stagingRoot
if ([string]::IsNullOrWhiteSpace($StageId)) {
  $StageId = New-Stamp
}
$stageDir = Join-Path $stagingRoot $StageId
Ensure-Dir $stageDir

$report = @{
  stageId = $StageId
  createdAt = (Get-Date).ToString("s")
  actor = $Actor
  inputs = @{
    itemsWorkbook = $ItemsWorkbook
    templatesWorkbook = $TemplatesWorkbook
    inspectionWorkbook = $InspectionWorkbook
  }
  summary = @{
    items = $null
    templates = $null
    inspection = $null
  }
  warnings = @()
}

if (-not [string]::IsNullOrWhiteSpace($ItemsWorkbook)) {
  try {
    $itemsImport = Import-ItemsFromExcel -Path $ItemsWorkbook -BranchCodes $branchCodes
    Write-JsonFile -Path (Join-Path $stageDir "items-import.json") -Data $itemsImport

    $existingCatalog = $dataObj.priceCatalog
    $added = 0
    $updated = 0
    $unchanged = 0
    $priceChanges = 0
    $examples = New-Object System.Collections.Generic.List[object]

    foreach ($sku in $itemsImport.Keys) {
      $incoming = $itemsImport[$sku]
      $existing = $existingCatalog.PSObject.Properties[$sku]
      if ($null -eq $existing) {
        $added++
        if ($examples.Count -lt 20) {
          $examples.Add(@{ sku = $sku; action = "ADD"; description = $incoming.description })
        }
        continue
      }

      $current = $existing.Value
      $changed = $false
      if ([string]$current.description -ne [string]$incoming.description) { $changed = $true }
      if ([string]$current.category -ne [string]$incoming.category) { $changed = $true }
      foreach ($bc in $branchCodes) {
        $oldPrice = Parse-Number $current.prices.PSObject.Properties[$bc].Value
        $newPrice = Parse-Number $incoming.prices[$bc]
        if ([Math]::Abs($oldPrice - $newPrice) -gt 0.0001) {
          $changed = $true
          $priceChanges++
        }
      }
      if ($changed) {
        $updated++
        if ($examples.Count -lt 20) {
          $examples.Add(@{ sku = $sku; action = "UPDATE"; description = $incoming.description })
        }
      } else {
        $unchanged++
      }
    }

    $report.summary.items = @{
      importedSkuCount = $itemsImport.Keys.Count
      added = $added
      updated = $updated
      unchanged = $unchanged
      branchPriceCellChanges = $priceChanges
      sample = $examples
    }
  } catch {
    $report.warnings += ("Items import skipped: " + $_.Exception.Message)
  }
}

if (-not [string]::IsNullOrWhiteSpace($TemplatesWorkbook)) {
  try {
    $templateRows = Import-TemplateRowsFromExcel -Path $TemplatesWorkbook
    $templateMap = Convert-TemplateRowsToStructure -Rows $templateRows
    Write-JsonFile -Path (Join-Path $stageDir "templates-import.json") -Data $templateMap

    $importedBranches = @($templateMap.Keys)
  $existingBranchCount = 0
  if ($null -ne $dataObj.branchTemplates -and @($dataObj.branchTemplates.PSObject.Properties.Name).Count -gt 0) {
    $existingBranchCount = @($dataObj.branchTemplates.PSObject.Properties.Name).Count
  } elseif ($null -ne $dataObj.dealershipTemplates) {
    $existingBranchCount = @($dataObj.dealershipTemplates.PSObject.Properties.Name).Count
  }
    $templateCount = 0
    foreach ($b in $importedBranches) {
      $templateCount += [int](@($templateMap[$b] | Measure-Object).Count)
    }

    $report.summary.templates = @{
      importedRowCount = @($templateRows).Count
      importedBranchCount = $importedBranches.Count
      importedTemplateCount = $templateCount
      existingBranchCount = $existingBranchCount
      branches = $importedBranches
    }
  } catch {
    $report.warnings += ("Templates import skipped: " + $_.Exception.Message)
  }
}

if (-not [string]::IsNullOrWhiteSpace($InspectionWorkbook)) {
  try {
    $inspectionMap = Import-InspectionNotesFromExcel -Path $InspectionWorkbook
    Write-JsonFile -Path (Join-Path $stageDir "inspection-import.json") -Data $inspectionMap

    $currentRules = Read-JsonFile -Path $rulesPath
    $existingNotes = @{}
    if ($null -ne $currentRules -and $null -ne $currentRules.DEALERSHIP_INSPECTION_2026_NOTES) {
      foreach ($p in $currentRules.DEALERSHIP_INSPECTION_2026_NOTES.PSObject.Properties) {
        $existingNotes[$p.Name] = [string]$p.Value
      }
    }

    $changes = 0
    $newBranches = 0
    foreach ($b in $inspectionMap.Keys) {
      if (-not $existingNotes.ContainsKey($b)) {
        $newBranches++
        $changes++
        continue
      }
      if ([string]$existingNotes[$b] -ne [string]$inspectionMap[$b]) {
        $changes++
      }
    }

    $report.summary.inspection = @{
      importedBranchCount = $inspectionMap.Keys.Count
      changedOrNew = $changes
      newBranches = $newBranches
      branches = @($inspectionMap.Keys)
    }
  } catch {
    $report.warnings += ("Inspection import skipped: " + $_.Exception.Message)
  }
}

Write-JsonFile -Path (Join-Path $stageDir "preview-report.json") -Data $report

Write-Host "PHASE3 PREVIEW: OK" -ForegroundColor Green
Write-Host ("STAGE: " + $StageId) -ForegroundColor Cyan
Write-Host ("STAGING FOLDER: " + $stageDir) -ForegroundColor Cyan
Write-Host "SUMMARY:" -ForegroundColor Cyan
($report.summary | ConvertTo-Json -Depth 20) | Write-Host
