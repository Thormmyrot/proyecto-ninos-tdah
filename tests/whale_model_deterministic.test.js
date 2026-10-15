/**
 * Neuroaventura: Suite de Pruebas Deterministas del Modelo Ballenas (Tarea A-103)
 *
 * Cubre exhaustivamente y sin simulaciones engañosas:
 * 1. Inyección y seams del contrato GameModule (SystemClock, SystemRNG, SystemScheduler).
 * 2. Las 5 configuraciones de nivel (Aguas Mansas, Brisa de Galápagos, Arrecife de Lava y Coral,
 *    Santuario Marino, Tormenta de Fauna Galápagos), transiciones, live tuning y clamping.
 * 3. Spawn y Onset de Go (Ballenas) y No-Go (Distractores): pre-breach, umbral de visibilidad
 *    (alpha >= 0.05), entrada al viewport y registro milimétrico de marcas temporales.
 * 4. Hit-testing geométrico: hitboxes escalados por profundidad Z, pruebas en el borde interno y
 *    externo del radio, resolución de distancias múltiples y prioridad Go sobre No-Go.
 * 5. Outcomes clínicos completos:
 *    - HIT (acierto, TR medido, clínica, bonus de profundidad, meta de nivel y victoria).
 *    - COMMISSION (falsa alarma No-Go, reseteo de calma y penalización acotada).
 *    - OMISSION (omisión Go al sumergirse, conteo único, reseteo de calma).
 *    - EMPTY_TAP (disparo en agua vacía, sin penalización, reseteo de calma).
 * 6. Pausa determinista: invariancia de estado, detención de timers y actores, bloqueo de eventos pointer
 *    y reanudación suave sincronizando lastTime sin salto de delta.
 * 7. Limpieza y ciclo de vida (start, pause, resume, stop, destroy): idempotencia, cancelación de
 *    cuadros/temporizadores, desregistro de listeners y vaciado de referencias en memoria.
 * 8. Integración con TelemetryEngine y StorageRepository validando contratos de telemetría Go/No-Go.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

// El motor histórico usa el adaptador window para servicios globales; el runtime
// de navegador ya lo proporciona y el fixture lo modela explícitamente en Node.
globalThis.window = globalThis.window || globalThis;

if (!globalThis.localStorage) {
  const mockStorage = new Map();
  globalThis.localStorage = {
    getItem: (key) => mockStorage.get(key) || null,
    setItem: (key, val) => mockStorage.set(key, String(val)),
    removeItem: (key) => mockStorage.delete(key),
    clear: () => mockStorage.clear()
  };
}

// Carga de dependencias del modelo y contratos
await import('../app_estudiante/js/game_module.js');
await import('../app_estudiante/js/telemetry_engine.js');
await import('../app_estudiante/js/storage_repository.js');
await import('../app_estudiante/js/whale_canvas_engine.js');

const EngineClass = globalThis.WhaleCanvasEngine;
const WHALE_LEVELS = globalThis.WHALE_LEVELS;
const TelemetryEngine = globalThis.TelemetryEngine;
const StorageRepository = globalThis.StorageRepository;

/**
 * Reloj determinista con control explícito de avance.
 */
class DeterministicClock {
  constructor(initialMs = 1000) {
    this.currentMs = initialMs;
  }
  now() {
    return this.currentMs;
  }
  advance(ms) {
    this.currentMs += ms;
    return this.currentMs;
  }
  set(ms) {
    this.currentMs = ms;
    return this.currentMs;
  }
}

/**
 * Generador pseudoaleatorio determinista alimentado por cola programable o secuencia fija.
 */
class DeterministicRNG {
  constructor(sequence = [0.5]) {
    this.sequence = Array.isArray(sequence) ? [...sequence] : [sequence];
    this.index = 0;
    this.callCount = 0;
  }
  random() {
    this.callCount++;
    if (this.sequence.length === 0) return 0.5;
    const val = this.sequence[this.index % this.sequence.length];
    this.index++;
    return val;
  }
  setSequence(newSeq) {
    this.sequence = Array.isArray(newSeq) ? [...newSeq] : [newSeq];
    this.index = 0;
  }
}

/**
 * Planificador determinista de cuadros y temporizadores con seguimiento de identificadores.
 */
class DeterministicScheduler {
  constructor() {
    this.frames = new Map();
    this.cancelledFrames = [];
    this.timers = new Map();
    this.cancelledTimers = [];
    this.frameSeq = 0;
    this.timerSeq = 0;
  }
  requestFrame(cb) {
    const id = ++this.frameSeq;
    this.frames.set(id, cb);
    return id;
  }
  cancelFrame(id) {
    this.cancelledFrames.push(id);
    this.frames.delete(id);
  }
  setTimeout(cb, ms) {
    const id = ++this.timerSeq;
    this.timers.set(id, { cb, ms, id });
    return id;
  }
  clearTimeout(id) {
    this.cancelledTimers.push(id);
    this.timers.delete(id);
  }
  setInterval(cb, ms) {
    const id = ++this.timerSeq;
    this.timers.set(id, { cb, ms, id, interval: true });
    return id;
  }
  clearInterval(id) {
    this.cancelledTimers.push(id);
    this.timers.delete(id);
  }

  /**
   * Ejecuta los cuadros pendientes con la marca de tiempo provista.
   */
  flushFrames(timeMs) {
    const current = Array.from(this.frames.entries());
    this.frames.clear();
    for (const [_id, cb] of current) {
      cb(timeMs);
    }
  }

  /**
   * Ejecuta y remueve todos los temporizadores programados.
   */
  flushTimers() {
    const current = Array.from(this.timers.entries());
    this.timers.clear();
    for (const [_id, item] of current) {
      item.cb();
    }
  }
}

/**
 * Construye un Canvas falso robusto para pruebas con Proxy 2D Context y listeners DOM.
 */
function createFakeCanvas(width = 1200, height = 700) {
  const pointerListeners = new Set();
  const fakeGradient = { addColorStop: () => {} };
  const fakeCtx = new Proxy({}, {
    get: (_target, prop) => {
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
        return () => fakeGradient;
      }
      if (prop === 'measureText') {
        return () => ({ width: 50, actualBoundingBoxAscent: 10, actualBoundingBoxDescent: 2 });
      }
      return () => {};
    },
    set: () => true
  });

  const canvas = {
    width,
    height,
    getContext: (type) => (type === '2d' ? fakeCtx : null),
    addEventListener: (evt, handler) => {
      if (evt === 'pointerdown') pointerListeners.add(handler);
    },
    removeEventListener: (evt, handler) => {
      if (evt === 'pointerdown') pointerListeners.delete(handler);
    },
    dispatchEvent: (event) => {
      if (event.type === 'pointerdown') {
        for (const handler of pointerListeners) {
          handler(event);
        }
      }
    },
    getBoundingClientRect: () => ({
      left: 0,
      top: 0,
      width,
      height,
      right: width,
      bottom: height
    }),
    pointerListeners
  };

  return { canvas, fakeCtx, pointerListeners };
}

/**
 * Repositorio de almacenamiento simulado para pruebas de integración de telemetría.
 */
class MockStorageRepository {
  constructor() {
    this.savedEvents = [];
  }
  saveEvent(evt) {
    this.savedEvents.push(evt);
    return true;
  }
  clear() {
    this.savedEvents = [];
  }
}

// ============================================================================
// SUITE 1: Seams GameModule, Clock, RNG y Scheduler
// ============================================================================

test('A-103 Seams: Instanciación e inyección determinista de Clock, RNG y Scheduler', () => {
  const clock = new DeterministicClock(2500);
  const rng = new DeterministicRNG([0.33, 0.66]);
  const scheduler = new DeterministicScheduler();
  const { canvas, pointerListeners } = createFakeCanvas();

  const engine = new EngineClass(canvas, {}, { clock, rng, scheduler });

  // 1. Verificación de herencia y seams inyectados
  assert.equal(engine.clock, clock, 'clock debe ser la instancia inyectada');
  assert.equal(engine.rng, rng, 'rng debe ser la instancia inyectada');
  assert.equal(engine.scheduler, scheduler, 'scheduler debe ser la instancia inyectada');
  assert.equal(engine.now(), 2500, 'engine.now() delega en clock.now()');
  rng.setSequence([0.33, 0.66]);
  assert.equal(engine.random(), 0.33, 'engine.random() delega en rng.random()');
  assert.equal(engine.random(), 0.66, 'engine.random() avanza en la secuencia programada');

  // 2. Estado inicial estricto
  assert.equal(engine.isRunning, false, 'isRunning inicial debe ser false');
  assert.equal(engine.isPaused, false, 'isPaused inicial debe ser false');
  assert.equal(engine.isDestroyed, false, 'isDestroyed inicial debe ser false');
  assert.equal(engine.animId, null, 'animId inicial debe ser null');
  assert.equal(pointerListeners.size, 1, 'Debe registrarse 1 listener pointerdown en el canvas');

  // 3. Destrucción segura
  engine.destroy();
  assert.equal(engine.isDestroyed, true);
  assert.equal(pointerListeners.size, 0, 'destroy() debe retirar el listener pointerdown');
});
// ============================================================================
// SUITE 2: Las Cinco Configuraciones de Nivel (1 a 5)
// ============================================================================

