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

:: Detect Docker container status
set "STATUS=ARRETE"
where docker >nul 2>nul
if %errorlevel% equ 0 (
    docker ps --filter "name=rentacar_backend" --format "{{.Status}}" 2>nul | findstr /i "Up" >nul
    if !errorlevel! equ 0 (
        set "STATUS=ACTIF (En cours d'execution)"
    )
)

:: Detect local IP
set "LOCAL_IP=Non detectee"
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /i "IPv4" ^| findstr /v "127.0.0.1"') do (
    if "!LOCAL_IP!"=="Non detectee" (
        set "LOCAL_IP=%%a"
        set "LOCAL_IP=!LOCAL_IP: =!"
    )
)

echo  [ETAT DU SERVEUR] : !STATUS!
echo  [ADRESSE LOCALE]  : http://!LOCAL_IP!:3000
echo ================================================================
echo.
echo   [1] Demarrer le Serveur (Start)
echo   [2] Arreter le Serveur (Stop)
echo   [3] Redemarrer le Serveur (Restart)
echo   [4] Voir les Logs en direct (Live Logs)
echo   [5] Verifier la Sante du Serveur (Ping API)
echo   [6] Ouvrir le Pare-feu Windows (Port 3000)
echo   [0] Quitter
echo.
echo ================================================================
set /p "CHOIX=Entrez votre choix [0-6] : "

if "%CHOIX%"=="1" goto START_SERVER
if "%CHOIX%"=="2" goto STOP_SERVER
if "%CHOIX%"=="3" goto RESTART_SERVER
if "%CHOIX%"=="4" goto VIEW_LOGS
if "%CHOIX%"=="5" goto CHECK_HEALTH
if "%CHOIX%"=="6" goto FIREWALL
if "%CHOIX%"=="0" exit /b 0

echo Choix invalide.
timeout /t 2 >nul
goto MENU

:START_SERVER
cls
echo Démarrage du serveur en cours...
call "%~dp0demarrer.bat"
goto MENU

:STOP_SERVER
cls
echo Arrêt du serveur en cours...
docker compose down
echo.
echo Serveur arrêté.
pause
goto MENU

:RESTART_SERVER
cls
echo Redémarrage du serveur...
docker compose restart
echo.
echo Serveur redémarré avec succès.
pause
goto MENU

:VIEW_LOGS
cls
echo Affichage des logs en temps réel (Appuyez sur Ctrl+C pour quitter les logs)...
docker compose logs -f --tail=100 backend
goto MENU

:CHECK_HEALTH
cls
echo Test de réponse de l'API locale...
powershell -NoProfile -Command "try { $r = Invoke-RestMethod -Uri 'http://localhost:3000/ping' -TimeoutSec 3; Write-Host 'REPONSE DU SERVEUR :' -ForegroundColor Green; $r | Format-List } catch { Write-Host 'LE SERVEUR NE REPOND PAS ENCORE SUR LE PORT 3000.' -ForegroundColor Red; $_.Exception.Message }"
echo.
pause
goto MENU

:FIREWALL
cls
call "%~dp0OUVRIR_PARE_FEU.bat"
goto MENU
