@echo off
rem The VRG folder on the desktop: shortcuts to START, BACKUP, OTG, VRG Asztal, Kapu, the Mobile tools and every
rem localhost server (launcher\vrg-menu.json "desktop" block). Run it again after a change to refresh the folder.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0desktop-shortcuts.ps1" %*
if errorlevel 1 pause
ping -n 4 127.0.0.1 >nul