test('A-103 Niveles: Las 5 configuraciones cumplen parámetros clínicos y progresión de dificultad', () => {
  assert.ok(Array.isArray(WHALE_LEVELS), 'WHALE_LEVELS debe ser un arreglo');
  assert.equal(WHALE_LEVELS.length, 5, 'Debe haber exactamente 5 niveles configurados');

  // Comprobar Niveles 1 al 5
  const [lvl1, lvl2, lvl3, lvl4, lvl5] = WHALE_LEVELS;

  // Nivel 1: Aguas Mansas (Calma absoluta, sin distractores concurrentes)
  assert.equal(lvl1.level, 1);
  assert.equal(lvl1.name, 'Aguas Mansas');
  assert.equal(lvl1.targetGoal, 5);
  assert.equal(lvl1.maxWhales, 1);
  assert.equal(lvl1.maxDistractors, 0, 'Nivel 1 no debe tener distractores');
  assert.equal(lvl1.whaleDuration, 3.5, 'Ventana de exposición más generosa en Nivel 1');
  assert.equal(lvl1.countdownTime, 120);

  // Nivel 2: Brisa de Galápagos (Introduce piquero patas azules)
  assert.equal(lvl2.level, 2);
  assert.equal(lvl2.name, 'Brisa de Galápagos');
  assert.equal(lvl2.targetGoal, 6);
  assert.equal(lvl2.maxWhales, 1);
  assert.equal(lvl2.maxDistractors, 3);
  assert.deepEqual(lvl2.distractorTypes, ['booby']);
  assert.equal(lvl2.whaleDuration, 3.2);

  // Nivel 3: Arrecife de Lava y Coral (Tortugas y cangrejos, concurrencia de 2 ballenas)
  assert.equal(lvl3.level, 3);
  assert.equal(lvl3.name, 'Arrecife de Lava y Coral');
  assert.equal(lvl3.targetGoal, 7);
  assert.equal(lvl3.maxWhales, 2);
  assert.equal(lvl3.maxDistractors, 5);
  assert.ok(lvl3.distractorTypes.includes('turtle'));
  assert.ok(lvl3.distractorTypes.includes('crab'));
  assert.equal(lvl3.whaleDuration, 2.8);

  // Nivel 4: Santuario Marino (Iguanas marinas nadadoras/basking, 7 distractores)
  assert.equal(lvl4.level, 4);
  assert.equal(lvl4.name, 'Santuario Marino');
  assert.equal(lvl4.targetGoal, 8);
  assert.equal(lvl4.maxWhales, 2);
  assert.equal(lvl4.maxDistractors, 7);
  assert.ok(lvl4.distractorTypes.includes('iguana'));
  assert.equal(lvl4.whaleDuration, 2.4);

  // Nivel 5: Tormenta de Fauna Galápagos (Desafío supremo, hasta 10 distractores, 3 ballenas simultáneas)
  assert.equal(lvl5.level, 5);
  assert.equal(lvl5.name, 'Tormenta de Fauna Galápagos');
  assert.equal(lvl5.targetGoal, 10);
  assert.equal(lvl5.maxWhales, 3);
  assert.equal(lvl5.maxDistractors, 10);
  assert.equal(lvl5.whaleDuration, 2.0, 'Ventana de exposición más rápida en Nivel 5');
  assert.equal(lvl5.actorSpeed, 1.75);
  assert.equal(lvl5.countdownTime, 80);

  // Verificación de monotonía en dificultad
  for (let i = 0; i < 4; i++) {
    assert.ok(WHALE_LEVELS[i].targetGoal < WHALE_LEVELS[i + 1].targetGoal, 'targetGoal debe crecer progresivamente');
    assert.ok(WHALE_LEVELS[i].whaleDuration >= WHALE_LEVELS[i + 1].whaleDuration, 'whaleDuration debe decrecer o mantenerse');
    assert.ok(WHALE_LEVELS[i].maxDistractors <= WHALE_LEVELS[i + 1].maxDistractors, 'maxDistractors debe ser no decreciente');
  }
});

test('A-103 Niveles: setLevel() conmuta niveles, limpia actores, dispara callbacks y aplica clamping', () => {
  const clock = new DeterministicClock(1000);
  const rng = new DeterministicRNG([0.5]);
  const scheduler = new DeterministicScheduler();
  const { canvas } = createFakeCanvas();

  const levelChanges = [];
  const engine = new EngineClass(canvas, {
    onLevelChange: (lvl, cfg) => {
      levelChanges.push({ lvl, name: cfg.name, targetGoal: cfg.targetGoal });
    }
  }, { clock, rng, scheduler });

  // 1. Conmutar a cada nivel 1..5
  for (let l = 1; l <= 5; l++) {
    engine.setLevel(l);
    assert.equal(engine.currentLevel, l);
    assert.equal(engine.levelConfig.level, l);
    assert.equal(engine.levelPhotos, 0, 'setLevel debe resetear levelPhotos a 0');
    assert.equal(engine.isLevelWon, false, 'setLevel debe resetear isLevelWon a false');
    assert.equal(engine.whales.length, 0, 'setLevel debe limpiar ballenas previas');
    assert.equal(engine.distractors.length, 0, 'setLevel debe limpiar distractores previos');
  }
  assert.equal(levelChanges.length, 5, 'Debe haber disparado onLevelChange en cada conmutación');

  // 2. Clamping por debajo de 1 y por encima de 5
  engine.setLevel(0);
  assert.equal(engine.currentLevel, 1, 'setLevel(0) debe clampear a nivel 1');

  engine.setLevel(-10);
  assert.equal(engine.currentLevel, 1, 'setLevel(-10) debe clampear a nivel 1');

  engine.setLevel(6);
  assert.equal(engine.currentLevel, 5, 'setLevel(6) debe clampear a nivel 5');

  engine.setLevel(99);
  assert.equal(engine.currentLevel, 5, 'setLevel(99) debe clampear a nivel 5');

  engine.destroy();
});

test('Sprint B: articulación visual de tortuga y delfín no muta coordenadas clínicas', () => {
  const clock = new DeterministicClock(1000);
  const rng = new DeterministicRNG([0.5]);
  const scheduler = new DeterministicScheduler();
  const { canvas } = createFakeCanvas(1200, 700);
  const engine = new EngineClass(canvas, {}, { clock, rng, scheduler });
  const turtle = {
    x: 420,
    y: 360,
    waterY: 360,
    scale: 0.8,
    facing: 1,
    flipperPhase: 1.4,
    onsetTimestamp: 1000
  };
  const dolphin = {
    x: 760,
    y: 310,
    waterY: 390,
    scale: 0.9,
    facing: -1,
    angle: 0.25,
    progress: 0.42,
    onsetTimestamp: 1000
  };
  const turtleClinicalState = { x: turtle.x, y: turtle.y, waterY: turtle.waterY, scale: turtle.scale };
  const dolphinClinicalState = { x: dolphin.x, y: dolphin.y, waterY: dolphin.waterY, scale: dolphin.scale, angle: dolphin.angle, progress: dolphin.progress };

  engine.renderTurtle(turtle);
  engine.renderDolphin(dolphin);

  assert.deepEqual(
    { x: turtle.x, y: turtle.y, waterY: turtle.waterY, scale: turtle.scale },
    turtleClinicalState,
    'El batido local de la tortuga no debe desplazar su root ni cambiar su escala'
  );
  assert.deepEqual(
    { x: dolphin.x, y: dolphin.y, waterY: dolphin.waterY, scale: dolphin.scale, angle: dolphin.angle, progress: dolphin.progress },
    dolphinClinicalState,
    'La articulación local del delfín no debe alterar trayectoria, orientación clínica ni progreso'
  );

  engine.destroy();
});

// ============================================================================
// SUITE 3: Spawn y Onset Determinista (Whale Go y Distractor No-Go)
// ============================================================================

test('A-103 Spawn y Onset: Ballena Jorobada (Go Target) cumple pre-breach y umbral de onset clínico', () => {
  const clock = new DeterministicClock(1000);
  const rng = new DeterministicRNG([0.5]);
  const scheduler = new DeterministicScheduler();
  const { canvas } = createFakeCanvas();

  const engine = new EngineClass(canvas, {}, { clock, rng, scheduler });
  engine.setLevel(1);
  engine.start();

  // Spawneo manual controlado
  engine.spawnWhale();
  assert.equal(engine.whales.length, 1);
  const w = engine.whales[0];

  // Fase 1: Pre-breach (anticipación subacuática de burbujas, no visible ni interactuable)
  assert.equal(w.isPreBreach, true, 'Debe iniciar en isPreBreach = true');
  assert.equal(w.preBreachTime, 0.55, 'Tiempo de preBreach establecido');
  assert.equal(w.onsetTimestamp, null, 'No debe tener onset en pre-breach');
  assert.equal(w.hitCaptured, false);

  // Intento de disparo durante pre-breach: debe ser ignorado por no haber emergido
  const preBreachTap = engine.processTapAt(w.x, w.y);
  assert.equal(preBreachTap.success, false);
  assert.equal(preBreachTap.type, 'empty', 'Toque durante preBreach se evalúa como mar en calma');
  assert.equal(w.hitCaptured, false);

  // Fase 2: Simular paso de tiempo hasta terminar pre-breach (0.55s)
  clock.advance(550);
  engine.updateWhales(0.55);

  assert.equal(w.isPreBreach, false, 'preBreachTime agotado, ballena emerge a superficie');
  assert.equal(w.progress, 0);

  // Fase 3: Cruce del umbral de visibilidad (alpha >= 0.05)
  // Con duration base ~3.5 / 0.85 = ~4.11s, tras dt = 0.05s:
  // p = 0.05 / 4.11 = 0.0121, alpha = 0.0121 / 0.12 = 0.101 >= 0.05
  clock.advance(50); // Clock ahora está en 1600 ms
  engine.updateWhales(0.05);

  assert.ok(w.alpha >= 0.05, `Alpha (${w.alpha}) debe cruzar umbral de visibilidad 0.05`);
  assert.equal(w.onsetTimestamp, 1600, 'onsetTimestamp debe registrar el tiempo exacto del reloj al cruzar umbral');

  // En cuadros subsecuentes, onsetTimestamp debe mantenerse estable (no sobreescribirse)
  clock.advance(100);
  engine.updateWhales(0.10);
  assert.equal(w.onsetTimestamp, 1600, 'onsetTimestamp no debe modificarse en cuadros posteriores');

  engine.destroy();
});

