# Archivo Histórico de Motores y Experimentos Previos

Este directorio aísla todos los proyectos, binarios, planes y herramientas correspondientes a fases y experimentos técnicos previos que **no forman parte de la línea de producción activa** del videojuego Neuroaventura.

---

## Contenido Aislado

1. **`godot_project/`**
   - Implementación original congelada en **Godot 4.x** (GDScript).
   - Contiene escenas históricas (`Main.tscn`, `WhaleLookout.tscn`, etc.) y suites de prueba de referencia.
   - Estado: **Congelado de forma definitiva**. No se modifica ni se compila en el flujo activo.

2. **`unity_neuroaventura/`**
   - Experimento técnico previo en **Unity 6** (C# / URP).
   - Incluye prototipos de escenas, scripts de telemetría y configuraciones de render pipeline para móviles.
   - Estado: **Archivado como referencia histórica**.

3. **`tools/`**
   - Binarios locales de Godot (`Godot_v4.7.2-stable_win64_console.exe`).
   - Binarios e utilidades de soporte de motores antiguos.

4. **Documentos y Scripts de Soporte**
   - `ejecutar_juego_godot.bat`: Script local de lanzamiento del entorno Godot para Windows.
   - `UNITY_PLAN.md`: Plan de trabajo histórico de la rama Unity.
   - `unity_android_build.log`: Log de compilación previo de Unity para Android.

---

## Línea de Producción Activa

La línea oficial y activa del proyecto es la arquitectura web-first PWA en HTML5 / JavaScript / Canvas 2D ubicada en:
- `app_estudiante/`: Núcleo productivo de la aplicación.
- `estaciones/`: Proyectos modulares desacoplados para el desarrollo individual de cada estación.
- `android/`: Proyecto Capacitor oficial para el empaquetado nativo en Android.
