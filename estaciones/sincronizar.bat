@echo off
chcp 65001 > nul
title Neuroaventura - Sincronizador de Estaciones Modulares
cls

echo =====================================================================
echo    🏝️  NEUROAVENTURA: SINCRONIZADOR MODULAR DE ESTACIONES
echo =====================================================================
echo.
echo  Este menú te permite sincronizar los subproyectos individuales
echo  de las estaciones con la aplicación principal (app_estudiante).
echo.
echo  1. [ESTADO]  Verificar sincronización (status)
echo  2. [IMPORT]  Importar cambios desde estaciones hacia app_estudiante
echo  3. [EXPORT]  Exportar desde app_estudiante hacia estaciones
echo  4. [TESTS]   Ejecutar todos los tests unitarios
echo  5. [SALIR]   Cerrar
echo.
set /p opcion="Elige una opción (1-5): "

if "%opcion%"=="1" goto status
if "%opcion%"=="2" goto import
if "%opcion%"=="3" goto export
if "%opcion%"=="4" goto test
if "%opcion%"=="5" goto salir

:status
cls
echo [EJECUTANDO: sync:status]
node "%~dp0..\scripts\sync_estaciones.js" status
echo.
pause
goto salir

:import
cls
echo [EJECUTANDO: sync:import]
node "%~dp0..\scripts\sync_estaciones.js" import
echo.
pause
goto salir

:export
cls
echo [EJECUTANDO: sync:export]
node "%~dp0..\scripts\sync_estaciones.js" export
echo.
pause
goto salir

:test
cls
echo [EJECUTANDO: node tests/run_all.js]
node "%~dp0..\tests\run_all.js"
echo.
pause
goto salir

:salir
exit
