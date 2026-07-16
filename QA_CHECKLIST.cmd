@echo off
setlocal
set ROOT=%~dp0
powershell -NoProfile -ExecutionPolicy Bypass -File "%ROOT%server\QA-Checklist.ps1" %*
echo.
pause
