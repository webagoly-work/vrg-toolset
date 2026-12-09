import sys, unreal
w = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_game_world()
for c in sys.argv[1:]:
    unreal.SystemLibrary.execute_console_command(w, c.replace("_", " "))
