@echo off
setlocal
set ROOT=%~dp0
powershell -NoProfile -ExecutionPolicy Bypass -File "%ROOT%server\Backup-AppSnapshot.ps1" >nul 2>&1
exit /b 0

