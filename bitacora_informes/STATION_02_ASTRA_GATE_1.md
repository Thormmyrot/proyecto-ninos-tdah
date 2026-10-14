# Dossier de diseño e implementación — Estación 2: Selva de los Animales

**Sesión Astra:** `sess_731fcdd3-305` / Thread: `01a13c9d-cd15-7420-8006-09e76539d887`  
**Esfuerzo Astra:** LOW  
**Rol:** Director Creativo y Diseñador Principal de Experiencia de Juego (Análisis y Especificación de Solo Lectura)  
**Tecnología:** HTML5, JavaScript (ES Modules), Canvas 2D, Web Audio API y Capacitor Android  

---

## 1. Resumen Ejecutivo y Diagnóstico del Repositorio

**Objetivo de experiencia:** El niño explora una selva continua, localiza animales por sus sonidos, aprende a reconocerlos y, en encuentros breves, recuerda el orden en que vocalizaron. La exploración da contexto y motivación; el ensayo de memoria auditiva conserva estímulos, tiempos y respuestas suficientemente controlados para producir telemetría clínica interpretable.

**Diagnóstico del estado actual:**
- La experiencia actual contiene exploración 2.5D, balizas, cabaña, fichas de fauna, encuentros y ordenamiento táctil con 3 encuentros de 3 animales.
- **Discrepancia de Identidad Canónica detectada:** El modelo histórico `AnimalsGameModel` contemplaba tucán, mono, *delfín*, jaguar y *piquero*, mientras que el coordinador y el Canvas utilizan tucán, mono, *guacamayo*, *rana* y jaguar. El motor de audio traducía internamente `dolphin → frog` y `booby → macaw`. Esa traducción encubre una discrepancia que debe erradicarse unificando formalmente las 5 especies canónicas.
- **Precisión de Telemetría:** En el flujo de encuentros, la telemetría construía el inicio de respuesta mediante un cálculo estático `Date.now() - 3000`; por tanto, la latencia no correspondía a una medición física real basada en reloj monotónico.
- **Alineación Clínica para TDAH:** Los parámetros temporales y de interacción deben calibrarse para entrenar memoria de trabajo auditiva y control inhibitorio sin provocar sobrecarga sensorial ni frustración por desorientación motora.

---

## 2. Contrato de Experiencia y Arquitectura

### Principios Obligatorios

1. **Una tarea cognitiva por momento:** Durante una secuencia evaluable no hay locomoción, fichas emergentes ni vocalizaciones simultáneas de balizas libres.
2. **Continuidad espacial:** La misma escena de selva permanece visible durante la escucha, retención y respuesta. El diario/cuaderno de campo ocupa una banda inferior estable; la selva se atenúa con suavidad, sin sustituirse por una pantalla abstracta ajena al entorno.
3. **Separación estricta de exploración y ensayo:** Los sonidos libres de las balizas son para aprendizaje y orientación. Solo la reproducción rítmica controlada dentro de un encuentro genera un ensayo puntuable de memoria.
4. **Respuesta reversible hasta confirmar:** Tocar una opción llena el siguiente ordinal libre; el niño puede retirar, sustituir o limpiar antes de enviar. La evaluación se ejecuta una sola vez tras pulsar el botón explícito de confirmación.
5. **Ayuda visible, medición honesta:** Reescucha, pausas, pistas y fallos técnicos se etiquetan formalmente. Un ensayo asistido no se mezcla con un ensayo sin ayuda en las métricas agregadas.
6. **Carga sensorial graduada:** La dificultad escala primero por longitud de secuencia y nivel de apoyo, y solo después por distractores ambientales controlados.

### Matriz de Responsabilidades de Software

| Componente | Autoridad Exclusiva |
|---|---|
| `AnimalsGameModel` | Estado del ensayo, generación de secuencias, reglas de respuesta, clasificación de errores, adaptación y resultado inmutable. |
| `AnimalsGameCoordinator` | Orquestación del ciclo de vida, traducción de eventos del modelo a DOM/UI, manejo de entradas y persistencia de sesión. |
| `JungleCanvasEngine` | Movimiento del avatar, cámara de seguimiento, obstáculos, balizas, composición visual multicapa y hit-testing espacial. |
| `AudioEngine` | Decodificación y precarga de audio, reproducción con eventos `onended` confirmados, mezcla, atenuación ambiental y silenciamiento. |
| `TelemetryEngine` | Esquema de eventos y derivación de métricas de precisión a partir de marcas temporales monotónicas reales (`performance.now()`). |
| CSS / DOM | Controles táctiles accesibles (≥48px), safe areas del dispositivo, foco accesible, textos y representación visual del cuaderno. |