test('Ballenas visuales: deriva y bob no alteran coordenadas clínicas ni hit-testing', () => {
  const clock = new DeterministicClock(1000);
  const rng = new DeterministicRNG([0.5]);
  const scheduler = new DeterministicScheduler();
  const { canvas } = createFakeCanvas();
  const engine = new EngineClass(canvas, {}, { clock, rng, scheduler });

  engine.setLevel(1);
  engine.start();
  engine.spawnWhale();
  const w = engine.whales[0];
  w.behavior = 'spout_logging';

  engine.updateWhales(0.55);
  clock.advance(100);
  engine.updateWhales(0.1);

  const p = w.progress;
  const eased = p * p * (3 - (2 * p));
  const expectedX = w.startX + (w.targetX - w.startX) * eased;
  const expectedY = w.waterY - Math.sin(p * Math.PI) * (18 * w.z);

  assert.ok(Math.abs(w.x - expectedX) < 1e-9, 'w.x conserva la trayectoria clínica sin deriva visual');
  assert.ok(Math.abs(w.y - expectedY) < 1e-9, 'w.y conserva la trayectoria clínica sin bob visual');
  assert.notEqual(w.visualOffsetX, 0, 'la deriva expresiva existe como offset exclusivo de render');
  assert.notEqual(w.visualOffsetY, 0, 'el bob expresivo existe como offset exclusivo de render');

  const hit = engine.processTapAt(w.x, w.y);
  assert.equal(hit.type, 'hit', 'la hitbox permanece centrada en las coordenadas clínicas');
  engine.destroy();
});

test('A-103 Spawn y Onset: Distractores No-Go adquieren onset únicamente al ingresar en el viewport', () => {
  const clock = new DeterministicClock(2000);
  const rng = new DeterministicRNG([0.1]); // Provoca dir = -1 o spawneo controlado
  const scheduler = new DeterministicScheduler();
  const { canvas } = createFakeCanvas(1200, 700);

  const engine = new EngineClass(canvas, {}, { clock, rng, scheduler });
  engine.setLevel(2); // Level 2 spawns 'booby'
  engine.start();

  // Spawneo controlado de piquero
  engine.spawnDistractor('booby');
  assert.ok(engine.distractors.length >= 1, 'Debe haber spawneado bandada de boobies');

  const booby = engine.distractors[0];
  // Piquero inicia fuera de pantalla (por ejemplo x = -140 o x = width + 140)
  assert.ok(booby.x < 0 || booby.x > engine.width, 'Piquero inicia fuera de la pantalla');
  assert.equal(booby.onsetTimestamp, null, 'Distractor fuera de pantalla no tiene onsetTimestamp');

  // Tocarlo fuera de pantalla no debe contar como comisión
  const tapOffscreen = engine.processTapAt(booby.x, booby.y);
  assert.equal(tapOffscreen.type, 'empty', 'Toque fuera de pantalla o sin onset se descarta como agua');
  assert.equal(engine.commissions, 0);

  // Mover manualmente el distractor dentro del viewport con alpha suficiente
  booby.x = 200;
  booby.y = 150;
  clock.advance(300); // 2300 ms
  engine.updateDistractors(0.016);

  assert.equal(booby.onsetTimestamp, 2300, 'Distractor dentro del viewport adquiere onset exacto del reloj');

  engine.destroy();
});

// ============================================================================
// SUITE 4: Hit-Testing Geométrico y Prioridad Go sobre No-Go
// ============================================================================

test('A-103 Hit-Testing: Geometría de hitboxes por profundidad Z, tolerancia radial y prioridad Go', () => {
  const clock = new DeterministicClock(3000);
  const rng = new DeterministicRNG([0.5]);
  const scheduler = new DeterministicScheduler();
  const { canvas } = createFakeCanvas(1200, 700);

  const engine = new EngineClass(canvas, {}, { clock, rng, scheduler });
  engine.setLevel(3);
  engine.start();

  // 1. Hitbox de Ballena (hitRadius = 175 * w.scale)
  engine.spawnWhale();
  const w = engine.whales[0];
  w.isPreBreach = false;
  w.progress = 0.2;
  w.alpha = 1.0;
  w.onsetTimestamp = 3000;
  w.x = 500;
  w.y = 400;
  const whaleRadius = 175 * w.scale;

  // Click estrictamente fuera del radio de la ballena (+20 px más allá del radio)
  const tapMiss = engine.processTapAt(w.x + whaleRadius + 20, w.y);
  assert.equal(tapMiss.success, false);
  assert.equal(tapMiss.type, 'empty', 'Click fuera del hitRadius debe ser EMPTY_TAP');
  assert.equal(engine.totalHits, 0);

  // Click estrictamente dentro del radio de la ballena (al 80% del radio)
  const tapHit = engine.processTapAt(w.x + whaleRadius * 0.8, w.y);
  assert.equal(tapHit.success, true);
  assert.equal(tapHit.type, 'hit', 'Click dentro del hitRadius debe ser HIT');
  assert.equal(engine.totalHits, 1);

  // 2. Prioridad Go (Ballena) frente a No-Go (Distractor) superpuestos en las mismas coordenadas
  engine.whales = [];
  engine.distractors = [];

  // Spawn ballena y distractor en el mismo punto exacto (600, 350)
  const sharedX = 600;
  const sharedY = 350;

  const targetWhale = {
    x: sharedX,
    y: sharedY,
    scale: 1.0,
    z: 0.8,
    isPreBreach: false,
    hitCaptured: false,
    onsetTimestamp: 3100,
    progress: 0.3,
    behavior: 'breach'
  };
  const overlappingDistractor = {
    type: 'turtle',
    x: sharedX,
    y: sharedY,
    scale: 1.0,
    z: 0.8,
    alpha: 1.0,
    progress: 0.3,
    onsetTimestamp: 3100
  };

  engine.whales.push(targetWhale);
  engine.distractors.push(overlappingDistractor);

  const priorityTap = engine.processTapAt(sharedX, sharedY);
  assert.equal(priorityTap.success, true);
  assert.equal(priorityTap.type, 'hit', 'El target Go debe tener prioridad estricta sobre el distractor No-Go');
  assert.equal(targetWhale.hitCaptured, true);
  assert.equal(engine.commissions, 0, 'No debe disparar comisión al capturar ballena sobre distractor');

  // 3. Resolución multi-ballena: selecciona la ballena más cercana al punto de impacto
  engine.whales = [];
  const whaleA = { x: 300, y: 400, scale: 1.0, z: 0.8, isPreBreach: false, hitCaptured: false, onsetTimestamp: 3200, progress: 0.4, behavior: 'fluke_dive' };
  const whaleB = { x: 450, y: 400, scale: 1.0, z: 0.8, isPreBreach: false, hitCaptured: false, onsetTimestamp: 3200, progress: 0.4, behavior: 'breach' };
  engine.whales.push(whaleA, whaleB);

  // Click en (440, 400), mucho más cerca de B (10 px) que de A (140 px)
  const multiTap = engine.processTapAt(440, 400);
  assert.equal(multiTap.success, true);
  assert.equal(whaleB.hitCaptured, true, 'Debe capturar la ballena B por menor distancia euclidiana');
  assert.equal(whaleA.hitCaptured, false, 'Ballena A no debe ser capturada');

  engine.destroy();
});

// ============================================================================
// SUITE 5: Outcomes Clínicos: HIT, COMMISSION, OMISSION y EMPTY_TAP
// ============================================================================

