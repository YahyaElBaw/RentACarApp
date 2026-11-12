@echo off
title Compilation ServerManager
cd /d "%~dp0"
echo Compilation de DJERBA RENT A CAR - Serveur Manager en cours...
dotnet publish -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -p:EnableCompressionInSingleFile=true -o "../../"
echo.
echo Fini ! Fichier genere a la racine : DJERBA RENT A CAR - Serveur Manager.exe
pause
