@echo off
setlocal
set ROOT=%~dp0
if /I "%~1"=="server" (
  echo Starting MIAMI TRAILER QUOTE in server mode...
  powershell -NoProfile -ExecutionPolicy Bypass -File "%ROOT%server\QuoteBuilderServer.ps1" -Port 8090
) else (
  echo Starting MIAMI TRAILER QUOTE in file mode...
  start "" "%ROOT%www\index.html"
)
endlocal

