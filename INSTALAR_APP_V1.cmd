@echo off
setlocal
set SRC=%~dp0
if "%SRC:~-1%"=="\" set SRC=%SRC:~0,-1%
set DEST=%USERPROFILE%\Documents\MIAMI_TRAILER_QUOTE

echo ==========================================
echo   INSTALADOR - Miami Trailer Quote
echo ==========================================
echo.
echo Carpeta origen: %SRC%
echo Carpeta destino: %DEST%
echo.

if not exist "%DEST%" (
  mkdir "%DEST%"
)

robocopy "%SRC%" "%DEST%" /E /R:1 /W:1 /NFL /NDL /NP >nul
if errorlevel 8 (
  echo Error al copiar archivos. Intenta nuevamente.
  pause
  exit /b 1
)

echo Creando acceso directo en escritorio...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ws=New-Object -ComObject WScript.Shell; ^
   $lnk=$ws.CreateShortcut([IO.Path]::Combine([Environment]::GetFolderPath('Desktop'),'Miami Trailer Quote.lnk')); ^
   $lnk.TargetPath=[IO.Path]::Combine('%DEST%','START_APP_V1.cmd'); ^
   $lnk.WorkingDirectory='%DEST%'; ^
   $lnk.IconLocation='%SystemRoot%\System32\shell32.dll,220'; ^
   $lnk.Save()"

echo.
echo Instalacion completada.
echo.
echo Para abrir la app:
echo 1) Usa el acceso directo del escritorio
echo 2) O abre: %DEST%\START_APP_V1.cmd
echo.
pause
exit /b 0


