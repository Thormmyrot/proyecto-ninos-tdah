@echo off
chcp 65001 > nul
title Neuroaventura - Preparar Paquete para Gemini 4 Argon
cls

echo =====================================================================
echo    📦  NEUROAVENTURA: EMPAQUETADOR PARA GEMINI WEB (ESTACIÓN 2)
echo =====================================================================
echo.
node "%~dp0scripts\empaquetar_gemini_estacion_2.js"
echo.
echo Presiona cualquier tecla para salir...
pause > nul
