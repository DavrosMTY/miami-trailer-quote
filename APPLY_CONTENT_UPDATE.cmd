@echo off
setlocal
set ROOT=%~dp0
echo Applying content update from "updates\incoming"...
powershell -NoProfile -ExecutionPolicy Bypass -File "%ROOT%server\Apply-ContentUpdate.ps1"
echo Done.
endlocal
