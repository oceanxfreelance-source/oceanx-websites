; Installs for the current Windows user only, so no administrator password is needed.
Unicode true
!include MUI2.nsh
Name "OceanX Admin"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\OceanX Admin"
RequestExecutionLevel user
SetCompressor /SOLID lzma
VIProductVersion 1.0.0.0
VIAddVersionKey ProductName "OceanX Admin"
VIAddVersionKey CompanyName "OceanX Websites"
VIAddVersionKey FileDescription "OceanX Admin setup"
VIAddVersionKey FileVersion 1.0.0.0
VIAddVersionKey LegalCopyright "OceanX Websites"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\OceanX Admin"
!define MUI_ICON icon.ico
!define MUI_UNICON icon.ico
!define MUI_FINISHPAGE_RUN "$INSTDIR\OceanX Admin.exe"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE English

Section
  SetOutPath "$INSTDIR"
  ClearErrors
  File "${EXE}"
  IfErrors 0 +3
    MessageBox MB_ICONEXCLAMATION "Close OceanX Admin first, then run this setup again."
    Abort
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\OceanX Admin.lnk" "$INSTDIR\OceanX Admin.exe"
  CreateShortcut "$DESKTOP\OceanX Admin.lnk" "$INSTDIR\OceanX Admin.exe"
  WriteRegStr HKCU "${KEY}" DisplayName "OceanX Admin"
  WriteRegStr HKCU "${KEY}" DisplayVersion "1.0"
  WriteRegStr HKCU "${KEY}" Publisher "OceanX Websites"
  WriteRegStr HKCU "${KEY}" DisplayIcon "$INSTDIR\OceanX Admin.exe"
  WriteRegStr HKCU "${KEY}" UninstallString '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${KEY}" NoModify 1
  WriteRegDWORD HKCU "${KEY}" NoRepair 1
SectionEnd

; Also removes the saved sign-in, so nobody who uses this PC later is still signed in.
Section Uninstall
  Delete "$INSTDIR\OceanX Admin.exe"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  RMDir /r "$LOCALAPPDATA\OceanX Admin"
  Delete "$SMPROGRAMS\OceanX Admin.lnk"
  Delete "$DESKTOP\OceanX Admin.lnk"
  DeleteRegKey HKCU "${KEY}"
SectionEnd
