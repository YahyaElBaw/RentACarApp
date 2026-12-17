!ifndef VERSION
  !define VERSION "3.5.9"
!endif

Name "DJERBA RENT A CAR - Serveur Manager"
OutFile "publish\ServeurManager-Setup-${VERSION}.exe"
InstallDir "$LOCALAPPDATA\Programs\DjerbaRentACar-ServeurManager"
RequestExecutionLevel user
Icon "app.ico"
UninstallIcon "app.ico"

Page directory
Page instfiles

UninstPage uninstConfirm
UninstPage instfiles

Section "Install"
  SetOutPath "$INSTDIR"
  File "publish\DJERBA RENT A CAR - Serveur Manager.exe"
  File "app.ico"

  WriteUninstaller "$INSTDIR\Uninstall.exe"

  ; Start Menu Shortcuts
  CreateDirectory "$SMPROGRAMS\Djerba Rent A Car"
  CreateShortCut "$SMPROGRAMS\Djerba Rent A Car\DJERBA RENT A CAR - Serveur Manager.lnk" "$INSTDIR\DJERBA RENT A CAR - Serveur Manager.exe" "" "$INSTDIR\app.ico"
  CreateShortCut "$SMPROGRAMS\Djerba Rent A Car\Desinstaller Serveur Manager.lnk" "$INSTDIR\Uninstall.exe"

  ; Desktop Shortcut
  CreateShortCut "$DESKTOP\DJERBA RENT A CAR - Serveur Manager.lnk" "$INSTDIR\DJERBA RENT A CAR - Serveur Manager.exe" "" "$INSTDIR\app.ico"

  ; Add/Remove Programs Entry
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\DjerbaRentACarServerManager" "DisplayName" "DJERBA RENT A CAR - Serveur Manager"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\DjerbaRentACarServerManager" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\DjerbaRentACarServerManager" "Publisher" "Djerba Rent A Car"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\DjerbaRentACarServerManager" "DisplayIcon" "$INSTDIR\app.ico"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\DjerbaRentACarServerManager" "UninstallString" "$INSTDIR\Uninstall.exe"

  ; Launch Serveur Manager after install
  Exec '"$INSTDIR\DJERBA RENT A CAR - Serveur Manager.exe"'
SectionEnd

Section "Uninstall"
  Delete "$DESKTOP\DJERBA RENT A CAR - Serveur Manager.lnk"
  Delete "$SMPROGRAMS\Djerba Rent A Car\DJERBA RENT A CAR - Serveur Manager.lnk"
  Delete "$SMPROGRAMS\Djerba Rent A Car\Desinstaller Serveur Manager.lnk"
  RMDir "$SMPROGRAMS\Djerba Rent A Car"

  Delete "$INSTDIR\DJERBA RENT A CAR - Serveur Manager.exe"
  Delete "$INSTDIR\app.ico"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"

  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\DjerbaRentACarServerManager"
SectionEnd
