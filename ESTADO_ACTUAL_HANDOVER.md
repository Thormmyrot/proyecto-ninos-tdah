# DOCUMENTO DE TRASPASO Y ESTADO DEL PROYECTO (HANDOVER)
**Fecha:** Noviembre 2026  
**Proyecto:** Neuroaventura — Isla de la Plata (TDAH)  
**Repositorio GitHub:** https://github.com/Thormmyrot/proyecto-ninos-tdah.git  

---

## 1. Resumen Ejecutivo
Este documento permite a cualquier agente de IA o desarrollador retomar el trabajo exactamente en el punto actual al clonar el repositorio en una nueva máquina.

- **Ramas Principales:** `main` y `dev/integracion` están alineadas y sincronizadas.
- **Arquitectura de Producción:** Web-first PWA (HTML5, CSS3, Vanilla JS modular ES6, Canvas 2D). Cero dependencias externas o CDNs en tiempo de ejecución. Persistencia clínica con IndexedDB (fallback localStorage). Empaquetado móvil opcional mediante Capacitor 8 (`android/`).
- **Estado de Pruebas:** 197 de 197 pruebas unitarias pasando (`npm test`).
- **Estado de Compilación:** Compilación estática limpia hacia `dist/` (`npm run build`).

---

## 2. Estado de las 4 Estaciones Clínicas
1. **Estación 1 — Ballenas (Sustained Attention / Go/No-Go):**
   - Lógica: `app_estudiante/js/whale_canvas_engine.js`, `whale_game_coordinator.js`, `whale_game_model.js`.
   - Estado: Completamente funcional y determinista.
2. **Estación 2 — Selva (Working Memory & Fauna Discrimination):**
   - Lógica: `app_estudiante/js/jungle_canvas_engine.js`, `animals_game_coordinator.js`, `animals_game_model.js`, `animals_fauna_catalog.js`.
   - Estado: Corredor de fauna real, catálogo unificado, fase de discriminación y cuaderno de campo.
3. **Estación 3 — Ambulancia / Rescate (Reaction Time & Motor Inhibition):**
   - Lógica: `app_estudiante/js/rescue_canvas_engine.js`, `rescue_game_coordinator.js`, `rescue_game_model.js`, `panel_ajuste_gate.js`.
   - Estado: Conducción en circuito, pedal único, semáforo de parada/notificaciones y panel de ajustes clínicos.
4. **Estación 4 — Acuario (Cognitive Flexibility & Updating):**
   - Lógica: `app_estudiante/js/aquarium_canvas_engine.js`, `aquarium_game_coordinator.js`, `aquarium_game_model.js`, `aquarium_mission_catalog.js`.
   - Estado: Misiones jerárquicas, alarmas de actualización y panel de configuración de órdenes.

---

## 3. Comandos Esenciales de Trabajo
En cualquier máquina nueva con Node.js (v20+ o v22+):

```bash
# 1. Instalar dependencias locales de desarrollo
npm install

# 2. Correr suite completa de pruebas unitarias (197 tests)
npm test

# 3. Compilar bundle estático autónomo para producción
npm run build

# 4. Servidor local de desarrollo
npm run dev
# Disponible en http://localhost:8000 (o el puerto configurado en dev_server.js)
```

---

## 4. Decisiones Técnicas y Contexto de Conversaciones Previas
1. **Exploración 3D (Desk Racer / Google AI Studio):**
   - Se evaluó un prototipo externo 3D basado en Three.js + Rapier3D.
   - **Decisión acordada:** Se pospuso cualquier migración a 3D hasta que la versión actual 2D esté 100% terminada, pulida y validada clínicamente.
2. **Compatibilidad Multiplataforma (Linux / AI Studio / Windows):**
   - Los tests corren suites en procesos independientes para evitar colisiones de contexto global (`window`, `document`).
   - Se debe mantener siempre la estricta ausencia de dependencias externas en el bundle cliente (`dist/`).
3. **Reglas de Seguridad y Código:**
   - Consultar `AGENTS.md` antes de cualquier refactorización. Nunca agregar frameworks sin aprobación explícita.
