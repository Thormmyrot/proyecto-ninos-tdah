@echo off
title Neuroaventura - Godot 4 Nativo
echo ======================================================
echo   NEUROAVENTURA: GUARDIANES DE LA ISLA DE LA PLATA
echo   Motor Nativo Godot 4 (60 FPS GPU - Shaders 2D)
echo ======================================================
echo Iniciando aplicacion nativa en ventana de Windows...
start "" "%~dp0tools\godot\Godot_v4.7.2-stable_win64.exe" --path "%~dp0godot_project"