test('A-103 Outcome HIT: Cálculo exacto de TR, bonificación clínica, streak y victoria de nivel', () => {
  const clock = new DeterministicClock(1000);
  const rng = new DeterministicRNG([0.5]);
  const scheduler = new DeterministicScheduler();
  const { canvas } = createFakeCanvas(1200, 700);

  let onHitPayload = null;
  let victoryPayload = null;

  const engine = new EngineClass(canvas, {
    onHit: (score, hits, photos, goal, streak) => {
      onHitPayload = { score, hits, photos, goal, streak };
    },
    onLevelComplete: (lvl, finalScore, meta) => {
      victoryPayload = { lvl, finalScore, meta };
    }
  }, { clock, rng, scheduler });

  engine.setLevel(1);
  engine.levelConfig.targetGoal = 2; // Meta corta para probar victoria
  engine.start();

  // Configurar ballena activa con onset a los 1000 ms
  const w1 = {
    x: 400,
    y: 350,
    scale: 1.0,
    z: 0.5, // z < 0.6 otorga bonus de profundidad (+6)
    isPreBreach: false,
    hitCaptured: false,
    onsetTimestamp: 1000,
    progress: 0.25,
    behavior: 'breach' // 20 puntos base
  };
  engine.whales.push(w1);

  // Disparo exacto a los 1385 ms (TR esperado = 385 ms)
  clock.set(1385);
  const hitResult = engine.processTapAt(400, 350);

  // Verificaciones del hit 1
  assert.equal(hitResult.success, true);
  assert.equal(hitResult.type, 'hit');
  assert.equal(w1.hitCaptured, true);
  assert.equal(engine.totalHits, 1);
  assert.equal(engine.levelPhotos, 1);
  assert.equal(engine.calmStreak, 1);

  // Puntos: 20 base + 6 (enfoque lejano z < 0.6) + 5 (diana directa dist < 70) = 31 pts
  assert.equal(engine.score, 31);
  assert.deepEqual(onHitPayload, {
    score: 31,
    hits: 1,
    photos: 1,
    goal: 2,
    streak: 1
  });

  // Registro clínico
  assert.equal(engine.clinicalLogs.length, 1);
  assert.equal(engine.clinicalLogs[0].tr, 385, 'TR clínico debe ser exactamente 385 ms');
  assert.equal(engine.clinicalLogs[0].behavior, 'breach');

  // Intento de re-disparo sobre la misma ballena ya capturada
  const reHit = engine.processTapAt(400, 350);
  assert.equal(reHit.type, 'empty', 'Re-disparo a ballena ya capturada se ignora');
  assert.equal(engine.totalHits, 1, 'totalHits no debe duplicarse');

  // Hit 2 para alcanzar targetGoal y disparar victoria
  const w2 = {
    x: 600,
    y: 350,
    scale: 1.0,
    z: 0.8,
    isPreBreach: false,
    hitCaptured: false,
    onsetTimestamp: 1500,
    progress: 0.3,
    behavior: 'fluke_dive'
  };
  engine.whales.push(w2);
  clock.set(1850);
  engine.processTapAt(600, 350);

  assert.equal(engine.levelPhotos, 2, 'Alcanzó targetGoal');
  assert.equal(engine.isLevelWon, true, 'isLevelWon debe activarse');
  assert.ok(engine.victoryTimeout !== null, 'victoryTimeout debe programarse con el scheduler');

  // Ejecutar temporizador de victoria (1200ms)
  scheduler.flushTimers();
  assert.ok(victoryPayload !== null, 'onLevelComplete debe haberse invocado');
  assert.equal(victoryPayload.lvl, 1);
  assert.equal(victoryPayload.meta.photos, 2);
  assert.equal(victoryPayload.meta.nextLevel, 2);

  // Posterior a la victoria, cualquier toque retorna 'won'
  const wonTap = engine.processTapAt(500, 300);
  assert.equal(wonTap.type, 'won');

  engine.destroy();
});

test('A-103 Outcome COMMISSION: Detección No-Go, penalización y rotura de calmStreak', () => {
  const clock = new DeterministicClock(1000);
  const rng = new DeterministicRNG([0.5]);
  const scheduler = new DeterministicScheduler();
  const { canvas } = createFakeCanvas(1200, 700);

  let commissionReported = null;

  const engine = new EngineClass(canvas, {
    onCommission: (type, score) => {
      commissionReported = { type, score };
    }
  }, { clock, rng, scheduler });

  engine.setLevel(2);
  engine.start();

  // Establecer racha y puntuación previa
  engine.score = 10;
  engine.calmStreak = 4;

  const distractor = {
    type: 'booby',
    x: 400,
    y: 200,
    scale: 1.0,
    z: 0.8,
    alpha: 1.0,
    progress: 0.4,
    onsetTimestamp: 1000
  };
  engine.distractors.push(distractor);

  // Click sobre el piquero
  const tap = engine.processTapAt(400, 200);

  assert.equal(tap.success, false);
  assert.equal(tap.type, 'commission');
  assert.equal(engine.commissions, 1, 'commissions debe incrementarse a 1');
  assert.equal(engine.calmStreak, 0, 'calmStreak debe reiniciarse a 0 tras comisión');
  assert.equal(engine.score, 8, 'Puntuación penalizada en 2 puntos (10 - 2 = 8)');
  assert.deepEqual(commissionReported, { type: 'booby', score: 8 });

  // Penalización con puntuación baja no debe dar números negativos
  engine.score = 1;
  engine.processTapAt(400, 200);
  assert.equal(engine.score, 0, 'Puntuación nunca debe descender de 0');

  engine.destroy();
});

test('A-103 Outcome OMISSION: Ballena que se sumerge sin disparo cuenta exactamente una omisión', () => {
  const clock = new DeterministicClock(1000);
  const rng = new DeterministicRNG([0.5]);
  const scheduler = new DeterministicScheduler();
  const { canvas } = createFakeCanvas(1200, 700);

  let omissionsReported = 0;

  const engine = new EngineClass(canvas, {
    onOmission: () => {
      omissionsReported++;
    }
  }, { clock, rng, scheduler });

  engine.setLevel(1);
  engine.start();
  engine.calmStreak = 3;

  // Ballena visible en superficie
  const whale = {
    id: 1,
    x: 500,
    y: 350,
    waterY: 350,
    scale: 1.0,
    z: 0.8,
    isPreBreach: false,
    hitCaptured: false,
    omissionCounted: false,
    returnedToWater: false,
    onsetTimestamp: 1000,
    progress: 0.95,
    duration: 3.0,
    behavior: 'breach'
  };
  engine.whales.push(whale);

  // Cuadro que hace cruzar progress >= 1.0 (retorno al agua)
  // dt = 0.2s -> progress pasa a 0.95 + (0.2 / 3.0) = 1.016 >= 1.0
  clock.advance(200);
  engine.updateWhales(0.2);

  assert.equal(whale.returnedToWater, true, 'Debe marcar returnedToWater');
  assert.equal(whale.omissionCounted, true, 'Debe marcar omissionCounted');
  assert.equal(engine.omissions, 1, 'omissions debe incrementarse en 1');
  assert.equal(engine.calmStreak, 0, 'calmStreak debe reiniciarse a 0');
  assert.equal(omissionsReported, 1, 'Callback onOmission debe invocarse');

  // En cuadros subsecuentes donde progress sigue avanzando hacia 1.35, NO debe volver a contarse
  clock.advance(200);
  engine.updateWhales(0.2);
  assert.equal(engine.omissions, 1, 'omissions no debe contarse más de una vez');
  assert.equal(omissionsReported, 1);

  // Caso: Si la ballena ya había sido capturada (hitCaptured = true), no debe generar omisión al sumergirse
  const capturedWhale = {
    id: 2,
    x: 600,
    y: 350,
    waterY: 350,
    scale: 1.0,
    z: 0.8,
    isPreBreach: false,
    hitCaptured: true,
    omissionCounted: false,
    returnedToWater: false,
    onsetTimestamp: 1000,
    progress: 0.98,
    duration: 3.0,
    behavior: 'fluke_dive'
  };
  engine.whales.push(capturedWhale);
  clock.advance(200);
  engine.updateWhales(0.2);

  assert.equal(capturedWhale.returnedToWater, true);
  assert.equal(capturedWhale.omissionCounted, false, 'No debe contar omisión en ballena ya fotografiada');
  assert.equal(engine.omissions, 1, 'Total de omisiones permanece inalterado');

  engine.destroy();
});

test('A-103 Outcome EMPTY_TAP: Toque en agua sin actores rompe racha sin penalizar puntaje', () => {
  const clock = new DeterministicClock(1000);
  const rng = new DeterministicRNG([0.5]);
  const scheduler = new DeterministicScheduler();
  const { canvas } = createFakeCanvas(1200, 700);

  let missScoreReported = null;

  const engine = new EngineClass(canvas, {
    onMiss: (score) => {
      missScoreReported = score;
    }
  }, { clock, rng, scheduler });

  engine.setLevel(1);
  engine.start();

  engine.score = 25;
  engine.calmStreak = 5;
  engine.whales = [];
  engine.distractors = [];

  const tap = engine.processTapAt(700, 400);

  assert.equal(tap.success, false);
  assert.equal(tap.type, 'empty');
  assert.equal(engine.score, 25, 'Score no debe descontarse por disparar en agua vacía');
  assert.equal(engine.calmStreak, 0, 'calmStreak debe restablecerse a 0');
  assert.equal(engine.totalHits, 0);
  assert.equal(engine.commissions, 0);
  assert.equal(engine.omissions, 0);
  assert.equal(missScoreReported, 25);

  engine.destroy();
});

