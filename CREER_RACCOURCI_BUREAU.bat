@echo off
title Création du Raccourci Bureau - DJERBA RENT A CAR
cd /d "%~dp0"

echo Creation du raccourci sur votre Bureau Windows...
powershell -NoProfile -Command "$wsh = New-Object -ComObject WScript.Shell; $desktop = [Environment]::GetFolderPath('Desktop'); $shortcut = $wsh.CreateShortcut(\"$desktop\DJERBA RENT A CAR - Serveur Manager.lnk\"); $target = (Resolve-Path 'DJERBA RENT A CAR - Serveur Manager.exe').Path; $shortcut.TargetPath = $target; $shortcut.WorkingDirectory = (Split-Path $target); $shortcut.Description = 'Gestionnaire du Serveur DJERBA RENT A CAR'; $shortcut.IconLocation = \"$target,0\"; $shortcut.Save(); Write-Host '✓ Raccourci cree avec succes sur le Bureau avec son icone !' -ForegroundColor Green"

echo.
pause

