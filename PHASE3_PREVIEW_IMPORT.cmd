@echo off
setlocal
set ROOT=%~dp0
powershell -NoProfile -ExecutionPolicy Bypass -File "%ROOT%server\Phase3-PreviewImport.ps1" %*
echo.
pause