test('Sprint C: cada pulsación conserva feedback localizado y un único audio/háptica sin ocultar la escena', () => {
  const clock = new DeterministicClock(2000);
  const rng = new DeterministicRNG([0.5]);
  const scheduler = new DeterministicScheduler();
  const { canvas } = createFakeCanvas(1200, 700);
  const win = globalThis.window || globalThis;
  const originalAudio = win.audioEngine;
  const calls = { shutter: 0, positive: 0, alert: 0, haptic: [] };
  win.audioEngine = {
    startOceanAmbience: () => {},
    stopOceanAmbience: () => {},
    playCameraShutter: () => { calls.shutter++; },
    playPositiveReward: () => { calls.positive++; },
    playMildAlert: () => { calls.alert++; },
    triggerHaptic: (pattern) => { calls.haptic.push(pattern); }
  };

  try {
    const engine = new EngineClass(canvas, {}, { clock, rng, scheduler });
    engine.setLevel(1);
    engine.start();

    const whale = {
      id: 'SPRINT_C_GO', x: 300, y: 300, scale: 1, z: 0.8,
      isPreBreach: false, hitCaptured: false, onsetTimestamp: 1800,
      progress: 0.2, behavior: 'breach'
    };
    engine.whales.push(whale);
    assert.equal(engine.processTapAt(300, 300).type, 'hit');

    engine.whales.length = 0;
    engine.distractors.push({
      id: 'SPRINT_C_NOGO', type: 'turtle', x: 600, y: 300,
      scale: 1, z: 0.8, alpha: 1, progress: 0.2, onsetTimestamp: 1900
    });
    assert.equal(engine.processTapAt(600, 300).type, 'commission');

    engine.distractors.length = 0;
    assert.equal(engine.processTapAt(900, 500).type, 'empty');

    assert.equal(calls.shutter, 3, 'cada pulsación produce un único obturador');
    assert.equal(calls.positive, 0, 'el hit no superpone un segundo sonido');
    assert.equal(calls.alert, 0, 'comisión y vacío no superponen una alerta');
    assert.deepEqual(calls.haptic, [[18], [18], [18]], 'cada pulsación produce una sola háptica breve');
    assert.equal(engine.screenShake, 0, 'el feedback no sacude la escena');
    assert.equal(engine.irisElapsed, engine.irisTime, 'el iris global permanece abierto');
    assert.ok(engine.flashAlpha <= 0.20, 'el flash global permanece discreto');
    assert.equal(engine.activeReticle.badgeText, '🌊 ¡MAR EN CALMA! (TOCA SOBRE LA BALLENA)');

    engine.destroy();
  } finally {
    win.audioEngine = originalAudio;
  }
});

// ============================================================================
// SUITE 6: Pausa Determinista, Bloqueo de Entrada y Sincronización Temporal
// ============================================================================

test('A-103 Pausa: Congela progreso de juego y actores, bloquea entrada y reanuda sincronizado', () => {
  const clock = new DeterministicClock(1000);
  const rng = new DeterministicRNG([0.5]);
  const scheduler = new DeterministicScheduler();
  const { canvas, pointerListeners } = createFakeCanvas(1200, 700);

  const engine = new EngineClass(canvas, {}, { clock, rng, scheduler });
  engine.setLevel(1);
  engine.start();

  // Configurar ballena en movimiento
  const whale = {
    x: 400,
    y: 350,
    scale: 1.0,
    z: 0.8,
    isPreBreach: false,
    hitCaptured: false,
    onsetTimestamp: 1000,
    progress: 0.30,
    duration: 3.0,
    behavior: 'breach',
    waterY: 350,
    startX: 200,
    targetX: 800
  };
  engine.whales.push(whale);

  // 1. Activar pausa e idempotencia
  engine.pause();
  assert.equal(engine.isPaused, true);
  engine.pause();
  assert.equal(engine.isPaused, true, 'pause() repetido es idempotente');

  // 2. Simular cuadro durante la pausa (500 ms después)
  const initialGameTime = engine.gameTime;
  const initialProgress = whale.progress;
  clock.advance(500);
  scheduler.flushFrames(clock.now());

  assert.equal(engine.gameTime, initialGameTime, 'gameTime no debe avanzar en pausa');
  assert.equal(whale.progress, initialProgress, 'Progreso de la ballena debe permanecer congelado en pausa');

  // 3. Bloqueo de entrada en pausa vía listener pointerdown
  const mockPointerEvent = {
    clientX: 400,
    clientY: 350,
    type: 'pointerdown'
  };
  for (const listener of pointerListeners) {
    listener(mockPointerEvent);
  }
  assert.equal(whale.hitCaptured, false, 'Listener pointerdown no debe procesar disparos en pausa');

  // Bloqueo de entrada vía processTapAt directo
  const directTapInPause = engine.processTapAt(400, 350);
  assert.equal(directTapInPause.success, false);
  assert.equal(directTapInPause.type, 'paused', 'processTapAt en pausa retorna type: "paused"');
  assert.equal(whale.hitCaptured, false);

  // Bloqueo de entrada vía takePhoto
  const takePhotoInPause = engine.takePhoto();
  assert.equal(takePhotoInPause.success, false);
  assert.equal(takePhotoInPause.type, 'paused');

  // 4. Reanudación e idempotencia
  clock.advance(2000); // 2 segundos en pausa
  engine.resume();
  assert.equal(engine.isPaused, false);
  assert.equal(engine.lastTime, clock.now(), 'resume() debe sincronizar lastTime con el reloj actual');

  engine.resume();
  assert.equal(engine.isPaused, false, 'resume() repetido es idempotente');

  // Primer cuadro tras reanudar: dt debe calcularse desde lastTime sincronizado, sin salto artificial
  clock.advance(16);
  scheduler.flushFrames(clock.now());

  assert.ok(engine.gameTime > initialGameTime, 'gameTime debe reanudar su avance');
  assert.ok(engine.gameTime - initialGameTime < 0.1, 'El delta de avance debe ser el de un cuadro (~16ms), sin saltos');

  engine.destroy();
});

// ============================================================================
// SUITE 7: Cleanup y Ciclo de Vida Completo (Idempotencia y Recursos)
// ============================================================================

test('A-103 Lifecycle: start, stop y destroy son idempotentes, cancelan frames y limpian estado', () => {
  const clock = new DeterministicClock(1000);
  const rng = new DeterministicRNG([0.5]);
  const scheduler = new DeterministicScheduler();
  const { canvas, pointerListeners } = createFakeCanvas(1200, 700);

  const engine = new EngineClass(canvas, {}, { clock, rng, scheduler });

  // 1. start() e idempotencia
  engine.start();
  assert.equal(engine.isRunning, true);
  const frame1 = engine.animId;
  assert.ok(frame1 !== null);

  engine.start();
  assert.equal(engine.animId, frame1, 'start() subsecuente no debe generar un nuevo animId');

  // Poblar arrays de simulación
  engine.whales.push({ id: 1 });
  engine.distractors.push({ id: 2 });
  engine.particles.push({ x: 0 });
  engine.polaroids.push({ id: 3 });
  engine.clinicalLogs.push({ tr: 200 });

  // 2. Programar victoria para validar cancelación de timeout en stop()
  engine.triggerLevelVictory();
  assert.ok(engine.victoryTimeout !== null);
  const victoryId = engine.victoryTimeout;

  // 3. stop() e idempotencia
  engine.stop();
  assert.equal(engine.isRunning, false);
  assert.equal(engine.animId, null);
  assert.equal(engine.victoryTimeout, null);
  assert.ok(scheduler.cancelledFrames.includes(frame1), 'stop() cancela animId en scheduler');
  assert.ok(scheduler.cancelledTimers.includes(victoryId), 'stop() cancela victoryTimeout en scheduler');

  engine.stop();
  assert.equal(engine.isRunning, false, 'stop() repetido es seguro');

  // 4. destroy() e idempotencia
  assert.equal(pointerListeners.size, 1);
  engine.destroy();
  assert.equal(engine.isDestroyed, true);
  assert.equal(pointerListeners.size, 0, 'destroy() desvincula el listener pointerdown');

  // Vaciado de colecciones de memoria
  assert.equal(engine.whales.length, 0, 'destroy() vacía whales');
  assert.equal(engine.distractors.length, 0, 'destroy() vacía distractores');
  assert.equal(engine.particles.length, 0, 'destroy() vacía particles');
  assert.equal(engine.polaroids.length, 0, 'destroy() vacía polaroids');
  assert.equal(engine.clinicalLogs.length, 0, 'destroy() vacía clinicalLogs');

  engine.destroy();
  assert.equal(engine.isDestroyed, true, 'destroy() repetido es idempotente');

  // Intentos de operar motor destruido deben ser no-ops seguros
  engine.start();
  assert.equal(engine.isRunning, false, 'start() sobre motor destruido no tiene efecto');

  engine.pause();
  assert.equal(engine.isPaused, false, 'pause() sobre motor destruido no tiene efecto');

  engine.resume();
  assert.equal(engine.isPaused, false, 'resume() sobre motor destruido no tiene efecto');

  const destroyedTap = engine.processTapAt(200, 200);
  assert.equal(destroyedTap.success, false);
  assert.equal(destroyedTap.type, 'destroyed');
});

// ============================================================================
// SUITE 8: Integración Telemetría (TelemetryEngine + StorageRepository)
// ============================================================================

