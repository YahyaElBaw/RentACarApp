@echo off
title Compilation - DJERBA RENT A CAR Serveur Manager
cd /d "%~dp0"

echo ========================================================
echo   COMPILATION DU SERVEUR MANAGER (C# .NET)
echo ========================================================
echo.

:: Fermer d'eventuels processus en cours pour liberer les fichiers
taskkill /f /im ServerManager.exe >nul 2>&1
taskkill /f /im "DJERBA RENT A CAR - Serveur Manager.exe" >nul 2>&1
timeout /t 1 >nul

echo [1/2] Publication du projet en executable autonome...
dotnet publish ServerManager.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -p:EnableCompressionInSingleFile=true -o "publish"

if %errorlevel% neq 0 (
    echo.
    echo [ERREUR] Echec de la compilation.
    pause
    exit /b %errorlevel%
)

echo.
echo [2/2] Deploiement des executables...
copy /y "publish\ServerManager.exe" "..\..\DJERBA RENT A CAR - Serveur Manager.exe" >nul
copy /y "publish\ServerManager.exe" "..\..\backend\DJERBA RENT A CAR - Serveur Manager.exe" >nul

echo.
echo ========================================================
echo   SUCCES !
echo   Executable genere avec son icone :
echo   - Racine  : DJERBA RENT A CAR - Serveur Manager.exe
echo   - Backend : backend\DJERBA RENT A CAR - Serveur Manager.exe
echo ========================================================
echo.
pause