**Identidad Canónica Unificada:**
`toucan | monkey | macaw | frog | jaguar`, compartida idénticamente por modelo, audio, Canvas, opciones táctiles, fichas de campo y telemetría.

---

## 3. Core Gameplay Loop y Máquina de Estados

```mermaid
stateDiagram-v2
    [*] --> CABIN_BRIEFING
    CABIN_BRIEFING --> TRAIL_EXPLORE: Comenzar expedición
    TRAIL_EXPLORE --> BEACON_APPROACH: Toque en sendero / Destino
    BEACON_APPROACH --> FIELD_DISCOVERY: Proximidad baliza (<=135 u)
    FIELD_DISCOVERY --> TRAIL_EXPLORE: Cerrar ficha de campo
    TRAIL_EXPLORE --> WILD_ENCOUNTER: Penetrar zona de encuentro
    WILD_ENCOUNTER --> SEQUENCE_LISTEN: Niño listo (Audio decodificado)
    SEQUENCE_LISTEN --> RETENTION: Fin último estímulo (onended)
    RETENTION --> ORDER_RECALL: Intervalo retención cumplido
    ORDER_RECALL --> REPLAY_LISTEN: Reescucha solicitada (máx 1)
    REPLAY_LISTEN --> RETENTION: Reproducción reescucha finalizada
    ORDER_RECALL --> FEEDBACK: Confirmar secuencia completa
    FEEDBACK --> TRAIL_EXPLORE: Siguiente encuentro
    FEEDBACK --> LEVEL_TRANSITION: Objetivo del nivel completado
    LEVEL_TRANSITION --> TRAIL_EXPLORE: Continuar
    LEVEL_TRANSITION --> VICTORY: Último nivel completado
    VICTORY --> [*]
    
    CABIN_BRIEFING --> PAUSED: Pausa
    TRAIL_EXPLORE --> PAUSED: Pausa
    SEQUENCE_LISTEN --> PAUSED: Pausa
    RETENTION --> PAUSED: Pausa
    ORDER_RECALL --> PAUSED: Pausa
    PAUSED --> TRAIL_EXPLORE: Reanudar exploración
    PAUSED --> SEQUENCE_LISTEN: Reiniciar ensayo interrumpido (mismo span)
    PAUSED --> ORDER_RECALL: Reanudar respuesta intacta
```

### Presupuesto Temporal Inicial (Timings Clínicos de Atención)

| Fase | Duración / Timing | Regla de Diseño para TDAH |
|---|---|---|
| **Cabaña (Briefing)** | 4–8 s lectura estimada; avance manual | Nunca forzar cierre automático. Máximo dos frases claras y botón interactivo para probar sonidos. |
| **Estabilización de Encuentro** | 600 ms de quietud visual | El avatar se detiene, la cámara se fija y se presenta el botón «¡Estoy listo!». |
| **Señal de Preparación** | 300 ms | Destello suave en la radio; atenuación de ruidos de fondo. |
| **Muestra de Audio Animal** | 700–1200 ms (objetivo 900 ms) | Duración natural y normalizada; no acelerar artificialmente las voces. |
| **Intervalo entre Estímulos (ISI)** | 500 ms (±50 ms) | Silencio funcional estricto; no intercalar sonidos competitivos. |
| **Período de Retención** | Nivel 1: 1000 ms; Nivel 2: 1200 ms; Nivel 3: 1500 ms | Retención activa en memoria de trabajo sin interferencia visual. Opciones ocultas. |
| **Aparición de Opciones** | 180–250 ms | Animación fluida de entrada; todas las opciones disponibles simultáneamente al terminar. |
| **Tiempo de Respuesta** | Sin temporizador de cuenta atrás punitivo | Si transcurren 12 s de inactividad, mostrar pista sutil sin resolver el reto por el niño. |
| **Feedback de Selección** | ≤100 ms | Respuesta táctil/visual instantánea al llenar o retirar una ranura. |
| **Feedback de Ensayo** | 1200–1800 ms | Refuerzo positivo inmediato. Si hay error, permitir ver el resultado y continuar a su ritmo. |
| **Transición a Sendero** | 400–700 ms | Devolver control de locomoción solo tras cerrarse el feedback. |

---

## 4. Mecánicas e Interacción Táctil (Ergonomía TDAH)

