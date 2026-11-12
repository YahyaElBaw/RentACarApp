@echo off
title Arrêt Backend Node.js
cd /d "%~dp0"

echo Recherche et arret du processus ecoutant sur le port 3000...
powershell -NoProfile -Command "$conn = Get-NetTCPConnection -LocalPort 3000 -ErrorAction SilentlyContinue; if ($conn) { $proc = Get-Process -Id $conn.OwningProcess -ErrorAction SilentlyContinue; if ($proc) { Stop-Process -Id $proc.Id -Force; Write-Host 'Serveur Node.js (PID ' $proc.Id ') arrete avec succes.' -ForegroundColor Green } } else { Write-Host 'Aucun serveur n est actuellement actif sur le port 3000.' -ForegroundColor Yellow }"

echo.
timeout /t 2 >nul

