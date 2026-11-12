@echo off
:: ==============================================================
:: OUVERTURE DU PORT 3000 DANS LE PARE-FEU WINDOWS (SERVEUR BACKEND)
:: Auto-élévation des privilèges Administrateur (UAC)
:: ==============================================================

>nul 2>&1 "%SYSTEMROOT%\system32\cacls.exe" "%SYSTEMROOT%\system32\config\system"
if '%errorlevel%' NEQ '0' (
    echo Demande des droits d'administrateur en cours...
    goto UACPrompt
) else ( goto gotAdmin )

:UACPrompt
    echo Set UAC = CreateObject^("Shell.Application"^) > "%temp%\getadmin.vbs"
    echo UAC.ShellExecute "%~s0", "", "", "runas", 1 >> "%temp%\getadmin.vbs"
    "%temp%\getadmin.vbs"
    exit /B

:gotAdmin
    if exist "%temp%\getadmin.vbs" ( del "%temp%\getadmin.vbs" )
    pushd "%CD%"
    CD /D "%~dp0"

echo ========================================================
echo   CONFIGURATION DU PARE-FEU WINDOWS - SERVEUR BACKEND
echo ========================================================
echo.

echo [1/3] Passage de tous les profils reseau en mode "Prive"...
powershell -NoProfile -Command "Get-NetConnectionProfile | Set-NetConnectionProfile -NetworkCategory Private"

echo [2/3] Suppression d'anciennes regles sur le port 3000...
netsh advfirewall firewall delete rule name="RentACar Backend Server (Port 3000)" >nul 2>&1

echo [3/3] Creation de la regle entrante pour le Port 3000 (TCP)...
netsh advfirewall firewall add rule name="RentACar Backend Server (Port 3000)" dir=in action=allow protocol=TCP localport=3000 profile=any

echo.
echo ========================================================
echo  SUCCES : Le Port 3000 est ouvert aux autres PC du reseau !
echo ========================================================
echo.
pause

