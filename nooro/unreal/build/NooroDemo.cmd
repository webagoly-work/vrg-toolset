@echo off
rem Nooro POV demo: fullscreen first-person walkthrough (loops; R = restart, Esc = quit). Close the editor first: both need the RAM.
start "" "C:\Users\netfl\Epic Games\UE_5.8\Engine\Binaries\Win64\UnrealEditor.exe" "C:\Nooro-UE\Nooro\Nooro.uproject" "/Game/Nooro/Maps/Nooro_Dunes?game=/Game/Demo/BP_POV_GameMode.BP_POV_GameMode_C" -game -fullscreen -ResX=1920 -ResY=1200 -log=NooroDemo.log
