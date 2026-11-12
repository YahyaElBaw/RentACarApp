@echo off
setlocal enabledelayedexpansion
title Démarrage Backend Rent A Car (Docker)

echo ========================================================
echo   DJERBA RENT A CAR - LANCEMENT DU SERVEUR BACKEND DOCKER
echo ========================================================
echo.

cd /d "%~dp0"

:: Vérifier si Docker est installé et en cours d'exécution
where docker >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERREUR] Docker n'est pas installe ou pas accessible dans le PATH.
    echo Veuillez installer Docker Desktop depuis https://www.docker.com/products/docker-desktop/
    echo.
    pause
    exit /b 1
)

docker info >nul 2>nul
if %errorlevel% neq 0 (
    echo [ATTENTION] Docker Desktop est installe mais n'est pas encore demarre.
    echo Veuillez lancer Docker Desktop et attendre que son icone devienne verte.
    echo.
    pause
    exit /b 1
)

:: Vérifier si le fichier .env existe
if not exist ".env" (
    if exist ".env.example" (
        echo [INFO] Creation du fichier .env a partir de .env.example...
        copy ".env.example" ".env" >nul
    ) else (
        echo [ATTENTION] Fichier .env manquant.
    )
)

echo [1/2] Lancement du conteneur Backend avec Docker Compose...
docker compose up -d --build

if %errorlevel% neq 0 (
    echo.
    echo [ERREUR] Impossible de lancer le conteneur Docker.
    pause
    exit /b %errorlevel%
)

echo.
echo [2/2] Verification des adresses IP locales...
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /i "IPv4" ^| findstr /v "127.0.0.1"') do (
    set "IP=%%a"
    set "IP=!IP: =!"
    echo   - Adresse detectee : http://!IP!:3000
)

echo.
echo ========================================================
echo  SUCCES : Le Backend tourne en arriere-plan (Port 3000)
echo  
echo  Pour connecter vos applications (PC client / Tablettes) :
echo   1. Ouvrez l'application Rent A Car
echo   2. Cliquez sur l'icone Serveur (en haut a droite du Login)
echo   3. Choisissez "Reseau Local (LAN)" et saisissez l'IP ci-dessus
echo   4. Cliquez sur "Tester la connexion" puis "Enregistrer"
echo.
echo  Commandes utiles :
echo   - Voir les logs en direct : lancez 'logs.bat'
echo   - Arreter le serveur      : lancez 'arreter.bat'
echo ========================================================
echo.
pause

