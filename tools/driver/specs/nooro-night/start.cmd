@echo off
rem nooro-night: opens one window per role, each running run-driver.ps1 with this folder's driver.json.
rem   start.cmd [HH:mm]     closing time, default 07:00
rem Stop gently: create tools\driver\state\nooro-night\STOP (the current run finishes, then the final runs).
rem Made by tools\driver\new-driver.js, paths set for the laptop (subst H:, GO REMOTE). Read RUN-TONIGHT.md first. Batch files stay CRLF.
setlocal
set "HERE=%~dp0"
set "UNTIL=%~1"
if "%UNTIL%"=="" set "UNTIL=07:00"
set "MAIN=H:\VRG\Full\Planner_VRG_U100"
set "DDIR=%HERE%../.."
set "DRIVER=%DDIR%\run-driver.ps1"
set "GIT=%MAIN%\..\tools\git\cmd\git.exe"
if not exist "%GIT%" set "GIT=git"
if not exist "%MAIN%\.claude\worktrees\nooro-night-builder\.git" "%GIT%" -C "%MAIN%" worktree add -b wt/nooro-night-builder .claude/worktrees/nooro-night-builder remote/2026-12
if not exist "%MAIN%\.claude\worktrees\nooro-night-observer\.git" "%GIT%" -C "%MAIN%" worktree add -b wt/nooro-night-observer .claude/worktrees/nooro-night-observer remote/2026-12
if exist "%DDIR%\state\nooro-night\STOP" del "%DDIR%\state\nooro-night\STOP"
set "PS=powershell -NoProfile -ExecutionPolicy Bypass -NoExit -File"
set "WT=%MAIN%\..\tools\terminal\wt.exe"
if not exist "%WT%" goto :plain
"%WT%" -w vrg-nooro-night new-tab --title "NOORO-NIGHT observer" -d "%HERE%." %PS% "%DRIVER%" -Spec "%HERE%driver.json" -Role observer -Until %UNTIL% ; new-tab --title "NOORO-NIGHT builder" -d "%HERE%." %PS% "%DRIVER%" -Spec "%HERE%driver.json" -Role builder -Until %UNTIL%
goto :done
:plain
start "NOORO-NIGHT observer" /D "%HERE%." %PS% "%DRIVER%" -Spec "%HERE%driver.json" -Role observer -Until %UNTIL%
start "NOORO-NIGHT builder" /D "%HERE%." %PS% "%DRIVER%" -Spec "%HERE%driver.json" -Role builder -Until %UNTIL%
:done
endlocal
