@echo off
setlocal
set TASK=MIAMI_TRAILER_QUOTE_DAILY_BACKUP
echo Eliminando tarea diaria de backup...
schtasks /Delete /F /TN "%TASK%" >nul
if errorlevel 1 (
  echo No se encontro la tarea o no se pudo eliminar.
  pause
  exit /b 1
)
echo Tarea eliminada: %TASK%
echo.
pause
exit /b 0


