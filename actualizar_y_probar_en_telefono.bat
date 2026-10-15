@echo off
chcp 65001 > nul
title Neuroaventura - Aplicar Cambios de Gemini y Desplegar a Teléfono
cls

echo =====================================================================
echo    📱  NEUROAVENTURA: APLICAR CAMBIOS Y DESPLEGAR AL TELÉFONO
echo =====================================================================
echo.
echo  Este proceso:
echo  1. Toma los archivos que recibiste de Gemini.
echo  2. Sincroniza el núcleo de producción.
echo  3. Ejecuta los tests unitarios.
echo  4. Compila la app estática y el APK Android.
echo  5. Lo instala y lo abre automáticamente en tu teléfono conectado.
echo.
pause

node "%~dp0scripts\aplicar_y_desplegar_estacion_2.js"

echo.
pause