test('A-103 Telemetría: Registra eventos de ensayo para HIT, COMMISSION, OMISSION y EMPTY_TAP con esquema válido', () => {
  const clock = new DeterministicClock(5000);
  const rng = new DeterministicRNG([0.5]);
  const scheduler = new DeterministicScheduler();
  const { canvas } = createFakeCanvas(1200, 700);

  const mockStorage = new MockStorageRepository();

  // Inyectar en el entorno global para que WhaleCanvasEngine los resuelva
  const win = (typeof window !== 'undefined' ? window : (globalThis.window || globalThis));
  win.TelemetryEngine = TelemetryEngine;
  win.StorageRepository = mockStorage;
  win.sessionState = { sessionId: 'SES_TEST_A103' };
  globalThis.TelemetryEngine = TelemetryEngine;
  globalThis.StorageRepository = mockStorage;
  globalThis.sessionState = win.sessionState;

  const engine = new EngineClass(canvas, {}, { clock, rng, scheduler });
  engine.setLevel(1);
  engine.start();

  // 1. Ensayo HIT
  const whale = {
    x: 300,
    y: 300,
    scale: 1.0,
    z: 0.8,
    isPreBreach: false,
    hitCaptured: false,
    onsetTimestamp: 5000,
    progress: 0.2,
    behavior: 'breach'
  };
  engine.whales.push(whale);
  clock.set(5340); // TR = 340ms
  engine.processTapAt(300, 300);

  // 2. Ensayo COMMISSION
  const distractor = {
    type: 'booby',
    x: 600,
    y: 250,
    scale: 1.0,
    z: 0.8,
    alpha: 1.0,
    progress: 0.3,
    onsetTimestamp: 5400
  };
  engine.distractors.push(distractor);
  clock.set(5600);
  engine.processTapAt(600, 250);

  // 3. Ensayo EMPTY_TAP
  clock.set(5800);
  engine.processTapAt(800, 600);

  // 4. Ensayo OMISSION
  const omittedWhale = {
    id: 99,
    x: 400,
    y: 350,
    waterY: 350,
    scale: 1.0,
    z: 0.8,
    isPreBreach: false,
    hitCaptured: false,
    omissionCounted: false,
    returnedToWater: false,
    onsetTimestamp: 5000,
    progress: 0.96,
    duration: 2.0,
    behavior: 'fluke_dive'
  };
  engine.whales.push(omittedWhale);
  clock.advance(100);
  engine.updateWhales(0.1); // progress pasa de 1.0 -> genera omisión

  // Verificación de los 4 eventos persistidos en StorageRepository
  assert.equal(mockStorage.savedEvents.length, 4, 'Deben haberse registrado 4 eventos de ensayo');

  const [evtHit, evtComm, evtEmpty, evtOmiss] = mockStorage.savedEvents;

  // Verificación evento HIT
  assert.equal(evtHit.sessionId, 'SES_TEST_A103');
  assert.equal(evtHit.game, 'BALLENAS_CPT');
  assert.equal(evtHit.action, 'TAP');
  assert.equal(evtHit.isTarget, true);
  assert.equal(evtHit.outcome, 'HIT');
  assert.equal(evtHit.rawReactionTimeMs, 340);
  assert.equal(evtHit.schemaVersion, '1.0.0');

  // Verificación evento COMMISSION
  assert.equal(evtComm.action, 'TAP');
  assert.equal(evtComm.isTarget, false);
  assert.equal(evtComm.outcome, 'COMMISSION');
  assert.equal(evtComm.stimulusType, 'booby');

  // Verificación evento EMPTY_TAP
  assert.equal(evtEmpty.action, 'TAP');
  assert.equal(evtEmpty.stimulusType, 'WATER_EMPTY');
  assert.equal(evtEmpty.isTarget, false);

  // Verificación evento OMISSION
  assert.equal(evtOmiss.action, 'NO_ACTION');
  assert.equal(evtOmiss.isTarget, true);
  assert.equal(evtOmiss.outcome, 'OMISSION');
  assert.equal(evtOmiss.stimulusType, 'fluke_dive');

  engine.destroy();
});

test('A-116 Integración real: motor -> TelemetryEngine -> StorageRepository conserva onset observado y persistencia consultable', async () => {
  const clock = new DeterministicClock(10000);
  const rng = new DeterministicRNG([0.5]);
  const scheduler = new DeterministicScheduler();
  const { canvas } = createFakeCanvas(1200, 700);
  const win = globalThis.window || globalThis;
  const originalTelemetry = win.TelemetryEngine;
  const originalStorage = win.StorageRepository;
  const originalSession = win.sessionState;

  await StorageRepository.clearLocalData();
  StorageRepository.memoryCache.clear();
  win.TelemetryEngine = TelemetryEngine;
  win.StorageRepository = StorageRepository;
  win.sessionState = { sessionId: 'SES_A116_INTEGRATION' };

  try {
    const engine = new EngineClass(canvas, {}, { clock, rng, scheduler });
    engine.setLevel(1);
    engine.start();
    engine.whales.push({
      id: 'A116_GO_1', x: 300, y: 300, scale: 1, z: 0.8,
      isPreBreach: false, hitCaptured: false, onsetTimestamp: 10000,
      progress: 0.2, behavior: 'breach'
    });

    clock.set(10420);
    const result = engine.processTapAt(300, 300);
    assert.equal(result.type, 'hit');

    await new Promise(resolve => setTimeout(resolve, 0));
    const persisted = await StorageRepository.getAllEvents('SES_A116_INTEGRATION');
    assert.equal(persisted.length, 1, 'El evento del motor debe ser consultable desde el repositorio real');
    assert.equal(persisted[0].schemaVersion, '1.0.0');
    assert.equal(persisted[0].outcome, 'HIT');
    assert.equal(persisted[0].action, 'TAP');
    assert.equal(persisted[0].onsetTimestamp, 10000, 'onset debe ser el timestamp observado por el motor');
    assert.equal(persisted[0].tapTimestamp, 10420);
    assert.equal(persisted[0].rawReactionTimeMs, 420);
    assert.equal(persisted[0].sessionId, 'SES_A116_INTEGRATION');
    engine.destroy();
  } finally {
    win.TelemetryEngine = originalTelemetry;
    win.StorageRepository = originalStorage;
    win.sessionState = originalSession;
    await StorageRepository.clearLocalData();
    StorageRepository.memoryCache.clear();
  }
});

// ============================================================================
// SUITE 9: Dimensiones Lógicas de Renderizado y Backing Cache DPR (A-113)
// ============================================================================

test('A-120: rig visual de ballena evoluciona sin alterar progress clínico', () => {
  const { canvas } = createFakeCanvas(1200, 700);
  const engine = new EngineClass(canvas, {}, {
    clock: new DeterministicClock(1000),
    rng: new DeterministicRNG([0.2, 0.4, 0.6]),
    scheduler: new DeterministicScheduler()
  });
  engine.setLevel(1);
  const whale = {
    id: 'A120_VISUAL',
    x: 200,
    y: 300,
    startX: 200,
    targetX: 800,
    waterY: 330,
    scale: 1,
    z: 0.9,
    facing: 1,
    progress: 0.2,
    duration: 3,
    behavior: 'breach',
    isPreBreach: false,
    hitCaptured: false,
    onsetTimestamp: 1000,
    visualPhase: 0.2,
    visualSpeed: 3,
    impactPulse: 0,
    bodyRoll: 0
  };
  engine.whales.push(whale);
  const progressBefore = whale.progress;
  const phaseBefore = whale.visualPhase;
  engine.updateWhales(0.2);
  assert.equal(whale.progress, progressBefore + (0.2 / whale.duration));
  assert.ok(whale.visualPhase > phaseBefore, 'La fase visual debe avanzar independientemente');
  assert.notEqual(whale.bodyRoll, 0, 'El cuerpo debe adquirir una oscilación secundaria');
  assert.ok(whale.x > whale.startX && whale.x < whale.targetX, 'La trayectoria suavizada debe permanecer en rango');
  engine.destroy();
});

test('A-113: WhaleCanvasEngine dibuja bgCanvas y bgBowCanvas en render() con dimensiones lógicas this.width/this.height', () => {
  const recordedDrawImages = [];
  const fakeCtx = new Proxy({}, {
    get: (_target, prop) => {
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
        return () => ({ addColorStop: () => {} });
      }
      if (prop === 'measureText') {
        return () => ({ width: 50, actualBoundingBoxAscent: 10, actualBoundingBoxDescent: 2 });
      }
      if (prop === 'drawImage') {
        return (...args) => {
          recordedDrawImages.push(args);
        };
      }
      return () => {};
    },
    set: () => true
  });

  const canvas = {
    width: 2400,
    height: 1400,
    clientWidth: 1200,
    clientHeight: 700,
    style: {},
    getContext: (type) => (type === '2d' ? fakeCtx : null),
    addEventListener: () => {},
    removeEventListener: () => {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1200, height: 700, right: 1200, bottom: 700 })
  };

  const engine = new EngineClass(canvas, {}, {
    dpr: 2,
    width: 1200,
    height: 700,
    clock: new DeterministicClock(),
    rng: new DeterministicRNG(),
    scheduler: new DeterministicScheduler()
  });

  // Simular caché rasterizada a resolución de backing store (width * dpr, height * dpr)
  const fakeBgCanvas = { width: 2400, height: 1400, isBgCanvas: true };
  const fakeBgBowCanvas = { width: 2400, height: 1400, isBgBowCanvas: true };

  engine.bgCanvas = fakeBgCanvas;
  engine.bgBowCanvas = fakeBgBowCanvas;

  engine.render();

  // 1. Debe haber dibujado bgCanvas con dimensiones lógicas explícitas (0, 0, 1200, 700)
  // en lugar de dejar el tamaño natural (que duplicaría la escala en DPR > 1)
  const bgDraw = recordedDrawImages.find(args => args[0] === fakeBgCanvas);
  assert.ok(bgDraw, 'render() debe invocar drawImage para bgCanvas');
  assert.equal(bgDraw.length, 5, 'drawImage para bgCanvas debe invocarse con 5 argumentos (img, x, y, width, height)');
  assert.equal(bgDraw[1], 0, 'Coordenada x debe ser 0');
  assert.equal(bgDraw[2], 0, 'Coordenada y debe ser 0');
  assert.equal(bgDraw[3], 1200, 'Ancho de destino debe ser la dimensión lógica this.width');
  assert.equal(bgDraw[4], 700, 'Alto de destino debe ser la dimensión lógica this.height');

  // 2. renderBoatBowForeground() debe ser coherente y también usar dimensiones lógicas
  const bgBowDraw = recordedDrawImages.find(args => args[0] === fakeBgBowCanvas);
  assert.ok(bgBowDraw, 'renderBoatBowForeground() debe invocar drawImage para bgBowCanvas');
  assert.equal(bgBowDraw.length, 5, 'drawImage para bgBowCanvas debe invocarse con 5 argumentos (img, x, y, width, height)');
  assert.equal(bgBowDraw[1], 0, 'Coordenada x debe ser 0');
  assert.equal(bgBowDraw[2], 0, 'Coordenada y debe ser 0');
  assert.equal(bgBowDraw[3], 1200, 'Ancho de destino debe ser la dimensión lógica this.width');
  assert.equal(bgBowDraw[4], 700, 'Alto de destino debe ser la dimensión lógica this.height');

  // 3. Comprobar coherencia con fallback bgImage (cuando las cachés de canvas no existen)
  recordedDrawImages.length = 0;
  engine.bgCanvas = null;
  engine.bgBowCanvas = null;
  engine.bgLoaded = true;
  const fakeBgImage = { width: 1920, height: 1080, isBgImage: true };
  engine.bgImage = fakeBgImage;

  engine.render();

  const bgImageDraws = recordedDrawImages.filter(args => args[0] === fakeBgImage);
  assert.ok(bgImageDraws.length >= 2, 'render() y renderBoatBowForeground() deben dibujar bgImage como fallback');
  for (const draw of bgImageDraws) {
    assert.equal(draw[1], 0, 'Coordenada x debe ser 0');
    assert.equal(draw[2], 0, 'Coordenada y debe ser 0');
    assert.equal(draw[3], 1200, 'Ancho de destino debe ser la dimensión lógica this.width');
    assert.equal(draw[4], 700, 'Alto de destino debe ser la dimensión lógica this.height');
  }

  engine.destroy();
});

