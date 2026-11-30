@echo off
setlocal
call "%~dp0_env.cmd"

if not exist "%PLANNER%" (
  echo.
  echo   Nincs meg a dist fajl:
  echo     %PLANNER%
  echo   Futtasd eloszor a Build-et ^(START -^> P -^> B^).
  echo.
  pause
  exit /b 1
)

if not exist "%BROWSER%" (
  echo.
  echo   Nincs meg a hordozhato bongeszo:
  echo     %PROGS%\opera-gx\launcher.exe
  echo   Megnyitom az alapertelmezett bongeszoben helyette.
  echo   FIGYELEM: a projektek a bongeszoprofilban vannak - masik bongeszo, masik lista.
  echo.
  rem not timeout /t: it errors when stdin is redirected
  ping -n 4 127.0.0.1 >nul
  start "" "%PLANNER%"
  exit /b 0
)

start "" "%BROWSER%" "%PLANNER%"
exit /b 0