### Sistema de Desplazamiento
- **Tap-to-move:** Toque en suelo navegable proyectado al punto transitable más cercano con generación de ruta (waypoints) evitando obstáculos.
- **Marcador de Destino:** Anillo concéntrico que se contrae con amortiguación suave (sin parpadeos de alta frecuencia).
- **Consolidación de Punteros:** Uso exclusivo del estándar `PointerEvents` (`pointerdown`, `pointerId`) para evitar dobles disparos producidos por la concurrencia de `touchstart` y `mousedown`.
- **Bloqueo Cognitivo:** Durante las fases de escucha, retención y recuerdo activo, el motor de navegación ignora nuevos toques de desplazamiento sobre el mundo.

### Ergonomía y Geometría Táctil
- **Tamaño mínimo de hitboxes:** 48×48 px CSS (preferido: 64–88 px CSS para botones de animales y ranuras).
- **Separación de controles:** Mínimo 12–16 px de distancia entre acciones incompatibles (ej. Confirmar vs. Limpiar).
- **Safe Areas:** Respeto absoluto a `env(safe-area-inset-*)` (+16 px de margen adicional) para no colisionar con la barra de navegación o recorte de cámara en teléfonos panorámicos (1280×800 o 2460×1080).
- **Disposición:** En pantalla horizontal landscape, el cuaderno se ubica en la banda inferior central; las esquinas inferiores facilitan el alcance de los pulgares para Confirmar y Repetir.

### Interacción de Ordenamiento Secuencial
- **Tap con Posicionamiento Automático:** Tocar una tarjeta de animal la inserta de inmediato en la primera ranura vacía disponible (`1º`, `2º`, `3º`, `4º`).
- **Edición y Reversibilidad:** Tocar una ranura ocupada devuelve la ficha a la bandeja; tocar una opción con una ranura seleccionada la reemplaza sin penalización.
- **Confirmación Explícita:** El ensayo **nunca** se evalúa automáticamente al colocar la última ficha; requiere pulsar `✅ Confirmar Orden`, otorgando al niño una ventana de deliberación e inhibición del impulso.
- **Protección Anti-Impulsividad:** Cualquier toque ejecutado antes de `recallReadyAt` (mientras suena el audio o transcurre la retención) se descarta para la respuesta y se etiqueta en telemetría como intento anticipado. Si ocurre dentro de los primeros 150 ms tras la habilitación de las opciones, se cataloga como `anticipatoryTap`.

---

## 5. Dirección de Arte y Renderizador 2.5D

### Jerarquía en Cuatro Capas de Profundidad
1. **Capa 1: Cielo y Dosel Superior (Fondo):** Gradiente atmosférico suave con luz solar filtrada. Movimiento imperceptible que otorga serenidad.
2. **Capa 2: Jungla Profunda (Parallax 0.15–0.30):** Siluetas vegetales con contraste y saturación atenuados. Sin elementos interactivos que generen distractores visuales.
3. **Capa 3: Sendero Jugable Medio (Plano Principal):** Sendero de tierra transitable, cruces de riachuelos, obstáculos naturales, balizas y avatares. Contraste óptimo y legibilidad de huellas.
4. **Capa 4: Vegetación Frontal (Primer Plano):** Hojas y ramas en las esquinas superiores con oclusión parcial baja (<20% del avatar). Oclusión completamente atenuada durante los encuentros de fauna.

### Presupuesto Sensorial para Niños con TDAH
- **Paleta Cromática Armónica:** Dominancia de verdes esmeralda, follaje jade y tierras cálidas (`#1E3A2F`, `#3B7A57`, `#7C5335`). El dorado (`#FFD166`) se reserva exclusivamente para hitos de progreso y recompensas.
- **Partículas Ambientales:** Máximo 12–18 hojas flotantes simultáneas con velocidad baja; emisión suspendida durante la fase de escucha secuencial.
- **Rayos Volumétricos:** Variación lenta de opacidad (ciclos ≥8 s) para evitar parpadeos estroboscópicos.
- **Soporte `prefers-reduced-motion`:** Supresión de balanceo de vegetación, pulsos acelerados de balizas y partículas.

---

## 6. Paisaje Sonoro y Jerarquía Auditiva

### Mezcla y Prioridades
1. **Prioridad 1 (Estímulo de Evaluación):** Vocalizaciones de los animales en primer plano, grabadas o normalizadas a nivel consistente (-14 LUFS integrado).
2. **Prioridad 2 (Señal de Alerta):** Tono breve de activación de radio antes de la secuencia (frecuencia cálida no punzante).
3. **Prioridad 3 (Ambiente Selvático):** Paisaje estéreo envolvente (cigarra tenue, brisa suave), atenuado entre 12 y 18 dB durante la secuencia auditiva.
4. **Prioridad 4 (Feedback UI):** Clicks suaves de confirmación y fanfarria armoniosa de logro.

