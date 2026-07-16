@echo off
setlocal
set ROOT=%~dp0
powershell -NoProfile -ExecutionPolicy Bypass -File "%ROOT%server\Phase3-ApplyImport.ps1" %*
echo.
pause
