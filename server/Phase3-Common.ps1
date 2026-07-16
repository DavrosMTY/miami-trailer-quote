$ErrorActionPreference = "Stop"

$script:Phase3CommonServerRoot = $null
if ($PSScriptRoot) {
  $script:Phase3CommonServerRoot = $PSScriptRoot
} elseif ($PSCommandPath) {
  $script:Phase3CommonServerRoot = Split-Path -Parent $PSCommandPath
}

function Get-AppRoot {
  $serverRoot = $script:Phase3CommonServerRoot
  if ([string]::IsNullOrWhiteSpace($serverRoot)) {
    throw "Cannot resolve server root for Phase3 scripts."
  }
  return (Split-Path -Parent $serverRoot)
}

function Ensure-Dir {
  param([string]$Path)
  if (-not (Test-Path $Path)) {
    New-Item -ItemType Directory -Path $Path -Force | Out-Null
  }
}

function New-Stamp {
  return (Get-Date -Format "yyyy-MM-dd_HH-mm-ss")
}

function Parse-Number {
  param($Value)
  if ($null -eq $Value) { return 0.0 }
  if ($Value -is [double] -or $Value -is [int] -or $Value -is [decimal]) { return [double]$Value }
  $s = [string]$Value
  $s = $s -replace '[^\d\.\-]', ''
  if ([string]::IsNullOrWhiteSpace($s)) { return 0.0 }
  $n = 0.0
  if ([double]::TryParse($s, [ref]$n)) { return $n }
  return 0.0
}

function Get-QuoteBuilderDataObject {
  param([string]$CatalogDataJsPath)
  if (-not (Test-Path $CatalogDataJsPath)) {
    throw "Missing file: $CatalogDataJsPath"
  }
  $raw = Get-Content -Path $CatalogDataJsPath -Raw
  $prefix = "window.QUOTE_BUILDER_DATA ="
  $pi = $raw.IndexOf($prefix)
  if ($pi -lt 0) { throw "Invalid catalog-data.js format (prefix not found)." }
  $start = $raw.IndexOf("{", $pi)
  if ($start -lt 0) { throw "Invalid catalog-data.js format (JSON start not found)." }
  $end = $raw.LastIndexOf("};")
  if ($end -lt 0) { $end = $raw.LastIndexOf("}") }
  if ($end -lt $start) { throw "Invalid catalog-data.js format (JSON end not found)." }
  $json = $raw.Substring($start, ($end - $start + 1))
  $obj = $json | ConvertFrom-Json
  if ($null -eq $obj) { throw "catalog-data.js JSON parse failed." }
  return $obj
}

function Save-QuoteBuilderDataObject {
  param(
    [string]$CatalogDataJsPath,
    [Parameter(Mandatory = $true)]$DataObject
  )
  $json = $DataObject | ConvertTo-Json -Depth 100 -Compress
  $content = "window.QUOTE_BUILDER_DATA = $json;`r`n"
  Set-Content -Path $CatalogDataJsPath -Value $content -Encoding UTF8
}

function Normalize-Header {
  param([string]$Name)
  $s = [string]$Name
  $s = $s.ToUpperInvariant()
  $s = $s -replace '[^A-Z0-9]', ''
  return $s
}

function Get-NormalizedPropertyMap {
  param([Parameter(Mandatory = $true)]$Row)
  $map = @{}
  foreach ($p in $Row.PSObject.Properties) {
    $n = Normalize-Header $p.Name
    if (-not $map.ContainsKey($n)) {
      $map[$n] = $p.Name
    }
  }
  return $map
}

function Resolve-HeaderName {
  param(
    [Parameter(Mandatory = $true)][hashtable]$NormMap,
    [Parameter(Mandatory = $true)][string[]]$Candidates
  )
  foreach ($c in $Candidates) {
    $n = Normalize-Header $c
    if ($NormMap.ContainsKey($n)) { return $NormMap[$n] }
  }
  return $null
}

function Resolve-BranchCodeFromText {
  param([string]$Text)
  $raw = [string]$Text
  if ([string]::IsNullOrWhiteSpace($raw)) { return $null }
  $norm = Normalize-Header $raw
  $direct = ($raw.Trim().ToUpperInvariant() -replace '[^A-Z]', '')
  if ($direct -in @('ATL','BTR','CLT','DAL','DEN','HOU','JAC','KCM','LSV','MIA','NAS','NWJ','PHO','SAT','SNM','ORE','MEM')) {
    return $direct
  }
  switch ($norm) {
    'ATLANTAATL' { return 'ATL' }
    'ATLANTA' { return 'ATL' }
    'BATONROUGE' { return 'BTR' }
    'CHARLOTTE' { return 'CLT' }
    'DALLAS' { return 'DAL' }
    'DENVER' { return 'DEN' }
    'HOUSTON' { return 'HOU' }
    'JACKSONVILLE' { return 'JAC' }
    'KANSASCITY' { return 'KCM' }
    'LASVEGAS' { return 'LSV' }
    'MIAMI' { return 'MIA' }
    'NASHVILLE' { return 'NAS' }
    'NEWJERSEY' { return 'NWJ' }
    'PHOENIX' { return 'PHO' }
    'SANANTONIO' { return 'SAT' }
    'SANMARCOS' { return 'SNM' }
    'OKLAHOMA' { return 'ORE' }
    'UTAH' { return 'ORE' }
    'OREMUTAH' { return 'ORE' }
    'MEMPHIS' { return 'MEM' }
    default { return $null }
  }
}

function Convert-XlsxColumnToIndex {
  param([string]$Letters)
  if ([string]::IsNullOrWhiteSpace($Letters)) { return -1 }
  $s = $Letters.Trim().ToUpperInvariant()
  $sum = 0
  foreach ($ch in $s.ToCharArray()) {
    $n = ([int][char]$ch) - ([int][char]'A') + 1
    if ($n -lt 1 -or $n -gt 26) { return -1 }
    $sum = ($sum * 26) + $n
  }
  return ($sum - 1)
}

