# Registro Técnico y Pedagógico de Decisiones de Diseño (Neuroaventura)

Este documento recopila de forma estructurada las decisiones de ingeniería, psicopedagogía, telemetría y experiencia de usuario (UX) implementadas en **Neuroaventura: Isla de la Plata**, junto con su fundamento técnico y clínico para respaldar el informe final del proyecto.

---

## 1. Auditoría Integral de Telemetría y Dashboard de Métricas Local

### Hallazgos detectados durante la auditoría
Al revisar de extremo a extremo la cadena **Motores de Juego → `TelemetryEngine` → `StorageRepository` → `metrics_dashboard.js`**, se identificaron seis defectos silenciosos que impedían visualizar correctamente el progreso histórico del estudiante:

1. **Clasificación errónea de estaciones (`ev.game` vs `ev.module`):**
   - `TelemetryEngine` identifica cada estación en el campo `game` (`BALLENAS_CPT`, `ANIMALS_WM`, `RESCUE_SST`, `AQUARIUM_UPDATING`), mientras que el dashboard buscaba `module` o `station`. Como resultado, todos los eventos de las Estaciones 2, 3 y 4 se acumulaban erróneamente en Estación 1.
   - **Solución:** `classifyEventsByStation()` ahora evalúa prioritariamente `ev.game` y separa `DIFFICULTY_AUDIT` en una pista independiente para no contaminar conteos de ensayos clínicos.
2. **Agrupación histórica por fecha inoperante (`timestamp` vs `timestampIso`):**
   - Los eventos guardados usan `timestampIso` y `recordedAt`, pero el dashboard leía `ev.timestamp`, devolviendo `'Sin fecha'`.
   - **Solución:** `extractEventTimestamp()` resuelve `timestampIso || recordedAt || timestamp`, restaurando la serie temporal real (`YYYY-MM-DD` / `DD/MM`).
3. **Pérdida de tiempos de reacción (`rawReactionTimeMs`):**
   - Las gráficas de TR leían `rtMs` / `reactionTimeMs`, omitiendo `rawReactionTimeMs` (campo canónico en los 4 creadores de `TelemetryEngine`).
   - **Solución:** `extractRtMs()` prioriza `rawReactionTimeMs` con respaldo a alias legados.
4. **Lectura fallida de métricas contextuales (`context` vs `extraContext`):**
   - Indicadores como `ssdMs`, `firstTouchLatencyMs`, `score` y `welfare` residen en `ev.context`, mientras el dashboard consultaba `ev.extraContext`.
   - **Solución:** `extractContextVal()` inspecciona `context`, `extraContext` y la raíz del evento.
5. **Falso positivo en precisión por coincidencia de subcadena (`'INCORRECT'`):**
   - La comprobación `out.includes('CORRECT')` clasificaba erróneamente eventos `'INCORRECT'` de la Estación 4 como aciertos.
   - **Solución:** Comparación estricta de resultados válidos (`HIT`, `CORRECT`, `CORRECT_REJECTION`, `SUCCESSFUL_STOP`, `SUCCESSFUL_INHIBITION`, `STOP_SUCCESS`) y prioridad explícita a `typeof ev.isSuccess === 'boolean'`.
6. **Subcálculo de tasa de parada exitosa en Estación 3 (`calculateSSRT`):**
   - `TelemetryEngine.calculateSSRT()` no incluía el resultado `SUCCESSFUL_STOP` emitido por `RescueGameModel`.
   - **Solución:** Se incorporó `SUCCESSFUL_STOP` junto a las variantes históricas en `calculateSSRT()`.

### Mejora longitudinal por sesiones y fechas
- En `SessionState.ensureSessionId()`, el identificador de sesión incluye ahora la clave de fecha (`YYYY-MM-DD`), generando automáticamente una nueva sesión cuando el alumno retoma la aplicación en otro día calendario sin perder su progreso acumulado.

---

## 2. Sistema Unificado de 3 Modos de Dificultad (`Normal`, `Avanzada`, `Superior`)

### Fundamento psicopedagógico y de usabilidad docente
Ajustar manualmente entre 6 y 15 parámetros neurocognitivos por nivel resulta costoso durante una sesión educativa o terapéutica real y propenso a configuraciones inconsistentes. Para resolverlo manteniendo el rigor experimental:

