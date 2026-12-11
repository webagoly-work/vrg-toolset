@echo off
rem living.cmd - opens the living console (living.js) in Windows Terminal when there is one, else in this console.
rem Arguments go through to living.js (e.g. --replay 00:30 --speed 60).
setlocal
set "HERE=%~dp0"
set "NODE=%HERE%..\..\..\tools\node\node.exe"
if not exist "%NODE%" set "NODE=node"
set "WT=%HERE%..\..\..\tools\terminal\wt.exe"
if defined WT_SESSION goto here
if exist "%WT%" goto portable
where wt.exe >nul 2>nul
if errorlevel 1 goto here
start "" wt.exe -w new --title "VRG Elo konzol" "%NODE%" "%HERE%living.js" %*
goto :eof
:portable
start "" "%WT%" -w new --title "VRG Elo konzol" "%NODE%" "%HERE%living.js" %*
goto :eof
:here
"%NODE%" "%HERE%living.js" %*
