param(
  [int]$Port = 8090,
  [switch]$NoBrowser
)

$ErrorActionPreference = "Stop"

function Send-Json {
  param(
    [Parameter(Mandatory = $true)] $Context,
    [Parameter(Mandatory = $true)] $Object,
    [int]$StatusCode = 200
  )
  $json = $Object | ConvertTo-Json -Depth 50
  $bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
  $resp = $Context.Response
  $resp.StatusCode = $StatusCode
  $resp.ContentType = "application/json; charset=utf-8"
  $resp.ContentEncoding = [System.Text.Encoding]::UTF8
  $resp.ContentLength64 = $bytes.Length
  $resp.OutputStream.Write($bytes, 0, $bytes.Length)
  $resp.OutputStream.Close()
}

function Send-Text {
  param(
    [Parameter(Mandatory = $true)] $Context,
    [Parameter(Mandatory = $true)] [string]$Text,
    [int]$StatusCode = 200
  )
  $bytes = [System.Text.Encoding]::UTF8.GetBytes($Text)
  $resp = $Context.Response
  $resp.StatusCode = $StatusCode
  $resp.ContentType = "text/plain; charset=utf-8"
  $resp.ContentEncoding = [System.Text.Encoding]::UTF8
  $resp.ContentLength64 = $bytes.Length
  $resp.OutputStream.Write($bytes, 0, $bytes.Length)
  $resp.OutputStream.Close()
}

function Read-JsonBody {
  param([Parameter(Mandatory = $true)] $Request)
  $reader = New-Object System.IO.StreamReader($Request.InputStream, $Request.ContentEncoding)
  try {
    $raw = $reader.ReadToEnd()
    if ([string]::IsNullOrWhiteSpace($raw)) { return $null }
    return $raw | ConvertFrom-Json -Depth 50
  } finally {
    $reader.Close()
  }
}

function Get-ContentType {
  param([string]$Path)
  $ext = [System.IO.Path]::GetExtension($Path).ToLowerInvariant()
  switch ($ext) {
    ".html" { return "text/html; charset=utf-8" }
    ".htm" { return "text/html; charset=utf-8" }
    ".js" { return "application/javascript; charset=utf-8" }
    ".css" { return "text/css; charset=utf-8" }
    ".json" { return "application/json; charset=utf-8" }
    ".jpg" { return "image/jpeg" }
    ".jpeg" { return "image/jpeg" }
    ".png" { return "image/png" }
    ".svg" { return "image/svg+xml" }
    ".ico" { return "image/x-icon" }
    ".txt" { return "text/plain; charset=utf-8" }
    default { return "application/octet-stream" }
  }
}

$serverRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$appRoot = Split-Path -Parent $serverRoot
$wwwRoot = Join-Path $appRoot "www"
$dataRoot = Join-Path $appRoot "data"
$quotesPath = Join-Path $dataRoot "quotes.json"
$settingsPath = Join-Path $dataRoot "settings.json"
$pidPath = Join-Path $dataRoot "server.pid"

if (-not (Test-Path $wwwRoot)) { throw "Missing folder: $wwwRoot" }
if (-not (Test-Path $dataRoot)) { New-Item -ItemType Directory -Path $dataRoot | Out-Null }
if (-not (Test-Path $quotesPath)) { Set-Content -Path $quotesPath -Value "[]" -Encoding UTF8 }
if (-not (Test-Path $settingsPath)) { Set-Content -Path $settingsPath -Value '{"version":"1.1.0","lastUpdated":""}' -Encoding UTF8 }

$listener = New-Object System.Net.HttpListener
$prefix = "http://localhost:$Port/"
$listener.Prefixes.Add($prefix)