// ============================================================================
// SUITES A-118: Ciclo de Vida Robusto (Audio, Timers, rAF, Visibility, Resume)
// ============================================================================

test('A-118 Lifecycle: Gestión de visibilitychange (hidden), cancelación de rAF y detención de audio sin timers huérfanos', () => {
  const clock = new DeterministicClock(1000);
  const scheduler = new DeterministicScheduler();
  const rng = new DeterministicRNG([0.5]);
  const { canvas } = createFakeCanvas(1200, 700);

  let ambientStarted = false;
  let ambientStoppedImmediate = false;
  const mockAudio = {
    startOceanAmbience: () => { ambientStarted = true; },
    stopOceanAmbience: (immediate) => { ambientStoppedImmediate = !!immediate; }
  };
  const win = globalThis.window || globalThis;
  const origAudio = win.audioEngine;
  win.audioEngine = mockAudio;

  try {
    const engine = new EngineClass(canvas, {}, { clock, rng, scheduler });
    engine.start();

    assert.equal(engine.isRunning, true);
    assert.equal(engine.isPaused, false);
    const initialAnimId = engine.animId;
    assert.ok(initialAnimId !== null, 'start() debe programar frame inicial');
    assert.equal(ambientStarted, true);

    // 1. Tránsito a segundo plano (document visibility hidden)
    engine.handleVisibilityChange(true);

    assert.equal(engine.isPaused, true, 'Debe pasar a pausa al ocultarse');
    assert.equal(engine.isBackgroundPaused, true, 'Debe marcar estado isBackgroundPaused');
    assert.equal(engine.wasPausedBeforeHidden, false, 'No estaba pausado antes del tránsito');
    assert.equal(engine.animId, null, 'animId debe anularse para evitar rAF huérfano en background');
    assert.ok(scheduler.cancelledFrames.includes(initialAnimId), 'El frame en curso debe ser cancelado');
    assert.equal(ambientStoppedImmediate, true, 'Audio ambiental debe detenerse inmediatamente');

    // 2. Comprobar que llamadas a loop() en segundo plano no avanzan tiempo ni programan frames
    const timeBeforeLoop = engine.gameTime;
    engine.loop(clock.now() + 500);
    assert.equal(engine.gameTime, timeBeforeLoop, 'loop() en background no debe avanzar gameTime');
    assert.equal(scheduler.frames.size, 0, 'loop() en background no debe solicitar nuevos frames');

    engine.destroy();
  } finally {
    win.audioEngine = origAudio;
  }
});

test('A-118 Lifecycle: Reanudación tras background (visible), sincronización de clock sin saltos de delta y recuperación limpia de audio', () => {
  const clock = new DeterministicClock(2000);
  const scheduler = new DeterministicScheduler();
  const rng = new DeterministicRNG([0.5]);
  const { canvas } = createFakeCanvas(1200, 700);

  let ambientStarted = false;
  let ambientStoppedImmediate = false;
  const mockAudio = {
    startOceanAmbience: () => { ambientStarted = true; },
    stopOceanAmbience: (immediate) => { ambientStoppedImmediate = !!immediate; }
  };
  const win = globalThis.window || globalThis;
  const origAudio = win.audioEngine;
  win.audioEngine = mockAudio;

  try {
    const engine = new EngineClass(canvas, {}, { clock, rng, scheduler });
    engine.start();

    // Ocultar a los 2000 ms
    engine.handleVisibilityChange(true);
    assert.equal(engine.isPaused, true);
    assert.equal(engine.isBackgroundPaused, true);

    // Simular que pasaron 10 segundos en background (reloj salta de 2000 a 12000)
    clock.set(12000);
    ambientStarted = false;

    // Reanudación al primer plano (visible)
    engine.handleVisibilityChange(false);

    assert.equal(engine.isPaused, false, 'isPaused debe restaurarse a false');
    assert.equal(engine.isBackgroundPaused, false, 'isBackgroundPaused debe limpiarse');
    assert.equal(engine.lastTime, 12000, 'lastTime debe sincronizarse inmediatamente al tiempo actual (sin delta jump)');
    assert.equal(ambientStarted, true, 'Audio ambiental debe reanudarse limpiamente');
    assert.equal(scheduler.frames.size, 1, 'Debe haber solicitado exactamente 1 frame');

    // Ejecutar cuadro inmediato a los 16ms (t = 12016)
    clock.set(12016);
    scheduler.flushFrames(clock.now());

    // El delta procesado debe ser de ~16ms, NO de 10 segundos
    assert.ok(engine.gameTime > 0, 'gameTime debe haber avanzado');
    assert.ok(engine.gameTime <= 0.02, `gameTime debe corresponder a un cuadro ordinario (~16ms) y no a 10s: ${engine.gameTime}s`);

    engine.destroy();
  } finally {
    win.audioEngine = origAudio;
  }
});

test('A-118 Lifecycle: Preservación de pause supervisor ante eventos de background/foreground', () => {
  const clock = new DeterministicClock(3000);
  const scheduler = new DeterministicScheduler();
  const rng = new DeterministicRNG([0.5]);
  const { canvas } = createFakeCanvas(1200, 700);

  let ambientStarted = false;
  const mockAudio = {
    startOceanAmbience: () => { ambientStarted = true; },
    stopOceanAmbience: () => {}
  };
  const win = globalThis.window || globalThis;
  const origAudio = win.audioEngine;
  win.audioEngine = mockAudio;

  try {
    const engine = new EngineClass(canvas, {}, { clock, rng, scheduler });
    engine.start();

    // El docente/supervisor pausa el juego deliberadamente
    engine.pause({ supervisor: true });
    assert.equal(engine.isPaused, true);
    assert.equal(engine.isSupervisorPaused, true);

    // Se minimiza la app / pantalla apagada (hidden)
    engine.handleVisibilityChange(true);
    assert.equal(engine.wasPausedBeforeHidden, true, 'Debe registrar que ya estaba en pausa antes de ocultar');
    assert.equal(engine.isSupervisorPaused, true);

    // Se reabre la app (visible)
    ambientStarted = false;
    engine.handleVisibilityChange(false);

    // VERIFICACIÓN CRÍTICA: El juego DEBE conservar la pausa del supervisor
    assert.equal(engine.isPaused, true, 'El juego DEBE permanecer pausado respetando la decisión del supervisor');
    assert.equal(engine.isSupervisorPaused, true, 'isSupervisorPaused debe seguir activo');
    assert.equal(ambientStarted, false, 'Audio no debe arrancar automáticamente mientras supervisor pause esté activo');
    assert.equal(scheduler.frames.size, 0, 'No debe solicitar frames de animación de juego');

    // Intentos de reanudación sin flag de supervisor deben ser rechazados
    engine.resume();
    assert.equal(engine.isPaused, true, 'resume() ordinario sin flag supervisor debe ser no-op');

    // Reanudación autorizada por supervisor
    engine.resume({ supervisor: true });
    assert.equal(engine.isPaused, false, 'resume({ supervisor: true }) reanuda el juego');
    assert.equal(engine.isSupervisorPaused, false);
    assert.equal(scheduler.frames.size, 1, 'Frame programado tras reanudación de supervisor');

    engine.destroy();
  } finally {
    win.audioEngine = origAudio;
  }
});

