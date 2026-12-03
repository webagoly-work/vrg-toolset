@echo off
rem VRG night review: forwards to start-night.ps1 (paths are worked out there, from this folder).
rem   start-night.cmd [HH:mm]     closing time, default 07:00
rem Stop gently: create the file night\state\STOP in the work root (the main checkout's parent).
set "UNTIL=%~1"
if "%UNTIL%"=="" set "UNTIL=07:00"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-night.ps1" -Until %UNTIL%