try {
  $listener.Start()
  Set-Content -Path $pidPath -Value $PID -Encoding ASCII
  Write-Host "MIAMI TRAILER QUOTE running on $prefix"
  Write-Host "Press Ctrl+C to stop."

  if (-not $NoBrowser) {
    Start-Process $prefix | Out-Null
  }

  while ($listener.IsListening) {
    try {
      $ctx = $listener.GetContext()
    } catch {
      break
    }

    $req = $ctx.Request
    $res = $ctx.Response
    $path = [System.Uri]::UnescapeDataString($req.Url.AbsolutePath)
    $method = $req.HttpMethod.ToUpperInvariant()

    try {
      if ($path.StartsWith("/api/")) {
        if ($path -eq "/api/health" -and $method -eq "GET") {
          Send-Json -Context $ctx -Object @{
            ok = $true
            app = "MIAMI TRAILER QUOTE"
            version = "1.1.0"
            timestamp = (Get-Date).ToString("s")
          }
          continue
        }

        if ($path -eq "/api/quotes" -and $method -eq "GET") {
          $raw = Get-Content -Path $quotesPath -Raw
          $arr = @()
          if (-not [string]::IsNullOrWhiteSpace($raw)) {
            $arr = $raw | ConvertFrom-Json -Depth 50
          }
          if ($null -eq $arr) { $arr = @() }
          Send-Json -Context $ctx -Object $arr
          continue
        }

        if ($path -eq "/api/quotes" -and $method -eq "POST") {
          $payload = Read-JsonBody -Request $req
          $raw = Get-Content -Path $quotesPath -Raw
          $arr = @()
          if (-not [string]::IsNullOrWhiteSpace($raw)) {
            $arr = $raw | ConvertFrom-Json -Depth 50
          }
          if ($null -eq $arr) { $arr = @() }
          if ($arr -isnot [System.Collections.IList]) { $arr = @($arr) }

          $entry = [ordered]@{
            id = [guid]::NewGuid().ToString()
            createdAt = (Get-Date).ToString("s")
            payload = $payload
          }
          $arr = @($arr) + @($entry)
          ($arr | ConvertTo-Json -Depth 50) | Set-Content -Path $quotesPath -Encoding UTF8
          Send-Json -Context $ctx -Object @{ ok = $true; id = $entry.id } -StatusCode 201
          continue
        }

        if ($path -eq "/api/settings" -and $method -eq "GET") {
          $raw = Get-Content -Path $settingsPath -Raw
          $obj = @{}
          if (-not [string]::IsNullOrWhiteSpace($raw)) {
            $obj = $raw | ConvertFrom-Json -Depth 50
          }
          Send-Json -Context $ctx -Object $obj
          continue
        }

        if ($path -eq "/api/settings" -and $method -eq "POST") {
          $payload = Read-JsonBody -Request $req
          ($payload | ConvertTo-Json -Depth 50) | Set-Content -Path $settingsPath -Encoding UTF8
          Send-Json -Context $ctx -Object @{ ok = $true }
          continue
        }

        Send-Json -Context $ctx -Object @{ ok = $false; error = "Endpoint not found" } -StatusCode 404
        continue
      }

      # Static files
      if ($path -eq "/") { $path = "/index.html" }
      $safe = $path.TrimStart("/").Replace("/", "\")
      if ($safe.Contains("..")) {
        Send-Text -Context $ctx -Text "Forbidden" -StatusCode 403
        continue
      }
      $fullPath = Join-Path $wwwRoot $safe
      if (Test-Path $fullPath -PathType Container) {
        $fullPath = Join-Path $fullPath "index.html"
      }
      if (-not (Test-Path $fullPath -PathType Leaf)) {
        Send-Text -Context $ctx -Text "Not Found" -StatusCode 404
        continue
      }

      $bytes = [System.IO.File]::ReadAllBytes($fullPath)
      $res.StatusCode = 200
      $res.ContentType = Get-ContentType -Path $fullPath
      $res.ContentLength64 = $bytes.Length
      $res.OutputStream.Write($bytes, 0, $bytes.Length)
      $res.OutputStream.Close()
    } catch {
      try {
        Send-Json -Context $ctx -Object @{ ok = $false; error = $_.Exception.Message } -StatusCode 500
      } catch {
        # Ignore secondary write failures
      }
    }
  }
}
finally {
  if ($listener -and $listener.IsListening) { $listener.Stop() }
  if (Test-Path $pidPath) { Remove-Item -Path $pidPath -Force -ErrorAction SilentlyContinue }
}

