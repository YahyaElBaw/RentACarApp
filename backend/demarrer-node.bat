@echo off
setlocal enabledelayedexpansion
title Démarrage Backend Rent A Car (Mode Direct Node.js)

echo ========================================================
echo   DJERBA RENT A CAR - LANCEMENT DU BACKEND (NODE.JS)
echo ========================================================
echo.

cd /d "%~dp0"

:: Vérifier si Node.js est installé
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERREUR] Node.js n'est pas installe sur ce PC.
    echo Veuillez installer Node.js depuis https://nodejs.org/
    pause
    exit /b 1
)

:: Vérifier si le fichier .env existe
if not exist ".env" (
    if exist ".env.example" (
        echo [INFO] Creation du fichier .env depuis .env.example...
        copy ".env.example" ".env" >nul
    )
)

:: Vérifier si le dossier dist existe
if not exist "dist\main.js" (
    echo [INFO] Compilation TypeScript en cours...
    call npm run build
)

:: Détecter l'adresse IP locale
set "IP_LOCALE=127.0.0.1"
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /i "IPv4" ^| findstr /v "127.0.0.1"') do (
    if "!IP_LOCALE!"=="127.0.0.1" (
        set "IP_LOCALE=%%a"
        set "IP_LOCALE=!IP_LOCALE: =!"
    )
)

echo.
echo ========================================================
echo  Lancement du serveur sur le port 3000...
echo  Adresse LAN : http://!IP_LOCALE!:3000
echo ========================================================
echo.

:: Lancer Node.js dans une fenêtre séparée dédiée
start "RentACar Backend Server (Port 3000)" node dist/main.js

echo Le serveur tourne dans une fenetre separee.
echo Pour l'arreter, fermez sa fenetre ou lancez 'arreter-node.bat'.
echo.
timeout /t 3 >nul