### Contrato de Reproducción de Secuencias
- Cada animal emite su vocalización real durante 700–1200 ms con envolvente ADSR suave (evitar clics acústicos).
- Límite de **una sola reescucha** por encuentro, con tiempo de enfriamiento (cooldown) de 800 ms y registro en telemetría como ensayo asistido.
- La reescucha reproduce exactamente los mismos archivos y orden original.

---

## 7. Curva de Dificultad y Adaptación Clínica

| Nivel | Longitud (Span) | Opciones en Bandeja | Distractor Auditivo | Criterio de Avance |
|---|---|---|---|---|
| **Nivel 1: Familiarización** | 2 animales | 3 opciones | Ninguno (Ambiente silenciado) | 2 aciertos de 3 ensayos válidos (mínimo 1 sin reescucha). |
| **Nivel 2: Ecos de la Selva** | 3 animales | 4–5 opciones | Ruido ambiental suave calibrado | 2 aciertos de 3 ensayos válidos. |
| **Nivel 3: Coro Complejo** | 4 animales | 5 opciones | Distractor ambiental moderado | 2 aciertos de 3 ensayos válidos para victoria final. |

*Regla inicial:* Sin repetición de especie dentro del mismo ensayo para garantizar la asignación unívoca de opciones táctiles a ranuras ordinales.

### Scaffolding y Manejo Positivo del Error
- **Sin castigo ni descalificación:** La retroalimentación resalta el esfuerzo: *«¡Buen intento! Escuchemos con atención el orden una vez más»*.
- **Pistas visuales formativas:** En caso de fallo con reintento, resaltar con borde sutil el primer animal para anclar el inicio de la cadena de memoria.
- **Staircase Adaptativo:** Si se acumulan 2 fallos consecutivos asistidos, reducir un parámetro (primero retirar distractor ambiental; si persiste, retroceder temporalmente en span).

---

## 8. Especificación de Telemetría Clínica (CPT)

### Contrato de Datos del Ensayo (`TrialResult`)

```typescript
interface AnimalMemoryTrialResult {
  trialId: string;
  encounterId: string;
  level: number;
  span: number;
  presentedSequence: Array<'toucan' | 'monkey' | 'macaw' | 'frog' | 'jaguar'>;
  recalledSequence: Array<'toucan' | 'monkey' | 'macaw' | 'frog' | 'jaguar'>;
  ordinalCorrect: boolean[];       // [true, true, false]
  outcome: 'HIT' | 'INVERSION' | 'INTRUSION' | 'OMISSION';
  isSuccess: boolean;
  
  // Tiempos monotónicos reales (performance.now())
  stimulusOnsetsMonoMs: number[];
  stimulusEndsMonoMs: number[];
  recallReadyAtMonoMs: number;
  firstAttemptedTouchMonoMs?: number;
  firstAcceptedTouchMonoMs?: number;
  submittedAtMonoMs: number;
  
  // Métricas derivadas de rendimiento
  firstTouchLatencyMs: number;     // firstAcceptedTouch - recallReadyAt
  resolutionTimeMs: number;        // submittedAt - recallReadyAt
  anticipatoryTapCount: number;    // Pulsaciones antes de recallReadyAt o <150ms
  commissionCount: number;         // Selección de especies no presentes
  perseverationCount: number;      // Intentos repetidos de misma opción rechazada
  replayCount: number;             // 0 o 1
  assisted: boolean;               // True si usó reescucha o pista
  technicalValidity: 'VALID' | 'INTERRUPTED_PAUSE' | 'AUDIO_FAILURE';
}
```

---

## 9. Próximos Pasos y Hoja de Ruta de Implementación

1. **Sprint 1 (Contratos y Modelo):** Unificar la taxonomía canónica en `AnimalsGameModel`, erradicar traducciones silenciosas en `AudioEngine` e implementar reloj monotónico en `TelemetryEngine`.
2. **Sprint 2 (Ciclo Temporal y Control Táctil):** Integrar la máquina de estados estricta en `AnimalsGameCoordinator`, callbacks `onended` de audio, ranuras ordinales reversibles y botón explícito de confirmación.
3. **Sprint 3 (Progresión y Curva Adaptativa):** Configurar spans 2, 3 y 4 en niveles 1, 2 y 3 con límites de reescucha y scaffolding ante error.
4. **Sprint 4 (QA y Validación en Hardware Real):** Ejecutar batería TAP completa, verificación E2E en viewport landscape y prueba en teléfono físico Android.
