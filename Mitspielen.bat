@echo off
chcp 65001 >nul
title Age of Lands - Mitspiel-Server
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Node.js fehlt. Bitte von https://nodejs.org installieren und diese Datei neu starten.
  goto ende
)

if not exist "node_modules\vite" (
  echo   Einmalige Einrichtung, das dauert einen Moment ...
  call npm install
  if errorlevel 1 goto fehler
)

where cloudflared >nul 2>nul
if not errorlevel 1 goto bauen
if exist "%ProgramFiles(x86)%\cloudflared\cloudflared.exe" goto bauen
if exist "%ProgramFiles%\cloudflared\cloudflared.exe" goto bauen
echo.
echo   Fuer den Link wird das kostenlose Programm "cloudflared" von Cloudflare gebraucht.
choice /c JN /m "  Jetzt installieren"
if errorlevel 2 goto bauen
winget install --id Cloudflare.cloudflared -e

:bauen
echo.
echo   Das Spiel wird vorbereitet ...
call npm run build --silent -- --logLevel warn
if errorlevel 1 goto fehler
node server\mitspielen.mjs %*
goto ende

:fehler
echo.
echo   Das hat nicht geklappt. Die Meldung darueber nennt den Grund.

:ende
echo.
pause
