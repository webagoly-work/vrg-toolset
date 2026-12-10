@echo off
:: vrg-start2.cmd - the START menu with two-letter codes (START2.cmd forwards here). The one-key START
:: (vrg-start.cmd) stays as it is: both read the same vrg-menu.json, so both are always current.
call "%~dp0vrg-launch.cmd" start2 %*
