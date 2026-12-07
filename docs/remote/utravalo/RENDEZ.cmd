@echo off
rem VRG Utravalo: sort the stick onto the laptop. Dry run unless -Apply is given.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0rendez.ps1" %*
pause