- **Control principal único por estación (`difficulty_profiles.js`):**
  Cada estación ofrece una barra deslizable única con tres modos calibrados (**🌱 Normal**, **⚡ Avanzada**, **🏆 Superior**). Al seleccionar un modo, se recalculan y aplican automáticamente todos los parámetros clínicos en todos los niveles de esa estación:
  - **Estación 1 (CPT - Ballenas):** modula intervalo mínimo/máximo de aparición (`whaleIntervalMin/Max`), duración de exposición, escala visual, velocidad de nado, densidad de distractores y penalización No-Go.
  - **Estación 2 (Memoria Auditiva - Selva):** modula longitud de secuencia (`span`), tamaño del banco de opciones (`poolSize`), rondas meta, repeticiones de audio, duración/pausa entre cantos, retención y distractor ambiental dentro de `ANIMAL_LEVEL_LIMITS`.
  - **Estación 3 (Control Inhibitorio - Rescate):** ajusta la exigencia temporal por nivel respetando siempre los mínimos clínicos (1, 3 y 5 minutos), además de los multiplicadores de velocidad y tasa de señal de parada.
  - **Estación 4 (Updating y Flexibilidad - Acuario):** calibra objetivos, pasos, simultaneidad, visibilidad de instrucciones, activación de distractores (cangrejos/medusas), cambios de prioridad, tiempo base de respuesta (`baseCareTimeSec`) y tasa de pérdida de bienestar por retraso (`welfareDecayPerSec`).
- **Configuración Avanzada colapsable:** Dentro de cada panel, una sección desplegable (`<details class="advanced-config-details">`) conserva la edición individual de cada variable por nivel dentro del contexto del modo activo, con aplicación en tiempo real sin reiniciar la partida ni perder el progreso actual.

---

## 3. Trazabilidad y Auditoría del Nivel de Desafío

### Fundamento para el análisis e informe clínico
Un aumento o disminución en el porcentaje de aciertos o en el tiempo de reacción carece de validez interpretativa si no se conoce el nivel de exigencia configurado en ese momento. Por ello:

1. **Etiquetado automático por ensayo (`withDifficultyContext`):** Todo evento de ensayo generado por `TelemetryEngine` incluye `context.difficultyMode` (`normal`, `avanzada` o `superior`) correspondiente al modo vigente en esa estación.
2. **Registro persistente de cambios de dificultad (`DIFFICULTY_AUDIT`):**
   - Cada vez que el docente sube o baja el modo de dificultad —o realiza un ajuste fino en Configuración Avanzada— se invoca `recordDifficultyAuditEvent()`.
   - Se almacena un evento `DIFFICULTY_CHANGE` en `StorageRepository` y en `sessionState.difficultyHistory` con: marca temporal ISO, estación, modo anterior, modo nuevo, dirección del ajuste (`UP` / `DOWN` / `CUSTOM` / `SAME`) e instantánea de parámetros activos.
3. **Visualización en el Dashboard Local:** El resumen general y las pestañas por estación muestran el modo de dificultad activo junto con la tabla cronológica **Registro de Ajustes de Dificultad (Subidas / Bajadas)** para responder directamente si fue necesario aumentar o reducir el reto a lo largo del tratamiento.

---

## 4. Síntesis de Decisiones Clave de Interfaz y Mecánicas de Juego

