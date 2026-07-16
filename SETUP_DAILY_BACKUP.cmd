@echo off
setlocal
set ROOT=%~dp0
set TASK=MIAMI_TRAILER_QUOTE_DAILY_BACKUP
if "%ROOT:~-1%"=="\" set ROOT=%ROOT:~0,-1%
set RUNNER=%ROOT%\RUN_DAILY_BACKUP_SILENT.cmd

echo Configurando tarea diaria de backup...
schtasks /Create /F /SC DAILY /ST 08:00 /TN "%TASK%" /TR "\"%RUNNER%\"" >nul
if errorlevel 1 (
  echo No se pudo crear la tarea programada.
  pause
  exit /b 1
)
echo Tarea creada: %TASK% (08:00 diario)
schtasks /Query /TN "%TASK%" >nul 2>&1
if errorlevel 1 (
  echo Advertencia: no se pudo confirmar la tarea con /Query.
)
echo.
pause
exit /b 0

