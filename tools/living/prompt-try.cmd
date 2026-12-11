@echo off
rem prompt-try.cmd - opens a PowerShell window with the living prompt (vrg-prompt.ps1 -Try): in Windows Terminal when
rem there is one (its font has braille), else in this console. START: C > P.
setlocal
set "HERE=%~dp0"
set "WT=%HERE%..\..\..\tools\terminal\wt.exe"
set "PS=powershell.exe -NoExit -ExecutionPolicy Bypass -File "%HERE%vrg-prompt.ps1" -Try"
if defined WT_SESSION goto here
if exist "%WT%" goto portable
where wt.exe >nul 2>nul
if errorlevel 1 goto here
start "" wt.exe -w new --title "VRG Elo prompt" %PS%
goto :eof
:portable
start "" "%WT%" -w new --title "VRG Elo prompt" %PS%
goto :eof
:here
start "VRG Elo prompt" %PS%