test('A-118 Lifecycle: Prevención de timers y frames duplicados ante múltiples llamadas y eventos concurrentes', () => {
  const clock = new DeterministicClock(1000);
  const scheduler = new DeterministicScheduler();
  const rng = new DeterministicRNG([0.5]);
  const { canvas } = createFakeCanvas(1200, 700);

  const engine = new EngineClass(canvas, {}, { clock, rng, scheduler });

  // 1. Llamadas repetidas a start() no duplican animId ni frames
  engine.start();
  const initialFrameSeq = scheduler.frameSeq;
  engine.start();
  engine.start();
  assert.equal(scheduler.frameSeq, initialFrameSeq, 'start() repetido no debe invocar requestFrame');

  // 2. Llamadas repetidas a resume() no acumulan frames
  engine.resume();
  engine.resume();
  assert.equal(scheduler.frames.size, 1, 'resume() repetido no debe acumular frames en scheduler');

  // 3. VictoryTimeout no se duplica si triggerLevelVictory es llamado repetidamente
  engine.triggerLevelVictory();
  const firstTimeoutId = engine.victoryTimeout;
  assert.ok(firstTimeoutId !== null);
  engine.triggerLevelVictory();
  const secondTimeoutId = engine.victoryTimeout;
  assert.ok(secondTimeoutId !== null);
  assert.notEqual(firstTimeoutId, secondTimeoutId);
  assert.ok(scheduler.cancelledTimers.includes(firstTimeoutId), 'Primer victoryTimeout debe ser cancelado');
  assert.equal(scheduler.timers.size, 1, 'Solo debe existir exactamente un victoryTimeout activo');

  // 4. stop() anula todos los timers y frames
  engine.stop();
  assert.equal(engine.animId, null);
  assert.equal(engine.victoryTimeout, null);

  engine.destroy();
});

test('A-118 Lifecycle: Desregistro de listeners en document/canvas al destruir el motor (cleanup total)', () => {
  const clock = new DeterministicClock(1000);
  const scheduler = new DeterministicScheduler();
  const rng = new DeterministicRNG([0.5]);

  const docListeners = new Map();
  const originalDoc = globalThis.document;
  globalThis.document = {
    addEventListener: (type, fn) => {
      if (!docListeners.has(type)) docListeners.set(type, new Set());
      docListeners.get(type).add(fn);
    },
    removeEventListener: (type, fn) => {
      if (docListeners.has(type)) docListeners.get(type).delete(fn);
    },
    hidden: false,
    visibilityState: 'visible'
  };

  const { canvas, pointerListeners } = createFakeCanvas(1200, 700);
  const win = globalThis.window || globalThis;
  win.whaleGameTimerInterval = 9999;

  try {
    const engine = new EngineClass(canvas, {}, { clock, rng, scheduler });

    assert.equal(docListeners.get('visibilitychange')?.size, 1, 'Constructor debe registrar listener de visibilitychange');
    assert.equal(pointerListeners.size, 1, 'Constructor debe registrar listener pointerdown en canvas');

    engine.destroy();

    assert.equal(engine.isDestroyed, true, 'isDestroyed debe ser true');
    assert.equal(docListeners.get('visibilitychange')?.size, 0, 'destroy() debe desvincular visibilitychange de document');
    assert.equal(pointerListeners.size, 0, 'destroy() debe desvincular pointerdown de canvas');
    assert.equal(win.whaleGameTimerInterval, null, 'destroy() debe limpiar whaleGameTimerInterval');

    // Llamadas tras destrucción deben ser no-ops
    engine.handleVisibilityChange(true);
    engine.handleVisibilityChange(false);
    assert.equal(scheduler.frames.size, 0, 'handleVisibilityChange tras destroy() no debe programar frames');
  } finally {
    globalThis.document = originalDoc;
  }
});

// ============================================================================
// SUITE 10: Seam Explícito de QA y Eventos PointerEvent (Tarea A-115)
// ============================================================================

test('A-115 QA Seam: createQASeam provee mapeo de coordenadas reales, metas normales y simulación precisa', () => {
  const clock = new DeterministicClock(1000);
  const rng = new DeterministicRNG([0.5]);
  const scheduler = new DeterministicScheduler();
  const { canvas } = createFakeCanvas(1200, 700);

  const engine = new EngineClass(canvas, {}, { clock, rng, scheduler });
  assert.ok(engine.qa, 'engine.qa debe existir tras inicialización');

  // 1. Mapeo de coordenadas lógicas <-> cliente (rect: left=0, top=0, width=1200, height=700)
  const clientPt = engine.qa.toClientCoordinates(600, 350);
  assert.equal(clientPt.clientX, 600);
  assert.equal(clientPt.clientY, 350);

  const canvasPt = engine.qa.toCanvasCoordinates(600, 350);
  assert.equal(canvasPt.canvasX, 600);
  assert.equal(canvasPt.canvasY, 350);

  // 2. Métricas y targetGoal normal
  engine.setLevel(1);
  const metrics1 = engine.qa.getMetrics();
  assert.equal(metrics1.currentLevel, 1);
  assert.equal(metrics1.targetGoal, 5, 'Nivel 1 conserva targetGoal normal de 5');
  assert.equal(metrics1.totalHits, 0);
  assert.equal(metrics1.commissions, 0);
  assert.equal(metrics1.omissions, 0);

  // 3. Spawneo de ballena inmediato y detección interactiva
  const spawnedWhale = engine.qa.spawnWhale({ immediate: true });
  assert.ok(spawnedWhale.id);
  assert.ok(typeof spawnedWhale.clientX === 'number');
  assert.ok(typeof spawnedWhale.clientY === 'number');

  const targets = engine.qa.getInteractiveTargets();
  assert.equal(targets.whales.length, 1);
  assert.equal(targets.whales[0].isInteractive, true, 'Ballena spawneda con immediate: true debe ser interactiva');
  assert.ok(targets.emptyWater && typeof targets.emptyWater.clientX === 'number');

  // 4. Spawneo de distractor inmediato
  const spawnedDistractor = engine.qa.spawnDistractor('booby', { immediate: true });
  assert.ok(spawnedDistractor.id);
  assert.equal(spawnedDistractor.type, 'booby');

  const targetsAfterDist = engine.qa.getInteractiveTargets();
  assert.equal(targetsAfterDist.distractors.length, 1);
  assert.equal(targetsAfterDist.distractors[0].isInteractive, true);

  // 5. Simulación determinista de OMISSION
  const omitted = engine.qa.simulateOmission();
  assert.equal(omitted, true, 'simulateOmission debe retornar true');
  assert.equal(engine.omissions, 1, 'omissions debe incrementarse a 1');
  assert.equal(engine.calmStreak, 0);

  engine.destroy();
});

test('A-115 QA Seam + PointerEvent: eventos simulados en canvas ejecutan HIT, COMMISSION y EMPTY_TAP sobre coordenadas reales', () => {
  const clock = new DeterministicClock(1000);
  const rng = new DeterministicRNG([0.5]);
  const scheduler = new DeterministicScheduler();
  const { canvas, pointerListeners } = createFakeCanvas(1200, 700);

  let hitsReported = 0;
  let commissionsReported = 0;
  let missesReported = 0;

  const engine = new EngineClass(canvas, {
    onHit: () => { hitsReported++; },
    onCommission: () => { commissionsReported++; },
    onMiss: () => { missesReported++; }
  }, { clock, rng, scheduler });

  engine.setLevel(1);
  engine.start();

  // Helper para simular PointerEvent en el canvas como en un navegador real
  function simulatePointer(clientX, clientY) {
    const fakeEvent = {
      type: 'pointerdown',
      clientX,
      clientY,
      bubbles: true,
      cancelable: true
    };
    for (const listener of pointerListeners) {
      listener(fakeEvent);
    }
  }

  // 1. EMPTY_TAP: disparo sobre agua vacía
  const empty = engine.qa.getInteractiveTargets().emptyWater;
  simulatePointer(empty.clientX, empty.clientY);
  assert.equal(missesReported, 1, 'Debe disparar callback onMiss');
  assert.equal(engine.totalHits, 0);
  assert.equal(engine.commissions, 0);
  assert.equal(engine.calmStreak, 0);

  // 2. COMMISSION: distractor spawneado y clickeado sobre sus coordenadas
  const booby = engine.qa.spawnDistractor('booby', { immediate: true });
  simulatePointer(booby.clientX, booby.clientY);
  assert.equal(commissionsReported, 1, 'Debe disparar callback onCommission');
  assert.equal(engine.commissions, 1);
  assert.equal(engine.calmStreak, 0);

  // 3. HIT: ballena spawneada y clickeada sobre sus coordenadas reales
  const whale = engine.qa.spawnWhale({ immediate: true });
  simulatePointer(whale.clientX, whale.clientY);
  assert.equal(hitsReported, 1, 'Debe disparar callback onHit');
  assert.equal(engine.totalHits, 1);
  assert.equal(engine.levelPhotos, 1);
  assert.equal(engine.calmStreak, 1);

  // 4. Completar nivel 1 con su targetGoal normal (5 fotos en total)
  for (let i = 2; i <= 5; i++) {
    const w = engine.qa.spawnWhale({ immediate: true });
    simulatePointer(w.clientX, w.clientY);
    assert.equal(engine.levelPhotos, i);
    assert.equal(engine.totalHits, i);
  }

  assert.equal(engine.isLevelWon, true, 'isLevelWon debe ser true al alcanzar 5 fotos normales');
  assert.equal(engine.levelPhotos, 5);

  engine.destroy();
});
