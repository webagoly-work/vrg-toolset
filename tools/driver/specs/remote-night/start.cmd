@echo off
rem remote-night: opens one window per role, each running run-driver.ps1 with this folder's driver.json.
rem   start.cmd [HH:mm]     closing time, default 07:00
rem Stop gently: create tools\driver\state\remote-night\STOP (the current run finishes, then the final runs).
rem Made by tools\driver\new-driver.js. Batch files stay CRLF.
setlocal
set "HERE=%~dp0"
set "UNTIL=%~1"
if "%UNTIL%"=="" set "UNTIL=07:00"
set "MAIN=C:\VRG-H\VRG\Full\Planner_VRG_U100"
set "DDIR=%HERE%..\.."
set "DRIVER=%DDIR%\run-driver.ps1"
set "GIT=C:\VRG-H\VRG\Full\tools\git\cmd\git.exe"
if not exist "%GIT%" set "GIT=git"
if not exist "%MAIN%\.claude\worktrees\remote-night-builder\.git" "%GIT%" -C "%MAIN%" worktree add -b wt/remote-night-builder .claude/worktrees/remote-night-builder remote/2026-12
if exist "%DDIR%\state\remote-night\STOP" del "%DDIR%\state\remote-night\STOP"
set "PS=powershell -NoProfile -ExecutionPolicy Bypass -NoExit -File"
set "WT=C:\VRG-H\VRG\Full\tools\terminal\wt.exe"
if not exist "%WT%" goto :plain
"%WT%" -w vrg-remote-night new-tab --title "REMOTE-NIGHT builder" -d "%HERE%." %PS% "%DRIVER%" -Spec "%HERE%driver.json" -Role builder -Until %UNTIL%
goto :done
:plain
start "REMOTE-NIGHT builder" /D "%HERE%." %PS% "%DRIVER%" -Spec "%HERE%driver.json" -Role builder -Until %UNTIL%
:done
endlocal
