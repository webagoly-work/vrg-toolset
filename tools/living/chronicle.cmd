@echo off
rem chronicle.cmd - opens the Dev Night chronicle (chronicle.js) in Windows Terminal when there is one, else in this console.
rem Arguments go through to chronicle.js (e.g. --replay 60, --night 2026-12-12).
setlocal
set "HERE=%~dp0"
set "NODE=%HERE%..\..\..\tools\node\node.exe"
if not exist "%NODE%" set "NODE=node"
set "WT=%HERE%..\..\..\tools\terminal\wt.exe"
if defined WT_SESSION goto here
if exist "%WT%" goto portable
where wt.exe >nul 2>nul
if errorlevel 1 goto here
start "" wt.exe -w new --title "VRG Dev Night kronika" "%NODE%" "%HERE%chronicle.js" %*
goto :eof
:portable
start "" "%WT%" -w new --title "VRG Dev Night kronika" "%NODE%" "%HERE%chronicle.js" %*
goto :eof
:here
"%NODE%" "%HERE%chronicle.js" %*