| Área | Decisión Implementada | Fundamento |
| :--- | :--- | :--- |
| **Perfil único del dispositivo** | Un perfil por teléfono con nombre (máx. 20 caracteres) y animal insignia elegidos en 2 pasos mediante teclado propio en pantalla (`readonly`) con botón Continuar bloqueado hasta ingresar texto. | Evita el teclado flotante del sistema operativo que ocultaba controles en orientación horizontal y adapta el flujo al uso personal en el hogar o aula. |
| **Acceso docente protegido** | Contraseña numérica **`1243`** ingresada mediante teclado numérico integrado compacto (solo dígitos `0–9`) con desbloqueo automático inmediato al completar la clave correcta (sin botón adicional de confirmación); botón `Mi Perfil` ubicado exclusivamente al inicio del Panel de Ajuste. | Simplifica y agiliza el acceso del docente sin desplegar el teclado completo del sistema ni el teclado alfabético completo. |
| **Multiusuario persistente sin sobrescritura** | Registro local `neuroaventura_device_users_v1` con validación contra nombres duplicados, autocarga automática del último usuario ingresado/registrado al reabrir la app (sin volver a pedir nombre ni animal), y opción **➕ Nuevo Usuario** + selector de usuario activo en el Panel de Ajuste general. | Permite utilizar el mismo dispositivo con distintos niños manteniendo historiales y estrellas aislados sin obligar al alumno habitual a reingresar sus datos cada vez. |
| **Botón físico Regresar (Android)** | Interceptor nativo `OnBackPressedCallback` en `MainActivity.java` conectado a `PlatformAdapter` y cascada en `app.js`: regresa a la ventana anterior o abre modal de confirmación antes de salir en la Portada (`screen-splash`), manteniendo guardado automático inmediato en cada acción. | Evita el cierre abrupto accidental del juego en Android cuando el niño toca el botón Atrás del teléfono. |
| **Mapa principal** | Mapa ilustrado con 4 biomas diferenciados (Bahía de Ballenas, Selva, Cañón de Rescate y Domo del Acuario) unidos por un circuito de camino asfaltado. | Refuerza la coherencia narrativa entre el mapa y la experiencia real de cada estación. |
| **Estación 3 (Rescate)** | Joystick horizontal izquierdo para dirección y pedales Eco-Gas/Freno en la derecha; señales de Alto visibles arriba y semáforo rojo que cambia a verde tras detención válida; retroalimentación sonora para aciertos y errores. | Separa control motor bilateral en pantallas táctiles y ofrece refuerzo claro del ciclo completo de inhibición y reanudación. |
| **Estación 4 (Acuario)** | Caja de herramientas desplegable horizontal con iconos circulares en esquina inferior derecha; barra verde de bienestar independiente por cada hábitat con reloj persistente (`habitatPendingSince`); cola de cuidados donde el siguiente cuidado aparece con opacidad reducida (~48%) en espera sin poder ejecutarse antes del cuidado prioritario. | Reduce sobrecarga visual, evita que las notificaciones o alertas de megafonía tapen botones del HUD, e introduce una consecuencia ecológica gradual y comprensible ante la demora en la planificación ejecutiva. |
| **Escala de teclados sin scroll en móvil horizontal** | Reducción y compactación explícita de `.osk-key` (`min-height: 0 !important`, altura responsiva `clamp`), `#deviceOnScreenKeyboard` y `#modalAdminPasswordGate` (teclado numérico de PIN con botón de ojo 👁️) para encajar completos dentro de `360 px` de alto sin desplazamiento vertical (`scrollHeight === clientHeight`). | Evita recorte o desplazamiento obligatorio en teléfonos apaisados al escribir el nombre o ingresar la clave docente `1243`. |
| **Panel de Ajuste Estación 4: guardado inmediato y restablecimiento confirmado** | Eliminados los botones redundantes *Guardar ajustes* y *Aplicar y reiniciar misión*; todos los controles aplican y persisten en tiempo real. Incorpora botón **🔄 Restablecer** con cuadro de confirmación explícita y barra deslizadora de scroll de alto contraste (`16px`). | Evita confusión sobre cuándo entran en vigor los cambios clínicos, previene reinicios accidentales de parámetros avanzados y hace visible e intuitiva la navegación vertical en táctil. |
| **Simplificación Menú Pausa (Estación 1) y Selector de Nivel en las 4 Estaciones** | Eliminada la pulsación prolongada de 2 segundos (desbloqueo directo con clave `1243`) y retiradas las opciones *Exportar JSON*, *Exportar CSV* y *Borrar datos locales* del menú de pausa. Incorporada barra **🎯 Selector de Nivel (Ir al Nivel)** dentro del Panel de Ajuste de todas las estaciones (1–5 en Estación 1; 1–3 en Estaciones 2, 3 y 4). | Unifica la ergonomía docente y agiliza el acceso y salto directo entre niveles en cualquiera de las cuatro estaciones sin pasos obsoletos ni acciones destructivas accidentales. |
| **Reanudación automática en el último nivel alcanzado (`lastLevel`)** | `SessionState` registra `lastLevel` por estación (`getStationLastLevel` / `setStationLastLevel`) al avanzar, completar o seleccionar nivel, y todas las estaciones reabren automáticamente en el último nivel alcanzado al volver a ingresar o reabrir la aplicación. | Garantiza continuidad terapéutica real entre sesiones sin obligar al estudiante o docente a repetir niveles ya superados. |

---

*Última actualización técnica: 2026-11-17 • Validado mediante batería automatizada (`npm test`) y empaquetado estático offline (`npm run build`).*
