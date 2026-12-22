@echo off
title Aria - Table de jeu (serveur)
cd /d "%~dp0"
if not exist node_modules (
  echo Installation des dependances, une seule fois...
  call npm install
)
rem Reconstruit toujours : la page affichee correspond a la branche en cours (public ou main)
echo Construction de l'application...
call npm run build >nul 2>nul
if errorlevel 1 (
  echo   La construction a echoue. Lance "npm run build" pour voir l'erreur.
  pause
  exit /b 1
)
echo.
echo   Aria - Table de jeu
echo   -------------------
echo   1. Partie a la maison (joueurs sur le meme Wi-Fi)
echo   2. Partie par Internet (joueurs a distance)
echo.
choice /c 12 /n /m "  Ton choix (1 ou 2) : "
if errorlevel 2 goto internet
node server.cjs
goto fin

:internet
set "PATH=%PATH%;%ProgramFiles(x86)%\cloudflared;%ProgramFiles%\cloudflared"
where cloudflared >nul 2>nul
if errorlevel 1 (
  echo   L'outil cloudflared n'est pas installe : installation, une seule fois...
  winget install --id Cloudflare.cloudflared -e --accept-source-agreements --accept-package-agreements
)
node server.cjs --internet

:fin
pause
