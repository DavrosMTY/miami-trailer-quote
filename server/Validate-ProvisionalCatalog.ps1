$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$catalogPath = Join-Path $root "www\data\provisional-catalog.js"

if (!(Test-Path $catalogPath)) {
  throw "Missing provisional catalog file: $catalogPath"
}

$text = Get-Content $catalogPath -Raw
$errors = New-Object System.Collections.Generic.List[string]

$idMatches = [regex]::Matches($text, "\bid:'([^']+)'")
$ids = @()
foreach ($m in $idMatches) { $ids += $m.Groups[1].Value }

$duplicates = $ids | Group-Object | Where-Object { $_.Count -gt 1 } | ForEach-Object { $_.Name }
foreach ($dup in $duplicates) {
  $errors.Add("Duplicate ID: $dup")
}

$idSet = @{}
foreach ($id in $ids) { $idSet[$id] = $true }

$referencePatterns = @(
  "categoryId:'([^']+)'",
  "dependencies:\[([^\]]*)\]",
  "incompatibleEquipmentIds:\[([^\]]*)\]",
  "recommendedTrailerSizeIds:\[([^\]]*)\]",
  "recommendedEquipmentIds:\[([^\]]*)\]"
)

foreach ($pattern in $referencePatterns) {
  foreach ($match in [regex]::Matches($text, $pattern)) {
    if ($match.Groups.Count -lt 2) { continue }
    foreach ($ref in [regex]::Matches($match.Groups[1].Value, "'([^']+)'")) {
      $refId = $ref.Groups[1].Value
      if (!$idSet.ContainsKey($refId)) {
        $errors.Add("Missing referenced ID: $refId")
      }
    }
  }
}

$requiredCollections = @(
  "trailerSizes",
  "businessConcepts",
  "equipmentCategories",
  "equipment",
  "additionalFeatures",
  "pricingRules",
  "quoteTerms"
)

foreach ($collection in $requiredCollections) {
  if ($text -notmatch "$collection\s*:\s*\[") {
    $errors.Add("Missing collection: $collection")
  }
}

if ($errors.Count -gt 0) {
  Write-Host "PROVISIONAL CATALOG VALIDATION: FAILED"
  foreach ($err in $errors) { Write-Host " - $err" }
  exit 1
}

Write-Host "PROVISIONAL CATALOG VALIDATION: OK"
Write-Host "Total unique IDs: $($ids.Count)"
