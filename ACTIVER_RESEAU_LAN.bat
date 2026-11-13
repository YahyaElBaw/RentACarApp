@echo off
chcp 65001 >nul
title Configuration du Reseau Local (LAN) - RentCar App
echo ========================================================
echo    CONFIGURATION DU RESEAU LOCAL (LAN) - RENTCAR APP
echo ========================================================
echo.

:: Verifier les privileges administrateur
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo [INFO] Demande d'elevation administrateur en cours...
    powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process cmd -ArgumentList '/c \"\"%~f0\"\"' -Verb RunAs"
    exit /b
)

echo [1/3] Configuration du profil reseau en mode 'Prive'...
powershell -NoProfile -Command "Get-NetConnectionProfile | Set-NetConnectionProfile -NetworkCategory Private -ErrorAction SilentlyContinue"
echo    -> Profil reseau configure en mode Prive avec succes.
echo.

echo [2/3] Ajout des regles du Pare-feu Windows (Ports 3000-3003, 4000, 5000, 5173)...
netsh advfirewall firewall delete rule name="RentCar App LAN (Port 3000 Backend)" >nul 2>&1
netsh advfirewall firewall delete rule name="RentCar App LAN (Port 5173 Frontend)" >nul 2>&1

netsh advfirewall firewall add rule name="RentCar App LAN (Port 3000 Backend)" dir=in action=allow protocol=TCP localport=3000,3001,3002,3003,4000,5000,8000,8080 profile=any >nul
netsh advfirewall firewall add rule name="RentCar App LAN (Port 5173 Frontend)" dir=in action=allow protocol=TCP localport=5173,4173,80 profile=any >nul
echo    -> Ports Backend et Frontend autorises dans le Pare-feu Windows (Profils: Public, Prive, Domaine).
echo.

echo [3/3] Recuperation de votre adresse IP locale...
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do (
    set IP=%%a
    goto :found_ip
)
:found_ip
set IP=%IP: =%

echo.
echo ========================================================
echo    ✓ LE RESEAU LOCAL EST MAINTENANT 100%% DEBLOQUE !
echo ========================================================
echo.
echo Votre PC Hote est pret a recevoir les connexions.
echo.
echo Pour les autres appareils (PC, Tablettes, Smartphones) :
echo Connectez-les au meme Wi-Fi et ouvrez leur navigateur sur :
echo.
echo    👉  http://%IP%:5173  (ou http://192.168.1.172:5173)
echo.
echo (Et l'API Backend repond sur : http://192.168.1.128:3000)
echo ========================================================
echo.
pause