function Get-XlsxCellText {
  param(
    [Parameter(Mandatory = $true)]$CellNode,
    [string[]]$SharedStrings
  )
  $t = [string]$CellNode.GetAttribute("t")
  if ($t -eq "inlineStr") {
    $inline = @($CellNode.SelectNodes("*[local-name()='is']/*[local-name()='t']")) | ForEach-Object { $_.InnerText }
    return (($inline -join "").Trim())
  }
  $vNode = $CellNode.SelectSingleNode("*[local-name()='v']")
  if ($null -eq $vNode) { return "" }
  $v = [string]$vNode.InnerText
  if ($t -eq "s") {
    $idx = [int](Parse-Number $v)
    if ($idx -ge 0 -and $idx -lt $SharedStrings.Count) {
      return [string]$SharedStrings[$idx]
    }
    return ""
  }
  return $v
}

function Import-XlsxFirstSheetRows {
  param(
    [string]$Path,
    [string]$SheetName,
    [int]$SheetIndex = 1
  )
  if (-not (Test-Path $Path)) { throw "XLSX not found: $Path" }

  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $zip = $null
  try {
    $zip = [System.IO.Compression.ZipFile]::OpenRead($Path)
    $getEntry = {
      param([string]$name)
      $target = ($name -replace '\\','/').ToLowerInvariant()
      return ($zip.Entries | Where-Object { (($_.FullName -replace '\\','/').ToLowerInvariant()) -eq $target } | Select-Object -First 1)
    }

    $workbookEntry = & $getEntry "xl/workbook.xml"
    $relsEntry = & $getEntry "xl/_rels/workbook.xml.rels"
    if ($null -eq $workbookEntry) {
      throw "Invalid XLSX: xl/workbook.xml not found."
    }
    if ($null -eq $relsEntry) {
      throw "Invalid XLSX: xl/_rels/workbook.xml.rels not found."
    }

    [xml]$wbXml = (New-Object IO.StreamReader($workbookEntry.Open())).ReadToEnd()
    [xml]$relsXml = (New-Object IO.StreamReader($relsEntry.Open())).ReadToEnd()

    $sheetNode = $null
    if (-not [string]::IsNullOrWhiteSpace($SheetName)) {
      $sheetNode = $wbXml.SelectSingleNode("/*[local-name()='workbook']/*[local-name()='sheets']/*[local-name()='sheet'][@name=`"$SheetName`"]")
      if ($null -eq $sheetNode) { throw "Sheet not found: $SheetName" }
    } else {
      if ($SheetIndex -lt 1) { $SheetIndex = 1 }
      $sheetNode = $wbXml.SelectSingleNode("/*[local-name()='workbook']/*[local-name()='sheets']/*[local-name()='sheet'][$SheetIndex]")
      if ($null -eq $sheetNode) { throw "No sheet found at index $SheetIndex." }
    }

    $rid = [string]$sheetNode.GetAttribute("id", "http://schemas.openxmlformats.org/officeDocument/2006/relationships")
    if ([string]::IsNullOrWhiteSpace($rid)) {
      $rid = [string]$sheetNode.GetAttribute("r:id")
    }
    if ([string]::IsNullOrWhiteSpace($rid)) { throw "Cannot resolve first sheet relationship id." }

    $relNode = $relsXml.SelectSingleNode("/*[local-name()='Relationships']/*[local-name()='Relationship'][@Id='$rid']")
    if ($null -eq $relNode) { throw "Workbook relationship not found for first sheet ($rid)." }
    $target = [string]$relNode.GetAttribute("Target")
    if ([string]::IsNullOrWhiteSpace($target)) { throw "First sheet target is empty." }
    $sheetPath = if ($target.StartsWith("/")) { $target.TrimStart("/") } else { "xl/$target" }
    $sheetEntry = & $getEntry $sheetPath
    if ($null -eq $sheetEntry) {
      throw "Sheet XML not found at $sheetPath"
    }

    $shared = @()
    $sharedEntry = & $getEntry "xl/sharedStrings.xml"
    if ($null -ne $sharedEntry) {
      [xml]$ssXml = (New-Object IO.StreamReader($sharedEntry.Open())).ReadToEnd()
      $siNodes = $ssXml.SelectNodes("/*[local-name()='sst']/*[local-name()='si']")
      foreach ($si in $siNodes) {
        $parts = @($si.SelectNodes(".//*[local-name()='t']")) | ForEach-Object { $_.InnerText }
        $shared += ($parts -join "")
      }
    }

    [xml]$sheetXml = (New-Object IO.StreamReader($sheetEntry.Open())).ReadToEnd()
    $rowNodes = $sheetXml.SelectNodes("/*[local-name()='worksheet']/*[local-name()='sheetData']/*[local-name()='row']")
    if ($null -eq $rowNodes -or $rowNodes.Count -eq 0) { return @() }

    $grid = New-Object System.Collections.Generic.List[object]
    $maxCol = -1
    foreach ($row in $rowNodes) {
      $cellMap = @{}
      $cellNodes = @($row.SelectNodes("*[local-name()='c']"))
      $runningCol = 0
      foreach ($cell in $cellNodes) {
        $ref = [string]$cell.GetAttribute("r")
        $idx = -1
        if ($ref -match '^([A-Z]+)') {
          $idx = Convert-XlsxColumnToIndex $Matches[1]
        }
        if ($idx -lt 0) { $idx = $runningCol }
        $runningCol = $idx + 1
        if ($idx -gt $maxCol) { $maxCol = $idx }
        $cellMap[$idx] = (Get-XlsxCellText -CellNode $cell -SharedStrings $shared)
      }
      $grid.Add($cellMap)
    }
    if ($grid.Count -eq 0 -or $maxCol -lt 0) { return @() }

    $headerRowIdx = -1
    $headers = @()
    for ($ri = 0; $ri -lt $grid.Count; $ri++) {
      $vals = @()
      for ($ci = 0; $ci -le $maxCol; $ci++) {
        $v = ""
        if ($grid[$ri].ContainsKey($ci)) { $v = [string]$grid[$ri][$ci] }
        $vals += $v
      }
      $nonEmpty = @($vals | Where-Object { -not [string]::IsNullOrWhiteSpace($_) }).Count
      if ($nonEmpty -ge 2) {
        $headerRowIdx = $ri
        $headers = $vals
        break
      }
    }
    if ($headerRowIdx -lt 0) { return @() }

    $finalHeaders = @()
    $seen = @{}
    for ($ci = 0; $ci -le $maxCol; $ci++) {
      $h = ""
      if ($ci -lt $headers.Count) { $h = [string]$headers[$ci] }
      $h = $h.Trim()
      if ([string]::IsNullOrWhiteSpace($h)) { $h = "COL$ci" }
      $base = $h
      $suffix = 2
      while ($seen.ContainsKey($h)) {
        $h = "{0}_{1}" -f $base, $suffix
        $suffix++
      }
      $seen[$h] = $true
      $finalHeaders += $h
    }

    $out = New-Object System.Collections.Generic.List[object]
    for ($ri = $headerRowIdx + 1; $ri -lt $grid.Count; $ri++) {
      $obj = [ordered]@{}
      $hasValue = $false
      for ($ci = 0; $ci -le $maxCol; $ci++) {
        $v = ""
        if ($grid[$ri].ContainsKey($ci)) { $v = [string]$grid[$ri][$ci] }
        if (-not [string]::IsNullOrWhiteSpace($v)) { $hasValue = $true }
        $obj[$finalHeaders[$ci]] = $v
      }
      if ($hasValue) {
        $out.Add([pscustomobject]$obj)
      }
    }
    return $out
  }
  finally {
    if ($zip -ne $null) { $zip.Dispose() }
  }
}

function Get-XlsxSheetNames {
  param([string]$Path)
  if (-not (Test-Path $Path)) { throw "XLSX not found: $Path" }
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $zip = $null
  try {
    $zip = [System.IO.Compression.ZipFile]::OpenRead($Path)
    $wbEntry = ($zip.Entries | Where-Object { (($_.FullName -replace '\\','/').ToLowerInvariant()) -eq 'xl/workbook.xml' } | Select-Object -First 1)
    if ($null -eq $wbEntry) { throw "Invalid XLSX: xl/workbook.xml not found." }
    [xml]$wbXml = (New-Object IO.StreamReader($wbEntry.Open())).ReadToEnd()
    $sheets = $wbXml.SelectNodes("/*[local-name()='workbook']/*[local-name()='sheets']/*[local-name()='sheet']")
    $out = New-Object System.Collections.Generic.List[string]
    foreach ($s in $sheets) {
      $name = [string]$s.GetAttribute("name")
      if (-not [string]::IsNullOrWhiteSpace($name)) { $out.Add($name) }
    }
    return @($out)
  }
  finally {
    if ($zip -ne $null) { $zip.Dispose() }
  }
}

function Parse-BranchTemplateSheetRows {
  param(
    [Parameter(Mandatory = $true)][object[]]$Rows,
    [Parameter(Mandatory = $true)][string]$BranchCode
  )
  if ($Rows.Count -eq 0) { return @() }

  $norm = Get-NormalizedPropertyMap -Row $Rows[0]
  $lineProp = Resolve-HeaderName -NormMap $norm -Candidates @('LINE', 'LINEA', 'LINENO', 'SLOT')
  $skuProp = Resolve-HeaderName -NormMap $norm -Candidates @('SKU', '# DE PARTE', 'PARTE', 'PART', 'PARTNUM', 'PARTNUMBER', 'PARTNO', 'PART#')
  $descProp = Resolve-HeaderName -NormMap $norm -Candidates @('DESCRIPTION', 'DESCRIPCION', 'DESC', 'ITEMDESCRIPTION')
  $qtyProp = Resolve-HeaderName -NormMap $norm -Candidates @('QTY', 'QUANTITY')
  $priceProp = Resolve-HeaderName -NormMap $norm -Candidates @('PRICE', 'UNITPRICE', 'AMOUNT')
  if (-not $lineProp -or -not $descProp) { return @() }

  $out = New-Object System.Collections.Generic.List[object]
  $pendingTitle = $null
  $currentTitle = $null
  $blockIndex = 0
  $lastLine = -1

  foreach ($row in $Rows) {
    $lineRaw = ([string]$row.$lineProp).Trim()
    $skuRaw = if ($skuProp) { ([string]$row.$skuProp).Trim() } else { "" }
    $descRaw = ([string]$row.$descProp).Trim()
    $qtyRaw = if ($qtyProp) { ([string]$row.$qtyProp).Trim() } else { "" }
    $priceRaw = if ($priceProp) { ([string]$row.$priceProp).Trim() } else { "" }

    if ([string]::IsNullOrWhiteSpace($lineRaw) -and [string]::IsNullOrWhiteSpace($skuRaw) -and [string]::IsNullOrWhiteSpace($descRaw)) {
      continue
    }

    $lineNorm = Normalize-Header $lineRaw
    if ($lineNorm -in @('LINE','LINEA')) { continue }
    if ((Normalize-Header $skuRaw) -in @('SKU','PARTE','PART','PARTNUMBER','PARTNO') -and (Normalize-Header $descRaw) -in @('DESCRIPTION','DESCRIPCION','DESC')) {
      continue
    }

    $lineNum = [int](Parse-Number $lineRaw)
    if ($lineNum -le 0) {
      if (-not [string]::IsNullOrWhiteSpace($skuRaw) -and (Normalize-Header $skuRaw).StartsWith('MISC')) {
        if ([string]::IsNullOrWhiteSpace($currentTitle)) {
          $blockIndex++
          $currentTitle = ("{0} - TEMPLATE {1}" -f $BranchCode, $blockIndex)
        }
        $qty = [int](Parse-Number $qtyRaw); if ($qty -le 0) { $qty = 1 }
        $price = Parse-Number $priceRaw
        $out.Add([pscustomobject]@{
          branch = $BranchCode
          title = $currentTitle
          line = 999
          sku = $skuRaw.ToUpperInvariant()
          description = $descRaw
          qty = $qty
          price = $price
          is_select = $false
          is_fee = $true
        })
        continue
      }
      if (-not [string]::IsNullOrWhiteSpace($descRaw) -and -not [string]::IsNullOrWhiteSpace($BranchCode)) {
        $pendingTitle = $descRaw
      }
      continue
    }

    if ($lineNum -eq 1 -and ($lastLine -ge 1 -or [string]::IsNullOrWhiteSpace($currentTitle))) {
      $blockIndex++
      if (-not [string]::IsNullOrWhiteSpace($pendingTitle)) {
        $currentTitle = $pendingTitle
        $pendingTitle = $null
      } else {
        $currentTitle = ("{0} - {1}" -f $BranchCode, $descRaw)
      }
    }
    if ([string]::IsNullOrWhiteSpace($currentTitle)) {
      $blockIndex++
      $currentTitle = ("{0} - TEMPLATE {1}" -f $BranchCode, $blockIndex)
    }

    $sku = $null
    if (-not [string]::IsNullOrWhiteSpace($skuRaw) -and (Normalize-Header $skuRaw) -ne 'NA') {
      $sku = $skuRaw.ToUpperInvariant()
    }
    $qty = [int](Parse-Number $qtyRaw); if ($qty -le 0) { $qty = 1 }
    $price = Parse-Number $priceRaw
    $isSelect = ($null -eq $sku -or $descRaw -like "*SELECT*")

    $out.Add([pscustomobject]@{
      branch = $BranchCode
      title = $currentTitle
      line = $lineNum
      sku = $sku
      description = $descRaw
      qty = $qty
      price = $price
      is_select = $isSelect
      is_fee = $false
    })
    $lastLine = $lineNum
  }

  return $out.ToArray()
}

function Import-ItemsFromExcel {
  param(
    [string]$Path,
    [string[]]$BranchCodes
  )
  if (-not (Test-Path $Path)) { throw "Items workbook not found: $Path" }

  $ext = [System.IO.Path]::GetExtension($Path).ToLowerInvariant()
  if ($ext -in @(".csv", ".xlsx")) {
    $rowsTab = if ($ext -eq ".csv") { @(Import-Csv -Path $Path) } else { @(Import-XlsxFirstSheetRows -Path $Path) }
    if ($rowsTab.Count -eq 0) { throw "Input file is empty: $Path" }
    $norm = Get-NormalizedPropertyMap -Row $rowsTab[0]
    $skuProp = Resolve-HeaderName -NormMap $norm -Candidates @('SKU','PART','PARTNUM','PARTNUMBER','PARTNO','PART#','SKUCODE')
    $descProp = Resolve-HeaderName -NormMap $norm -Candidates @('DESCRIPTION','DESC','ITEMDESCRIPTION')
    $catProp = Resolve-HeaderName -NormMap $norm -Candidates @('CATEGORY','CONCEPT','ITEMCATEGORY')
    if (-not $skuProp -or -not $descProp) {
      throw "Items input requires SKU and DESCRIPTION columns."
    }

    $branchProp = @{}
    foreach ($b in $BranchCodes) {
      $prop = Resolve-HeaderName -NormMap $norm -Candidates @($b)
      if ($prop) { $branchProp[$b] = $prop }
    }

    $catalogCsv = @{}
    foreach ($row in $rowsTab) {
      $sku = ([string]$row.$skuProp).Trim().ToUpperInvariant()
      if ([string]::IsNullOrWhiteSpace($sku)) { continue }
      $desc = ([string]$row.$descProp).Trim()
      if ([string]::IsNullOrWhiteSpace($desc)) { continue }
      $cat = 'UNASSIGNED'
      if ($catProp) {
        $tmpCat = ([string]$row.$catProp).Trim()
        if (-not [string]::IsNullOrWhiteSpace($tmpCat)) { $cat = $tmpCat }
      }
      $prices = @{}
      foreach ($b in $BranchCodes) {
        if ($branchProp.ContainsKey($b)) {
          $prices[$b] = Parse-Number $row.($branchProp[$b])
        } else {
          $prices[$b] = 0.0
        }
      }
      $catalogCsv[$sku] = @{
        description = $desc
        category = $cat
        prices = $prices
      }
    }
    return $catalogCsv
  }

  $excel = $null
  $wb = $null
  try {
    try {
      $excel = New-Object -ComObject Excel.Application
    } catch {
      throw "Excel COM is not available. Open this in a normal Windows user session with Microsoft Excel installed. Original error: $($_.Exception.Message)"
    }
    $excel.Visible = $false
    $excel.DisplayAlerts = $false
    $wb = $excel.Workbooks.Open($Path, 0, $true)
    $ws = $wb.Worksheets.Item(1)
    $range = $ws.UsedRange
    $rows = [int]$range.Rows.Count
    $cols = [int]$range.Columns.Count
    if ($rows -lt 2 -or $cols -lt 3) { throw "Workbook seems empty or missing columns." }

    $headerRow = -1
    $skuCol = -1
    $descCol = -1
    $catCol = -1
    $branchCol = @{}

    $maxHeaderScan = [Math]::Min(20, $rows)
    for ($r = 1; $r -le $maxHeaderScan; $r++) {
      $tmpSku = -1; $tmpDesc = -1; $tmpCat = -1; $tmpBranch = @{}
      for ($c = 1; $c -le $cols; $c++) {
        $hv = [string]$range.Item($r, $c).Text
        $h = Normalize-Header $hv
        if ($h -in @('SKU','PART','PARTNUM','PARTNUMBER','PARTNO','PART#','SKUCODE')) { $tmpSku = $c }
        if ($h -in @('DESCRIPTION','DESC','ITEMDESCRIPTION')) { $tmpDesc = $c }
        if ($h -in @('CATEGORY','CONCEPT','ITEMCATEGORY')) { $tmpCat = $c }
        foreach ($b in $BranchCodes) {
          if ($h -eq $b) { $tmpBranch[$b] = $c }
        }
      }
      if ($tmpSku -gt 0 -and $tmpDesc -gt 0) {
        $headerRow = $r
        $skuCol = $tmpSku
        $descCol = $tmpDesc
        $catCol = $tmpCat
        $branchCol = $tmpBranch
        break
      }
    }

    if ($headerRow -lt 0) {
      throw "Could not detect header row with SKU and DESCRIPTION."
    }

    $catalog = @{}
    for ($r = $headerRow + 1; $r -le $rows; $r++) {
      $sku = ([string]$range.Item($r, $skuCol).Text).Trim().ToUpperInvariant()
      if ([string]::IsNullOrWhiteSpace($sku)) { continue }
      $desc = ([string]$range.Item($r, $descCol).Text).Trim()
      if ([string]::IsNullOrWhiteSpace($desc)) { continue }
      $cat = ''
      if ($catCol -gt 0) {
        $cat = ([string]$range.Item($r, $catCol).Text).Trim()
      }
      if ([string]::IsNullOrWhiteSpace($cat)) { $cat = 'UNASSIGNED' }

      $prices = @{}
      foreach ($b in $BranchCodes) {
        if ($branchCol.ContainsKey($b)) {
          $prices[$b] = Parse-Number $range.Item($r, $branchCol[$b]).Value2
        } else {
          $prices[$b] = 0.0
        }
      }

      $catalog[$sku] = @{
        description = $desc
        category = $cat
        prices = $prices
      }
    }

    return $catalog
  }
  finally {
    if ($wb -ne $null) { $wb.Close($false) | Out-Null }
    if ($excel -ne $null) { $excel.Quit() | Out-Null }
    if ($range -ne $null) { [System.Runtime.InteropServices.Marshal]::ReleaseComObject($range) | Out-Null }
    if ($ws -ne $null) { [System.Runtime.InteropServices.Marshal]::ReleaseComObject($ws) | Out-Null }
    if ($wb -ne $null) { [System.Runtime.InteropServices.Marshal]::ReleaseComObject($wb) | Out-Null }
    if ($excel -ne $null) { [System.Runtime.InteropServices.Marshal]::ReleaseComObject($excel) | Out-Null }
    [GC]::Collect(); [GC]::WaitForPendingFinalizers()
  }
}

function Add-AuditLog {
  param(
    [string]$AppRoot,
    [Parameter(Mandatory = $true)]$Entry
  )
  $dataDir = Join-Path $AppRoot "data"
  Ensure-Dir $dataDir
  $auditPath = Join-Path $dataDir "audit-log.jsonl"
  $line = ($Entry | ConvertTo-Json -Compress -Depth 50)
  Add-Content -Path $auditPath -Value $line -Encoding UTF8
}

function Read-JsonFile {
  param([string]$Path)
  if (-not (Test-Path $Path)) { return $null }
  $raw = Get-Content -Path $Path -Raw
  if ([string]::IsNullOrWhiteSpace($raw)) { return $null }
  return $raw | ConvertFrom-Json
}

function Write-JsonFile {
  param(
    [string]$Path,
    [Parameter(Mandatory = $true)]$Data
  )
  $json = $Data | ConvertTo-Json -Depth 100
  Set-Content -Path $Path -Value $json -Encoding UTF8
}

function Get-BranchCodesFromCatalog {
  param([Parameter(Mandatory = $true)]$CatalogDataObject)
  if ($null -eq $CatalogDataObject.priceCatalog) { return @() }
  foreach ($skuProp in $CatalogDataObject.priceCatalog.PSObject.Properties) {
    $skuNode = $skuProp.Value
    if ($null -ne $skuNode -and $null -ne $skuNode.prices) {
      $codes = @($skuNode.prices.PSObject.Properties.Name)
      if ($codes.Count -gt 0) { return $codes }
    }
  }
  return @()
}

function Import-TemplateRowsFromExcel {
  param([string]$Path)
  if (-not (Test-Path $Path)) { throw "Templates workbook not found: $Path" }

  $ext = [System.IO.Path]::GetExtension($Path).ToLowerInvariant()
  if ($ext -eq ".xlsx") {
    $sheetNames = @(Get-XlsxSheetNames -Path $Path)
    $rowsOut = New-Object System.Collections.Generic.List[object]
    foreach ($sn in $sheetNames) {
      $bc = Resolve-BranchCodeFromText -Text $sn
      if (-not $bc) { continue }
      $sheetRows = @(Import-XlsxFirstSheetRows -Path $Path -SheetName $sn)
      if ($sheetRows.Count -eq 0) { continue }
      $parsed = @(Parse-BranchTemplateSheetRows -Rows $sheetRows -BranchCode $bc)
      foreach ($r in $parsed) { $rowsOut.Add($r) }
    }
    if ($rowsOut.Count -gt 0) { return $rowsOut.ToArray() }

    # Fallback: try generic structured format from first sheet.
  }

  if ($ext -in @(".csv", ".xlsx")) {
    $rowsTab = if ($ext -eq ".csv") { @(Import-Csv -Path $Path) } else { @(Import-XlsxFirstSheetRows -Path $Path) }
    if ($rowsTab.Count -eq 0) { throw "Input file is empty: $Path" }
    $norm = Get-NormalizedPropertyMap -Row $rowsTab[0]
    $branchProp = Resolve-HeaderName -NormMap $norm -Candidates @('BRANCH', 'DEALERSHIP', 'CITY')
    $titleProp = Resolve-HeaderName -NormMap $norm -Candidates @('TITLE', 'TEMPLATE', 'QUOTE', 'QUOTETITLE')
    $lineProp = Resolve-HeaderName -NormMap $norm -Candidates @('LINE', 'LINENO', 'SLOT')
    $skuProp = Resolve-HeaderName -NormMap $norm -Candidates @('SKU', 'PART', 'PARTNUM', 'PARTNUMBER', 'PARTNO', 'PART#')
    $descProp = Resolve-HeaderName -NormMap $norm -Candidates @('DESCRIPTION', 'DESC', 'ITEMDESCRIPTION')
    $qtyProp = Resolve-HeaderName -NormMap $norm -Candidates @('QTY', 'QUANTITY')
    $priceProp = Resolve-HeaderName -NormMap $norm -Candidates @('PRICE', 'UNITPRICE', 'AMOUNT')
    $selProp = Resolve-HeaderName -NormMap $norm -Candidates @('ISSELECT', 'IS_SELECT', 'SELECTABLE', 'SELECT')
    $feeProp = Resolve-HeaderName -NormMap $norm -Candidates @('FEE', 'ISFEE', 'TYPEFEE')

    if (-not $branchProp -or -not $titleProp -or -not $lineProp -or -not $descProp) {
      throw "Templates input requires BRANCH, TITLE, LINE, DESCRIPTION columns."
    }

    $rowsOut = New-Object System.Collections.Generic.List[object]
    foreach ($row in $rowsTab) {
      $branch = ([string]$row.$branchProp).Trim().ToUpperInvariant()
      if ([string]::IsNullOrWhiteSpace($branch)) { continue }
      $title = ([string]$row.$titleProp).Trim()
      $desc = ([string]$row.$descProp).Trim()
      if ([string]::IsNullOrWhiteSpace($title) -or [string]::IsNullOrWhiteSpace($desc)) { continue }
      $line = [int](Parse-Number $row.$lineProp)
      if ($line -le 0) { continue }
      $sku = $null
      if ($skuProp) {
        $tmpSku = ([string]$row.$skuProp).Trim().ToUpperInvariant()
        if (-not [string]::IsNullOrWhiteSpace($tmpSku)) { $sku = $tmpSku }
      }
      $qty = 1
      if ($qtyProp) {
        $qty = [int](Parse-Number $row.$qtyProp)
        if ($qty -le 0) { $qty = 1 }
      }
      $price = 0.0
      if ($priceProp) { $price = Parse-Number $row.$priceProp }
      $isSelect = $false
      if ($selProp) {
        $rawSel = ([string]$row.$selProp).Trim().ToLowerInvariant()
        $isSelect = ($rawSel -in @('1', 'true', 'yes', 'si', 'y', 'x'))
      } else {
        $isSelect = ($null -eq $sku)
      }
      $isFee = $false
      if ($feeProp) {
        $rawFee = ([string]$row.$feeProp).Trim().ToLowerInvariant()
        $isFee = ($rawFee -in @('1', 'true', 'yes', 'si', 'y', 'x', 'fee'))
      }
      $rowsOut.Add([pscustomobject]@{
        branch = $branch
        title = $title
        line = $line
        sku = $sku
        description = $desc
        qty = $qty
        price = $price
        is_select = $isSelect
        is_fee = $isFee
      })
    }
    return $rowsOut
  }

  $excel = $null
  $wb = $null
  $ws = $null
  $range = $null
  try {
    try {
      $excel = New-Object -ComObject Excel.Application
    } catch {
      throw "Excel COM is not available. Open this in a normal Windows user session with Microsoft Excel installed. Original error: $($_.Exception.Message)"
    }
    $excel.Visible = $false
    $excel.DisplayAlerts = $false
    $wb = $excel.Workbooks.Open($Path, 0, $true)
    $ws = $wb.Worksheets.Item(1)
    $range = $ws.UsedRange
    $rows = [int]$range.Rows.Count
    $cols = [int]$range.Columns.Count
    if ($rows -lt 2 -or $cols -lt 4) { throw "Templates workbook seems empty or missing columns." }

    $headerRow = -1
    $colMap = @{}
    $needed = @('BRANCH', 'TITLE', 'LINE', 'SKU', 'DESCRIPTION', 'QTY', 'PRICE', 'ISSELECT', 'FEE')
    $maxHeaderScan = [Math]::Min(30, $rows)
    for ($r = 1; $r -le $maxHeaderScan; $r++) {
      $tmp = @{}
      for ($c = 1; $c -le $cols; $c++) {
        $h = Normalize-Header ([string]$range.Item($r, $c).Text)
        if ($h -in @('BRANCH', 'DEALERSHIP', 'CITY')) { $tmp.BRANCH = $c; continue }
        if ($h -in @('TITLE', 'TEMPLATE', 'QUOTE', 'QUOTETITLE')) { $tmp.TITLE = $c; continue }
        if ($h -in @('LINE', 'LINENO', 'SLOT')) { $tmp.LINE = $c; continue }
        if ($h -in @('SKU', 'PART', 'PARTNUM', 'PARTNUMBER', 'PARTNO', 'PART#')) { $tmp.SKU = $c; continue }
        if ($h -in @('DESCRIPTION', 'DESC', 'ITEMDESCRIPTION')) { $tmp.DESCRIPTION = $c; continue }
        if ($h -in @('QTY', 'QUANTITY')) { $tmp.QTY = $c; continue }
        if ($h -in @('PRICE', 'UNITPRICE', 'AMOUNT')) { $tmp.PRICE = $c; continue }
        if ($h -in @('ISSELECT', 'IS_SELECT', 'SELECTABLE', 'SELECT')) { $tmp.ISSELECT = $c; continue }
        if ($h -in @('FEE', 'ISFEE', 'TYPEFEE')) { $tmp.FEE = $c; continue }
      }
      if ($tmp.BRANCH -and $tmp.TITLE -and $tmp.LINE -and $tmp.DESCRIPTION) {
        $headerRow = $r
        $colMap = $tmp
        break
      }
    }
    if ($headerRow -lt 0) {
      throw "Could not detect template headers (BRANCH, TITLE, LINE, DESCRIPTION required)."
    }

    $rowsOut = New-Object System.Collections.Generic.List[object]
    for ($r = $headerRow + 1; $r -le $rows; $r++) {
      $branch = ([string]$range.Item($r, $colMap.BRANCH).Text).Trim().ToUpperInvariant()
      if ([string]::IsNullOrWhiteSpace($branch)) { continue }
      $title = ([string]$range.Item($r, $colMap.TITLE).Text).Trim()
      $desc = ([string]$range.Item($r, $colMap.DESCRIPTION).Text).Trim()
      if ([string]::IsNullOrWhiteSpace($title) -or [string]::IsNullOrWhiteSpace($desc)) { continue }
      $line = [int](Parse-Number $range.Item($r, $colMap.LINE).Value2)
      if ($line -le 0) { continue }
      $sku = $null
      if ($colMap.SKU) {
        $tmpSku = ([string]$range.Item($r, $colMap.SKU).Text).Trim().ToUpperInvariant()
        if (-not [string]::IsNullOrWhiteSpace($tmpSku)) { $sku = $tmpSku }
      }
      $qty = 1
      if ($colMap.QTY) {
        $qty = [int](Parse-Number $range.Item($r, $colMap.QTY).Value2)
        if ($qty -le 0) { $qty = 1 }
      }
      $price = 0.0
      if ($colMap.PRICE) { $price = Parse-Number $range.Item($r, $colMap.PRICE).Value2 }
      $isSelect = $false
      if ($colMap.ISSELECT) {
        $rawSel = ([string]$range.Item($r, $colMap.ISSELECT).Text).Trim().ToLowerInvariant()
        $isSelect = ($rawSel -in @('1', 'true', 'yes', 'si', 'y', 'x'))
      } else {
        $isSelect = ($null -eq $sku)
      }
      $isFee = $false
      if ($colMap.FEE) {
        $rawFee = ([string]$range.Item($r, $colMap.FEE).Text).Trim().ToLowerInvariant()
        $isFee = ($rawFee -in @('1', 'true', 'yes', 'si', 'y', 'x', 'fee'))
      }

      $rowsOut.Add([pscustomobject]@{
        branch = $branch
        title = $title
        line = $line
        sku = $sku
        description = $desc
        qty = $qty
        price = $price
        is_select = $isSelect
        is_fee = $isFee
      })
    }

    return $rowsOut
  }
  finally {
    if ($wb -ne $null) { $wb.Close($false) | Out-Null }
    if ($excel -ne $null) { $excel.Quit() | Out-Null }
    if ($range -ne $null) { [System.Runtime.InteropServices.Marshal]::ReleaseComObject($range) | Out-Null }
    if ($ws -ne $null) { [System.Runtime.InteropServices.Marshal]::ReleaseComObject($ws) | Out-Null }
    if ($wb -ne $null) { [System.Runtime.InteropServices.Marshal]::ReleaseComObject($wb) | Out-Null }
    if ($excel -ne $null) { [System.Runtime.InteropServices.Marshal]::ReleaseComObject($excel) | Out-Null }
    [GC]::Collect(); [GC]::WaitForPendingFinalizers()
  }
}

function Convert-TemplateRowsToStructure {
  param([Parameter(Mandatory = $true)][object[]]$Rows)

  $groupByBranch = $Rows | Group-Object branch
  $byBranch = @{}
  foreach ($branchGroup in $groupByBranch) {
    $branch = $branchGroup.Name
    $titleGroups = $branchGroup.Group | Group-Object title
    $templates = New-Object System.Collections.Generic.List[object]
    foreach ($tg in $titleGroups) {
      $title = $tg.Name
      $items = @()
      $fees = @()
      $orderedRows = $tg.Group | Sort-Object line
      foreach ($row in $orderedRows) {
        if ($row.is_fee) {
          $feeSku = if ($row.sku) { $row.sku } else { "MISC_{0}_{1}" -f $branch, $row.line }
          $fees += @{
            sku = $feeSku
            description = $row.description
            qty = [int]$row.qty
            price = [double]$row.price
          }
          continue
        }
        $items += @{
          line = [int]$row.line
          sku = $row.sku
          description = $row.description
          qty = [int]$row.qty
          price = [double]$row.price
          is_select = [bool]$row.is_select
        }
      }
      $total = 0.0
      foreach ($it in $items) { $total += ([double]$it.qty * [double]$it.price) }
      foreach ($fee in $fees) { $total += ([double]$fee.qty * [double]$fee.price) }
      $templates.Add(@{
        title = $title
        items = $items
        fees = $fees
        total = [Math]::Round($total, 2)
      })
    }
    $byBranch[$branch] = $templates
  }
  return $byBranch
}

function Import-InspectionNotesFromExcel {
  param([string]$Path)
  if (-not (Test-Path $Path)) { throw "Inspection workbook not found: $Path" }

  $ext = [System.IO.Path]::GetExtension($Path).ToLowerInvariant()
  if ($ext -in @(".csv", ".xlsx")) {
    $rowsTab = if ($ext -eq ".csv") { @(Import-Csv -Path $Path) } else { @(Import-XlsxFirstSheetRows -Path $Path) }
    if ($rowsTab.Count -eq 0) { throw "Input file is empty: $Path" }
    $norm = Get-NormalizedPropertyMap -Row $rowsTab[0]
    $branchProp = Resolve-HeaderName -NormMap $norm -Candidates @('BRANCH', 'DEALERSHIP', 'CITY')
    $noteProp = Resolve-HeaderName -NormMap $norm -Candidates @('NOTE', 'NOTES', 'INSPECTION', 'INSPECTIONNOTE', 'INSPECTIONNOTES', 'CODE', 'CODES')
    if ($branchProp -and $noteProp) {
      $outCsv = @{}
      foreach ($row in $rowsTab) {
        $branch = ([string]$row.$branchProp).Trim().ToUpperInvariant()
        if ([string]::IsNullOrWhiteSpace($branch)) { continue }
        $note = ([string]$row.$noteProp).Trim()
        if ([string]::IsNullOrWhiteSpace($note)) { continue }
        $outCsv[$branch] = $note
      }
      return $outCsv
    }

    # Matrix format fallback: first column is concept/element, branch notes in branch columns.
    $firstProp = $rowsTab[0].PSObject.Properties | Select-Object -First 1
    $firstCol = if ($null -ne $firstProp) { [string]$firstProp.Name } else { "" }
    if ([string]::IsNullOrWhiteSpace($firstCol)) {
      throw "Inspection input requires BRANCH+NOTE columns or matrix format with first concept column."
    }
    $branchCols = New-Object System.Collections.Generic.List[object]
    $firstRow = $rowsTab[0]
    foreach ($p in $firstRow.PSObject.Properties) {
      if ($p.Name -eq $firstCol) { continue }
      $code = Resolve-BranchCodeFromText -Text ([string]$p.Value)
      if (-not $code) { $code = Resolve-BranchCodeFromText -Text ([string]$p.Name) }
      if ($code) {
        $branchCols.Add([pscustomobject]@{ name = $p.Name; code = $code })
      }
    }
    if ($branchCols.Count -eq 0) {
      throw "Inspection input requires BRANCH+NOTE columns or recognizable branch columns in matrix format."
    }

    $acc = @{}
    foreach ($bc in $branchCols) { $acc[$bc.code] = New-Object System.Collections.Generic.List[string] }
    foreach ($row in $rowsTab) {
      $label = ([string]$row.$firstCol).Trim()
      if ([string]::IsNullOrWhiteSpace($label)) { continue }
      foreach ($bc in $branchCols) {
        $v = ([string]$row.($bc.name)).Trim()
        if ([string]::IsNullOrWhiteSpace($v)) { continue }
        $acc[$bc.code].Add(("{0}: {1}" -f $label, $v))
      }
    }

    $out = @{}
    foreach ($k in $acc.Keys) {
      if ($acc[$k].Count -gt 0) {
        $out[$k] = ($acc[$k] -join " | ")
      }
    }
    return $out
  }

  $excel = $null
  $wb = $null
  $ws = $null
  $range = $null
  try {
    try {
      $excel = New-Object -ComObject Excel.Application
    } catch {
      throw "Excel COM is not available. Open this in a normal Windows user session with Microsoft Excel installed. Original error: $($_.Exception.Message)"
    }
    $excel.Visible = $false
    $excel.DisplayAlerts = $false
    $wb = $excel.Workbooks.Open($Path, 0, $true)
    $ws = $wb.Worksheets.Item(1)
    $range = $ws.UsedRange
    $rows = [int]$range.Rows.Count
    $cols = [int]$range.Columns.Count
    if ($rows -lt 2 -or $cols -lt 2) { throw "Inspection workbook seems empty or missing columns." }

    $headerRow = -1
    $branchCol = -1
    $noteCol = -1
    $maxHeaderScan = [Math]::Min(30, $rows)
    for ($r = 1; $r -le $maxHeaderScan; $r++) {
      $tmpBranch = -1
      $tmpNote = -1
      for ($c = 1; $c -le $cols; $c++) {
        $h = Normalize-Header ([string]$range.Item($r, $c).Text)
        if ($h -in @('BRANCH', 'DEALERSHIP', 'CITY')) { $tmpBranch = $c; continue }
        if ($h -in @('NOTE', 'NOTES', 'INSPECTION', 'INSPECTIONNOTE', 'INSPECTIONNOTES', 'CODE', 'CODES')) { $tmpNote = $c; continue }
      }
      if ($tmpBranch -gt 0 -and $tmpNote -gt 0) {
        $headerRow = $r
        $branchCol = $tmpBranch
        $noteCol = $tmpNote
        break
      }
    }
    if ($headerRow -lt 0) {
      throw "Could not detect inspection headers (BRANCH and NOTE/INSPECTION required)."
    }

    $out = @{}
    for ($r = $headerRow + 1; $r -le $rows; $r++) {
      $branch = ([string]$range.Item($r, $branchCol).Text).Trim().ToUpperInvariant()
      if ([string]::IsNullOrWhiteSpace($branch)) { continue }
      $note = ([string]$range.Item($r, $noteCol).Text).Trim()
      if ([string]::IsNullOrWhiteSpace($note)) { continue }
      $out[$branch] = $note
    }
    return $out
  }
  finally {
    if ($wb -ne $null) { $wb.Close($false) | Out-Null }
    if ($excel -ne $null) { $excel.Quit() | Out-Null }
    if ($range -ne $null) { [System.Runtime.InteropServices.Marshal]::ReleaseComObject($range) | Out-Null }
    if ($ws -ne $null) { [System.Runtime.InteropServices.Marshal]::ReleaseComObject($ws) | Out-Null }
    if ($wb -ne $null) { [System.Runtime.InteropServices.Marshal]::ReleaseComObject($wb) | Out-Null }
    if ($excel -ne $null) { [System.Runtime.InteropServices.Marshal]::ReleaseComObject($excel) | Out-Null }
    [GC]::Collect(); [GC]::WaitForPendingFinalizers()
  }
}
