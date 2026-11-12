@echo off
title Arrêt Backend Rent A Car (Docker)
cd /d "%~dp0"

echo Arrêt du conteneur Backend en cours...
docker compose down

echo.
echo Le serveur Backend est arrêté.
pause

