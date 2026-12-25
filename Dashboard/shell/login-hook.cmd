@echo off
rem login-hook.cmd - BROWSER of the Asztal's Claude terminals (A1 step 0, lib/login.js). Claude Code runs  %BROWSER% "<url>"
rem (checked on 2.1.332: with BROWSER set it never opens the system browser itself). The line "<token> <url>" goes into the
rem shell's pipe (VRG_LOGIN_PIPE, VRG_LOGIN_TOKEN); the shell opens the sign-in in a web tab over that terminal. With no shell
rem listening, the system browser opens an http(s) URL instead. The URL is set in quotes while delayed expansion is off, and is
rem only ever read back through !...!, so & | < > ^ ! %% in it stay text.
setlocal DisableDelayedExpansion
set "VRG_LOGIN_URL=%~1"
setlocal EnableDelayedExpansion
if not defined VRG_LOGIN_URL exit /b 1
if not defined VRG_LOGIN_PIPE goto sys
if not defined VRG_LOGIN_TOKEN goto sys
2>nul >"!VRG_LOGIN_PIPE!" echo(!VRG_LOGIN_TOKEN! !VRG_LOGIN_URL!||goto sys
exit /b 0
:sys
if /i "!VRG_LOGIN_URL:~0,8!"=="https://" goto open
if /i "!VRG_LOGIN_URL:~0,7!"=="http://" goto open
exit /b 1
:open
start "" "!VRG_LOGIN_URL!"
exit /b 0
