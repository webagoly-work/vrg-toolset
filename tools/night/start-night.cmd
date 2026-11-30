@echo off
rem VRG night review: opens the QUALITY and OBSERVER drivers in two Windows Terminal tabs.
rem   start-night.cmd [HH:mm]     closing time, default 07:00 (the morning briefing is ready ~20 min after)
rem Stop gently: create H:\VRG\Full\night\state\STOP (state and logs live in H:\VRG\Full\night)
setlocal
set "HERE=%~dp0"
set "UNTIL=%~1"
if "%UNTIL%"=="" set "UNTIL=07:00"
set "MAIN=H:\VRG\Full\Planner_VRG_U100"
set "GIT=H:\VRG\Full\tools\git\cmd\git.exe"
if not exist "%GIT%" set "GIT=git"

if not exist "%MAIN%\.claude\worktrees\night-quality\.git" "%GIT%" -C "%MAIN%" worktree add -b wt/night-quality .claude/worktrees/night-quality main
if not exist "%MAIN%\.claude\worktrees\night-observer\.git" "%GIT%" -C "%MAIN%" worktree add -b wt/night-observer .claude/worktrees/night-observer main
if exist "H:\VRG\Full\night\state\STOP" del "H:\VRG\Full\night\state\STOP"

set "PS=powershell -NoProfile -ExecutionPolicy Bypass -NoExit -File"
set "WT=H:\VRG\Full\tools\terminal\wt.exe"
if exist "%WT%" (
  "%WT%" -w vrg-night new-tab --title "NIGHT observer" -d "%HERE%." %PS% "%HERE%run-night.ps1" -Role observer -Until %UNTIL% ; new-tab --title "NIGHT quality" -d "%HERE%." %PS% "%HERE%run-night.ps1" -Role quality -Until %UNTIL%
) else (
  start "NIGHT observer" /D "%HERE%." %PS% "%HERE%run-night.ps1" -Role observer -Until %UNTIL%
  start "NIGHT quality" /D "%HERE%." %PS% "%HERE%run-night.ps1" -Role quality -Until %UNTIL%
)
endlocal
