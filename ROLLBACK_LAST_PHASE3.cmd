@echo off
setlocal
set ROOT=%~dp0
powershell -NoProfile -ExecutionPolicy Bypass -File "%ROOT%server\Rollback-LastPhase3.ps1" %*
echo.
pause
