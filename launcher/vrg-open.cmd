@echo off
rem vrg-open - the house link opener: the running VRG Asztal, else Opera GX, Zen, the system default (launcher\vrg-open.js)
setlocal
set "NODE=%~dp0..\..\tools\node\node.exe"
if not exist "%NODE%" set "NODE=node"
"%NODE%" "%~dp0vrg-open.js" %*
exit /b %ERRORLEVEL%
