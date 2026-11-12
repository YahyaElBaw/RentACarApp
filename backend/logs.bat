@echo off
title Logs Backend Rent A Car (Docker)
cd /d "%~dp0"

echo Affichage des logs en temps réel (Ctrl+C pour quitter)...
docker compose logs -f --tail=100 backend

