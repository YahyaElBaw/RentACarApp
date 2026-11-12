@echo off
setlocal enabledelayedexpansion
title Console Serveur - DJERBA RENT A CAR

:MENU
cls
cd /d "%~dp0"

echo ================================================================
echo        DJERBA RENT A CAR - PANNEAU DE CONTROLE DU SERVEUR
echo ================================================================
echo.

:: Detect Docker availability and status
set "HAS_DOCKER=NON"
set "DOCKER_STATUS=NON INSTALLE"
where docker >nul 2>nul
if %errorlevel% equ 0 (
    set "HAS_DOCKER=OUI"
    set "DOCKER_STATUS=ARRETE"
    docker ps --filter "name=rentacar_backend" --format "{{.Status}}" 2>nul | findstr /i "Up" >nul
    if !errorlevel! equ 0 (
        set "DOCKER_STATUS=ACTIF (Conteneur en cours)"
    )
)

:: Detect Port 3000 (Node.js or Docker)
set "PORT_STATUS=INACTIF (Port 3000 libre)"
powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 3000 -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }"
if %errorlevel% equ 0 (
    set "PORT_STATUS=ACTIF (Serveur en ligne sur Port 3000)"
)

:: Detect local IP
set "LOCAL_IP=Non detectee"
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /i "IPv4" ^| findstr /v "127.0.0.1"') do (
    if "!LOCAL_IP!"=="Non detectee" (
        set "LOCAL_IP=%%a"
        set "LOCAL_IP=!LOCAL_IP: =!"
    )
)

echo  [STATUT PORT 3000] : !PORT_STATUS!
echo  [STATUT DOCKER]    : !DOCKER_STATUS!
echo  [ADRESSE LAN]      : http://!LOCAL_IP!:3000
echo ================================================================
echo.
echo   --- MODE DIRECT (SANS DOCKER - Recommande sur ce PC) ---
echo   [1] Demarrer le Serveur avec Node.js (Immediat)
echo   [2] Arreter le Serveur Node.js
echo.
echo   --- MODE DOCKER (Pour serveur dedie / autre PC) ---
echo   [3] Demarrer avec Docker Compose
echo   [4] Arreter le conteneur Docker
echo   [5] Voir les Logs Docker en direct
echo.
echo   --- OUTILS & DIAGNOSTIC ---
echo   [6] Verifier la Sante du Serveur (Test Ping HTTP)
echo   [7] Ouvrir le Pare-feu Windows (Port 3000)
echo   [0] Quitter
echo.
echo ================================================================
set /p "CHOIX=Entrez votre choix [0-7] : "

if "%CHOIX%"=="1" goto START_NODE
if "%CHOIX%"=="2" goto STOP_NODE
if "%CHOIX%"=="3" goto START_DOCKER
if "%CHOIX%"=="4" goto STOP_DOCKER
if "%CHOIX%"=="5" goto VIEW_DOCKER_LOGS
if "%CHOIX%"=="6" goto CHECK_HEALTH
if "%CHOIX%"=="7" goto FIREWALL
if "%CHOIX%"=="0" exit /b 0

echo Choix invalide.
timeout /t 2 >nul
goto MENU

:START_NODE
cls
call "%~dp0demarrer-node.bat"
goto MENU

:STOP_NODE
cls
call "%~dp0arreter-node.bat"
goto MENU

:START_DOCKER
cls
if "!HAS_DOCKER!"=="NON" (
    echo ========================================================
    echo  [INFORMATION DOCKER]
    echo  Docker Desktop n'est pas installe sur cet ordinateur.
    echo.
    echo  - Si vous etes sur le NOUVEAU PC SERVEUR :
    echo    Installez Docker Desktop depuis https://www.docker.com/
    echo.
    echo  - Si vous voulez lancer le serveur MAINTENANT sur ce PC :
    echo    Utilisez l'option [1] (Demarrage direct Node.js).
    echo ========================================================
    echo.
    pause
    goto MENU
)
call "%~dp0demarrer.bat"
goto MENU

:STOP_DOCKER
cls
if "!HAS_DOCKER!"=="NON" (
    echo Docker n'est pas installe.
    pause
    goto MENU
)
docker compose down
echo Conteneur arrete.
pause
goto MENU

:VIEW_DOCKER_LOGS
cls
if "!HAS_DOCKER!"=="NON" (
    echo Docker n'est pas installe.
    pause
    goto MENU
)
echo Affichage des logs Docker (Ctrl+C pour quitter)...
docker compose logs -f --tail=100 backend
goto MENU

:CHECK_HEALTH
cls
echo Test de reponse sur http://localhost:3000/ping...
echo.
powershell -NoProfile -Command "try { $r = Invoke-RestMethod -Uri 'http://localhost:3000/ping' -TimeoutSec 3; Write-Host 'SUCCES - LE SERVEUR REPOND BIEN :' -ForegroundColor Green; $r | Format-List } catch { Write-Host 'ECHEC - LE SERVEUR NE REPOND PAS SUR LE PORT 3000.' -ForegroundColor Red; $_.Exception.Message }"
echo.
pause
goto MENU

:FIREWALL
cls
call "%~dp0OUVRIR_PARE_FEU.bat"
goto MENU
