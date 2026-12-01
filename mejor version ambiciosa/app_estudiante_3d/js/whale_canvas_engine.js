/**
 * Neuroaventura: Motor Gráfico 60 FPS AAA - Avistamiento de Ballenas en Mar Adentro
 * Versión 4.0 (Expedición en Mar Abierto & Ecosistema Multi-Animal Concurrente):
 * - Perspectiva 100% realista desde la proa de una embarcación de expedición en mar abierto.
 * - Concurrencia de múltiples animales en pantalla (hasta 10 animales en Nivel 5).
 * - 4 Comportamientos biológicos auténticos de Ballena Jorobada (no saltos altos tipo delfín):
 *     1. Asomo de lomo y doble soplido (Logging & Spout).
 *     2. Coletazo de inmersión vertical (Fluke-up Dive).
 *     3. Palmada pectoral en superficie (Pectoral Slap).
 *     4. Salto parabólico pesado y horizontal (Heavy Breach).
 * - Sistema de Profundidad en 3 Planos (Z: Lejana 0.48, Media 0.75, Cercana 1.10).
 * - Fauna distractora expandida: Cangrejos Sally Lightfoot en rocas, Pulpos marinos,
 *   Delfines manchados en parejas/tríos, Tortugas carey y Gaviotas con vuelo articular realista.
 * - Disparo táctil directo ("Tap-to-Shoot") con retícula réflex adaptativa por profundidad.
 * - Sistema de Pausa completo (Pausa / Reanudar / Reiniciar).
 */

export const WHALE_LEVELS = [
  {
    level: 1,
    name: "Aguas Mansas",
    badge: "🌊 Nivel 1",
    targetGoal: 5,
    maxWhales: 1,
    maxDistractors: 0,
    whaleIntervalMin: 4.5,
    whaleIntervalMax: 6.5,
    whaleDuration: 3.5,
    whaleScale: 1.0,
    whaleZMin: 0.45,
    whaleZMax: 1.15,
    distractorIntervalMin: 3.5,
    distractorIntervalMax: 5.5,
    distractorTypes: ['turtle', 'booby', 'iguana', 'crab', 'dolphin'],
    countdownEnabled: true,
    countdownTime: 120,
    actorSpeed: 1.0,
    penaltyPoints: 2,
    scaleBooby: 1.0,
    scaleTurtle: 1.0,
    scaleIguana: 1.0,
    scaleCrab: 1.0,
    scaleDolphin: 1.0,
    birdFlockSize: 1,
    birdAltMin: 0.08,
    birdAltMax: 0.32,
    birdZMin: 0.50,
    birdZMax: 1.00,
    waveSpeed: 1.0,
    description: "Aguas en calma en el archipiélago de Galápagos. Ballenas con cadencia lenta y pausada."
  },
  {
    level: 2,
    name: "Brisa de Galápagos",
    badge: "💨 Nivel 2",
    targetGoal: 6,
    maxWhales: 1,
    maxDistractors: 3,
    whaleIntervalMin: 4.0,
    whaleIntervalMax: 5.8,
    whaleDuration: 3.2,
    whaleScale: 1.0,
    whaleZMin: 0.45,
    whaleZMax: 1.15,
    distractorIntervalMin: 2.8,
    distractorIntervalMax: 4.5,
    distractorTypes: ['booby'],
    countdownEnabled: true,
    countdownTime: 110,
    actorSpeed: 1.1,
    penaltyPoints: 2,
    scaleBooby: 1.0,
    scaleTurtle: 1.0,
    scaleIguana: 1.0,
    scaleCrab: 1.0,
    scaleDolphin: 1.0,
    birdFlockSize: 2,
    birdAltMin: 0.08,
    birdAltMax: 0.32,
    birdZMin: 0.50,
    birdZMax: 1.00,
    waveSpeed: 1.2,
    description: "Bandadas de piqueros de patas azules sobrevolando el cielo en formación. ¡No fotografíes a las aves!"
  },
  {
    level: 3,
    name: "Arrecife de Lava y Coral",
    badge: "🐢 Nivel 3",
    targetGoal: 7,
    maxWhales: 2,
    maxDistractors: 5,
    whaleIntervalMin: 3.4,
    whaleIntervalMax: 5.0,
    whaleDuration: 2.8,
    whaleScale: 1.0,
    whaleZMin: 0.45,
    whaleZMax: 1.15,
    distractorIntervalMin: 2.2,
    distractorIntervalMax: 3.6,
    distractorTypes: ['booby', 'turtle', 'crab'],
    countdownEnabled: true,
    countdownTime: 100,
    actorSpeed: 1.25,
    penaltyPoints: 2,
    scaleBooby: 1.0,
    scaleTurtle: 1.0,
    scaleIguana: 1.0,
    scaleCrab: 1.0,
    scaleDolphin: 1.0,
    birdFlockSize: 3,
    birdAltMin: 0.08,
    birdAltMax: 0.35,
    birdZMin: 0.50,
    birdZMax: 1.00,
    waveSpeed: 1.5,
    description: "Tortugas verdes en nado lateral y cangrejos zayapa en las rocas de lava negra."
  },
  {
    level: 4,
    name: "Santuario Marino",
    badge: "🦎 Nivel 4",
    targetGoal: 8,
    maxWhales: 2,
    maxDistractors: 7,
    whaleIntervalMin: 2.8,
    whaleIntervalMax: 4.2,
    whaleDuration: 2.4,
    whaleScale: 1.0,
    whaleZMin: 0.40,
    whaleZMax: 1.20,
    distractorIntervalMin: 1.8,
    distractorIntervalMax: 3.0,
    distractorTypes: ['booby', 'turtle', 'iguana', 'crab'],
    countdownEnabled: true,
    countdownTime: 90,
    actorSpeed: 1.45,
    penaltyPoints: 2,
    scaleBooby: 1.0,
    scaleTurtle: 1.0,
    scaleIguana: 1.0,
    scaleCrab: 1.0,
    scaleDolphin: 1.0,
    birdFlockSize: 3,
    birdAltMin: 0.07,
    birdAltMax: 0.38,
    birdZMin: 0.45,
    birdZMax: 1.05,
    waveSpeed: 1.8,
    description: "Aparecen las iguanas marinas de Galápagos nadando con ondulación de cola o asoleándose en las rocas."
  },
  {
    level: 5,
    name: "Tormenta de Fauna Galápagos",
    badge: "⚡ Nivel 5: Desafío Supremo",
    targetGoal: 10,
    maxWhales: 3,
    maxDistractors: 10,
    whaleIntervalMin: 2.4,
    whaleIntervalMax: 3.6,
    whaleDuration: 2.0,
    whaleScale: 1.0,
    whaleZMin: 0.38,
    whaleZMax: 1.25,
    distractorIntervalMin: 1.2,
    distractorIntervalMax: 2.4,
    distractorTypes: ['booby', 'turtle', 'iguana', 'crab', 'dolphin'],
    countdownEnabled: true,
    countdownTime: 80,
    actorSpeed: 1.75,
    penaltyPoints: 2,
    scaleBooby: 1.0,
    scaleTurtle: 1.0,
    scaleIguana: 1.0,
    scaleCrab: 1.0,
    scaleDolphin: 1.0,
    birdFlockSize: 4,
    birdAltMin: 0.06,
    birdAltMax: 0.40,
    birdZMin: 0.40,
    birdZMax: 1.10,
    waveSpeed: 2.2,
    description: "Desafío Supremo: Hasta 10 animales simultáneos, bandadas de piqueros, delfines, iguanas y múltiples ballenas en distintas profundidades."
  }
];

const DefaultClock = (typeof globalThis !== 'undefined' && globalThis.SystemClock)
  || class {
    now() {
      if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
        return performance.now();
      }
      return Date.now();
    }
  };

const DefaultRNG = (typeof globalThis !== 'undefined' && globalThis.SystemRNG)
  || class {
    random() {
      return Math.random();
    }
  };

const DefaultScheduler = (typeof globalThis !== 'undefined' && globalThis.SystemScheduler)
  || class {
    requestFrame(cb) {
      if (typeof requestAnimationFrame === 'function') return requestAnimationFrame(cb);
      if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
        return setTimeout(() => cb(performance.now()), 16);
      }
      return setTimeout(() => cb(Date.now()), 16);
    }
    cancelFrame(id) {
      if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(id);
      else clearTimeout(id);
    }
    setTimeout(cb, ms) { return setTimeout(cb, ms); }
    clearTimeout(id) { return clearTimeout(id); }
    setInterval(cb, ms) { return setInterval(cb, ms); }
    clearInterval(id) { return clearInterval(id); }
  };

const BaseGameModule = (typeof globalThis !== 'undefined' && globalThis.GameModule)
  || class FallbackGameModule {
    constructor(options = {}) {
      this.options = options || {};
      this.clock = options.clock || new DefaultClock();
      this.rng = options.rng || new DefaultRNG();
      this.scheduler = options.scheduler || new DefaultScheduler();
      this.isRunning = false;
      this.isPaused = false;
      this.isDestroyed = false;
    }
    now() { return this.clock.now(); }
    random() { return this.rng.random(); }
    start() { if (!this.isDestroyed) { this.isRunning = true; this.isPaused = false; } }
    stop() { this.isRunning = false; }
    pause() { if (this.isRunning && !this.isDestroyed) this.isPaused = true; }
    resume() { if (this.isRunning && !this.isDestroyed) this.isPaused = false; }
    resize(width, height) {}
    destroy() { this.stop(); this.isDestroyed = true; }
  };

const clamp01 = (value) => Math.max(0, Math.min(1, value));
const smoothStep01 = (value) => {
  const t = clamp01(value);
  return t * t * (3 - (2 * t));
};

class WhaleCanvasEngine extends BaseGameModule {
  constructor(canvasId, hudCallbacks = {}, options = {}) {
    const combinedOptions = Object.assign(
      {},
      (hudCallbacks && typeof hudCallbacks === 'object') ? hudCallbacks : {},
      (options && typeof options === 'object') ? options : {}
    );
    super(combinedOptions);

    this.canvas = typeof canvasId === 'string'
      ? (typeof document !== 'undefined' ? document.getElementById(canvasId) : null)
      : canvasId;
    this.ctx = (this.canvas && typeof this.canvas.getContext === 'function')
      ? this.canvas.getContext('2d')
      : null;
    this.callbacks = hudCallbacks || {};

    this.dpr = (combinedOptions && combinedOptions.dpr) || (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    this.width = (combinedOptions && combinedOptions.width) || (this.canvas && this.canvas.clientWidth) || (typeof window !== 'undefined' && window.innerWidth) || (this.canvas && this.canvas.width) || 1200;
    this.height = (combinedOptions && combinedOptions.height) || (this.canvas && this.canvas.clientHeight) || (typeof window !== 'undefined' && window.innerHeight) || (this.canvas && this.canvas.height) || 700;

    this.isRunning = false;
    this.isPaused = false;
    this.isDestroyed = false;
    this.animId = null;
    this.victoryTimeout = null;

    // Cargar ilustración vectorial oficial de fondo: Vista desde la embarcación en mar adentro
    if (typeof Image !== 'undefined') {
      this.bgImage = new Image();
      this.bgLoaded = false;
      this.bgImageLoaded = false;
      this.bgCanvas = null;
      this.bgBowCanvas = null;
      this.bgImage.onload = () => {
        this.bgImageLoaded = true;
        this.updateCachedBackgroundBitmaps();
      };
      this.bgImage.onerror = () => {
        this.bgImageLoaded = false;
        this.bgLoaded = false;
        this.bgCanvas = null;
        this.bgBowCanvas = null;
      };
      this.bgImage.src = 'assets/whale_boat_open_sea_bg.svg';
    } else {
      this.bgImage = null;
      this.bgLoaded = false;
      this.bgImageLoaded = false;
      this.bgCanvas = null;
      this.bgBowCanvas = null;
    }

    // Sistema de Niveles y Calibración en Vivo
    this.customTuning = this.loadPersistedTuning();
    this.currentLevel = 1;
    this.levelConfig = this.getEffectiveLevelConfig(1);
    this.levelPhotos = 0;
    this.isLevelWon = false;

    // Métricas Clínicas (Solo registro para el docente)
    this.score = 0;
    this.totalHits = 0;
    this.commissions = 0;
    this.omissions = 0;
    this.calmStreak = 0;
    this.clinicalLogs = [];

    // Cámara y Lente Réflex
    this.flashAlpha = 0;
    this.screenShake = 0;
    this.lensSplashes = [];

    // Retícula Dinámica que aparece brevemente al tocar sobre el animal
    this.activeReticle = null; // { x, y, color, haloColor, badgeText, life, maxLife, scale }

    // Obturador Mecánico de Iris de 6 Aspas
    this.irisTime = 0.22;
    this.irisElapsed = 0.22; // Inicia abierto

    // GESTOR DE ACTORES MÚLTIPLES (CONCURRENCIA)
    this.whales = [];       // Múltiples ballenas simultáneas
    this.distractors = [];  // Múltiples distractores simultáneos (hasta 10 en Nivel 5)

    // Fauna y partículas complementarias
    this.flyingFishes = [];
    this.flyingFishTimer = 3.0;
    this.particles = [];
    this.ripples = [];
    this.popups = [];
    this.polaroids = [];
    this.distantBirds = [];
    this.sunGlints = [];
    this.confetti = [];
    // Inicializar bandada lejana en el horizonte
    for (let i = 0; i < 5; i++) {
      this.distantBirds.push({
        x: this.random() * this.width,
        y: 60 + this.random() * 60,
        vx: 20 + this.random() * 25,
        phase: this.random() * Math.PI * 2,
        scale: 0.25 + this.random() * 0.2
      });
    }

    // Inicializar destellos de sol en el mar
    for (let i = 0; i < 16; i++) {
      this.sunGlints.push({
        x: this.random(),
        y: this.random(),
        phase: this.random() * Math.PI * 2,
        speed: 1.5 + this.random() * 2.5
      });
    }

    // Tiempos de generación
    this.lastTime = this.now();
    this.gameTime = 0;
    this.whaleSpawnTimer = 1.2;
    this.distractorSpawnTimer = 2.0;

    // Manejador de toques/clics directos en la pantalla
    this.handleCanvasPointer = (e) => {
      if (!this.isRunning || this.isPaused || this.isLevelWon || this.isDestroyed) return;
      if (!this.canvas || typeof this.canvas.getBoundingClientRect !== 'function') return;
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = rect.width > 0 ? (this.width / rect.width) : 1;
      const scaleY = rect.height > 0 ? (this.height / rect.height) : 1;
      const clickX = (e.clientX - rect.left) * scaleX;
      const clickY = (e.clientY - rect.top) * scaleY;
      this.processTapAt(clickX, clickY);
    };
    if (this.canvas && typeof this.canvas.addEventListener === 'function') {
      this.canvas.addEventListener('pointerdown', this.handleCanvasPointer);
    }

    this.isSupervisorPaused = false;
    this.isBackgroundPaused = false;
    this.wasPausedBeforeHidden = false;

    // Manejador del ciclo de vida y visibilidad (Tarea A-118)
    this.handleVisibilityChange = (forcedHidden) => {
      if (this.isDestroyed || !this.isRunning) return;

      const isHidden = (typeof forcedHidden === 'boolean')
        ? forcedHidden
        : (typeof document !== 'undefined' && (document.hidden || document.visibilityState === 'hidden'));

      if (isHidden) {
        // Tránsito a segundo plano (background)
        if (this.isPaused) {
          this.wasPausedBeforeHidden = true;
        } else {
          this.wasPausedBeforeHidden = false;
          this.isBackgroundPaused = true;
          this.isPaused = true;
        }

        // Cancelar rAF activo para evitar ejecuciones huérfanas en segundo plano
        if (this.animId !== null && this.animId !== undefined) {
          this.scheduler.cancelFrame(this.animId);
          this.animId = null;
        }

        // Detener audio inmediatamente para evitar solapamientos o desincronizaciones
        if (typeof window !== 'undefined' && window.audioEngine) {
          window.audioEngine.stopOceanAmbience(true);
        }
      } else {
        // Reanudación tras background
        // 1. Preservar pause supervisor si estaba previamente en pausa o supervisor está activo
        if (this.isSupervisorPaused || this.wasPausedBeforeHidden) {
          return;
        }

        if (typeof document !== 'undefined') {
          const pauseModal = document.getElementById('modalGamePause');
          const lvlModal = document.getElementById('modalSelectLevel');
          const calibModal = document.getElementById('modalCalibrationPanel');
          if ((pauseModal && pauseModal.classList.contains('show')) ||
              (lvlModal && lvlModal.classList.contains('show')) ||
              (calibModal && calibModal.classList.contains('show'))) {
            this.isSupervisorPaused = true;
            return;
          }
        }

        if (this.isBackgroundPaused) {
          this.isBackgroundPaused = false;
          this.isPaused = false;
          // Sincronizar timestamp base para evitar saltos bruscos de delta time
          this.lastTime = this.now();

          // Reactivar bucle rAF evitando duplicación
          if (this.animId === null && this.isRunning) {
            this.animId = this.scheduler.requestFrame(this.loop);
          }

          // Reanudar audio limpio
          if (typeof window !== 'undefined' && window.audioEngine) {
            window.audioEngine.startOceanAmbience();
          }
        }
      }
    };

    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      this._boundVisibilityHandler = () => this.handleVisibilityChange();
      document.addEventListener('visibilitychange', this._boundVisibilityHandler);
    }

    this.qa = this.createQASeam();
    this.resize();
  }

  /**
   * Seam / API explícita de QA para pruebas de integración y automatización E2E (Tarea A-115).
   *
   * Permite interactuar mediante eventos PointerEvent sobre coordenadas reales del canvas,
   * inspeccionar objetivos interactivos, registrar métricas y acelerar escenarios de prueba
   * sin recurrir a atajos de teclado ni alterar reglas de juego o metas (targetGoal) en caliente.
   *
   * AVISO DE AUDITORÍA: Las interacciones emitidas a través de este seam simulan eventos PointerEvent
   * en el canvas; no constituyen ni deben reportarse como tacto físico en dispositivos reales.
   */
  createQASeam() {
    return {
      toClientCoordinates: (canvasX, canvasY) => {
        if (!this.canvas || typeof this.canvas.getBoundingClientRect !== 'function') {
          return { clientX: Math.round(canvasX), clientY: Math.round(canvasY) };
        }
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = rect.width > 0 ? (this.width / rect.width) : 1;
        const scaleY = rect.height > 0 ? (this.height / rect.height) : 1;
        return {
          clientX: Math.round(rect.left + (canvasX / scaleX)),
          clientY: Math.round(rect.top + (canvasY / scaleY))
        };
      },

      toCanvasCoordinates: (clientX, clientY) => {
        if (!this.canvas || typeof this.canvas.getBoundingClientRect !== 'function') {
          return { canvasX: clientX, canvasY: clientY };
        }
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = rect.width > 0 ? (this.width / rect.width) : 1;
        const scaleY = rect.height > 0 ? (this.height / rect.height) : 1;
        return {
          canvasX: (clientX - rect.left) * scaleX,
          canvasY: (clientY - rect.top) * scaleY
        };
      },

      getInteractiveTargets: () => {
        const toClient = (cx, cy) => this.qa.toClientCoordinates(cx, cy);

        const whales = this.whales.map((w) => {
          const radius = 175 * w.scale;
          const { clientX, clientY } = toClient(w.x, w.y);
          const isInteractive = !w.isPreBreach && !w.hitCaptured && w.onsetTimestamp !== null && w.progress <= 1.0;
          return {
            id: w.id,
            x: w.x,
            y: w.y,
            z: w.z,
            scale: w.scale,
            radius,
            clientX,
            clientY,
            progress: w.progress,
            onsetTimestamp: w.onsetTimestamp,
            behavior: w.behavior,
            isInteractive
          };
        });

        const distractors = this.distractors.map((d) => {
          let radius = 75 * (d.scale || 1);
          if (d.type === 'booby') radius = 80 * (d.scale || 1);
          if (d.type === 'iguana') radius = 85 * (d.scale || 1);
          if (d.type === 'crab') radius = 48;
          if (d.type === 'octopus') radius = 60 * (d.scale || 1);
          const { clientX, clientY } = toClient(d.x, d.y);
          const isInteractive = (d.alpha === undefined || d.alpha >= 0.40) &&
                                (d.progress === undefined || d.progress <= 1.0) &&
                                d.onsetTimestamp !== null;
          return {
            id: d.id,
            type: d.type,
            x: d.x,
            y: d.y,
            z: d.z,
            scale: d.scale,
            radius,
            clientX,
            clientY,
            progress: d.progress,
            onsetTimestamp: d.onsetTimestamp,
            isInteractive
          };
        });

        let emptyCanvasX = this.width * 0.15;
        let emptyCanvasY = this.height * 0.85;
        const allActors = [...whales, ...distractors];
        const isOccupied = (x, y) => allActors.some(a => Math.hypot(x - a.x, y - a.y) < (a.radius + 60));
        if (isOccupied(emptyCanvasX, emptyCanvasY)) {
          emptyCanvasX = this.width * 0.85;
          emptyCanvasY = this.height * 0.85;
        }
        if (isOccupied(emptyCanvasX, emptyCanvasY)) {
          emptyCanvasX = this.width * 0.50;
          emptyCanvasY = this.height * 0.90;
        }
        const emptyClient = toClient(emptyCanvasX, emptyCanvasY);

        return {
          whales,
          distractors,
          emptyWater: {
            canvasX: emptyCanvasX,
            canvasY: emptyCanvasY,
            clientX: emptyClient.clientX,
            clientY: emptyClient.clientY
          }
        };
      },

      getMetrics: () => {
        return {
          totalHits: this.totalHits,
          commissions: this.commissions,
          omissions: this.omissions,
          calmStreak: this.calmStreak,
          score: this.score,
          levelPhotos: this.levelPhotos,
          targetGoal: this.levelConfig ? this.levelConfig.targetGoal : 0,
          currentLevel: this.currentLevel,
          isLevelWon: this.isLevelWon,
          isRunning: this.isRunning,
          isPaused: this.isPaused,
          isDestroyed: this.isDestroyed
        };
      },

      spawnWhale: (options = {}) => {
        const immediate = options.immediate !== false;
        this.spawnWhale();
        const w = this.whales[this.whales.length - 1];
        if (w && immediate) {
          w.isPreBreach = false;
          w.preBreachTime = 0;
          w.progress = 0.05;
          w.alpha = 1.0;
          if (w.onsetTimestamp === null) {
            w.onsetTimestamp = this.now();
          }
        }
        const coords = this.qa.toClientCoordinates(w.x, w.y);
        return {
          id: w.id,
          behavior: w.behavior,
          x: w.x,
          y: w.y,
          z: w.z,
          radius: 175 * w.scale,
          clientX: coords.clientX,
          clientY: coords.clientY
        };
      },

      startWhaleVisualPreview: (options = {}) => {
        // Seam de evidencia exclusivamente visual. No entra en this.whales,
        // no participa en taps, ni telemetría, ni coordenadas clínicas.
        const z = options.z ?? 0.66;
        const scale = options.scale ?? 0.72;
        const x = options.x ?? this.width * 0.50;
        const y = options.y ?? this.height * 0.40;
        const waterY = options.waterY ?? this.height * 0.43;
        this.qaVisualWhale = {
          id: 'qa-visual-whale',
          behavior: 'spout_logging',
          z,
          scale,
          x,
          y,
          waterY,
          facing: options.facing ?? 1,
          angle: 0,
          bodyRoll: 0,
          alpha: 1,
          progress: 0.5,
          visualPhase: options.phase ?? 0,
          visualSpeed: options.visualSpeed ?? 2.9,
          flipperPhase: 0,
          impactPulse: 0,
          swimBob: 0,
          tailKick: 0,
          bodyFlex: 0,
          finWave: 0,
          visualOffsetX: 0,
          visualOffsetY: 0,
          isQaVisualPreview: true
        };
        return { id: this.qaVisualWhale.id, x, y, waterY, z, scale };
      },

      stopWhaleVisualPreview: () => {
        this.qaVisualWhale = null;
      },

      spawnDistractor: (type = 'booby', options = {}) => {
        const immediate = options.immediate !== false;
        this.spawnDistractor(type);
        const d = this.distractors[this.distractors.length - 1];
        if (d && immediate) {
          // Colocar el distractor en agua libre, evitando que un Go activo
          // intercepte el PointerEvent por la prioridad clínica del motor.
          const freePoint = this.qa.getInteractiveTargets().emptyWater;
          const freeCanvas = this.qa.toCanvasCoordinates(freePoint.clientX, freePoint.clientY);
          d.x = freeCanvas.canvasX;
          d.y = freeCanvas.canvasY;
          d.baseY = d.y;
          d.waterY = d.y;
          d.vx = 0;
          d.alpha = 1.0;
          d.alpha = 1.0;
          d.progress = 0.2;
          if (d.onsetTimestamp === null) {
            d.onsetTimestamp = this.now();
          }
        }
        let radius = 75 * (d.scale || 1);
        if (d.type === 'booby') radius = 80 * (d.scale || 1);
        if (d.type === 'iguana') radius = 85 * (d.scale || 1);
        if (d.type === 'crab') radius = 48;
        if (d.type === 'octopus') radius = 60 * (d.scale || 1);
        const coords = this.qa.toClientCoordinates(d.x, d.y);
        return {
          id: d.id,
          type: d.type,
          x: d.x,
          y: d.y,
          z: d.z,
          radius,
          clientX: coords.clientX,
          clientY: coords.clientY
        };
      },

      simulateOmission: (whaleId) => {
        let targetWhale = null;
        if (whaleId !== undefined && whaleId !== null) {
          targetWhale = this.whales.find(w => w.id === whaleId);
        } else {
          targetWhale = this.whales.find(w => !w.hitCaptured && !w.omissionCounted);
        }
        if (!targetWhale) {
          this.qa.spawnWhale({ immediate: true });
          targetWhale = this.whales[this.whales.length - 1];
        }
        if (targetWhale) {
          targetWhale.isPreBreach = false;
          targetWhale.preBreachTime = 0;
          targetWhale.alpha = 1.0;
          if (targetWhale.onsetTimestamp === null) {
            targetWhale.onsetTimestamp = this.now();
          }
          targetWhale.progress = 1.01;
          this.updateWhales(0.016);
          return true;
        }
        return false;
      }
    };
  }

  now() {
    return this.clock ? this.clock.now() : (typeof performance !== 'undefined' ? performance.now() : Date.now());
  }

  random() {
    return this.rng ? this.rng.random() : (this.rng = new DefaultRNG()).random();
  }

  // =========================================================================
  // SISTEMA DE CALIBRACIÓN DE PARÁMETROS EN VIVO (DOCENTE / INVESTIGADOR)
  // =========================================================================
  loadPersistedTuning() {
    try {
      const saved = localStorage.getItem('neuroaventura_whale_tuning');
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      return {};
    }
  }

  saveTuning(levelNum, config) {
    if (!this.customTuning) this.customTuning = {};
    this.customTuning[levelNum] = Object.assign({}, this.customTuning[levelNum] || {}, config);
    try {
      localStorage.setItem('neuroaventura_whale_tuning', JSON.stringify(this.customTuning));
    } catch (e) {
      console.warn('Error saving tuning:', e);
    }
    this.applyLiveTuning(levelNum, config);
  }

  resetTuning(levelNum) {
    if (this.customTuning && this.customTuning[levelNum]) {
      delete this.customTuning[levelNum];
      try {
        localStorage.setItem('neuroaventura_whale_tuning', JSON.stringify(this.customTuning));
      } catch (e) {}
    }
    const defaultCfg = WHALE_LEVELS.find(l => l.level === levelNum) || WHALE_LEVELS[0];
    this.applyLiveTuning(levelNum, defaultCfg);
    return defaultCfg;
  }

  getEffectiveLevelConfig(levelNum) {
    const base = WHALE_LEVELS.find(l => l.level === levelNum) || WHALE_LEVELS[0];
    const custom = (this.customTuning && this.customTuning[levelNum]) ? this.customTuning[levelNum] : {};
    return Object.assign({}, base, custom);
  }

  applyLiveTuning(levelNum, newConfig) {
    if (!this.customTuning) this.customTuning = {};
    this.customTuning[levelNum] = Object.assign({}, this.customTuning[levelNum] || {}, newConfig);

    if (levelNum === this.currentLevel) {
      this.levelConfig = Object.assign({}, this.levelConfig, newConfig);

      // Si se habilitan distractores en este nivel y distractorTypes estaba vacío, poblar con fauna seleccionada o general
      if (this.levelConfig.maxDistractors > 0) {
        if (!this.levelConfig.distractorTypes || this.levelConfig.distractorTypes.length === 0) {
          this.levelConfig.distractorTypes = ['turtle', 'booby', 'iguana', 'crab', 'dolphin'];
        }
      }

      // Actualizar en caliente la escala de ballenas activas
      const whaleScaleMult = this.levelConfig.whaleScale || 1.0;
      this.whales.forEach(w => {
        w.scale = 1.05 * w.z * whaleScaleMult;
      });

      // Actualizar en caliente la escala de distractores activos
      this.distractors.forEach(d => {
        if (d.type === 'booby') d.scale = (this.levelConfig.scaleBooby || 1.0) * d.z * 0.9;
        else if (d.type === 'turtle') d.scale = (this.levelConfig.scaleTurtle || 1.0) * d.z * 0.9;
        else if (d.type === 'iguana') d.scale = (this.levelConfig.scaleIguana || 1.0) * d.z * 0.9;
        else if (d.type === 'crab') d.scale = (this.levelConfig.scaleCrab || 1.0);
        else if (d.type === 'dolphin') d.scale = (this.levelConfig.scaleDolphin || 1.0) * d.z;
      });

      // Respawn rápido para ver el efecto de inmediato (250ms)
      if (this.whales.length === 0 || this.whaleSpawnTimer > 0.6) {
        this.whaleSpawnTimer = 0.25;
      }
      if (this.levelConfig.maxDistractors > 0 && this.distractorSpawnTimer > 0.6) {
        this.distractorSpawnTimer = 0.3;
      }

      // Notificar cambio de configuración para refrescar HUD inmediatamente (meta de fotos, badges)
      if (this.callbacks.onLevelChange) {
        this.callbacks.onLevelChange(this.currentLevel, this.levelConfig);
      }
    }
  }

  setLevel(levelNumber) {
    const lvl = Math.max(1, Math.min(5, levelNumber));
    this.currentLevel = lvl;
    this.levelConfig = this.getEffectiveLevelConfig(this.currentLevel);
    this.levelPhotos = 0;
    this.isLevelWon = false;

    // Limpiar actores activos
    this.whales = [];
    this.distractors = [];
    this.whaleSpawnTimer = 1.0;
    this.distractorSpawnTimer = 2.0;

    this.addPopup(`🌊 ¡${this.levelConfig.name}! (Meta: ${this.levelConfig.targetGoal} Fotos)`, this.width * 0.5, this.height * 0.35, '#0284c7');
    if (this.callbacks.onLevelChange) {
      this.callbacks.onLevelChange(this.currentLevel, this.levelConfig);
    }
  }

  pause(options = {}) {
    if (!this.isRunning || this.isDestroyed) return;
    if (options && options.supervisor) {
      this.isSupervisorPaused = true;
    }
    this.isPaused = true;
    if (typeof window !== 'undefined' && window.audioEngine) {
      window.audioEngine.stopOceanAmbience(options && options.immediate ? true : false);
    }
  }

  resume(options = {}) {
    if (this.isDestroyed || !this.isRunning) return;
    if (options && options.supervisor) {
      this.isSupervisorPaused = false;
    } else if (this.isSupervisorPaused) {
      // Preservar pause supervisor ante intentos no autorizados de reanudación
      return;
    }
    this.isPaused = false;
    this.isBackgroundPaused = false;
    this.wasPausedBeforeHidden = false;
    this.lastTime = this.now();
    if (typeof window !== 'undefined' && window.audioEngine) {
      window.audioEngine.startOceanAmbience();
    }
    if (this.animId === null && this.isRunning) {
      this.animId = this.scheduler.requestFrame(this.loop);
    }
  }

  resize(w, h, dpr) {
    if (dpr) {
      this.dpr = dpr;
    } else if (!this.dpr) {
      this.dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    }

    this.width = w || (this.canvas && this.canvas.clientWidth) || (typeof window !== 'undefined' && window.innerWidth) || (this.canvas && this.canvas.width) || 1200;
    this.height = h || (this.canvas && this.canvas.clientHeight) || (typeof window !== 'undefined' && window.innerHeight) || (this.canvas && this.canvas.height) || 700;

    if (this.canvas) {
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      if (this.canvas.style) {
        this.canvas.style.width = this.width + 'px';
        this.canvas.style.height = this.height + 'px';
      }
    }
    this.updateCachedBackgroundBitmaps();
  }

  updateCachedBackgroundBitmaps() {
    if (!this.bgImageLoaded || !this.width || !this.height) return;

    try {
      const dpr = this.dpr || 1;
      const bufferW = Math.round(this.width * dpr);
      const bufferH = Math.round(this.height * dpr);

      // 1. Bitmap pre-rasterizado para fondo completo (evita re-evaluar 117 formas SVG por frame)
      if (!this.bgCanvas && typeof document !== 'undefined') {
        this.bgCanvas = document.createElement('canvas');
      }
      if (this.bgCanvas) {
        this.bgCanvas.width = bufferW;
        this.bgCanvas.height = bufferH;
        const bgCtx = this.bgCanvas.getContext('2d');
        if (bgCtx) {
          bgCtx.save();
          if (dpr !== 1) bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
          bgCtx.drawImage(this.bgImage, 0, 0, this.width, this.height);
          bgCtx.restore();
        }
      }

      // 2. Bitmap pre-cortado de la proa para oclusión en primer plano (cero clip por frame)
      if (!this.bgBowCanvas && typeof document !== 'undefined') {
        this.bgBowCanvas = document.createElement('canvas');
      }
      if (this.bgBowCanvas) {
        this.bgBowCanvas.width = bufferW;
        this.bgBowCanvas.height = bufferH;
        const bowCtx = this.bgBowCanvas.getContext('2d');
        if (bowCtx) {
          bowCtx.save();
          if (dpr !== 1) bowCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
          bowCtx.beginPath();
          bowCtx.moveTo(this.width * 0.50, this.height * 0.504);
          bowCtx.lineTo(this.width * 0.835, this.height);
          bowCtx.lineTo(this.width * 0.165, this.height);
          bowCtx.closePath();
          bowCtx.clip();
          bowCtx.drawImage(this.bgImage, 0, 0, this.width, this.height);
          bowCtx.restore();
        }
      }
      this.bgLoaded = true;
    } catch (e) {
      this.bgLoaded = true;
    }
  }

  start() {
    if (this.isDestroyed) return;
    if (this.isRunning) return;
    this.isRunning = true;
    this.isPaused = false;
    this.lastTime = this.now();
    this.loop = this.loop.bind(this);
    this.animId = this.scheduler.requestFrame(this.loop);
    if (typeof window !== 'undefined' && window.audioEngine) window.audioEngine.startOceanAmbience();
  }

  stop() {
    this.isRunning = false;
    this.isBackgroundPaused = false;
    this.isSupervisorPaused = false;
    this.wasPausedBeforeHidden = false;
    if (this.animId !== null && this.animId !== undefined) {
      this.scheduler.cancelFrame(this.animId);
      this.animId = null;
    }
    if (this.victoryTimeout) {
      this.scheduler.clearTimeout(this.victoryTimeout);
      this.victoryTimeout = null;
    }
    if (typeof window !== 'undefined' && window.audioEngine) window.audioEngine.stopOceanAmbience(true);
  }

  destroy() {
    this.stop();
    this.isDestroyed = true;
    if (this.canvas && this.handleCanvasPointer && typeof this.canvas.removeEventListener === 'function') {
      this.canvas.removeEventListener('pointerdown', this.handleCanvasPointer);
    }
    if (this._boundVisibilityHandler && typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
      document.removeEventListener('visibilitychange', this._boundVisibilityHandler);
      this._boundVisibilityHandler = null;
    }
    if (typeof window !== 'undefined' && window.whaleGameTimerInterval) {
      clearInterval(window.whaleGameTimerInterval);
      window.whaleGameTimerInterval = null;
    }
    this.whales = [];
    this.distractors = [];
    this.flyingFishes = [];
    this.particles = [];
    this.ripples = [];
    this.popups = [];
    this.confetti = [];
    this.lensSplashes = [];
    this.polaroids = [];
    this.clinicalLogs = [];
    this.actorCanvas = null;
    this.actorCtx = null;
    if (this.whale3D && typeof this.whale3D.dispose === 'function') {
      this.whale3D.dispose();
    }
    this.whale3D = null;
  }

  _ensureWhale3D() {
    if (this.whale3D !== undefined) return this.whale3D;
    const RendererCls = (typeof globalThis !== 'undefined' && globalThis.Whale3DRenderer) ||
      (typeof window !== 'undefined' && window.Whale3DRenderer) ||
      null;
    if (!RendererCls) return null;
    try {
      const instance = new RendererCls(this.width, this.height, {
        cameraPreset: this.cameraPreset || 'proa'
      });
      this.whale3D = (instance && instance.available) ? instance : null;
    } catch (_) {
      this.whale3D = null;
    }
    return this.whale3D;
  }

  setCameraPreset(preset) {
    this.cameraPreset = preset || 'proa';
    const r3d = this._ensureWhale3D();
    if (r3d && typeof r3d.setCameraPreset === 'function') {
      r3d.setCameraPreset(this.cameraPreset);
    }
  }

  loop(currentTime) {
    if (!this.isRunning || this.isDestroyed || this.isBackgroundPaused) return;
    const currentMs = (currentTime !== undefined) ? currentTime : this.now();
    if (this.lastTime === null || this.lastTime === undefined || this.lastTime <= 0) {
      this.lastTime = currentMs;
    }
    const rawDt = (currentMs - this.lastTime) / 1000;
    const dt = Math.max(0, Math.min(rawDt, 0.1));
    this.lastTime = currentMs;

    if (!this.isPaused) {
      this.gameTime += dt;
      this.update(dt);
    }
    this.render();

    if (this.isRunning && !this.isDestroyed && !this.isBackgroundPaused) {
      this.animId = this.scheduler.requestFrame(this.loop);
    }
  }

  // =========================================================================
  // GESTIÓN DE ACTUALIZACIÓN Y CONCURRENCIA MULTI-ACTOR
  // =========================================================================
  update(dt) {
    // 1. Obturador Mecánico y Flash
    if (this.irisElapsed < this.irisTime) {
      this.irisElapsed += dt;
    }
    if (this.flashAlpha > 0) {
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 4.5);
    }
    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - dt * 8);
    }

    // 2. Gotas de agua en la lente
    for (let i = this.lensSplashes.length - 1; i >= 0; i--) {
      const drop = this.lensSplashes[i];
      drop.life -= dt;
      drop.y += drop.vy * dt;
      drop.size *= 0.998;
      if (drop.life <= 0) this.lensSplashes.splice(i, 1);
    }

    // 3. Bandada lejana en el horizonte
    this.distantBirds.forEach(bird => {
      bird.x += bird.vx * dt;
      bird.phase += dt * 3.5;
      if (bird.x > this.width + 100) {
        bird.x = -60;
        bird.y = 60 + this.random() * 60;
      }
    });

    // 4. Peces voladores
    this.flyingFishTimer -= dt;
    if (this.flyingFishTimer <= 0) {
      this.spawnFlyingFishPair();
      this.flyingFishTimer = 4.0 + this.random() * 4.5;
    }
    this.updateFlyingFishes(dt);

    // 5. Spawning Concurrente según Nivel
    if (this.qaVisualWhale) {
      // Preview QA: congela actores clínicos sin borrarlos ni cambiar sus
      // coordenadas; solo actualiza el espécimen visual aislado.
      this.updateQaWhalePreview(dt);
    } else {
      if (!this.isLevelWon) {
        this.updateWhaleSpawning(dt);
        this.updateDistractorSpawning(dt);
      }
      this.updateWhales(dt);
      this.updateDistractors(dt);
    }

    // 8. Retícula dinámica de disparo
    if (this.activeReticle) {
      this.activeReticle.life -= dt;
      this.activeReticle.scale += (1.0 - this.activeReticle.scale) * dt * 14;
      if (this.activeReticle.life <= 0) {
        this.activeReticle = null;
      }
    }

    // 9. Partículas, Popups y Confeti
    this.updateParticles(dt);
    this.updatePopups(dt);
    this.updateConfetti(dt);
  }

  // GENERACIÓN CONTROLADA DE BALLENAS (CADENCIA CALIBRADA)
  updateWhaleSpawning(dt) {
    const activeWhales = this.whales.filter(w => w.progress <= 1.0);
    if (activeWhales.length >= this.levelConfig.maxWhales) return;

    this.whaleSpawnTimer -= dt;
    if (this.whaleSpawnTimer <= 0) {
      this.spawnWhale();
      const range = this.levelConfig.whaleIntervalMax - this.levelConfig.whaleIntervalMin;
      this.whaleSpawnTimer = this.levelConfig.whaleIntervalMin + this.random() * range;
    }
  }

  spawnWhale() {
    // Selección de Plano de Profundidad Z según rango de distancia configurado
    const zMin = this.levelConfig.whaleZMin || 0.45;
    const zMax = this.levelConfig.whaleZMax || 1.15;
    const z = zMin + this.random() * (zMax - zMin);

    // Selección de Comportamiento Biológico Realista:
    // 'spout_logging': Asomo de lomo y soplido en superficie (frecuente y calmado)
    // 'fluke_dive': Coletazo de inmersión vertical con aleta caudal (icónico)
    // 'pectoral_slap': Arqueo lateral y palmada de aleta alar (lúdico)
    // 'breach': Salto horizontal pesado a ras de agua
    const behaviors = ['spout_logging', 'fluke_dive', 'pectoral_slap', 'breach'];
    const chosenBehavior = behaviors[Math.floor(this.random() * behaviors.length)];

    // Coordenada Y en el mar según profundidad física (perspectiva de horizonte a proa):
    const normZ = Math.max(0, Math.min(1, (z - 0.35) / 0.90));
    const waterY = this.height * (0.41 + normZ * 0.17 + (this.random() - 0.5) * 0.03);

    // Dirección del nado
    const dir = this.random() > 0.5 ? 1 : -1;
    const margin = this.width * 0.14;
    const distance = (260 + this.random() * 160) * z;

    let startX = 0;
    let targetX = 0;
    if (dir === 1) {
      startX = margin + this.random() * (this.width * 0.25);
      targetX = Math.min(this.width - margin, startX + distance);
    } else {
      startX = (this.width - margin) - this.random() * (this.width * 0.25);
      targetX = Math.max(margin, startX - distance);
    }

    const baseDuration = this.levelConfig.whaleDuration || 3.2;
    const duration = (chosenBehavior === 'breach' ? baseDuration * 0.88 : (chosenBehavior === 'fluke_dive' ? baseDuration * 1.12 : baseDuration)) / ((this.levelConfig.waveSpeed || 1.0) * 0.85);

    const whaleScaleMult = this.levelConfig.whaleScale || 1.0;
    const whale = {
      id: this.random(),
      behavior: chosenBehavior,
      z: z,
      scale: 1.05 * z * whaleScaleMult,
      x: startX,
      y: waterY,
      startX: startX,
      targetX: targetX,
      waterY: waterY,
      progress: 0,
      duration: duration,
      facing: dir,
      angle: 0,
      hitCaptured: false,
      spoutDone: false,
      isPreBreach: true,
      preBreachTime: 0.55,
      startTime: this.now(),
      onsetTimestamp: null,
      flipperPhase: 0,
      // Estado visual separado del estado clínico: nunca afecta duración ni hitbox.
      visualPhase: this.random() * Math.PI * 2,
      visualSpeed: 2.6 + this.random() * 0.9,
      impactPulse: 0,
      bodyRoll: 0,
      // Fases del rig visual. Son puramente expresivas: la trayectoria,
      // duración e interacción clínica continúan usando los campos anteriores.
      swimBob: 0,
      tailKick: 0,
      bodyFlex: 0,
      finWave: 0,
      visualOffsetX: 0,
      visualOffsetY: 0
    };

    this.whales.push(whale);
    if (window.audioEngine && z > 0.6) window.audioEngine.playSubaquaticRumble();
  }

  updateWhaleVisualRig(w, dt) {
    w.flipperPhase += dt * 4;
    w.visualPhase += dt * w.visualSpeed;
    w.impactPulse = Math.max(0, (w.impactPulse || 0) - dt * 3.6);
    const strokeCount = Math.floor((w.visualPhase * 0.55) / (Math.PI * 2));
    const strokeP = ((w.visualPhase * 0.55) / (Math.PI * 2)) - strokeCount;
    const strokeDirection = strokeCount % 2 === 0 ? 1 : -1;
    let strokeShape;
    if (strokeP < 0.18) {
      strokeShape = -0.14 * (strokeP / 0.18); // anticipación
    } else if (strokeP < 0.36) {
      strokeShape = -0.14 - 0.86 * ((strokeP - 0.18) / 0.18); // impulso breve
    } else if (strokeP < 0.82) {
      strokeShape = -1 + 0.88 * ((strokeP - 0.36) / 0.46); // recuperación lenta
    } else {
      strokeShape = -0.12 * (1 - ((strokeP - 0.82) / 0.18)); // asentamiento
    }
    const tailDrive = strokeShape * strokeDirection;
    w.swimBob = tailDrive * (2.4 + w.z * 1.8);
    w.tailKick = tailDrive * 0.28;
    w.bodyFlex = tailDrive * (16 + w.z * 6);
    w.finWave = Math.sin(w.visualPhase * 0.58 + 0.8) * 0.085;
    w.visualOffsetX = Math.sin(w.visualPhase * 0.34) * (1.45 * w.z);
    w.visualOffsetY = 0;
  }

  updateQaWhalePreview(dt) {
    if (!this.qaVisualWhale) return;
    this.updateWhaleVisualRig(this.qaVisualWhale, dt);
  }

  updateWhales(dt) {
    for (let i = this.whales.length - 1; i >= 0; i--) {
      const w = this.whales[i];

      // Anticipación subacuática (Burbujas previas antes de emerger)
      if (w.isPreBreach) {
        w.preBreachTime -= dt;
        if (w.preBreachTime <= 0) {
          w.isPreBreach = false;
          w.progress = 0;
          w.alpha = 0;
          // El onsetTimestamp se asigna al cruzar umbral de visibilidad (alpha >= 0.05)
          this.createWaterSplash(w.startX, w.waterY, Math.round(25 * w.z), w.z);
          if (w.z > 0.8) this.addLensSplash(w.startX, w.waterY);
          if (window.audioEngine && w.z > 0.6) window.audioEngine.playWaterSplash();
        }
        continue;
      }

      w.progress += dt / w.duration;
      this.updateWhaleVisualRig(w, dt);

      // 1. Momento exacto de retorno y salpicadura en el agua (p = 1.0)
      if (w.progress >= 1.0 && !w.returnedToWater) {
        w.returnedToWater = true;
        w.impactPulse = 1;
        this.createWaterSplash(w.x, w.waterY, Math.round(22 * w.z), w.z);
        if (window.audioEngine && w.z > 0.6) window.audioEngine.playWaterSplash();
        if (!w.hitCaptured && !w.omissionCounted) {
          w.omissionCounted = true;
          this.omissions++;
          this.calmStreak = 0;
          if (window.TelemetryEngine && window.StorageRepository) {
            const sid = (window.sessionState && window.sessionState.sessionId) || 'SES_DEFAULT';
            const missingOnset = (w.onsetTimestamp === null);
            const evt = window.TelemetryEngine.createTrialEvent({
              sessionId: sid,
              trialIndex: this.totalHits + this.commissions + this.omissions,
              game: 'BALLENAS_CPT',
              level: this.currentLevel,
              stimulusType: w.behavior,
              isTarget: true,
              onsetTimestamp: w.onsetTimestamp, // Nunca usar startTime; registrar null si faltó visibilidad
              tapTimestamp: null,
              action: 'NO_ACTION',
              extraContext: {
                z: w.z,
                reason: 'submerged_unhit',
                missingOnset: missingOnset
              }
            });
            window.StorageRepository.saveEvent(evt);
          }
          if (this.callbacks.onOmission) this.callbacks.onOmission();
        }
      }

      // 2. Final de ciclo: solo se retira una vez que se ha sumergido por completo en la profundidad
      if (w.progress >= 1.35) {
        this.whales.splice(i, 1);
        continue;
      }

      const p = w.progress;

      if (p <= 1.0) {
        // --- FASE ACTIVA EN SUPERFICIE (Fotografiable) ---
        w.alpha = Math.min(1.0, p / 0.12);
        if (w.alpha >= 0.05 && w.onsetTimestamp === null) {
          w.onsetTimestamp = this.now(); // Umbral de visibilidad e interactividad clínica alcanzado
        }
        // La progresión clínica permanece lineal; solo la trayectoria visual usa easing.
        const travelP = smoothStep01(p);
        // La coordenada clínica sigue siendo determinista. La deriva visual
        // se aplica al contexto de dibujo y no desplaza la hitbox.
        w.x = w.startX + (w.targetX - w.startX) * travelP;

        // Dinámica de altura según comportamiento:
        if (w.behavior === 'breach') {
          // Salto acrobático majestuoso con arco parabólico potente (referencia comercial AAA)
          const jumpH = this.height * 0.25 * w.z;
          w.y = w.waterY - Math.sin(p * Math.PI) * jumpH;
          w.visualOffsetY = w.swimBob * 0.25;
          // Ángulo dinámico de elevación: inicia lanzado hacia arriba (~ -0.60 rad / -34°),
          // sostiene la nobleza acrobática y desciende gradualmente hacia el reingreso
          w.angle = -0.58 + p * 0.76;
          w.bodyRoll = Math.sin(w.visualPhase) * 0.025 + (p - 0.5) * 0.05;
          if (p > 0.30 && !w.spoutDone) {
            w.spoutDone = true;
            this.createWaterSpout(w.x + w.facing * 35 * w.z, w.y - 25 * w.z, w.z);
          }
        } else if (w.behavior === 'fluke_dive') {
          // Inmersión con coletazo: el cuerpo se sumerge y la cola sube
          const archH = 22 * w.z;
          w.y = w.waterY - Math.sin(p * Math.PI) * archH;
          w.visualOffsetY = w.swimBob * 0.28;
          w.angle = p < 0.4 ? -0.15 : 0.35; // Se inclina hacia abajo
          w.bodyRoll = Math.sin(w.visualPhase) * 0.035;
        } else if (w.behavior === 'pectoral_slap') {
          // En superficie batiendo la aleta
          w.y = w.waterY - Math.sin(p * Math.PI) * (14 * w.z);
          w.visualOffsetY = w.swimBob * 0.45;
          w.angle = 0.05;
          w.bodyRoll = Math.sin(w.visualPhase) * 0.045;
          // Salpicaduras rítmicas al golpear el agua
          if ((p > 0.35 && p < 0.4) || (p > 0.65 && p < 0.7)) {
            this.createWaterSplash(w.x, w.waterY, 4, w.z);
          }
        } else {
          // 'spout_logging': asomo tranquilo de lomo
          w.y = w.waterY - Math.sin(p * Math.PI) * (18 * w.z);
          w.visualOffsetY = w.swimBob;
          w.angle = 0;
          w.bodyRoll = Math.sin(w.visualPhase) * 0.02;
          if (p > 0.25 && !w.spoutDone) {
            w.spoutDone = true;
            this.createWaterSpout(w.x + w.facing * 25 * w.z, w.y - 25 * w.z, w.z);
          }
        }
      } else {
        w.visualOffsetX = 0;
        w.visualOffsetY = 0;
        // --- FASE DE INMERSIÓN PROFUNDA (Desvanecerse en la profundidad) ---
        const subP = (p - 1.0) / 0.35; // 0.0 -> 1.0
        w.x = w.targetX + (w.facing * 75 * w.z) * subP;
        w.y = w.waterY + (60 * w.z) * subP; // Desciende por debajo de la línea de agua
        w.angle = (w.angle || 0) * (1 - subP) + (w.facing * 0.22) * subP;
        w.alpha = Math.max(0, 1.0 - subP); // Atenuación suave y progresiva
        w.bodyRoll = Math.sin(w.visualPhase) * 0.03;
      }
    }
  }

  // GENERACIÓN CONTROLADA DE DISTRACTORES (HASTA 10 EN NIVEL 5)
  updateDistractorSpawning(dt) {
    const types = this.levelConfig.distractorTypes;
    if (!types || types.length === 0) return;
    if (this.distractors.length >= this.levelConfig.maxDistractors) return;

    this.distractorSpawnTimer -= dt;
    if (this.distractorSpawnTimer <= 0) {
      // En nivel 5 o 4, pueden aparecer en ráfagas de 2 o 3 juntos
      const countToSpawn = (this.currentLevel === 5 && this.random() > 0.4) ? 2 : 1;
      for (let k = 0; k < countToSpawn; k++) {
        if (this.distractors.length < this.levelConfig.maxDistractors) {
          const chosen = types[Math.floor(this.random() * types.length)];
          this.spawnDistractor(chosen);
        }
      }
      const range = this.levelConfig.distractorIntervalMax - this.levelConfig.distractorIntervalMin;
      this.distractorSpawnTimer = this.levelConfig.distractorIntervalMin + this.random() * range;
    }
  }

  spawnBoobyFlock() {
    const rawFlock = this.levelConfig.birdFlockSize;
    const flockSize = Math.max(0, Math.min(10, rawFlock !== undefined ? rawFlock : 3));
    if (flockSize === 0) return;
    const dir = this.random() > 0.5 ? 1 : -1;
    const altMin = this.levelConfig.birdAltMin || 0.08;
    const altMax = this.levelConfig.birdAltMax || 0.35;
    const zMin = this.levelConfig.birdZMin || 0.45;
    const zMax = this.levelConfig.birdZMax || 1.05;
    const z = zMin + this.random() * (zMax - zMin);
    const baseY = this.height * (altMin + this.random() * (altMax - altMin));
    const baseVx = dir * (160 + this.random() * 60) * (this.levelConfig.waveSpeed * 0.85);
    const baseScale = 0.85 * z * (this.levelConfig.scaleBooby || 1.0);
    const startX = dir === 1 ? -140 : this.width + 140;
    const flockId = this.random();

    for (let k = 0; k < flockSize; k++) {
      const offsetX = -dir * (k * (48 + this.random() * 18));
      const offsetY = (k % 2 === 0 ? 1 : -1) * (k * (16 + this.random() * 12));
      this.distractors.push({
        id: this.random(),
        type: 'booby',
        onsetTimestamp: null,
        flockId: flockId,
        flockIndex: k,
        z: z + (k * 0.02),
        scale: baseScale * (1 - k * 0.05),
        x: startX + offsetX,
        y: baseY + offsetY,
        baseY: baseY + offsetY,
        vx: baseVx,
        facing: dir,
        wingPhase: this.random() * Math.PI * 2,
        wingSpeed: 8.5 + this.random() * 2.5,
        glideTimer: this.random() * 2.0,
        isGliding: false
      });
    }
    if (window.audioEngine && this.random() > 0.5) window.audioEngine.playSeagull();
  }

  spawnMarineIguana() {
    const isSwimming = this.random() > 0.35;
    const scaleMult = this.levelConfig.scaleIguana || 1.0;
    if (isSwimming) {
      // Iguana Marina nadadora: cruza fluidamente de un extremo al otro de la pantalla
      const dir = this.random() > 0.5 ? 1 : -1;
      const z = 0.60 + this.random() * 0.45;
      const waterY = this.height * (0.48 + this.random() * 0.10);
      const startX = dir === 1 ? -140 : this.width + 140;
      this.distractors.push({
        id: this.random(),
        type: 'iguana',
        mode: 'swimming',
        onsetTimestamp: null,
        z: z,
        scale: 0.82 * z * scaleMult,
        facing: dir,
        x: startX,
        y: waterY,
        waterY: waterY,
        vx: dir * (46 + this.random() * 18),
        tailPhase: this.random() * Math.PI * 2,
        swimTime: 0
      });
      this.createRipples(startX, waterY, 2, z);
    } else {
      // Asomada / asoleándose en los salientes de lava volcánica
      const isLeft = this.random() > 0.5;
      const x = isLeft ? (65 + this.random() * 95) : (this.width - 160 + this.random() * 95);
      const y = this.height * (0.64 + this.random() * 0.14);
      this.distractors.push({
        id: this.random(),
        type: 'iguana',
        mode: 'basking',
        onsetTimestamp: null,
        z: 1.0,
        scale: 0.85 * scaleMult,
        facing: isLeft ? 1 : -1,
        x: x,
        y: y,
        life: 6.0,
        sneezeTimer: 2.0 + this.random() * 2.5
      });
    }
  }

  spawnDistractor(type) {
    if (type === 'booby') {
      this.spawnBoobyFlock();
    } else if (type === 'iguana') {
      this.spawnMarineIguana();
    } else if (type === 'turtle') {
      // Tortuga Marina: atraviesa fluidamente el océano de un lado a otro
      const scaleMult = this.levelConfig.scaleTurtle || 1.0;
      const z = 0.60 + this.random() * 0.40;
      const dir = this.random() > 0.5 ? 1 : -1;
      const waterY = this.height * (0.47 + this.random() * 0.10);
      const startX = dir === 1 ? -140 : this.width + 140;
      this.distractors.push({
        id: this.random(),
        type: 'turtle',
        onsetTimestamp: null,
        z: z,
        scale: 0.80 * z * scaleMult,
        facing: dir,
        x: startX,
        y: waterY,
        waterY: waterY,
        vx: dir * (52 + this.random() * 20),
        swimTime: 0,
        flipperPhase: this.random() * Math.PI * 2
      });
      this.createRipples(startX, waterY, 2, z);
    } else if (type === 'dolphin') {
      // Delfín: asomo en arco acrobático y posterior inmersión en profundidad
      const scaleMult = this.levelConfig.scaleDolphin || 1.0;
      const z = 0.7 + this.random() * 0.35;
      const dir = this.random() > 0.5 ? 1 : -1;
      const waterY = this.height * (0.50 + this.random() * 0.08);
      const startX = dir === 1 ? this.width * 0.2 : this.width * 0.8;
      this.distractors.push({
        id: this.random(),
        type: 'dolphin',
        onsetTimestamp: null,
        z: z,
        scale: 0.8 * z * scaleMult,
        startX: startX,
        targetX: startX + dir * 260 * z,
        x: startX,
        y: waterY,
        waterY: waterY,
        progress: 0,
        duration: 1.6,
        facing: dir,
        angle: 0,
        entrySplashDone: false
      });
      this.createWaterSplash(startX, waterY, 15, z);
      if (window.audioEngine) window.audioEngine.playWaterSplash();
    } else if (type === 'crab') {
      const scaleMult = this.levelConfig.scaleCrab || 1.0;
      const isLeft = this.random() > 0.5;
      const x = isLeft ? (50 + this.random() * 90) : (this.width - 140 + this.random() * 90);
      const y = this.height * (0.64 + this.random() * 0.16);
      this.distractors.push({
        id: this.random(),
        type: 'crab',
        onsetTimestamp: null,
        z: 1.0,
        scale: 0.75 * scaleMult,
        x: x,
        baseX: x,
        y: y,
        life: 5.5,
        clawPhase: 0,
        walkOffset: 0
      });
    } else if (type === 'octopus') {
      const isLeft = this.random() > 0.5;
      const x = isLeft ? (150 + this.random() * 100) : (this.width - 250 + this.random() * 100);
      const waterY = this.height * (0.55 + this.random() * 0.08);
      this.distractors.push({
        id: this.random(),
        type: 'octopus',
        onsetTimestamp: null,
        z: 0.85,
        scale: 0.8,
        x: x,
        y: waterY,
        waterY: waterY,
        progress: 0,
        duration: 3.5,
        tentaclePhase: 0
      });
      this.createWaterSplash(x, waterY, 8, 0.85);
    } else if (type === 'seagull') {
      const dir = this.random() > 0.5 ? 1 : -1;
      const z = 0.6 + this.random() * 0.4;
      this.distractors.push({
        id: this.random(),
        type: 'seagull',
        onsetTimestamp: null,
        z: z,
        scale: 0.9 * z,
        x: dir === 1 ? -140 : this.width + 140,
        y: this.height * (0.12 + this.random() * 0.22),
        vx: dir * (180 + this.random() * 60) * (this.levelConfig.waveSpeed * 0.85),
        wingPhase: this.random() * Math.PI * 2,
        wingSpeed: 8,
        glideTimer: 0,
        isGliding: false,
        facing: dir
      });
      if (window.audioEngine && this.random() > 0.6) window.audioEngine.playSeagull();
    }
  }

  updateDistractors(dt) {
    const speedMult = this.levelConfig.actorSpeed || 1.0;
    const effectiveDt = dt * speedMult;

    for (let i = this.distractors.length - 1; i >= 0; i--) {
      const d = this.distractors[i];
      if (d.onsetTimestamp === undefined) d.onsetTimestamp = null;

      if (d.type === 'booby') {
        d.x += d.vx * effectiveDt;
        d.glideTimer += effectiveDt;
        if (d.glideTimer > 2.8) {
          d.isGliding = !d.isGliding;
          d.glideTimer = 0;
        }
        if (!d.isGliding) {
          d.wingPhase += effectiveDt * d.wingSpeed;
        }
        d.y = d.baseY + Math.sin(d.wingPhase * 0.5) * 6;
        // Solo se retira cuando la bandada completa cruza y sale del lado opuesto
        if ((d.vx > 0 && d.x > this.width + 180) || (d.vx < 0 && d.x < -180)) {
          this.distractors.splice(i, 1);
        }
      } else if (d.type === 'iguana') {
        if (d.mode === 'swimming') {
          // Iguana marina nadando: recorrido continuo de lado a lado sin desaparición repentina
          d.x += d.vx * effectiveDt;
          d.tailPhase += effectiveDt * 5.2;
          d.swimTime = (d.swimTime || 0) + effectiveDt;
          d.y = d.waterY + Math.sin(d.swimTime * 1.8) * 3.2;
          // Solo se elimina al salir por completo del margen opuesto
          if ((d.vx > 0 && d.x > this.width + 150) || (d.vx < 0 && d.x < -150)) {
            this.distractors.splice(i, 1);
            continue;
          }
        } else {
          // Modo Basking (asoleándose en roca volcánica)
          d.life -= effectiveDt;
          d.sneezeTimer -= effectiveDt;
          if (d.sneezeTimer <= 0) {
            d.sneezeTimer = 3.0 + this.random() * 3.0;
            for (let s = 0; s < 5; s++) {
              this.particles.push({
                x: d.x + d.facing * 20,
                y: d.y - 8,
                vx: d.facing * (25 + this.random() * 35),
                vy: -15 - this.random() * 20,
                gravity: 25,
                size: 2.2,
                color: 'rgba(255, 255, 255, 0.85)',
                alpha: 0.9,
                fade: 1.2,
                shrink: 0.8
              });
            }
          }
          // Transición suave al retirarse: se desvanece y repliega hacia las grietas
          if (d.life < 1.0) {
            d.alpha = Math.max(0, d.life / 1.0);
            d.y += effectiveDt * 6;
          } else {
            d.alpha = 1.0;
          }
          if (d.life <= 0) {
            this.distractors.splice(i, 1);
          }
        }
      } else if (d.type === 'seagull') {
        d.x += d.vx * effectiveDt;
        d.glideTimer += effectiveDt;
        if (d.glideTimer > 2.5) {
          d.isGliding = !d.isGliding;
          d.glideTimer = 0;
        }
        if (!d.isGliding) {
          d.wingPhase += effectiveDt * d.wingSpeed;
        }
        if ((d.vx > 0 && d.x > this.width + 160) || (d.vx < 0 && d.x < -160)) {
          this.distractors.splice(i, 1);
        }
      } else if (d.type === 'turtle') {
        // Tortuga marina: recorrido 100% completo cruzando el horizonte marino
        d.x += d.vx * effectiveDt;
        d.flipperPhase += effectiveDt * 3.2;
        d.swimTime = (d.swimTime || 0) + effectiveDt;
        d.y = d.waterY + Math.sin(d.swimTime * 1.5) * 3.8;
        // Solo se retira cuando sale completamente de la pantalla por el otro lado
        if ((d.vx > 0 && d.x > this.width + 150) || (d.vx < 0 && d.x < -150)) {
          this.distractors.splice(i, 1);
          continue;
        }
      } else if (d.type === 'dolphin') {
        // Delfín: asoma en salto y se desvanece sumergiéndose en la profundidad
        d.progress += effectiveDt / d.duration;
        const p = d.progress;

        if (p <= 1.0) {
          d.x = d.startX + (d.targetX - d.startX) * p;
          const arcH = this.height * 0.20 * d.z;
          d.y = d.waterY - Math.sin(p * Math.PI) * arcH;
          const dx = d.targetX - d.startX;
          const dy = -Math.cos(p * Math.PI) * arcH * Math.PI;
          d.angle = Math.atan2(dy, dx);
          d.alpha = 1.0;

          // Salpicadura al reingresar al agua cerca de p = 0.96
          if (p >= 0.95 && !d.entrySplashDone) {
            d.entrySplashDone = true;
            this.createWaterSplash(d.targetX, d.waterY, 16, d.z);
            if (window.audioEngine) window.audioEngine.playWaterSplash();
          }
        } else {
          // Inmersión subacuática profunda: se hunde hacia el fondo marino y se atenúa
          const subP = (p - 1.0) / 0.45; // 0.0 -> 1.0
          d.x = d.targetX + (d.facing * 80 * d.z) * subP;
          d.y = d.waterY + (60 * d.z) * subP;
          d.angle = d.facing * 0.55;
          d.alpha = Math.max(0, 1.0 - subP);
        }

        if (p >= 1.45) {
          this.distractors.splice(i, 1);
          continue;
        }
      } else if (d.type === 'crab') {
        d.life -= effectiveDt;
        d.clawPhase += effectiveDt * 4;
        d.walkOffset = Math.sin(d.clawPhase * 0.8) * 8;
        d.x = d.baseX + d.walkOffset;
        // Al culminar su ciclo, se repliega hacia las hendiduras rocosas
        if (d.life < 1.0) {
          d.alpha = Math.max(0, d.life / 1.0);
          d.y += effectiveDt * 6;
        } else {
          d.alpha = 1.0;
        }
        if (d.life <= 0) {
          this.distractors.splice(i, 1);
        }
      } else if (d.type === 'octopus') {
        d.progress += effectiveDt / d.duration;
        d.tentaclePhase += effectiveDt * 3.5;
        const p = d.progress;

        if (p <= 1.0) {
          d.y = d.waterY - Math.sin(d.progress * Math.PI) * 25;
          d.alpha = Math.min(1.0, p / 0.15);
        } else {
          // Descenso hacia las grietas del arrecife en la profundidad
          const subP = (p - 1.0) / 0.35;
          d.y = d.waterY + 35 * subP;
          d.alpha = Math.max(0, 1.0 - subP);
        }

        if (p >= 1.35) {
          this.distractors.splice(i, 1);
          continue;
        }
      }

      // El onset de un No-Go se fija cuando el actor entra realmente en el
      // viewport y alcanza visibilidad suficiente.
      const distractorAlpha = d.alpha === undefined ? 1 : d.alpha;
      const isInsideViewport = d.x >= 0 && d.x <= this.width && d.y >= 0 && d.y <= this.height;
      if (d.onsetTimestamp === null && distractorAlpha >= 0.05 && isInsideViewport) {
        d.onsetTimestamp = this.now();
      }
    }
  }

  spawnFlyingFishPair() {
    const startX = this.width * (0.2 + this.random() * 0.6);
    const waterY = this.height * (0.46 + this.random() * 0.10);
    for (let i = 0; i < 2; i++) {
      this.flyingFishes.push({
        x: startX + i * 22,
        startX: startX + i * 22,
        waterY: waterY + i * 6,
        y: waterY,
        progress: 0,
        duration: 1.1 + this.random() * 0.3,
        distance: 120 + this.random() * 60,
        height: 24 + this.random() * 14,
        scale: 0.5 + this.random() * 0.15,
        finPhase: 0
      });
    }
  }

  updateFlyingFishes(dt) {
    for (let i = this.flyingFishes.length - 1; i >= 0; i--) {
      const f = this.flyingFishes[i];
      f.progress += dt / f.duration;
      f.finPhase += dt * 30;

      if (f.progress <= 1.0) {
        f.x = f.startX + f.distance * f.progress;
        f.y = f.waterY - Math.sin(f.progress * Math.PI) * f.height;
        f.alpha = 1.0;
        if (f.progress >= 0.95 && !f.splashDone) {
          f.splashDone = true;
          this.createWaterSplash(f.x, f.waterY, 6, 0.6);
        }
      } else {
        // Inmersión suave bajo la superficie del agua
        const subP = (f.progress - 1.0) / 0.25;
        f.x = f.startX + f.distance + 20 * subP;
        f.y = f.waterY + 14 * subP;
        f.alpha = Math.max(0, 1.0 - subP);
      }

      if (f.progress >= 1.25) {
        this.flyingFishes.splice(i, 1);
        continue;
      }
    }
  }

  // =========================================================================
  // DISPARO FOTOGRÁFICO DIRECTO ("TAP-TO-SHOOT") CON DETECCIÓN MULTI-OBJETIVO
  // =========================================================================
  processTapAt(clickX, clickY) {
    if (!this.isRunning || this.isPaused || this.isDestroyed) {
      return { success: false, type: this.isPaused ? 'paused' : (this.isDestroyed ? 'destroyed' : 'inactive') };
    }
    if (this.isLevelWon) return { success: false, type: 'won' };

    // Feedback de cámara breve: preservar la visibilidad de estímulos concurrentes.
    this.irisElapsed = this.irisTime;
    this.flashAlpha = 0.18;
    this.screenShake = 0;

    if (window.audioEngine) {
      window.audioEngine.playCameraShutter();
      window.audioEngine.triggerHaptic([18]);
    }

    // 1. EVALUAR SI TOCÓ A ALGUNA BALLENA (GO TARGET)
    let bestWhale = null;
    let bestWhaleDist = Infinity;

    this.whales.forEach(w => {
      // Solo interactuable tras cruzar el umbral de visibilidad (onsetTimestamp !== null)
      if (!w.isPreBreach && !w.hitCaptured && w.onsetTimestamp !== null && w.progress <= 1.0) {
        const dist = Math.hypot(clickX - w.x, clickY - w.y);
        const hitRadius = 175 * w.scale;
        if (dist < hitRadius && dist < bestWhaleDist) {
          bestWhale = w;
          bestWhaleDist = dist;
        }
      }
    });

    if (bestWhale) {
      bestWhale.hitCaptured = true;
      const now = this.now();
      const onset = bestWhale.onsetTimestamp; // Nunca fallback a startTime para hits clínicos
      const tr = Math.round(now - onset); // TR real medido desde onset de visibilidad e interactividad

      this.clinicalLogs.push({ tr: tr, rawTR: tr, timestamp: Date.now(), level: this.currentLevel, behavior: bestWhale.behavior, z: bestWhale.z });
      this.totalHits++;
      this.levelPhotos++;
      this.calmStreak++;

      if (window.TelemetryEngine && window.StorageRepository) {
        const sid = (window.sessionState && window.sessionState.sessionId) || 'SES_DEFAULT';
        const trialEvt = window.TelemetryEngine.createTrialEvent({
          sessionId: sid,
          trialIndex: this.totalHits + this.commissions + this.omissions,
          game: 'BALLENAS_CPT',
          level: this.currentLevel,
          stimulusType: bestWhale.behavior,
          isTarget: true,
          onsetTimestamp: onset,
          tapTimestamp: now,
          action: 'TAP',
          hitX: clickX,
          hitY: clickY,
          extraContext: { z: bestWhale.z, behavior: bestWhale.behavior }
        });
        window.StorageRepository.saveEvent(trialEvt);
      }

      // Retícula Dinámica ajustada a la profundidad del animal
      this.activeReticle = {
        x: bestWhale.x,
        y: bestWhale.y,
        color: '#f59e0b',
        haloColor: 'rgba(245, 158, 11, 0.35)',
        badgeText: '🎯 ¡ENFOQUE PERFECTO!',
        life: 0.45,
        maxLife: 0.45,
        scale: 1.3 * bestWhale.z
      };

      // Título y puntuación según pose biológica
      let poseTitle = "Ballena en Mar Adentro";
      let posePoints = 12;
      let stars = 2;

      if (bestWhale.behavior === 'fluke_dive') {
        poseTitle = "¡Gran Coletazo Real!";
        posePoints = 18;
        stars = 3;
      } else if (bestWhale.behavior === 'breach') {
        poseTitle = "¡Brecha Majestuosa!";
        posePoints = 20;
        stars = 3;
      } else if (bestWhale.behavior === 'pectoral_slap') {
        poseTitle = "¡Palmada de Aleta Alar!";
        posePoints = 16;
        stars = 3;
      } else {
        poseTitle = "¡Soplido de Espiráculo!";
        posePoints = 14;
        stars = 2;
      }

      // Bonificación por profundidad lejana o centro
      let bonusText = "";
      if (bestWhale.z < 0.6) {
        posePoints += 6;
        bonusText = " • 🔭 Enfoque Lejano (+6)";
      }
      if (bestWhaleDist < 70 * bestWhale.scale) {
        posePoints += 5;
        bonusText += " • 🎯 Diana Directa (+5)";
      }

      const totalEarned = posePoints;
      this.score += totalEarned;

      this.addPopup(`📸 +${totalEarned} Pts • ${poseTitle}${bonusText}`, bestWhale.x, bestWhale.y - 60 * bestWhale.z, '#10b981');
      this.createPolaroidSnapshot(stars, poseTitle, totalEarned, bestWhale);

      if (this.levelPhotos >= this.levelConfig.targetGoal) {
        this.triggerLevelVictory();
      }

      if (this.callbacks.onHit) {
        this.callbacks.onHit(this.score, this.totalHits, this.levelPhotos, this.levelConfig.targetGoal, this.calmStreak);
      }
      return { success: true, type: 'hit' };
    }

    // 2. EVALUAR SI TOCÓ A ALGÚN DISTRACTOR NO-GO
    let bestDistractor = null;
    let bestDistractorDist = Infinity;

    this.distractors.forEach(d => {
      // Ignorar distractores que ya se están desvaneciendo en profundidad o replanteándose
      if (d.alpha !== undefined && d.alpha < 0.40) return;
      if (d.progress !== undefined && d.progress > 1.0) return;
      if (d.onsetTimestamp == null) return;

      const dist = Math.hypot(clickX - d.x, clickY - d.y);
      let hitR = 75 * d.scale;
      if (d.type === 'booby') hitR = 80 * d.scale;
      if (d.type === 'iguana') hitR = 85 * d.scale;
      if (d.type === 'crab') hitR = 48;
      if (d.type === 'octopus') hitR = 60 * d.scale;

      if (dist < hitR && dist < bestDistractorDist) {
        bestDistractor = d;
        bestDistractorDist = dist;
      }
    });

    if (bestDistractor) {
      this.commissions++;
      this.calmStreak = 0;
      const penalty = (this.levelConfig.penaltyPoints !== undefined) ? this.levelConfig.penaltyPoints : 2;
      this.score = Math.max(0, this.score - penalty);

      if (window.TelemetryEngine && window.StorageRepository) {
        const sid = (window.sessionState && window.sessionState.sessionId) || 'SES_DEFAULT';
        const tapTimestamp = this.now();
        const trialEvt = window.TelemetryEngine.createTrialEvent({
          sessionId: sid,
          trialIndex: this.totalHits + this.commissions + this.omissions,
          game: 'BALLENAS_CPT',
          level: this.currentLevel,
          stimulusType: bestDistractor.type,
          isTarget: false,
          onsetTimestamp: bestDistractor.onsetTimestamp,
          tapTimestamp: tapTimestamp,
          action: 'TAP',
          hitX: clickX,
          hitY: clickY,
          extraContext: { z: bestDistractor.z, species: bestDistractor.type, penalty }
        });
        window.StorageRepository.saveEvent(trialEvt);
      }

      const dNames = {
        booby: 'PIQUERO DE PATAS AZULES',
        iguana: 'IGUANA MARINA DE GALÁPAGOS',
        turtle: 'TORTUGA VERDE DE GALÁPAGOS',
        crab: 'CANGREJO ZAYAPA DE LAVA',
        dolphin: 'DELFÍN NARIZ DE BOTELLA',
        octopus: 'PULPO DE ARRECIFE',
        seagull: 'AVE COSTERA'
      };
      const dName = dNames[bestDistractor.type] || 'ANIMAL PROTEGIDO';

      this.activeReticle = {
        x: bestDistractor.x,
        y: bestDistractor.y,
        color: '#f97316',
        haloColor: 'rgba(249, 115, 22, 0.35)',
        badgeText: `⚠️ ¡AMIGO DEL MAR! (${dName})`,
        life: 0.5,
        maxLife: 0.5,
        scale: 1.2 * bestDistractor.z
      };

      const penaltyText = penalty > 0 ? ` -${penalty} Pts` : '';
      this.addPopup(`⚠️ ¡Amigo del mar!${penaltyText} (${dName.toLowerCase()})`, bestDistractor.x, bestDistractor.y - 35, '#f59e0b');
      if (this.callbacks.onCommission) this.callbacks.onCommission(bestDistractor.type, this.score);
      return { success: false, type: 'commission' };
    }

    // 3. TOQUE EN AGUA VACÍA / OLEAJE
    this.calmStreak = 0;
    this.createRipples(clickX, clickY, 2, 0.8);
    this.createWaterSplash(clickX, clickY, 10, 0.8);
    this.addLensSplash(clickX, clickY);

    if (window.TelemetryEngine && window.StorageRepository) {
      const sid = (window.sessionState && window.sessionState.sessionId) || 'SES_DEFAULT';
      const trialEvt = window.TelemetryEngine.createTrialEvent({
        sessionId: sid,
        trialIndex: this.totalHits + this.commissions + this.omissions,
        game: 'BALLENAS_CPT',
        level: this.currentLevel,
        stimulusType: 'WATER_EMPTY',
        isTarget: false,
        onsetTimestamp: null,
        tapTimestamp: this.now(),
        action: 'TAP',
        hitX: clickX,
        hitY: clickY,
        extraContext: { isMiss: true }
      });
      window.StorageRepository.saveEvent(trialEvt);
    }

    this.activeReticle = {
      x: clickX,
      y: clickY,
      color: 'rgba(56, 189, 248, 0.85)',
      haloColor: 'rgba(56, 189, 248, 0.25)',
      badgeText: '🌊 ¡MAR EN CALMA! (TOCA SOBRE LA BALLENA)',
      life: 0.35,
      maxLife: 0.35,
      scale: 1.1
    };

    this.addPopup('🌊 ¡Toca sobre la ballena cuando asome en el mar!', clickX, clickY - 25, '#0284c7');
    if (this.callbacks.onMiss) this.callbacks.onMiss(this.score);
    return { success: false, type: 'empty' };
  }

  takePhoto() {
    const visibleTarget = this.whales.find((w) =>
      !w.isPreBreach &&
      !w.hitCaptured &&
      w.onsetTimestamp !== null &&
      w.progress <= 1.0
    );
    if (visibleTarget) {
      const w = visibleTarget;
      return this.processTapAt(w.x, w.y);
    }
    return this.processTapAt(this.width * 0.5, this.height * 0.5);
  }

  triggerLevelVictory() {
    this.isLevelWon = true;
    this.spawnConfetti();
    if (window.audioEngine) window.audioEngine.playVictoryFanfare();

    if (this.victoryTimeout) {
      this.scheduler.clearTimeout(this.victoryTimeout);
      this.victoryTimeout = null;
    }

    this.victoryTimeout = this.scheduler.setTimeout(() => {
      this.victoryTimeout = null;
      if (!this.isRunning || this.isDestroyed) return;
      if (this.callbacks.onLevelComplete) {
        this.callbacks.onLevelComplete(this.currentLevel, this.score, {
          photos: this.levelPhotos,
          levelName: this.levelConfig.name,
          nextLevel: this.currentLevel < 5 ? this.currentLevel + 1 : null
        });
      }
    }, 1200);
  }

  createPolaroidSnapshot(stars, poseTitle, pointsEarned, targetWhale) {
    let dataUrl = null;
    try {
      const offCanvas = document.createElement('canvas');
      offCanvas.width = 240;
      offCanvas.height = 180;
      const offCtx = offCanvas.getContext('2d');
      const cx = Math.max(0, targetWhale.x - 120);
      const cy = Math.max(0, targetWhale.y - 90);
      offCtx.drawImage(this.canvas, cx, cy, 240, 180, 0, 0, 240, 180);
      dataUrl = offCanvas.toDataURL('image/jpeg', 0.88);
    } catch (e) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="180" viewBox="0 0 240 180">
        <rect width="240" height="180" fill="#0284c7"/>
        <text x="120" y="85" font-size="52" text-anchor="middle" dominant-baseline="middle">🐋</text>
        <text x="120" y="160" font-size="11" fill="#ffffff" font-family="sans-serif" font-weight="bold" text-anchor="middle">FOTOGRAFÍA MARINA OFICIAL</text>
      </svg>`;
      dataUrl = 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
    }

    const snapshot = {
      id: Date.now(),
      dataUrl: dataUrl,
      level: this.currentLevel,
      levelName: this.levelConfig.name,
      stars: stars || 3,
      quality: stars === 3 ? '⭐⭐⭐ ¡Portada de Revista Marina!' : '⭐⭐ ¡Gran Captura!',
      reflexBadge: '⚡ ¡Ojo de Lince!',
      poseTitle: poseTitle || 'Ballena Jorobada',
      points: pointsEarned || 15,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    this.polaroids.unshift(snapshot);
    if (this.polaroids.length > 8) this.polaroids.pop();
    if (this.callbacks.onPolaroid) this.callbacks.onPolaroid(this.polaroids);
  }

  // =========================================================================
  // SISTEMAS DE SALPICADURAS, SOPLIDOS Y PARTÍCULAS
  // =========================================================================
  createWaterSpout(x, y, z) {
    const scale = z || 1.0;
    const count = Math.round(50 * scale);
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI / 2 + (this.random() * 0.4 - 0.2);
      const speed = (140 + this.random() * 200) * scale;
      this.particles.push({
        x: x + (this.random() * 16 - 8) * scale,
        y: y,
        vx: Math.cos(angle) * speed + (this.random() * 20 - 10),
        vy: Math.sin(angle) * speed,
        gravity: 260 * scale,
        size: (5 + this.random() * 7) * scale,
        color: 'rgba(255, 255, 255, 0.95)',
        alpha: 0.95,
        fade: 0.9,
        shrink: 2
      });
    }
  }

  createWaterSplash(x, y, count, z) {
    const scale = z || 1.0;
    const total = Math.round(count * scale);
    for (let i = 0; i < total; i++) {
      const angle = -Math.PI * (0.2 + this.random() * 0.6);
      const speed = (90 + this.random() * 190) * scale;
      this.particles.push({
        x: x + (this.random() * 30 - 15) * scale,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        gravity: 320 * scale,
        size: (4 + this.random() * 5) * scale,
        color: 'rgba(255, 255, 255, 0.9)',
        alpha: 0.9,
        fade: 0.85,
        shrink: 1.5
      });
    }
  }

  createRipples(x, y, count, z) {
    const scale = z || 1.0;
    for (let i = 0; i < count; i++) {
      this.ripples.push({
        x: x,
        y: y,
        r: (10 + i * 14) * scale,
        maxR: (60 + i * 20) * scale,
        alpha: 0.7,
        growth: 40 * scale
      });
    }
  }

  addLensSplash(x, y) {
    for (let i = 0; i < 3; i++) {
      this.lensSplashes.push({
        x: x + (this.random() * 80 - 40),
        y: Math.max(100, y - 60 + this.random() * 80),
        vy: 15 + this.random() * 25,
        size: 8 + this.random() * 12,
        life: 2.0 + this.random() * 0.6
      });
    }
  }

  addPopup(text, x, y, color) {
    this.popups.push({
      text: text,
      x: x,
      y: y,
      color: color || '#10b981',
      life: 1.8
    });
  }

  spawnConfetti() {
    const colors = ['#f59e0b', '#10b981', '#38bdf8', '#fbbf24', '#ec4899', '#ffffff'];
    for (let i = 0; i < 80; i++) {
      this.confetti.push({
        x: this.width * 0.5,
        y: this.height * 0.3,
        vx: (this.random() - 0.5) * 500,
        vy: -200 - this.random() * 300,
        gravity: 320,
        size: 6 + this.random() * 8,
        color: colors[Math.floor(this.random() * colors.length)],
        angle: this.random() * Math.PI * 2,
        vAngle: (this.random() - 0.5) * 10,
        life: 3.0
      });
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      p.size = Math.max(0.5, p.size - p.shrink * dt);
      p.alpha -= p.fade * dt;
      if (p.alpha <= 0 || p.size <= 0.5) {
        this.particles.splice(i, 1);
      }
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.r += r.growth * dt;
      r.alpha = Math.max(0, 1 - r.r / r.maxR);
      if (r.alpha <= 0) this.ripples.splice(i, 1);
    }
  }

  updatePopups(dt) {
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life -= dt;
      pop.y -= dt * 35;
      if (pop.life <= 0) this.popups.splice(i, 1);
    }
  }

  updateConfetti(dt) {
    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const c = this.confetti[i];
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vy += c.gravity * dt;
      c.angle += c.vAngle * dt;
      c.life -= dt;
      if (c.life <= 0) this.confetti.splice(i, 1);
    }
  }

  // =========================================================================
  // RENDERIZADO GRÁFICO 60 FPS AAA
  // =========================================================================
  render() {
    if (this.ctx) {
      this.ctx.save();
      if (this.dpr && this.dpr !== 1) {
        this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      }
      this.ctx.clearRect(0, 0, this.width, this.height);
    }

    const r3d = this._ensureWhale3D();
    if (r3d && r3d.available && r3d.renderFromEngine(this)) {
      this.ctx.drawImage(r3d.canvas, 0, 0, this.width, this.height);
    } else {
      // 1. Fondo Oficial: Embarcación de Expedición en Mar Adentro (Pre-rasterizado 60 FPS)
      if (this.bgCanvas) {
        this.ctx.drawImage(this.bgCanvas, 0, 0, this.width, this.height);
      } else if (this.bgLoaded && this.bgImage) {
        this.ctx.drawImage(this.bgImage, 0, 0, this.width, this.height);
      } else {
        const skyGrad = this.ctx.createLinearGradient(0, 0, 0, this.height * 0.45);
        skyGrad.addColorStop(0, '#38bdf8');
        skyGrad.addColorStop(1, '#bae6fd');
        this.ctx.fillStyle = skyGrad;
        this.ctx.fillRect(0, 0, this.width, this.height * 0.45);
      }

      // 2. Rayos Volumétricos de Sol (Godrays)
      this.renderGodrays();

      // 3. Bandada Lejana en el Horizonte
      this.renderDistantBirds();

      // 4. Destellos Cáusticos en el Mar Abierto
      this.renderSunGlints();

      // 5. Burbujas y Remolinos Pre-Aparición de Ballenas
      this.whales.forEach(w => {
        if (w.isPreBreach) this.renderPreBreachVortex(w);
      });

      // 6. RENDERIZAR TODOS LOS ACTORES ORDENADOS POR PROFUNDIDAD Z (Far -> Near)
      const renderList = [];
      if (this.qaVisualWhale) {
        renderList.push({ kind: 'whale', z: this.qaVisualWhale.z, actor: this.qaVisualWhale });
      } else {
        this.whales.forEach(w => {
          if (!w.isPreBreach) renderList.push({ kind: 'whale', z: w.z, actor: w });
        });
      }
      this.distractors.forEach(d => {
        renderList.push({ kind: 'distractor', z: d.z, actor: d });
      });

      // Ordenar de más lejano a más cercano
      renderList.sort((a, b) => a.z - b.z);

      renderList.forEach(item => {
        if (item.kind === 'whale') {
          this.renderWhale(item.actor);
        } else {
          const d = item.actor;
          if (d.type === 'booby') this.renderBlueFootedBooby(d);
          else if (d.type === 'iguana') this.renderMarineIguana(d);
          else if (d.type === 'turtle') this.renderTurtle(d);
          else if (d.type === 'dolphin') this.renderDolphin(d);
          else if (d.type === 'crab') this.renderCrab(d);
          else if (d.type === 'octopus') this.renderOctopus(d);
          else if (d.type === 'seagull') this.renderSeagull(d);
        }
      });

      // 7. Oleaje Marino Multi-Capa con 8 Planos de Profundidad
      this.renderMultiLayerWaves();

      // 8. OCLUSIÓN DE PROA DEL BARCO (El barco siempre en primer plano sobre el mar)
      this.renderBoatBowForeground();
      this.renderBoatBowWake();

      // 9. Cardumen de Peces Voladores
      this.renderFlyingFishes();
    }

    // 10. Gotas de Agua en la Lente
    this.renderLensSplashes();

    // 10. Partículas y Ondas
    this.renderParticles();

    // 11. Retícula Fotográfica Dinámica (Aparece en el animal al disparar)
    if (this.activeReticle) {
      this.renderSnapshotReticle();
    }

    // 12. Popups y Confeti
    this.renderPopups();
    this.renderConfetti();

    // 13. Obturador Mecánico de Iris de 6 Aspas
    if (this.irisElapsed < this.irisTime) {
      this.renderIrisShutter();
    }

    // 14. Flash Óptico
    if (this.flashAlpha > 0) {
      this.ctx.fillStyle = `rgba(255, 255, 255, ${this.flashAlpha})`;
      this.ctx.fillRect(0, 0, this.width, this.height);
    }

    // 15. Pantalla de Pausa Suave
    if (this.isPaused) {
      this.ctx.save();
      this.ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      this.ctx.fillRect(0, 0, this.width, this.height);
      this.ctx.restore();
    }

    if (this.ctx) {
      this.ctx.restore();
    }
  }

  renderGodrays() {
    this.ctx.save();
    this.ctx.globalCompositeOperation = 'screen';
    const sunX = this.width * 0.50;
    const sunY = this.height * 0.08;

    for (let i = 0; i < 5; i++) {
      const angle = (Math.PI * 0.5) + (i - 2) * 0.14 + Math.sin(this.gameTime * 0.4 + i) * 0.02;
      const rayGrad = this.ctx.createRadialGradient(sunX, sunY, 15, sunX + Math.cos(angle) * 600, sunY + Math.sin(angle) * 600, 450);
      rayGrad.addColorStop(0, 'rgba(254, 240, 138, 0.22)');
      rayGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
      this.ctx.fillStyle = rayGrad;
      this.ctx.beginPath();
      this.ctx.moveTo(sunX, sunY);
      this.ctx.lineTo(sunX + Math.cos(angle - 0.07) * 750, sunY + Math.sin(angle - 0.07) * 750);
      this.ctx.lineTo(sunX + Math.cos(angle + 0.07) * 750, sunY + Math.sin(angle + 0.07) * 750);
      this.ctx.closePath();
      this.ctx.fill();
    }
    this.ctx.restore();
  }

  renderDistantBirds() {
    this.ctx.save();
    this.ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
    this.distantBirds.forEach(b => {
      this.ctx.save();
      this.ctx.translate(b.x, b.y);
      this.ctx.scale(b.scale, b.scale);
      const flap = Math.sin(b.phase) * 5;
      this.ctx.beginPath();
      this.ctx.moveTo(-10, flap);
      this.ctx.quadraticCurveTo(-5, -5, 0, 0);
      this.ctx.quadraticCurveTo(5, -5, 10, flap);
      this.ctx.lineWidth = 2.0;
      this.ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
      this.ctx.stroke();
      this.ctx.restore();
    });
    this.ctx.restore();
  }

  renderSunGlints() {
    this.ctx.save();
    this.ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    const seaTop = this.height * 0.42;
    const seaBottom = this.height * 0.62;

    this.sunGlints.forEach(g => {
      const gx = g.x * this.width;
      const gy = seaTop + g.y * (seaBottom - seaTop);
      const pulse = (Math.sin(this.gameTime * g.speed + g.phase) + 1) * 0.5;
      if (pulse > 0.45) {
        this.ctx.beginPath();
        this.ctx.arc(gx, gy, 1.4 + pulse * 2, 0, Math.PI * 2);
        this.ctx.fill();
      }
    });
    this.ctx.restore();
  }

  renderPreBreachVortex(w) {
    const time = this.gameTime * 6;
    this.ctx.save();
    this.ctx.translate(w.startX, w.waterY);
    this.ctx.scale(w.z, w.z);

    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    this.ctx.lineWidth = 3.0;
    this.ctx.beginPath();
    for (let a = 0; a < Math.PI * 4; a += 0.25) {
      const r = (a / (Math.PI * 4)) * 48;
      const rx = Math.cos(a + time) * r;
      const ry = Math.sin(a + time) * (r * 0.35);
      if (a === 0) this.ctx.moveTo(rx, ry);
      else this.ctx.lineTo(rx, ry);
    }
    this.ctx.stroke();
    this.ctx.restore();
  }

  // =========================================================================
  // PIPELINE UNIFICADO DE PROFUNDIDAD Y ATENUACIÓN ÓPTICA SUBACUÁTICA
  // =========================================================================
  // Todos los animales marinos (ballenas, tortugas, iguanas en nado, delfines)
  // comparten estrictamente este mismo pipeline: se dibujan en un buffer offscreen,
  // se atenúan atmosféricamente según la profundidad de cercanía-lejanía (Z),
  // y se tiñen por debajo de waterY mediante 'source-atop' sin tocar jamás el fondo marino.
  renderMarineAnimalUnified(actor, drawFn) {
    if (!this.actorCanvas || typeof this.actorCanvas.getContext !== 'function') {
      if (typeof OffscreenCanvas !== 'undefined') {
        this.actorCanvas = new OffscreenCanvas(900, 700);
        this.actorCtx = this.actorCanvas.getContext('2d');
      } else if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
        const el = document.createElement('canvas');
        if (el && typeof el.getContext === 'function') {
          this.actorCanvas = el;
          this.actorCanvas.width = 900;
          this.actorCanvas.height = 700;
          this.actorCtx = this.actorCanvas.getContext('2d');
        } else if (this.canvas && typeof this.canvas.getContext === 'function') {
          this.actorCanvas = this.canvas;
          this.actorCtx = this.ctx;
        }
      } else if (this.canvas && typeof this.canvas.getContext === 'function') {
        this.actorCanvas = this.canvas;
        this.actorCtx = this.ctx;
      }
    }
    const origCtx = this.ctx;
    if (this.actorCtx) {
      this.ctx = this.actorCtx;
    }
    this.ctx.clearRect(0, 0, 900, 700);

    this.ctx.save();
    this.ctx.translate(450, 350);

    // Relación de cercanía - lejanía (Profundidad Z y Perspectiva Aérea)
    const z = actor.z !== undefined ? actor.z : 0.75;
    let baseAlpha = 1.0;
    if (z < 0.65) {
      const zFactor = Math.max(0, Math.min(1, (z - 0.35) / 0.30));
      baseAlpha = 0.75 + zFactor * 0.20; // Atenuación atmosférica hacia el horizonte
    }
    const actorAlpha = actor.alpha !== undefined ? actor.alpha : 1.0;
    this.ctx.globalAlpha = Math.max(0, Math.min(1, baseAlpha * actorAlpha));

    // Dibujo anatómico del animal centrado en (0, 0)
    drawFn();

    this.ctx.restore();

    // Atenuación de profundidad de agua marina unificada (source-atop):
    // Translúcida y fótica: preserva el contraste del vientre nacarado, surcos y aletas
    const waterY = actor.waterY !== undefined ? actor.waterY : actor.y;
    const localWaterY = 350 + (waterY - actor.y);
    if (localWaterY < 700 && localWaterY > 0) {
      this.ctx.save();
      this.ctx.globalCompositeOperation = 'source-atop';
      const depthGrad = this.ctx.createLinearGradient(0, localWaterY, 0, 700);
      depthGrad.addColorStop(0, 'rgba(56, 189, 248, 0.05)');     // Superficie cristalina y transparente
      depthGrad.addColorStop(0.18, 'rgba(14, 165, 233, 0.16)');  // Capa fótica turquesa suave
      depthGrad.addColorStop(0.55, 'rgba(2, 132, 199, 0.32)');   // Azul cerúleo translúcido
      depthGrad.addColorStop(1.0, 'rgba(12, 74, 110, 0.50)');    // Azul marino suave de profundidad
      this.ctx.fillStyle = depthGrad;
      this.ctx.fillRect(0, Math.max(0, localWaterY), 900, 700 - Math.max(0, localWaterY));

      // Cáusticas solares subacuáticas dinámicas sobre la piel sumergida (60 FPS AAA)
      const cTime = (this.gameTime || 0) * 2.2;
      this.ctx.strokeStyle = 'rgba(186, 242, 255, 0.28)';
      this.ctx.lineWidth = 1.8;
      for (let cy = Math.max(0, localWaterY + 6); cy < 680; cy += 22) {
        this.ctx.beginPath();
        for (let cx = 100; cx <= 800; cx += 25) {
          const caustOffset = Math.sin(cx * 0.035 + cTime + cy * 0.02) * 5.5 + Math.cos(cx * 0.02 - cTime * 0.8 + cy * 0.03) * 3.5;
          if (cx === 100) this.ctx.moveTo(cx, cy + caustOffset);
          else this.ctx.lineTo(cx, cy + caustOffset);
        }
        this.ctx.stroke();
      }

      this.ctx.restore();
    }

    // Restaurar contexto del canvas principal y estampar
    this.ctx = origCtx;
    if (this.actorCanvas && this.actorCanvas !== this.canvas) {
      this.ctx.drawImage(this.actorCanvas, actor.x - 450, actor.y - 350);
    }
  }

  // =========================================================================
  // =========================================================================
  // MODELADO ANATÓMICO: BALLENA JOROBADA (4 COMPORTAMIENTOS REALISTAS)
  // =========================================================================
  renderWhale(w) {
    this.renderMarineAnimalUnified(w, () => {
      this.ctx.translate(w.visualOffsetX || 0, w.visualOffsetY || 0);
      this.ctx.scale(w.scale * w.facing, w.scale);
      this.ctx.rotate(w.angle + (w.bodyRoll || 0));
      this.renderWhaleHero(w);
    });
    this.renderWhaleWaterInteraction(w);
  }

  // =========================================================================
  // SISTEMA DE RENDERIZADO BIOLÓGICO Y ESTILIZADO: MEGAPTERA NOVAEANGLIAE
  // Arquitectura 60 FPS AAA: Silueta aerodinámica y estilizada de alta gama,
  // paleta oceánica luminosa (zafiro, cerúleo, nácar y rebotes turquesa),
  // aletas pectorales esculpidas como alas celestiales y aletas caudales
  // esculturales en perspectiva continua sin desprendimiento.
  // =========================================================================

  renderWhaleHero(w) {
    const behavior = w.behavior || 'spout_logging';
    if (behavior === 'fluke_dive') {
      this.renderRealisticFlukeDive(w);
    } else if (behavior === 'pectoral_slap') {
      this.renderRealisticPectoralSlap(w);
    } else if (behavior === 'breach') {
      this.renderRealisticBreach(w);
    } else {
      this.renderRealisticLoggingSwim(w);
    }
  }

  // Evaluador paramétrico de la columna vertebral y eje axial cetáceo estilizado:
  // s in [0, 1] donde s = 1.0 es el rostro anterior (hocico) y s = 0.0 es la inserción caudal.
  getHumpbackSpinePoint(s, phase, tailKick, bodyFlex, behavior, progress) {
    // Coordenada axial x a lo largo del cuerpo (longitud estilizada ~345 px)
    const x = -170 + s * 345;

    // Flexión biomecánica estilizada: fluida, armónica y libre de rigidez
    const flexWeight = Math.pow(Math.max(0, 1 - s), 1.6);
    const waveTravel = Math.sin(phase - s * 3.3) * 19 * flexWeight;
    const kickTravel = (tailKick || 0) * 32 * Math.pow(Math.max(0, 1 - s), 1.7);
    const flexInfluence = (bodyFlex || 0) * 0.26 * flexWeight;

    let y = waveTravel + kickTravel + flexInfluence;
    let pitchOffset = 0;

    if (behavior === 'fluke_dive') {
      const p = progress || 0;
      if (p < 0.32) {
        // Encorvamiento majestuoso previo al clavado
        const arch = (p / 0.32);
        const archBend = Math.sin(s * Math.PI) * 24 * arch;
        const headDive = (s > 0.5 ? (s - 0.5) * 2 : 0) * 16 * arch;
        y = y - archBend + headDive;
      }
    } else if (behavior === 'breach') {
      const p = progress || 0;
      const breachArc = Math.sin(p * Math.PI);
      const curveTension = Math.sin(s * Math.PI) * 20 * breachArc;
      y = y - curveTension;
      pitchOffset = (s - 0.5) * 0.14 * breachArc;
    }

    const ds = 0.015;
    const sNext = Math.min(1, s + ds);
    const sPrev = Math.max(0, s - ds);
    const flexWeightNext = Math.pow(Math.max(0, 1 - sNext), 1.6);
    const flexWeightPrev = Math.pow(Math.max(0, 1 - sPrev), 1.6);
    const yNext = Math.sin(phase - sNext * 3.3) * 19 * flexWeightNext + (tailKick || 0) * 32 * Math.pow(Math.max(0, 1 - sNext), 1.7) + (bodyFlex || 0) * 0.26 * flexWeightNext;
    const yPrev = Math.sin(phase - sPrev * 3.3) * 19 * flexWeightPrev + (tailKick || 0) * 32 * Math.pow(Math.max(0, 1 - sPrev), 1.7) + (bodyFlex || 0) * 0.26 * flexWeightPrev;
    const dx = (sNext - sPrev) * 345;
    const dy = yNext - yPrev;
    const angle = Math.atan2(dy, dx) + pitchOffset;

    const nx = -Math.sin(angle);
    const ny = Math.cos(angle);

    return { x, y, angle, nx, ny };
  }

  // Perfil anatómico estilizado de proporciones armoniosas y aerodinámicas:
  // Esbelto, noble y estilizado (evita el abultamiento pesado o tosco)
  getHumpbackThickness(s, behavior, pouchExpansion) {
    let hD = 3.5;
    let hV = 3.2;
    const pouch = pouchExpansion || 1.0;

    if (s > 0.94) {
      // Rostro aristocrático y afilado hidrodinámico
      const t = (s - 0.94) / 0.06;
      hD = 3.5 + (1 - t) * 3.8;
      hV = 3.2 + (1 - t) * 4.2;
    } else if (s > 0.82) {
      // Rostro anterior con cresta armónica
      const t = (s - 0.82) / 0.12;
      hD = 7.3 + (1 - t) * 9.5;
      hV = 7.4 + (1 - t) * 10.5 * pouch;
    } else if (s > 0.68) {
      // Cráneo, montículo del espiráculo y arco mandibular esbelto
      const t = (s - 0.68) / 0.14;
      hD = 16.8 + (1 - t) * 5.8;
      hV = 17.9 + (1 - t) * 9.8 * pouch;
    } else if (s > 0.50) {
      // Torso estilizado y bolsa gular fluida (curva de catenaria aerodinámica)
      const t = (s - 0.50) / 0.18;
      hD = 22.6 + (1 - t) * 2.8;
      hV = (27.2 + (1 - t) * 3.6) * pouch;
    } else if (s > 0.35) {
      // Lomo y giba dorsal estilizada
      const t = (s - 0.35) / 0.15;
      hD = 24.2 - (1 - t) * 3.2;
      hV = 30.8 * pouch - (1 - t) * 12.0;
    } else if (s > 0.18) {
      // Pedúnculo caudal atlético y esbelto
      const t = (s - 0.18) / 0.17;
      hD = 18.8 - (1 - t) * 9.0;
      hV = 18.8 - (1 - t) * 9.8;
    } else if (s > 0.06) {
      // Carena del pedúnculo estrecha y elegante
      const t = (s - 0.06) / 0.12;
      hD = 9.8 - (1 - t) * 5.4;
      hV = 9.0 - (1 - t) * 5.0;
    } else {
      // Anclaje aéreo esbelto en la raíz de las flukes
      const t = s / 0.06;
      hD = 3.5 + t * 0.9;
      hV = 3.2 + t * 0.8;
    }

    return { hD, hV };
  }

  // --- 1. COMPORTAMIENTO: NADO EN SUPERFICIE Y DOBLE SOPLIDO (LOGGING & SPOUT) ---
  renderRealisticLoggingSwim(w) {
    const phase = w.visualPhase || 0;
    const p = typeof clamp01 === 'function' ? clamp01(w.progress || 0.5) : Math.max(0, Math.min(1, w.progress || 0.5));
    const breath = 1 + Math.sin(phase * 0.42) * 0.018;
    const tailKick = w.tailKick ?? Math.sin(phase * 1.45) * 0.22;
    const finWave = w.finWave || Math.sin(phase * 1.12 + 0.8) * 0.18;
    const bodyFlex = w.bodyFlex || (tailKick * 24);

    this.ctx.save();
    this.ctx.scale(breath, 1);

    const spineParams = { phase, tailKick, bodyFlex, behavior: 'spout_logging', progress: p };

    // A. Aleta pectoral lejana (en profundidad oceánica con resplandor cerúleo suave)
    const shoulderFar = this.getHumpbackSpinePoint(0.58, phase, tailKick, bodyFlex, 'spout_logging', p);
    this.drawHumpbackPectoralFin(shoulderFar.x - 14, shoulderFar.y + 12, -0.26 + finWave * 0.38, 108, true, phase, false);

    // B. Lóbulo caudal lejano (profundidad 3D esculpida)
    const tailFar = this.getHumpbackSpinePoint(0, phase, tailKick, bodyFlex, 'spout_logging', p);
    this.drawHumpbackFlukesSidePerspective(tailFar, tailKick, phase, true);

    // C. Cuerpo estilizado continuo con degradados oceánicos ricos
    this.drawHumpbackUnifiedBody(spineParams, 1.0);

    // D. Aleta dorsal falciforme ganchuda montada sobre la giba
    const dorsalSpine = this.getHumpbackSpinePoint(0.35, phase, tailKick, bodyFlex, 'spout_logging', p);
    const dorsalThick = this.getHumpbackThickness(0.35, 'spout_logging', 1.0);
    const dorsalX = dorsalSpine.x + dorsalSpine.nx * dorsalThick.hD;
    const dorsalY = dorsalSpine.y - dorsalSpine.ny * dorsalThick.hD;
    this.drawHumpbackDorsalFin(dorsalX, dorsalY, dorsalSpine.angle * 0.55);

    // E. Lóbulo caudal cercano (en primer plano, escultural y estilizado con ángulo de ataque)
    this.drawHumpbackFlukesSidePerspective(tailFar, tailKick, phase, false);

    // F. Ojo inteligente y espiráculo noble con soplido de vapor irisado
    const headSpine = this.getHumpbackSpinePoint(0.78, phase, tailKick, bodyFlex, 'spout_logging', p);
    this.drawHumpbackEyeAndBlowhole(headSpine, p, 'spout_logging', phase);

    // G. Aleta pectoral gigante (ala celestial estilizada en primer plano con rebote turquesa)
    const shoulderNear = this.getHumpbackSpinePoint(0.56, phase, tailKick, bodyFlex, 'spout_logging', p);
    this.drawHumpbackPectoralFin(shoulderNear.x + 8, shoulderNear.y + 14, 0.34 + finWave * 0.48, 130, false, phase, false);

    // H. Halo y resplandor especular solar a lo largo del lomo
    this.drawHumpbackWetDorsalSheen(spineParams);

    this.ctx.restore();
  }

  // --- 2. COMPORTAMIENTO: INMERSIÓN VERTICAL CON ELEVACIÓN DE COLA (FLUKE-UP DIVE) ---
  renderRealisticFlukeDive(w) {
    const phase = w.visualPhase || 0;
    const p = typeof clamp01 === 'function' ? clamp01(w.progress || 0.5) : Math.max(0, Math.min(1, w.progress || 0.5));
    const tailKick = w.tailKick ?? Math.sin(phase * 1.45) * 0.22;

    this.ctx.save();

    if (p < 0.30) {
      // FASE 1: Encorvamiento aerodinámico descendente
      const archP = p / 0.30;
      const spineParams = { phase, tailKick, bodyFlex: archP * 22, behavior: 'fluke_dive', progress: p };

      const shoulderFar = this.getHumpbackSpinePoint(0.58, phase, tailKick, archP * 22, 'fluke_dive', p);
      this.drawHumpbackPectoralFin(shoulderFar.x - 14, shoulderFar.y + 12, -0.24, 102, true, phase, false);

      const tailBase = this.getHumpbackSpinePoint(0, phase, tailKick, archP * 22, 'fluke_dive', p);
      this.drawHumpbackFlukesSidePerspective(tailBase, tailKick, phase, true);

      this.drawHumpbackUnifiedBody(spineParams, 0.90);

      const dorsalSpine = this.getHumpbackSpinePoint(0.35, phase, tailKick, archP * 22, 'fluke_dive', p);
      const dorsalThick = this.getHumpbackThickness(0.35, 'fluke_dive', 0.90);
      this.drawHumpbackDorsalFin(dorsalSpine.x + dorsalSpine.nx * dorsalThick.hD, dorsalSpine.y - dorsalSpine.ny * dorsalThick.hD, dorsalSpine.angle * 0.55);

      this.drawHumpbackFlukesSidePerspective(tailBase, tailKick, phase, false);

      const headSpine = this.getHumpbackSpinePoint(0.78, phase, tailKick, archP * 22, 'fluke_dive', p);
      this.drawHumpbackEyeAndBlowhole(headSpine, p, 'fluke_dive', phase);

      const shoulderNear = this.getHumpbackSpinePoint(0.56, phase, tailKick, archP * 22, 'fluke_dive', p);
      this.drawHumpbackPectoralFin(shoulderNear.x + 6, shoulderNear.y + 14, 0.38, 120, false, phase, false);
      this.drawHumpbackWetDorsalSheen(spineParams);
    } else {
      // FASE 2: Elevación vertical majestuosa de la aleta caudal con pedúnculo 100% continuo
      const diveP = (p - 0.30) / 0.70;
      const lift = Math.sin(diveP * Math.PI) * 95;
      const verticalSubmerge = diveP * 46;

      this.ctx.save();
      this.ctx.translate(0, verticalSubmerge - lift);

      // Renderizado escultural continuo del clavado vertical
      this.drawHumpbackVerticalDiveContinuous(diveP, lift, phase);

      // Cortina cristalina de agua escurriendo de las puntas
      this.drawFlukeWaterCascades(diveP);

      this.ctx.restore();
    }

    this.ctx.restore();
  }

  // --- 3. COMPORTAMIENTO: PALMADA PECTORAL EN POSICIÓN TRES CUARTOS (PECTORAL SLAP) ---
  renderRealisticPectoralSlap(w) {
    const phase = w.visualPhase || 0;
    const p = typeof clamp01 === 'function' ? clamp01(w.progress || 0.5) : Math.max(0, Math.min(1, w.progress || 0.5));
    const slapBeat = Math.sin(phase * 2.8);
    const finAngle = -0.86 + (slapBeat > 0 ? slapBeat * 0.92 : slapBeat * 0.40);
    const bodyFlex = slapBeat * 15;
    const tailKick = slapBeat * 0.17;

    this.ctx.save();
    this.ctx.rotate(0.16 + Math.sin(phase * 1.4) * 0.05);

    const spineParams = { phase, tailKick, bodyFlex, behavior: 'pectoral_slap', progress: p };

    const tailBase = this.getHumpbackSpinePoint(0, phase, tailKick, bodyFlex, 'pectoral_slap', p);
    this.drawHumpbackFlukesSidePerspective(tailBase, tailKick, phase, true);

    this.drawHumpbackUnifiedBody(spineParams, 1.20);

    const dorsalSpine = this.getHumpbackSpinePoint(0.35, phase, tailKick, bodyFlex, 'pectoral_slap', p);
    const dorsalThick = this.getHumpbackThickness(0.35, 'pectoral_slap', 1.20);
    this.drawHumpbackDorsalFin(dorsalSpine.x + dorsalSpine.nx * dorsalThick.hD, dorsalSpine.y - dorsalSpine.ny * dorsalThick.hD, dorsalSpine.angle * 0.48);

    this.drawHumpbackFlukesSidePerspective(tailBase, tailKick, phase, false);

    const headSpine = this.getHumpbackSpinePoint(0.78, phase, tailKick, bodyFlex, 'pectoral_slap', p);
    this.drawHumpbackEyeAndBlowhole(headSpine, p, 'pectoral_slap', phase);

    // Aleta pectoral alzada en el cielo mostrando el vientre alabastro reluciente al sol
    const shoulderNear = this.getHumpbackSpinePoint(0.56, phase, tailKick, bodyFlex, 'pectoral_slap', p);
    this.drawHumpbackPectoralFin(shoulderNear.x + 8, shoulderNear.y + 10, finAngle, 134, false, phase, true);

    this.drawHumpbackWetDorsalSheen(spineParams);

    this.ctx.restore();
  }

  // --- 4. COMPORTAMIENTO: SALTO ACROBÁTICO MAJESTUOSO (BREACH - FIEL A LA REFERENCIA) ---
  renderRealisticBreach(w) {
    const phase = w.visualPhase || 0;
    const p = typeof clamp01 === 'function' ? clamp01(w.progress || 0.5) : Math.max(0, Math.min(1, w.progress || 0.5));
    const breachArc = Math.sin(p * Math.PI);
    const corkscrewRoll = Math.sin(p * Math.PI * 0.95) * 0.30;
    const tailKick = -0.25 + breachArc * 0.38;
    const bodyFlex = breachArc * 22;

    this.ctx.save();
    // Inclinación acrobática con giro mostrando el vientre nacarado hacia la cámara
    this.ctx.rotate(corkscrewRoll * 0.22);

    const spineParams = { phase, tailKick, bodyFlex, behavior: 'breach', progress: p };

    // A. Aleta pectoral posterior extendida como planeador estabilizador
    const shoulderFar = this.getHumpbackSpinePoint(0.58, phase, tailKick, bodyFlex, 'breach', p);
    this.drawHumpbackPectoralFin(shoulderFar.x - 20, shoulderFar.y + 6, -0.65 + breachArc * 0.22, 122, true, phase, true);

    // B. Lóbulo caudal lejano
    const tailBase = this.getHumpbackSpinePoint(0, phase, tailKick, bodyFlex, 'breach', p);
    this.drawHumpbackFlukesSidePerspective(tailBase, tailKick, phase, true);

    // C. Cuerpo continuo con saco gular blanco expandido y sombreado cel-shaded AAA
    this.drawHumpbackUnifiedBody(spineParams, 1.40);

    // D. Aleta dorsal falciforme
    const dorsalSpine = this.getHumpbackSpinePoint(0.35, phase, tailKick, bodyFlex, 'breach', p);
    const dorsalThick = this.getHumpbackThickness(0.35, 'breach', 1.40);
    this.drawHumpbackDorsalFin(dorsalSpine.x + dorsalSpine.nx * dorsalThick.hD, dorsalSpine.y - dorsalSpine.ny * dorsalThick.hD, dorsalSpine.angle * 0.46);

    // E. Lóbulo caudal cercano en tensión propulsora
    this.drawHumpbackFlukesSidePerspective(tailBase, tailKick, phase, false);

    // F. Ojo y espiráculo
    const headSpine = this.getHumpbackSpinePoint(0.78, phase, tailKick, bodyFlex, 'breach', p);
    this.drawHumpbackEyeAndBlowhole(headSpine, p, 'breach', phase);

    // G. Aleta pectoral anterior alzada al cielo con tubérculos blancos (idéntica a la referencia de juego)
    const shoulderNear = this.getHumpbackSpinePoint(0.56, phase, tailKick, bodyFlex, 'breach', p);
    const finElev = 0.74 - breachArc * 0.32;
    this.drawHumpbackPectoralFin(shoulderNear.x + 12, shoulderNear.y + 10, finElev, 146, false, phase, true);

    // H. Cintas de agua y destellos escurriendo de la piel
    this.drawBreachWaterSheeting(breachArc, p);

    this.ctx.restore();
  }

  // =========================================================================
  // NÚCLEO VECTORIAL ESTILIZADO: CUERPO CONTINUO CON ILUMINACIÓN PREMIUM
  // =========================================================================
  drawHumpbackUnifiedBody(spineParams, pouchExpansion) {
    const { phase, tailKick, bodyFlex, behavior, progress } = spineParams;
    const steps = 36;
    const dorsalPoints = [];
    const ventralPoints = [];

    for (let i = 0; i <= steps; i++) {
      const s = 1.0 - (i / steps);
      const spine = this.getHumpbackSpinePoint(s, phase, tailKick, bodyFlex, behavior, progress);
      const thick = this.getHumpbackThickness(s, behavior, pouchExpansion);

      dorsalPoints.push({
        x: spine.x + spine.nx * thick.hD,
        y: spine.y - spine.ny * thick.hD
      });

      ventralPoints.push({
        x: spine.x - spine.nx * thick.hV,
        y: spine.y + spine.ny * thick.hV
      });
    }

    this.ctx.save();

    // 1. SILUETA BASE CEL-SHADED PROFESIONAL (Azul pizarra profundo y marino de juego comercial)
    const dorsalGrad = this.ctx.createLinearGradient(-172, -45, 178, 35);
    dorsalGrad.addColorStop(0, '#101a28');      // Pedúnculo abisal
    dorsalGrad.addColorStop(0.24, '#17273d');   // Lomo posterior
    dorsalGrad.addColorStop(0.52, '#213652');   // Torso medio azul pizarra
    dorsalGrad.addColorStop(0.80, '#2a4466');   // Cráneo y hombros cerúleos
    dorsalGrad.addColorStop(1, '#20344f');      // Rostro
    this.ctx.fillStyle = dorsalGrad;
    this.ctx.strokeStyle = '#0e1b2d';
    this.ctx.lineWidth = 3.0;
    this.ctx.lineJoin = 'round';
    this.ctx.lineCap = 'round';

    this.ctx.beginPath();
    this.ctx.moveTo(dorsalPoints[0].x, dorsalPoints[0].y);
    for (let i = 1; i <= steps; i++) {
      const prev = dorsalPoints[i - 1];
      const curr = dorsalPoints[i];
      const midX = (prev.x + curr.x) * 0.5;
      const midY = (prev.y + curr.y) * 0.5;
      this.ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
    }
    const lastDorsal = dorsalPoints[steps];
    const lastVentral = ventralPoints[steps];
    this.ctx.lineTo(lastDorsal.x, lastDorsal.y);
    this.ctx.lineTo(lastVentral.x, lastVentral.y);

    for (let i = steps - 1; i >= 0; i--) {
      const prev = ventralPoints[i + 1];
      const curr = ventralPoints[i];
      const midX = (prev.x + curr.x) * 0.5;
      const midY = (prev.y + curr.y) * 0.5;
      this.ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
    }
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();

    // 2. BRILLO CILÍNDRICO DE LUZ SOLAR EN LA CRESTA SUPERIOR (Highlight estilo comercial)
    const crestGrad = this.ctx.createLinearGradient(0, -38, 0, 10);
    crestGrad.addColorStop(0, 'rgba(106, 141, 182, 0.75)');
    crestGrad.addColorStop(0.35, 'rgba(67, 99, 135, 0.40)');
    crestGrad.addColorStop(1, 'rgba(33, 54, 82, 0)');
    this.ctx.fillStyle = crestGrad;
    this.ctx.beginPath();
    this.ctx.moveTo(dorsalPoints[0].x, dorsalPoints[0].y);
    for (let i = 1; i <= steps; i++) {
      this.ctx.lineTo(dorsalPoints[i].x, dorsalPoints[i].y);
    }
    for (let i = steps; i >= 0; i--) {
      const s = 1.0 - (i / steps);
      const spine = this.getHumpbackSpinePoint(s, phase, tailKick, bodyFlex, behavior, progress);
      this.ctx.lineTo(spine.x, spine.y - 2);
    }
    this.ctx.closePath();
    this.ctx.fill();

    // 3. PLIEGUES GULARES VENTRALES DE ALTO CONTRASTE (Vientre blanco con surcos de fuelle oscuros)
    this.drawHumpbackVentralGrooves(ventralPoints, steps, pouchExpansion, spineParams);

    // 4. TUBÉRCULOS CEFÁLICOS 3D (Hocico y mandíbula con relieve y destello blanco)
    this.drawHumpbackCephalicTubercles(dorsalPoints, ventralPoints, spineParams);

    this.ctx.restore();
  }

  // Pliegues gulares ventrales nacarados de alto contraste idénticos a la imagen de referencia
  drawHumpbackVentralGrooves(ventralPoints, steps, pouchExpansion, spineParams) {
    this.ctx.save();

    // Vientre blanco marfil brillante con sombreado volumétrico suave
    const bellyGrad = this.ctx.createLinearGradient(0, 0, 0, 52 * pouchExpansion);
    bellyGrad.addColorStop(0, '#ffffff');       // Blanco puro
    bellyGrad.addColorStop(0.35, '#f8fafc');    // Marfil claro
    bellyGrad.addColorStop(0.70, '#e2e8f0');    // Sombra perla
    bellyGrad.addColorStop(0.90, '#cbd5e1');    // Cerúleo atenuado
    bellyGrad.addColorStop(1, '#94a3b8');       // Borde inferior
    this.ctx.fillStyle = bellyGrad;

    const startIdx = 0;
    const endIdx = Math.round(steps * 0.64);

    this.ctx.beginPath();
    this.ctx.moveTo(ventralPoints[startIdx].x, ventralPoints[startIdx].y);
    for (let i = startIdx + 1; i <= endIdx; i++) {
      this.ctx.lineTo(ventralPoints[i].x, ventralPoints[i].y);
    }
    for (let i = endIdx; i >= startIdx; i--) {
      const s = 1.0 - (i / steps);
      const spine = this.getHumpbackSpinePoint(s, spineParams.phase, spineParams.tailKick, spineParams.bodyFlex, spineParams.behavior, spineParams.progress);
      const innerV = spine.y + 4.0 * (1 - s);
      this.ctx.lineTo(spine.x, innerV);
    }
    this.ctx.closePath();
    this.ctx.fill();

    // Contorno exterior del saco gular
    this.ctx.strokeStyle = '#0e1b2d';
    this.ctx.lineWidth = 2.4;
    this.ctx.beginPath();
    this.ctx.moveTo(ventralPoints[startIdx].x, ventralPoints[startIdx].y);
    for (let i = startIdx + 1; i <= endIdx; i++) {
      this.ctx.lineTo(ventralPoints[i].x, ventralPoints[i].y);
    }
    this.ctx.stroke();

    // Surcos longitudinales de fuelle: líneas nítidas en azul pizarra profundo
    const grooveCount = 13;
    for (let g = 0; g < grooveCount; g++) {
      const gt = (g + 1) / (grooveCount + 1);

      this.ctx.strokeStyle = '#1a2e45';
      this.ctx.lineWidth = 1.6;
      this.ctx.beginPath();
      for (let i = startIdx + 1; i <= endIdx - 1; i += 2) {
        const s = 1.0 - (i / steps);
        const spine = this.getHumpbackSpinePoint(s, spineParams.phase, spineParams.tailKick, spineParams.bodyFlex, spineParams.behavior, spineParams.progress);
        const thick = this.getHumpbackThickness(s, spineParams.behavior, pouchExpansion);
        const gy = spine.y + (thick.hV * 0.18 + thick.hV * 0.78 * gt);
        const gx = spine.x;
        if (i === startIdx + 1) this.ctx.moveTo(gx, gy);
        else this.ctx.lineTo(gx, gy);
      }
      this.ctx.stroke();

      // Fino resplandor blanco paralelo que da volumen 3D al pliegue
      this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.70)';
      this.ctx.lineWidth = 0.9;
      this.ctx.beginPath();
      for (let i = startIdx + 1; i <= endIdx - 1; i += 2) {
        const s = 1.0 - (i / steps);
        const spine = this.getHumpbackSpinePoint(s, spineParams.phase, spineParams.tailKick, spineParams.bodyFlex, spineParams.behavior, spineParams.progress);
        const thick = this.getHumpbackThickness(s, spineParams.behavior, pouchExpansion);
        const gy = spine.y + (thick.hV * 0.18 + thick.hV * 0.78 * gt) - 1.1;
        const gx = spine.x;
        if (i === startIdx + 1) this.ctx.moveTo(gx, gy);
        else this.ctx.lineTo(gx, gy);
      }
      this.ctx.stroke();
    }

    // Rebote ambiental turquesa tropical en el fondo del vientre
    const bounceGrad = this.ctx.createLinearGradient(0, 20, 0, 52 * pouchExpansion);
    bounceGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
    bounceGrad.addColorStop(1, 'rgba(56, 189, 248, 0.22)');
    this.ctx.fillStyle = bounceGrad;
    this.ctx.beginPath();
    this.ctx.moveTo(ventralPoints[startIdx].x, ventralPoints[startIdx].y);
    for (let i = startIdx + 1; i <= endIdx; i++) {
      this.ctx.lineTo(ventralPoints[i].x, ventralPoints[i].y);
    }
    for (let i = endIdx; i >= startIdx; i--) {
      const s = 1.0 - (i / steps);
      const spine = this.getHumpbackSpinePoint(s, spineParams.phase, spineParams.tailKick, spineParams.bodyFlex, spineParams.behavior, spineParams.progress);
      this.ctx.lineTo(spine.x, spine.y + 12);
    }
    this.ctx.closePath();
    this.ctx.fill();

    this.ctx.restore();
  }

  // Tubérculos cefálicos 3D con relieve esférico y destello especular blanco
  drawHumpbackCephalicTubercles(dorsalPoints, ventralPoints, spineParams) {
    const { phase, tailKick, bodyFlex, behavior, progress } = spineParams;
    const tubercleStations = [0.96, 0.92, 0.88, 0.84, 0.79, 0.74, 0.69];

    // 1. Tubérculos dorsales a lo largo de la cresta del rostro
    tubercleStations.forEach((s, idx) => {
      const spine = this.getHumpbackSpinePoint(s, phase, tailKick, bodyFlex, behavior, progress);
      const thick = this.getHumpbackThickness(s, behavior, 1.0);
      const tx = spine.x + spine.nx * (thick.hD - 2.2);
      const ty = spine.y - spine.ny * (thick.hD - 2.2);
      const r = 3.2 - idx * 0.22;

      // Sombra proyectada del nódulo
      this.ctx.fillStyle = 'rgba(10, 20, 34, 0.75)';
      this.ctx.beginPath();
      this.ctx.arc(tx + 0.8, ty + 1.0, r, 0, Math.PI * 2);
      this.ctx.fill();

      // Cúpula esférica del tubérculo
      const nodeGrad = this.ctx.createRadialGradient(tx - 0.8, ty - 0.8, 0.4, tx, ty, r);
      nodeGrad.addColorStop(0, '#5b7e9e');
      nodeGrad.addColorStop(0.65, '#22364e');
      nodeGrad.addColorStop(1, '#111d2b');
      this.ctx.fillStyle = nodeGrad;
      this.ctx.beginPath();
      this.ctx.arc(tx, ty, r, 0, Math.PI * 2);
      this.ctx.fill();

      // Destello especular blanco en la cúspide (fiel al render de videojuego)
      this.ctx.fillStyle = '#ffffff';
      this.ctx.beginPath();
      this.ctx.arc(tx - 0.9, ty - 0.9, 0.9, 0, Math.PI * 2);
      this.ctx.fill();
    });

    // 2. Tubérculos mandibulares a lo largo de la mandíbula inferior
    const jawStations = [0.94, 0.88, 0.82, 0.75];
    jawStations.forEach((s, idx) => {
      const spine = this.getHumpbackSpinePoint(s, phase, tailKick, bodyFlex, behavior, progress);
      const thick = this.getHumpbackThickness(s, behavior, 1.0);
      const jx = spine.x - spine.nx * (thick.hV * 0.92);
      const jy = spine.y + spine.ny * (thick.hV * 0.92);
      const r = 2.6 - idx * 0.2;

      this.ctx.fillStyle = 'rgba(10, 20, 34, 0.65)';
      this.ctx.beginPath();
      this.ctx.arc(jx + 0.6, jy + 0.8, r, 0, Math.PI * 2);
      this.ctx.fill();

      const nodeGrad = this.ctx.createRadialGradient(jx - 0.6, jy - 0.6, 0.3, jx, jy, r);
      nodeGrad.addColorStop(0, '#f1f5f9');
      nodeGrad.addColorStop(0.5, '#cbd5e1');
      nodeGrad.addColorStop(1, '#334e68');
      this.ctx.fillStyle = nodeGrad;
      this.ctx.beginPath();
      this.ctx.arc(jx, jy, r, 0, Math.PI * 2);
      this.ctx.fill();

      this.ctx.fillStyle = '#ffffff';
      this.ctx.beginPath();
      this.ctx.arc(jx - 0.7, jy - 0.7, 0.7, 0, Math.PI * 2);
      this.ctx.fill();
    });
  }

  // =========================================================================
  // ALETAS CAUDALES ESCULTURALES EN PERSPECTIVA 3D (FLUKES)
  // Geometría escultural de hidroala en cola de golondrina estilizada
  // =========================================================================
  drawHumpbackFlukesSidePerspective(tailBase, tailKick, phase, isFar) {
    this.ctx.save();
    this.ctx.translate(tailBase.x, tailBase.y);

    const attackAngle = tailBase.angle - (tailKick || 0) * 0.32 - Math.sin(phase * 1.45) * 0.10;
    this.ctx.rotate(attackAngle);

    // Envergadura estilizada y elegante
    const span = isFar ? 62 : 86;
    const chord = isFar ? 16 : 24;
    const thickness = isFar ? 7 : 11;

    const flukeGrad = this.ctx.createLinearGradient(0, 0, -span, chord);
    if (isFar) {
      flukeGrad.addColorStop(0, '#051224');
      flukeGrad.addColorStop(0.55, '#0d223f');
      flukeGrad.addColorStop(1, '#15355c');
      this.ctx.globalAlpha *= 0.62;
    } else {
      flukeGrad.addColorStop(0, '#06162d');
      flukeGrad.addColorStop(0.35, '#122f54');
      flukeGrad.addColorStop(0.75, '#1c4a80');
      flukeGrad.addColorStop(1, '#0e2646');
    }
    this.ctx.fillStyle = flukeGrad;
    this.ctx.strokeStyle = '#051222';
    this.ctx.lineWidth = isFar ? 1.6 : 2.4;

    // Silueta de ala en cola de golondrina escultural
    this.ctx.beginPath();
    this.ctx.moveTo(3, isFar ? -thickness * 0.35 : thickness * 0.35);
    // Borde de ataque con doble arco sigmoideo elegante
    this.ctx.bezierCurveTo(-span * 0.22, isFar ? -thickness * 1.1 : thickness * 1.3, -span * 0.62, isFar ? -thickness * 1.2 : thickness * 1.5, -span, isFar ? -thickness * 0.7 : thickness * 0.8);
    // Punta afilada y estilizada del lóbulo
    this.ctx.bezierCurveTo(-span - 5, isFar ? -thickness * 0.2 : thickness * 0.3, -span - 2, chord * 0.42, -span * 0.88, chord * 0.65);
    // Borde de fuga festoneado con muescas elegantes hacia el centro
    this.ctx.bezierCurveTo(-span * 0.60, chord * 0.78, -span * 0.28, chord * 0.52, -3, chord * 0.22);
    this.ctx.lineTo(0, 0);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();

    // Ribete blanco nacarado estilizado en el borde inferior
    if (!isFar) {
      this.ctx.fillStyle = 'rgba(240, 249, 255, 0.85)';
      this.ctx.beginPath();
      this.ctx.moveTo(-span * 0.18, thickness * 0.55);
      this.ctx.bezierCurveTo(-span * 0.48, thickness * 0.85, -span * 0.78, thickness * 0.55, -span * 0.86, chord * 0.42);
      this.ctx.bezierCurveTo(-span * 0.58, chord * 0.52, -span * 0.28, chord * 0.32, -span * 0.08, chord * 0.14);
      this.ctx.closePath();
      this.ctx.fill();

      // Borde de luz cerúlea en la cúspide del lóbulo
      this.ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
      this.ctx.lineWidth = 1.4;
      this.ctx.beginPath();
      this.ctx.moveTo(-span * 0.25, thickness * 1.2);
      this.ctx.quadraticCurveTo(-span * 0.65, thickness * 1.4, -span, thickness * 0.8);
      this.ctx.stroke();
    }

    this.ctx.restore();
  }

  // =========================================================================
  // FASE 2 FLUKE DIVE: ESCULTURA VERTICAL CONTINUA CON 150 PX DE ENVERGADURA
  // =========================================================================
  drawHumpbackVerticalDiveContinuous(diveP, lift, phase) {
    this.ctx.save();

    // 1. TORSO SUMERGIDO ANTERIOR (descenso fluido en la profundidad marina)
    const torsoGrad = this.ctx.createLinearGradient(60, 40, -10, -lift * 0.3);
    torsoGrad.addColorStop(0, '#040e1c');
    torsoGrad.addColorStop(0.5, '#0b203c');
    torsoGrad.addColorStop(1, '#133560');
    this.ctx.fillStyle = torsoGrad;

    this.ctx.beginPath();
    this.ctx.moveTo(85, 52);
    this.ctx.bezierCurveTo(62, 24, 32, 10, 14, -lift * 0.25);
    this.ctx.lineTo(-12, -lift * 0.25);
    this.ctx.bezierCurveTo(4, 18, 22, 42, 54, 72);
    this.ctx.closePath();
    this.ctx.fill();

    // 2. PEDÚNCULO CAUDAL VERTICAL CONTINUO (Columna muscular esbelta)
    const pedGrad = this.ctx.createLinearGradient(-26, -lift, 26, 20);
    pedGrad.addColorStop(0, '#07162c');
    pedGrad.addColorStop(0.4, '#102e54');
    pedGrad.addColorStop(0.8, '#1a4478');
    pedGrad.addColorStop(1, '#091c34');
    this.ctx.fillStyle = pedGrad;
    this.ctx.strokeStyle = '#051222';
    this.ctx.lineWidth = 2.4;

    this.ctx.beginPath();
    this.ctx.moveTo(-18, -lift * 0.15);
    this.ctx.bezierCurveTo(-15, -lift * 0.45, -12, -lift * 0.75, -9, -lift);
    this.ctx.lineTo(9, -lift);
    this.ctx.bezierCurveTo(12, -lift * 0.75, 15, -lift * 0.45, 18, -lift * 0.15);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();

    // Línea de quilla muscular con reflejo cian
    this.ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
    this.ctx.lineWidth = 2.0;
    this.ctx.beginPath();
    this.ctx.moveTo(0, -lift);
    this.ctx.lineTo(0, -lift * 0.15);
    this.ctx.stroke();

    // 3. ALETAS CAUDALES EN DESPLIEGUE AÉREO ESCULTURAL (150 px de envergadura)
    this.ctx.translate(0, -lift);
    const flukeTilt = (diveP - 0.5) * 0.38;
    this.ctx.rotate(flukeTilt);

    const flukeSpan = 148;
    const flukeHeight = 60;

    const broadGrad = this.ctx.createLinearGradient(-flukeSpan * 0.5, -flukeHeight, flukeSpan * 0.5, flukeHeight);
    broadGrad.addColorStop(0, '#06162d');
    broadGrad.addColorStop(0.35, '#122f54');
    broadGrad.addColorStop(0.75, '#1d487c');
    broadGrad.addColorStop(1, '#081c34');
    this.ctx.fillStyle = broadGrad;
    this.ctx.strokeStyle = '#04101e';
    this.ctx.lineWidth = 2.4;

    this.ctx.beginPath();
    this.ctx.moveTo(0, -8);
    // Lóbulo derecho en arco de golondrina
    this.ctx.bezierCurveTo(flukeSpan * 0.32, -flukeHeight * 0.76, flukeSpan * 0.76, -flukeHeight * 1.02, flukeSpan, -flukeHeight * 0.70);
    this.ctx.bezierCurveTo(flukeSpan * 0.80, -flukeHeight * 0.24, flukeSpan * 0.44, 2, flukeSpan * 0.12, 6);
    // Muesca central en V profunda
    this.ctx.lineTo(0, 11);
    // Lóbulo izquierdo
    this.ctx.lineTo(-flukeSpan * 0.12, 6);
    this.ctx.bezierCurveTo(-flukeSpan * 0.44, 2, -flukeSpan * 0.80, -flukeHeight * 0.24, -flukeSpan, -flukeHeight * 0.70);
    this.ctx.bezierCurveTo(-flukeSpan * 0.76, -flukeHeight * 1.02, -flukeSpan * 0.32, -flukeHeight * 0.76, 0, -8);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();

    // Patrón ventral blanco nacarado de fotoidentificación con resplandor
    this.ctx.fillStyle = 'rgba(248, 252, 255, 0.94)';
    this.ctx.beginPath();
    this.ctx.moveTo(0, 4);
    this.ctx.bezierCurveTo(flukeSpan * 0.25, -flukeHeight * 0.35, flukeSpan * 0.65, -flukeHeight * 0.56, flukeSpan * 0.84, -flukeHeight * 0.40);
    this.ctx.bezierCurveTo(flukeSpan * 0.58, -flukeHeight * 0.14, flukeSpan * 0.32, 2, 0, 8);
    this.ctx.bezierCurveTo(-flukeSpan * 0.32, 2, -flukeSpan * 0.58, -flukeHeight * 0.14, -flukeSpan * 0.84, -flukeHeight * 0.40);
    this.ctx.bezierCurveTo(-flukeSpan * 0.65, -flukeHeight * 0.56, -flukeSpan * 0.25, -flukeHeight * 0.35, 0, 4);
    this.ctx.closePath();
    this.ctx.fill();

    // Detalle de estrías aserradas armónicas en el borde
    this.ctx.strokeStyle = 'rgba(8, 24, 46, 0.60)';
    this.ctx.lineWidth = 1.2;
    for (let s = -flukeSpan * 0.82; s <= flukeSpan * 0.82; s += flukeSpan * 0.15) {
      if (Math.abs(s) > flukeSpan * 0.08) {
        this.ctx.beginPath();
        this.ctx.moveTo(s, 2);
        this.ctx.lineTo(s * 0.92, -6);
        this.ctx.stroke();
      }
    }

    this.ctx.restore();
  }

  // =========================================================================
  // SUB-COMPONENTES ANATÓMICOS ESTILIZADOS
  // =========================================================================

  // Aleta pectoral gigante (Megaptera = "alas celestiales", idéntica a la referencia de videojuego)
  drawHumpbackPectoralFin(rootX, rootY, angle, length, isFar, phase, isVentralUp) {
    this.ctx.save();
    this.ctx.translate(rootX, rootY);
    this.ctx.rotate(angle);

    const hydroFlex = Math.sin(phase * 1.25) * 0.10;

    const finGrad = this.ctx.createLinearGradient(0, 0, -length * 0.45, length);
    if (isFar) {
      finGrad.addColorStop(0, '#0c1a2c');
      finGrad.addColorStop(0.55, '#162f4e');
      finGrad.addColorStop(1, '#244874');
      this.ctx.globalAlpha *= 0.68;
    } else if (isVentralUp) {
      // Vientre blanco puro radiante al sol tropical
      finGrad.addColorStop(0, '#1c3452');
      finGrad.addColorStop(0.18, '#ffffff');
      finGrad.addColorStop(0.82, '#f8fafc');
      finGrad.addColorStop(1, '#cbd5e1');
    } else {
      finGrad.addColorStop(0, '#102236');
      finGrad.addColorStop(0.32, '#1b3b64');
      finGrad.addColorStop(0.72, '#285890');
      finGrad.addColorStop(1, '#bae6fd');
    }
    this.ctx.fillStyle = finGrad;
    this.ctx.strokeStyle = isFar ? '#091522' : '#0b1c2e';
    this.ctx.lineWidth = isFar ? 1.8 : 2.6;

    // Ala hidroala estilizada con curvatura fluida continua
    this.ctx.beginPath();
    this.ctx.moveTo(10, -5);
    this.ctx.bezierCurveTo(0, length * 0.22, -length * 0.22 + hydroFlex * 22, length * 0.62, -length * 0.44 + hydroFlex * 30, length * 0.95);
    this.ctx.bezierCurveTo(-length * 0.48 + hydroFlex * 30, length * 1.02, -length * 0.54 + hydroFlex * 30, length * 1.00, -length * 0.52 + hydroFlex * 24, length * 0.91);
    this.ctx.bezierCurveTo(-length * 0.42 + hydroFlex * 16, length * 0.68, -length * 0.25, length * 0.38, -9, 8);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();

    // Protuberancias redondeadas blancas en el borde de ataque (típicas de ballena jorobada)
    if (!isFar) {
      const knobCount = 8;
      for (let k = 1; k <= knobCount; k++) {
        const kt = k / (knobCount + 1);
        const kx = 10 + (-length * 0.44 - 10) * kt + hydroFlex * 22 * kt;
        const ky = -5 + (length * 0.95 - (-5)) * kt;
        const kr = 2.4 - kt * 0.7;

        // Base oscura
        this.ctx.fillStyle = '#0b1c2e';
        this.ctx.beginPath();
        this.ctx.arc(kx + 0.4, ky + 0.6, kr, 0, Math.PI * 2);
        this.ctx.fill();

        // Nódulo blanco redondeado con relieve
        this.ctx.fillStyle = '#ffffff';
        this.ctx.beginPath();
        this.ctx.arc(kx, ky, kr, 0, Math.PI * 2);
        this.ctx.fill();
      }

      // Fino ribete de luz solar
      this.ctx.strokeStyle = 'rgba(186, 230, 253, 0.65)';
      this.ctx.lineWidth = 1.6;
      this.ctx.beginPath();
      this.ctx.moveTo(3, 4);
      this.ctx.bezierCurveTo(-length * 0.14, length * 0.32, -length * 0.28, length * 0.64, -length * 0.44 + hydroFlex * 18, length * 0.88);
      this.ctx.stroke();
    }

    this.ctx.restore();
  }

  // Aleta dorsal falciforme estilizada y esbelta
  drawHumpbackDorsalFin(x, y, flexAngle) {
    this.ctx.save();
    this.ctx.translate(x, y);
    this.ctx.rotate(flexAngle);

    const finGrad = this.ctx.createLinearGradient(-16, -22, 16, 6);
    finGrad.addColorStop(0, '#06162c');
    finGrad.addColorStop(0.5, '#122f54');
    finGrad.addColorStop(1, '#1e487a');
    this.ctx.fillStyle = finGrad;
    this.ctx.strokeStyle = '#051222';
    this.ctx.lineWidth = 2.0;

    this.ctx.beginPath();
    this.ctx.moveTo(12, 4);
    this.ctx.bezierCurveTo(5, -12, -2, -20, -11, -22);
    this.ctx.bezierCurveTo(-8, -14, -5, -6, -3, 4);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();

    // Reflejo de luz solar en el borde dorsal
    this.ctx.strokeStyle = 'rgba(186, 230, 253, 0.52)';
    this.ctx.lineWidth = 1.3;
    this.ctx.beginPath();
    this.ctx.moveTo(9, 2);
    this.ctx.quadraticCurveTo(2, -10, -9, -20);
    this.ctx.stroke();

    this.ctx.restore();
  }

  // Ojo inteligente y doble espiráculo con vaporización cristalina
  drawHumpbackEyeAndBlowhole(headSpine, progress, behavior, phase) {
    // 1. Doble espiráculo noble
    const blowholeX = headSpine.x + 4;
    const blowholeY = headSpine.y - 16;
    const isExhaling = (progress > 0.22 && progress < 0.44 && behavior === 'spout_logging');

    this.ctx.fillStyle = '#061426';
    this.ctx.beginPath();
    this.ctx.ellipse(blowholeX - 3.2, blowholeY, isExhaling ? 3.4 : 2.2, 1.2, -0.25, 0, Math.PI * 2);
    this.ctx.ellipse(blowholeX + 3.2, blowholeY + 0.4, isExhaling ? 3.4 : 2.2, 1.2, -0.22, 0, Math.PI * 2);
    this.ctx.fill();

    // Soplido de vapor estilizado con refracción irisada cristalina
    if (isExhaling) {
      const spoutProgress = (progress - 0.22) / 0.22;
      const spoutHeight = Math.sin(spoutProgress * Math.PI) * 62;
      this.ctx.save();

      const steamGrad = this.ctx.createLinearGradient(blowholeX, blowholeY, blowholeX - 16, blowholeY - spoutHeight);
      steamGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      steamGrad.addColorStop(0.35, 'rgba(224, 242, 254, 0.72)');
      steamGrad.addColorStop(0.75, 'rgba(186, 230, 253, 0.35)');
      steamGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      this.ctx.fillStyle = steamGrad;

      [-3.2, 3.2].forEach(ox => {
        this.ctx.beginPath();
        this.ctx.moveTo(blowholeX + ox, blowholeY);
        this.ctx.bezierCurveTo(blowholeX + ox * 2.2 - 6, blowholeY - spoutHeight * 0.5, blowholeX + ox * 3.8 - 14, blowholeY - spoutHeight * 0.85, blowholeX + ox * 4.2 - 20, blowholeY - spoutHeight);
        this.ctx.bezierCurveTo(blowholeX + ox * 2.2 - 14, blowholeY - spoutHeight * 0.8, blowholeX + ox * 0.6 - 5, blowholeY - spoutHeight * 0.4, blowholeX + ox, blowholeY);
        this.ctx.fill();
      });

      // Partículas cristalinas de rocío
      this.ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      for (let p = 0; p < 6; p++) {
        const px = blowholeX - 6 + (p * 5) % 18 - 9;
        const py = blowholeY - spoutHeight * 0.6 - (p * 9) % 24;
        this.ctx.beginPath();
        this.ctx.arc(px, py, 1.2, 0, Math.PI * 2);
        this.ctx.fill();
      }

      this.ctx.restore();
    }

    // 2. Ojo mamífero noble e inteligente
    const eyeX = headSpine.x + 20;
    const eyeY = headSpine.y + 3.5;

    // Párpado sutil
    this.ctx.strokeStyle = 'rgba(8, 26, 48, 0.70)';
    this.ctx.lineWidth = 1.2;
    this.ctx.beginPath();
    this.ctx.arc(eyeX, eyeY - 2, 4.8, Math.PI * 0.85, Math.PI * 2.15);
    this.ctx.stroke();

    // Globo ocular
    this.ctx.fillStyle = '#061426';
    this.ctx.beginPath();
    this.ctx.ellipse(eyeX, eyeY, 3.8, 2.8, 0.08, 0, Math.PI * 2);
    this.ctx.fill();

    // Iris cálido ámbar/miel
    this.ctx.fillStyle = '#261e16';
    this.ctx.beginPath();
    this.ctx.arc(eyeX, eyeY, 1.9, 0, Math.PI * 2);
    this.ctx.fill();

    // Pupila
    this.ctx.fillStyle = '#000000';
    this.ctx.beginPath();
    this.ctx.arc(eyeX, eyeY, 1.1, 0, Math.PI * 2);
    this.ctx.fill();

    // Destello de sol estelar
    this.ctx.fillStyle = '#ffffff';
    this.ctx.beginPath();
    this.ctx.arc(eyeX + 0.65, eyeY - 0.65, 0.8, 0, Math.PI * 2);
    this.ctx.fill();
  }

  // Reflejo solar estilizado a lo largo del lomo
  drawHumpbackWetDorsalSheen(spineParams) {
    this.ctx.save();
    const sheenGrad = this.ctx.createLinearGradient(-60, -35, 130, -18);
    sheenGrad.addColorStop(0, 'rgba(224, 242, 254, 0)');
    sheenGrad.addColorStop(0.35, 'rgba(224, 242, 254, 0.55)');
    sheenGrad.addColorStop(0.75, 'rgba(186, 230, 253, 0.38)');
    sheenGrad.addColorStop(1, 'rgba(224, 242, 254, 0)');
    this.ctx.strokeStyle = sheenGrad;
    this.ctx.lineWidth = 2.8;

    this.ctx.beginPath();
    for (let s = 0.88; s >= 0.25; s -= 0.05) {
      const spine = this.getHumpbackSpinePoint(s, spineParams.phase, spineParams.tailKick, spineParams.bodyFlex, spineParams.behavior, spineParams.progress);
      const thick = this.getHumpbackThickness(s, spineParams.behavior, 1.0);
      const px = spine.x + spine.nx * (thick.hD - 1.0);
      const py = spine.y - spine.ny * (thick.hD - 1.0);
      if (s === 0.88) this.ctx.moveTo(px, py);
      else this.ctx.lineTo(px, py);
    }
    this.ctx.stroke();
    this.ctx.restore();
  }

  // Cascada de agua continua escurriendo de la aleta caudal
  drawFlukeWaterCascades(diveP) {
    this.ctx.save();
    this.ctx.fillStyle = 'rgba(240, 249, 255, 0.90)';
    const streamCount = 14;
    for (let c = 0; c < streamCount; c++) {
      const offset = (c - streamCount / 2) * 19;
      const streamLen = 22 + ((this.gameTime * 220 + c * 35) % 65);
      this.ctx.beginPath();
      this.ctx.arc(offset, streamLen, 1.5 + Math.sin(c) * 0.5, 0, Math.PI * 2);
      this.ctx.fill();

      this.ctx.strokeStyle = 'rgba(186, 230, 253, 0.48)';
      this.ctx.lineWidth = 1.2;
      this.ctx.beginPath();
      this.ctx.moveTo(offset, 6);
      this.ctx.lineTo(offset, streamLen);
      this.ctx.stroke();
    }
    this.ctx.restore();
  }

  // Cortinas y láminas de agua rasgándose en el salto de breach
  drawBreachWaterSheeting(breachArc, progress) {
    this.ctx.save();
    this.ctx.strokeStyle = 'rgba(224, 242, 254, 0.76)';
    this.ctx.lineWidth = 2.0;

    for (let r = 0; r < 7; r++) {
      const ox = 125 - r * 36;
      const oy = 24 + r * 6;
      const h = (18 + r * 8) * breachArc;
      this.ctx.beginPath();
      this.ctx.moveTo(ox, oy);
      this.ctx.quadraticCurveTo(ox - 16, oy + h * 0.5, ox - 26, oy + h);
      this.ctx.stroke();
    }
    this.ctx.restore();
  }

  // =========================================================================
  // DINÁMICA DE SUPERFICIE MARINA: INTERACCIÓN HIDRODINÁMICA A 60 FPS
  // =========================================================================
  renderWhaleWaterInteraction(w) {
    if (!w || w.alpha <= 0.05) return;
    const p = typeof clamp01 === 'function' ? clamp01(w.progress || 0.5) : Math.max(0, Math.min(1, w.progress || 0.5));
    const z = w.z || 0.75;
    const scale = (w.scale || 1.0);
    const facing = w.facing || 1;
    const waterY = w.waterY || w.y;
    const t = (this.gameTime || 0) * 3.2;

    this.ctx.save();

    // 1. CORONA COLOSAL DE ESPUMA Y SALPICADURAS DE BREACH (FIEL A LA REFERENCIA)
    if (w.behavior === 'breach') {
      const splashX = w.x;
      const breachArc = Math.sin(p * Math.PI);
      const splashPower = Math.max(0.35, breachArc);

      this.ctx.save();

      // A. Olas concéntricas expansivas en la línea de agua
      this.ctx.strokeStyle = `rgba(255, 255, 255, ${0.85 * z})`;
      this.ctx.lineWidth = 3.2 * z;
      this.ctx.beginPath();
      this.ctx.ellipse(splashX, waterY, 92 * scale * splashPower, 24 * scale * splashPower, 0, 0, Math.PI * 2);
      this.ctx.stroke();

      this.ctx.strokeStyle = `rgba(186, 230, 253, ${0.65 * z})`;
      this.ctx.lineWidth = 2.0 * z;
      this.ctx.beginPath();
      this.ctx.ellipse(splashX, waterY, 118 * scale * splashPower, 30 * scale * splashPower, 0, 0, Math.PI * 2);
      this.ctx.stroke();

      // B. Collar de espuma blanca con múltiples lóbulos festoneados en la base del cuerpo
      this.ctx.fillStyle = '#ffffff';
      const foamLobes = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5];
      foamLobes.forEach(s => {
        const lx = splashX + s * 16 * scale;
        const ly = waterY - Math.abs(Math.sin(s * 0.8 + t)) * 8 * scale * splashPower;
        const lr = (10 + (s % 2 === 0 ? 5 : 2)) * scale * splashPower;
        this.ctx.beginPath();
        this.ctx.arc(lx, ly, lr, 0, Math.PI * 2);
        this.ctx.fill();
      });

      // C. Penachos verticales y alas de agua erupcionando a los lados (Water splash wings)
      this.ctx.fillStyle = 'rgba(240, 249, 255, 0.95)';
      this.ctx.strokeStyle = '#ffffff';
      this.ctx.lineWidth = 2.2 * z;

      // Penacho izquierdo
      this.ctx.beginPath();
      this.ctx.moveTo(splashX - 45 * scale, waterY);
      this.ctx.bezierCurveTo(splashX - 85 * scale, waterY - 45 * scale * splashPower, splashX - 95 * scale, waterY - 78 * scale * splashPower, splashX - 70 * scale, waterY - 95 * scale * splashPower);
      this.ctx.bezierCurveTo(splashX - 60 * scale, waterY - 60 * scale * splashPower, splashX - 35 * scale, waterY - 20 * scale * splashPower, splashX - 25 * scale, waterY);
      this.ctx.closePath();
      this.ctx.fill();
      this.ctx.stroke();

      // Penacho derecho
      this.ctx.beginPath();
      this.ctx.moveTo(splashX + 35 * scale, waterY);
      this.ctx.bezierCurveTo(splashX + 75 * scale, waterY - 40 * scale * splashPower, splashX + 90 * scale, waterY - 72 * scale * splashPower, splashX + 68 * scale, waterY - 88 * scale * splashPower);
      this.ctx.bezierCurveTo(splashX + 55 * scale, waterY - 55 * scale * splashPower, splashX + 30 * scale, waterY - 18 * scale * splashPower, splashX + 18 * scale, waterY);
      this.ctx.closePath();
      this.ctx.fill();
      this.ctx.stroke();

      // D. Nube de 36 gotas de agua voladoras alrededor de la ballena (idénticas a la referencia)
      const dropletCount = 36;
      for (let d = 0; d < dropletCount; d++) {
        const seed = d * 137.5;
        const dAngle = ((d % 18) / 18) * Math.PI + (d > 18 ? 0.2 : -0.2);
        const dDist = (45 + (d * 17) % 115) * scale * splashPower;
        const dx = splashX + Math.cos(dAngle) * dDist * (d % 2 === 0 ? 1 : -1);
        const dy = waterY - Math.sin(dAngle) * dDist * 0.9 - ((this.gameTime * 120 + seed) % 35) * splashPower;
        const dr = (1.5 + (d % 4) * 0.9) * scale;

        // Gotita con brillo especular
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
        this.ctx.beginPath();
        this.ctx.arc(dx, dy, dr, 0, Math.PI * 2);
        this.ctx.fill();

        if (dr > 2.2) {
          this.ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
          this.ctx.beginPath();
          this.ctx.arc(dx + 0.6, dy + 0.6, dr * 0.55, 0, Math.PI * 2);
          this.ctx.fill();
        }
      }

      this.ctx.restore();
    }

    // 2. OLA DE PROA Y ESTELA DEL CASCO (SPOUT LOGGING)
    if (w.behavior === 'spout_logging' || w.behavior === 'pectoral_slap') {
      const bowX = w.x + facing * 125 * scale;
      const wakeX = w.x - facing * 135 * scale;

      this.ctx.strokeStyle = `rgba(224, 242, 254, ${0.55 * z})`;
      this.ctx.lineWidth = 2.2 * z;
      this.ctx.beginPath();
      this.ctx.arc(bowX, waterY + Math.sin(t + 1) * 2, 30 * scale, -Math.PI * 0.45, Math.PI * 0.45, facing < 0);
      this.ctx.stroke();

      this.ctx.fillStyle = `rgba(186, 230, 253, ${0.40 * z})`;
      for (let i = 0; i < 4; i++) {
        const offX = wakeX - facing * i * 22 * scale;
        const offY = waterY + Math.sin(t + i * 1.5) * 3;
        this.ctx.beginPath();
        this.ctx.ellipse(offX, offY, (14 + i * 4) * scale, 3.5 * scale, 0, 0, Math.PI * 2);
        this.ctx.fill();
      }
    }

    // 3. HUELLA DE INMERSIÓN DE ALETA (FLUKE-PRINT GLASSY SLICK)
    if (w.behavior === 'fluke_dive' && p > 0.60) {
      const slickP = (p - 0.60) / 0.40;
      const slickRadius = (35 + slickP * 85) * scale;
      const slickAlpha = Math.max(0, (1 - slickP * 0.65) * 0.50 * z);

      this.ctx.save();
      this.ctx.fillStyle = `rgba(186, 230, 253, ${slickAlpha})`;
      this.ctx.beginPath();
      this.ctx.ellipse(w.x, waterY, slickRadius, slickRadius * 0.32, 0, 0, Math.PI * 2);
      this.ctx.fill();

      this.ctx.strokeStyle = `rgba(240, 249, 255, ${slickAlpha * 1.8})`;
      this.ctx.lineWidth = 2.2;
      this.ctx.beginPath();
      this.ctx.ellipse(w.x, waterY, slickRadius, slickRadius * 0.32, 0, 0, Math.PI * 2);
      this.ctx.stroke();
      this.ctx.restore();
    }

    // 4. IMPACTO DE PALMADA PECTORAL
    if (w.behavior === 'pectoral_slap') {
      const phase = w.visualPhase || 0;
      const slapBeat = Math.sin(phase * 2.8);
      if (slapBeat < -0.32) {
        const impactStrength = Math.abs(slapBeat);
        const splashX = w.x + facing * 25 * scale;

        this.ctx.save();
        this.ctx.strokeStyle = `rgba(255, 255, 255, ${0.85 * impactStrength * z})`;
        this.ctx.lineWidth = 2.8;
        this.ctx.beginPath();
        this.ctx.ellipse(splashX, waterY, 52 * scale * impactStrength, 16 * scale * impactStrength, 0, 0, Math.PI * 2);
        this.ctx.stroke();

        this.ctx.fillStyle = 'rgba(240, 249, 255, 0.95)';
        for (let k = 0; k < 12; k++) {
          const ang = (k / 12) * Math.PI - Math.PI * 0.05;
          const dist = (34 + (k % 3) * 18) * scale * impactStrength;
          const gx = splashX + Math.cos(ang) * dist;
          const gy = waterY - Math.sin(ang) * dist * 0.6;
          this.ctx.beginPath();
          this.ctx.arc(gx, gy, 2.6 * z, 0, Math.PI * 2);
          this.ctx.fill();
        }
        this.ctx.restore();
      }
    }

    this.ctx.restore();
  }

  // Métodos de compatibilidad histórica y de prueba
  renderWhaleRigBack(w) {
    this.drawHumpbackPectoralFin(-18, 14, -0.26, 108, true, w.visualPhase || 0, false);
  }

  renderWhaleRigFront(w) {
    this.drawHumpbackPectoralFin(36, 18, 0.34, 130, false, w.visualPhase || 0, false);
  }

  renderWhaleBody(w) {
    const spineParams = { phase: w.visualPhase || 0, tailKick: w.tailKick || 0, bodyFlex: w.bodyFlex || 0, behavior: w.behavior || 'spout_logging', progress: w.progress || 0.5 };
    this.drawHumpbackUnifiedBody(spineParams, 1.0);
  }

  renderWhaleFlukeDive(w) {
    this.renderRealisticFlukeDive(w);
  }

  renderWhalePectoralSlap(w) {
    this.renderRealisticPectoralSlap(w);
  }

  // =========================================================================
  // ATENUACIÓN ÓPTICA SUBACUÁTICA (VOLUMEN DEL AGUA Y PROFUNDIDAD)
  // =========================================================================
  applyUnderwaterSubsurfaceAttenuation(centerX, centerY, waterY, radius, z) {
    // Deprecated: No-op para erradicar artefactos rectangulares en el canvas.
    // La atenuación marina ahora se realiza unificadamente mediante renderMarineAnimalUnified() con source-atop.
  }

  // =========================================================================
  // OCLUSIÓN DE PROA Y CUBIERTA DEL BARCO (SIEMPRE EN PRIMER PLANO)
  // =========================================================================
  renderBoatBowForeground() {
    if (this.bgBowCanvas) {
      this.ctx.drawImage(this.bgBowCanvas, 0, 0, this.width, this.height);
      return;
    }
    if (!this.bgLoaded || !this.bgImage) return;
    this.ctx.save();
    // Polígono de la proa del barco según la perspectiva de la imagen vectorial oficial
    this.ctx.beginPath();
    this.ctx.moveTo(this.width * 0.50, this.height * 0.504);
    this.ctx.lineTo(this.width * 0.835, this.height);
    this.ctx.lineTo(this.width * 0.165, this.height);
    this.ctx.closePath();
    this.ctx.clip();
    this.ctx.drawImage(this.bgImage, 0, 0, this.width, this.height);
    this.ctx.restore();
  }

  renderBoatBowWake() {
    this.ctx.save();
    const apexX = this.width * 0.50;
    const apexY = this.height * 0.504;
    const leftX = this.width * 0.165;
    const rightX = this.width * 0.835;
    const botY = this.height;

    // Estela y espuma blanca a lo largo del casco de la nave
    const wakeSides = [
      { startX: apexX, startY: apexY, endX: leftX, endY: botY, dir: -1 },
      { startX: apexX, startY: apexY, endX: rightX, endY: botY, dir: 1 }
    ];

    const time = this.gameTime * 4.0;
    wakeSides.forEach(side => {
      this.ctx.save();
      for (let step = 0; step <= 24; step++) {
        const t = step / 24;
        const hx = side.startX + (side.endX - side.startX) * t;
        const hy = side.startY + (side.endY - side.startY) * t;
        const outward = side.dir * (6 + t * 24 + Math.sin(time + step * 1.5) * 4);
        const radius = (2.5 + t * 6.5);

        // Espuma blanca de estela
        this.ctx.fillStyle = `rgba(255, 255, 255, ${0.75 - t * 0.25})`;
        this.ctx.beginPath();
        this.ctx.arc(hx + outward, hy, radius, 0, Math.PI * 2);
        this.ctx.fill();

        // Partículas turquesas
        if (step % 3 === 0) {
          this.ctx.fillStyle = 'rgba(186, 230, 253, 0.6)';
          this.ctx.beginPath();
          this.ctx.arc(hx + outward * 1.35, hy + Math.sin(time * 2 + step) * 3, radius * 0.7, 0, Math.PI * 2);
          this.ctx.fill();
        }
      }
      this.ctx.restore();
    });
    this.ctx.restore();
  }

  // =========================================================================
  // MODELADO ANATÓMICO: FAUNA DE GALÁPAGOS
  // =========================================================================

  // PIQUERO DE PATAS AZULES (Sula nebouxii) — CINEMÁTICA AVIAR DE ALTA FIDELIDAD Y PATAS TURQUESA ESCULTURALES
  renderBlueFootedBooby(b) {
    this.ctx.save();
    this.ctx.translate(b.x, b.y);
    this.ctx.scale(b.scale * b.facing, b.scale);

    // Atenuación atmosférica según profundidad focal z
    if (b.z < 0.65) {
      this.ctx.globalAlpha = 0.85;
    }

    // Cinemática de aleteo aviar no lineal: bajada rápida de potencia (power stroke), subida flexionada (recovery)
    const isGliding = b.isGliding;
    const flapRaw = Math.sin(b.wingPhase);
    const flap = isGliding ? 0.04 : (flapRaw > 0 ? Math.pow(flapRaw, 0.75) : -Math.pow(-flapRaw, 1.25));
    const bankAngle = isGliding ? Math.sin(b.wingPhase * 0.4) * 0.08 : flap * 0.04;
    this.ctx.rotate(bankAngle);

    // 1. Patas palmeadas azul turquesa brillante (Iconic Blue Feet de Galápagos con articulación de 4 dedos)
    this.ctx.save();
    const footDangle = isGliding ? 0.18 : Math.sin(b.wingPhase + 0.6) * 0.12;

    // Pata izquierda (lejana)
    this.ctx.save();
    this.ctx.translate(-12, 8);
    this.ctx.rotate(0.24 + footDangle);
    this.ctx.fillStyle = '#0284c7';
    this.ctx.beginPath();
    this.ctx.moveTo(0, 0);
    this.ctx.lineTo(-8, 12);
    this.ctx.lineTo(-18, 15);
    this.ctx.lineTo(-14, 18);
    this.ctx.lineTo(-6, 14);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.restore();

    // Pata derecha (cercana) con membrana interdigital viva
    this.ctx.save();
    this.ctx.translate(-6, 9);
    this.ctx.rotate(0.12 + footDangle);

    // Membrana palmeada cerúlea/turquesa vibrante
    const webGrad = this.ctx.createLinearGradient(0, 0, -22, 18);
    webGrad.addColorStop(0, '#38bdf8');
    webGrad.addColorStop(0.45, '#06b6d4');
    webGrad.addColorStop(1, '#0284c7');
    this.ctx.fillStyle = webGrad;
    this.ctx.strokeStyle = '#0369a1';
    this.ctx.lineWidth = 1.2;

    this.ctx.beginPath();
    this.ctx.moveTo(0, 0);
    // Dedo externo con uña oscura
    this.ctx.lineTo(-14, 15);
    this.ctx.lineTo(-24, 19);
    // Membrana festoneada entre dedos
    this.ctx.quadraticCurveTo(-18, 20, -21, 23);
    // Dedo medio
    this.ctx.lineTo(-14, 21);
    // Dedo interno
    this.ctx.quadraticCurveTo(-11, 21, -12, 17);
    this.ctx.lineTo(-2, 8);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();

    // Garras negras diminutas en los extremos de los dedos
    this.ctx.fillStyle = '#0f172a';
    [-24, -21, -14].forEach((gx, idx) => {
      this.ctx.beginPath();
      this.ctx.arc(gx, 19 + idx * 1.6, 1.1, 0, Math.PI * 2);
      this.ctx.fill();
    });
    this.ctx.restore();
    this.ctx.restore();

    // 2. Ala trasera (en perspectiva tridimensional con flexión articular codo-muñeca)
    this.ctx.save();
    this.ctx.translate(2, -4);
    const backElbowFlex = flap < 0 ? flap * 0.45 : flap * 0.65;
    this.ctx.rotate(-backElbowFlex);

    const backWingGrad = this.ctx.createLinearGradient(0, 0, -35, -75);
    backWingGrad.addColorStop(0, '#5a2d0c');
    backWingGrad.addColorStop(0.4, '#3e1f07');
    backWingGrad.addColorStop(0.85, '#1e293b');
    backWingGrad.addColorStop(1, '#0f172a');
    this.ctx.fillStyle = backWingGrad;

    this.ctx.beginPath();
    this.ctx.moveTo(0, 0);
    // Codo
    this.ctx.quadraticCurveTo(-16, -26, -28, -48);
    // Muñeca y primarias extendidas
    this.ctx.bezierCurveTo(-38, -65, -52, -82, -66, -92);
    // Borde de fuga con primarias recortadas
    this.ctx.bezierCurveTo(-50, -70, -32, -42, -10, -12);
    this.ctx.closePath();
    this.ctx.fill();

    // Borde blanco interior lejana
    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    this.ctx.lineWidth = 1.0;
    this.ctx.beginPath();
    this.ctx.moveTo(-10, -12);
    this.ctx.lineTo(-26, -38);
    this.ctx.stroke();
    this.ctx.restore();

    // 3. Cola cuneiforme (en cuña larga de timón aerodinámico)
    this.ctx.save();
    this.ctx.fillStyle = '#3e1f07';
    this.ctx.strokeStyle = '#1e293b';
    this.ctx.lineWidth = 1.1;
    this.ctx.beginPath();
    this.ctx.moveTo(-20, 2);
    this.ctx.lineTo(-54, 4);
    this.ctx.lineTo(-48, 8);
    this.ctx.lineTo(-22, 9);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();

    // Caquis de timoneras centrales blancas
    this.ctx.fillStyle = '#f8fafc';
    this.ctx.beginPath();
    this.ctx.moveTo(-22, 3);
    this.ctx.lineTo(-44, 4.5);
    this.ctx.lineTo(-23, 6);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.restore();

    // 4. Cuerpo aerodinámico fusiforme (dorso canela/sepia y pecho blanco niveo inmaculado)
    const bodyGrad = this.ctx.createLinearGradient(0, -14, 0, 16);
    bodyGrad.addColorStop(0, '#5a2d0c'); // Manto café canela oscuro
    bodyGrad.addColorStop(0.32, '#854d0e'); // Escapulares ocres
    bodyGrad.addColorStop(0.55, '#fef08a'); // Transición cálida
    bodyGrad.addColorStop(0.85, '#ffffff'); // Pecho blanco brillante
    bodyGrad.addColorStop(1, '#f1f5f9');
    this.ctx.fillStyle = bodyGrad;

    this.ctx.beginPath();
    this.ctx.moveTo(36, -2);
    this.ctx.bezierCurveTo(26, -13, 8, -14, -12, -9);
    this.ctx.bezierCurveTo(-24, -5, -28, 4, -22, 9);
    this.ctx.bezierCurveTo(-10, 16, 16, 14, 36, -2);
    this.ctx.closePath();
    this.ctx.fill();

    // Estrías de plumas en cuello y hombros (quill rachis streaks de alta fidelidad)
    this.ctx.strokeStyle = 'rgba(254, 240, 138, 0.55)';
    this.ctx.lineWidth = 1.1;
    for (let s = 0; s < 5; s++) {
      this.ctx.beginPath();
      this.ctx.moveTo(8 + s * 5, -9 + (s % 2) * 1.5);
      this.ctx.lineTo(6 + s * 4, -3 + (s % 2) * 1.2);
      this.ctx.stroke();
    }

    // 5. Cabeza estilizada y Pico cónico alargado azul acero/grisáceo con aserrado
    this.ctx.fillStyle = '#ffffff';
    this.ctx.beginPath();
    this.ctx.ellipse(28, -5, 12, 7.5, -0.15, 0, Math.PI * 2);
    this.ctx.fill();

    // Pico azulado cónico largo con surco nasal y dientes de sujeción
    const beakGrad = this.ctx.createLinearGradient(36, -5, 66, -2);
    beakGrad.addColorStop(0, '#38bdf8');
    beakGrad.addColorStop(0.55, '#0284c7');
    beakGrad.addColorStop(1, '#0f172a');
    this.ctx.fillStyle = beakGrad;

    this.ctx.beginPath();
    this.ctx.moveTo(36, -8);
    this.ctx.lineTo(68, -2); // Punta afilada del pico
    this.ctx.lineTo(36, 1.2);
    this.ctx.closePath();
    this.ctx.fill();

    // Surco nasal longitudinal
    this.ctx.strokeStyle = '#0369a1';
    this.ctx.lineWidth = 0.9;
    this.ctx.beginPath();
    this.ctx.moveTo(38, -5);
    this.ctx.lineTo(56, -3);
    this.ctx.stroke();

    // Ojo amarillo intenso brillante con pupila negra dilatada
    this.ctx.fillStyle = '#fde047'; // Amarillo vivaz de piquero
    this.ctx.beginPath();
    this.ctx.arc(30, -6, 2.7, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.fillStyle = '#0f172a';
    this.ctx.beginPath();
    this.ctx.arc(30.4, -6, 1.4, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.fillStyle = '#ffffff';
    this.ctx.beginPath();
    this.ctx.arc(31.0, -6.6, 0.6, 0, Math.PI * 2);
    this.ctx.fill();

    // 6. Ala delantera principal con cinemática articular multi-segmento
    this.ctx.save();
    this.ctx.translate(6, -2);
    const frontElbowFlex = flap > 0 ? flap * 0.72 : flap * 0.52;
    this.ctx.rotate(frontElbowFlex);

    const frontWingGrad = this.ctx.createLinearGradient(0, 0, -42, 95);
    frontWingGrad.addColorStop(0, '#78350f');
    frontWingGrad.addColorStop(0.35, '#451a03');
    frontWingGrad.addColorStop(0.75, '#1e293b');
    frontWingGrad.addColorStop(1, '#0f172a');
    this.ctx.fillStyle = frontWingGrad;

    this.ctx.beginPath();
    this.ctx.moveTo(0, 0);
    // Húmero a codo
    this.ctx.quadraticCurveTo(-14, 28, -24, 48);
    // Codo a muñeca y primarias exteriores
    this.ctx.bezierCurveTo(-38, 72, -56, 96, -72, 108);
    // Remeras primarias festoneadas
    this.ctx.bezierCurveTo(-58, 86, -38, 52, -18, 22);
    this.ctx.bezierCurveTo(-10, 12, -4, 4, 0, 0);
    this.ctx.closePath();
    this.ctx.fill();

    // Remeras primarias y secundarias con raquis blancos en borde de ataque
    this.ctx.strokeStyle = '#f8fafc';
    this.ctx.lineWidth = 1.3;
    this.ctx.beginPath();
    this.ctx.moveTo(0, 0);
    this.ctx.lineTo(-18, 32);
    this.ctx.stroke();

    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    this.ctx.lineWidth = 0.9;
    for (let r = 1; r <= 3; r++) {
      this.ctx.beginPath();
      this.ctx.moveTo(-18 - r * 8, 32 + r * 16);
      this.ctx.lineTo(-32 - r * 10, 48 + r * 18);
      this.ctx.stroke();
    }

    this.ctx.restore();
    this.ctx.restore();
  }

  // IGUANA MARINA DE GALÁPAGOS (Amblyrhynchus cristatus) - Nado lateral o asoleada en roca
  renderMarineIguana(ig) {
    if (ig.mode === 'swimming') {
      this.renderMarineAnimalUnified(ig, () => {
        this.ctx.scale(ig.scale * (ig.facing || 1), ig.scale);
        this.renderMarineIguanaSwimmingBody(ig);
      });
    } else {
      // Modo Basking: asoleándose en las rocas de lava negra (en tierra firme sobre el agua)
      this.ctx.save();
      this.ctx.translate(ig.x, ig.y);
      if (ig.alpha !== undefined) this.ctx.globalAlpha = Math.max(0, Math.min(1, ig.alpha));
      this.ctx.scale(ig.scale * (ig.facing || 1), ig.scale);
      this.renderMarineIguanaBaskingBody(ig);
      this.ctx.restore();
    }
  }

  renderMarineIguanaSwimmingBody(ig) {
    // 1. Nado anguilliforme realista: onda senoidal progresiva a lo largo de la columna vertebral
    const tailPhase = ig.tailPhase || 0;
    const tailWag = Math.sin(tailPhase) * 18;
    const bodyWave = Math.sin(tailPhase * 0.85 + 0.5) * 4.2;

    // A. Cola aplanada lateralmente (timón natatorio hidropropulsor con onda progresiva)
    this.ctx.save();
    this.ctx.translate(-38, 2);
    const tailGrad = this.ctx.createLinearGradient(0, -8, -68, 8);
    tailGrad.addColorStop(0, '#262e3d');
    tailGrad.addColorStop(0.35, '#18202c');
    tailGrad.addColorStop(0.75, '#0f172a');
    tailGrad.addColorStop(1, '#020617');
    this.ctx.fillStyle = tailGrad;
    this.ctx.strokeStyle = '#090d16';
    this.ctx.lineWidth = 1.4;

    this.ctx.beginPath();
    this.ctx.moveTo(0, -7);
    this.ctx.bezierCurveTo(-24, -9 + tailWag * 0.45, -48, -5 + tailWag * 0.85, -72, tailWag * 1.35);
    this.ctx.bezierCurveTo(-50, 7 + tailWag * 0.95, -24, 9 + tailWag * 0.55, 0, 7);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();

    // Cresta dorsal de espinas articuladas a lo largo de la cola natatoria
    this.ctx.fillStyle = '#475569';
    for (let s = 1; s <= 6; s++) {
      const segT = s / 6;
      const sx = -s * 11;
      const sy = segT * tailWag * 1.15 - 7;
      const spineFlex = Math.sin(tailPhase - s * 0.6) * 3;
      this.ctx.beginPath();
      this.ctx.moveTo(sx, sy);
      this.ctx.lineTo(sx - 3 + spineFlex * 0.3, sy - 6);
      this.ctx.lineTo(sx - 6, sy);
      this.ctx.closePath();
      this.ctx.fill();
    }
    this.ctx.restore();

    // B. Patas traseras replegadas hidrodinámicamente contra los flancos
    this.ctx.save();
    this.ctx.translate(-24, 6 + bodyWave * 0.4);
    this.ctx.rotate(0.22);
    this.ctx.fillStyle = '#0f172a';
    this.ctx.beginPath();
    this.ctx.ellipse(0, 0, 13, 4.5, 0, 0, Math.PI * 2);
    this.ctx.fill();
    // Garras negras recurvadas
    this.ctx.fillStyle = '#475569';
    this.ctx.beginPath();
    this.ctx.arc(-11, 2, 1.4, 0, Math.PI * 2);
    this.ctx.arc(-13, 4, 1.4, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.restore();

    // C. Tronco robusto y escamado color basalto volcánico con reflejos cobrizos/teja
    const bodyGrad = this.ctx.createLinearGradient(0, -16, 0, 12);
    bodyGrad.addColorStop(0, '#334155');       // Lomo pizarra
    bodyGrad.addColorStop(0.3, '#1e293b');      // Piel basáltica
    bodyGrad.addColorStop(0.65, '#2e1c14');     // Matiz cobrizo/ladrillo de Galápagos
    bodyGrad.addColorStop(1, '#090d16');       // Vientre profundo
    this.ctx.fillStyle = bodyGrad;
    this.ctx.strokeStyle = '#090d16';
    this.ctx.lineWidth = 1.6;

    this.ctx.beginPath();
    this.ctx.moveTo(30, -2);
    this.ctx.bezierCurveTo(22, -14, -10, -15 + bodyWave, -40, -4 + bodyWave);
    this.ctx.bezierCurveTo(-38, 8 + bodyWave, -10, 11 + bodyWave, 22, 6);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();

    // Micro-textura de escamas tuberculosas basálticas
    this.ctx.fillStyle = 'rgba(71, 85, 105, 0.45)';
    for (let sc = -28; sc <= 18; sc += 9) {
      this.ctx.beginPath();
      this.ctx.arc(sc, -3 + (sc % 4) * 2, 1.6, 0, Math.PI * 2);
      this.ctx.fill();
    }

    // D. Cresta dorsal espinosa prominente (espina dorsal de iguana marina)
    this.ctx.fillStyle = '#64748b';
    for (let c = -34; c <= 24; c += 6) {
      const spineH = 7.5 + Math.sin((c + 30) * 0.1) * 2.5;
      const flexH = Math.sin(tailPhase + c * 0.08) * 1.5;
      this.ctx.beginPath();
      this.ctx.moveTo(c - 2.5, -12);
      this.ctx.lineTo(c + flexH * 0.4, -12 - spineH);
      this.ctx.lineTo(c + 2.5, -12);
      this.ctx.closePath();
      this.ctx.fill();
    }

    // E. Pata delantera pegada al torso con garras curvadas
    this.ctx.save();
    this.ctx.translate(8, 7);
    this.ctx.rotate(0.14);
    this.ctx.fillStyle = '#0f172a';
    this.ctx.beginPath();
    this.ctx.ellipse(0, 0, 11, 4, 0, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.restore();

    // F. Cabeza chata / hocico romo para raspar algas de roca volcánica
    this.ctx.fillStyle = '#1e293b';
    this.ctx.beginPath();
    this.ctx.moveTo(28, -6);
    this.ctx.lineTo(46, -5);
    this.ctx.bezierCurveTo(52, -4, 52, 4, 46, 6);
    this.ctx.lineTo(28, 5);
    this.ctx.closePath();
    this.ctx.fill();

    // Costra blanca de sal expulsada por glándulas nasales (Iconic Salt Crust)
    this.ctx.fillStyle = '#f8fafc';
    this.ctx.beginPath();
    this.ctx.arc(40, -6.5, 2.4, 0, Math.PI * 2);
    this.ctx.arc(46, -3.5, 2.0, 0, Math.PI * 2);
    this.ctx.arc(44, -5.5, 1.8, 0, Math.PI * 2);
    this.ctx.arc(48, -2.0, 1.3, 0, Math.PI * 2);
    this.ctx.fill();

    // Ojo reptiliano con pupila vertical y arco superciliar
    this.ctx.fillStyle = '#0f172a';
    this.ctx.beginPath();
    this.ctx.arc(35, -4.5, 3.2, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.fillStyle = '#d97706'; // Iris cobrizo ámbar
    this.ctx.beginPath();
    this.ctx.arc(35, -4.5, 2.4, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.fillStyle = '#000000'; // Pupila vertical reptil
    this.ctx.fillRect(34.4, -6.5, 1.2, 4.2);
    this.ctx.fillStyle = '#ffffff';
    this.ctx.beginPath();
    this.ctx.arc(35.5, -5.2, 0.6, 0, Math.PI * 2);
    this.ctx.fill();

    // Estela de agua en V cortada por el hocico
    this.ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
    this.ctx.lineWidth = 1.3;
    this.ctx.beginPath();
    this.ctx.moveTo(48, -2);
    this.ctx.lineTo(58, -6);
    this.ctx.moveTo(48, 2);
    this.ctx.lineTo(58, 6);
    this.ctx.stroke();
  }

  renderMarineIguanaBaskingBody(ig) {
    const breath = 1.0 + Math.sin((this.gameTime || 0) * 2.2) * 0.04;

    // Sombra de contacto suave en la roca volcánica
    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    this.ctx.beginPath();
    this.ctx.ellipse(0, 15, 42, 11, 0, 0, Math.PI * 2);
    this.ctx.fill();

    // Cuerpo acostado en la roca con respiración gular sutil
    this.ctx.save();
    this.ctx.scale(1, breath);
    const bodyGrad = this.ctx.createLinearGradient(0, -18, 0, 14);
    bodyGrad.addColorStop(0, '#334155');
    bodyGrad.addColorStop(0.35, '#1e293b');
    bodyGrad.addColorStop(0.75, '#2e1c14');
    bodyGrad.addColorStop(1, '#090d16');
    this.ctx.fillStyle = bodyGrad;
    this.ctx.strokeStyle = '#090d16';
    this.ctx.lineWidth = 1.8;

    this.ctx.beginPath();
    this.ctx.ellipse(0, 0, 38, 13, 0, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.stroke();

    // Cresta dorsal espinosa calentándose al sol
    this.ctx.fillStyle = '#64748b';
    for (let c = -30; c <= 24; c += 6) {
      this.ctx.beginPath();
      this.ctx.moveTo(c - 2.5, -11);
      this.ctx.lineTo(c, -19);
      this.ctx.lineTo(c + 2.5, -11);
      this.ctx.closePath();
      this.ctx.fill();
    }
    this.ctx.restore();

    // Cabeza alzada alerta con saco gular expandido
    this.ctx.fillStyle = '#0f172a';
    this.ctx.strokeStyle = '#090d16';
    this.ctx.lineWidth = 1.5;
    this.ctx.beginPath();
    this.ctx.moveTo(28, -6);
    this.ctx.lineTo(48, -11);
    this.ctx.bezierCurveTo(55, -10, 55, -2, 48, 1);
    this.ctx.lineTo(28, 5);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();

    // Costra de sal blanca de Galápagos en hocico
    this.ctx.fillStyle = '#f8fafc';
    this.ctx.beginPath();
    this.ctx.arc(48, -10, 2.6, 0, Math.PI * 2);
    this.ctx.arc(44, -11, 2.0, 0, Math.PI * 2);
    this.ctx.arc(50, -7.5, 1.8, 0, Math.PI * 2);
    this.ctx.fill();

    // Ojo reptil brillante
    this.ctx.fillStyle = '#f59e0b';
    this.ctx.beginPath();
    this.ctx.arc(38, -6.5, 2.5, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.fillStyle = '#000000';
    this.ctx.fillRect(37.5, -8.5, 1.1, 4.2);
    this.ctx.fillStyle = '#ffffff';
    this.ctx.beginPath();
    this.ctx.arc(38.6, -7.2, 0.6, 0, Math.PI * 2);
    this.ctx.fill();

    // Garras largas de roca volcánica aferradas a las grietas de basalto
    this.ctx.strokeStyle = '#64748b';
    this.ctx.lineWidth = 2.2;
    this.ctx.lineCap = 'round';
    [-16, 18].forEach(legX => {
      this.ctx.beginPath();
      this.ctx.moveTo(legX, 6);
      this.ctx.lineTo(legX + 6, 15);
      this.ctx.lineTo(legX + 11, 16);
      this.ctx.stroke();
    });
  }

  // 1. CANGREJO DE ROCA SALLY LIGHTFOOT (Grapsus grapsus) — LOCOMOCIÓN TRÍPODE ARTICULADA Y QUELAS VIVAS
  renderCrab(c) {
    this.ctx.save();
    this.ctx.translate(c.x, c.y);
    if (c.alpha !== undefined) this.ctx.globalAlpha = Math.max(0, Math.min(1, c.alpha));
    this.ctx.scale(c.scale, c.scale);

    const phase = c.clawPhase || 0;

    // Sombra de contacto difusa sobre el basalto húmedo
    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.40)';
    this.ctx.beginPath();
    this.ctx.ellipse(0, 16, 28, 9, 0, 0, Math.PI * 2);
    this.ctx.fill();

    // 8 Patas marchadoras decápodas en marcha trípode coordinada (4 segmentos articulados: mero, carpo, própodo, dáctilo)
    const legSpreads = [-1.15, -0.75, 0.75, 1.15];
    legSpreads.forEach((ang, idx) => {
      // Ciclo alternante trípode: patas 0 y 2 en contrafase con 1 y 3
      const tripPhase = (idx % 2 === 0) ? phase : phase + Math.PI;
      const legStep = Math.sin(tripPhase) * 4.5;
      const legLift = Math.max(0, -Math.cos(tripPhase) * 3.5);

      // --- Pata Izquierda ---
      this.ctx.save();
      this.ctx.strokeStyle = '#dc2626';
      this.ctx.lineWidth = 3.2;
      this.ctx.lineCap = 'round';
      this.ctx.lineJoin = 'round';
      this.ctx.beginPath();
      this.ctx.moveTo(-14, 4);
      // Mero (segmento 1)
      const kx1 = -26 + ang * 4;
      const ky1 = 6 + legStep * 0.5 - legLift;
      this.ctx.lineTo(kx1, ky1);
      // Carpo-Própodo (segmento 2)
      const kx2 = -38 + ang * 8;
      const ky2 = 14 + legStep - legLift * 0.8;
      this.ctx.lineTo(kx2, ky2);
      // Dáctilo (uña afilada al suelo)
      this.ctx.strokeStyle = '#ea580c';
      this.ctx.lineTo(kx2 - 6, 20);
      this.ctx.stroke();

      // Uña cónica amarilla/azul
      this.ctx.fillStyle = '#fef08a';
      this.ctx.beginPath();
      this.ctx.arc(kx2 - 6, 20, 1.2, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.restore();

      // --- Pata Derecha ---
      this.ctx.save();
      this.ctx.strokeStyle = '#dc2626';
      this.ctx.lineWidth = 3.2;
      this.ctx.lineCap = 'round';
      this.ctx.lineJoin = 'round';
      this.ctx.beginPath();
      this.ctx.moveTo(14, 4);
      const rx1 = 26 - ang * 4;
      const ry1 = 6 - legStep * 0.5 - legLift;
      this.ctx.lineTo(rx1, ry1);
      const rx2 = 38 - ang * 8;
      const ry2 = 14 - legStep - legLift * 0.8;
      this.ctx.lineTo(rx2, ry2);
      this.ctx.strokeStyle = '#ea580c';
      this.ctx.lineTo(rx2 + 6, 20);
      this.ctx.stroke();

      this.ctx.fillStyle = '#fef08a';
      this.ctx.beginPath();
      this.ctx.arc(rx2 + 6, 20, 1.2, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.restore();
    });

    // Caparazón dorsal discoidal (escarlata con bordes turquesa y amarillo eléctrico)
    const shellGrad = this.ctx.createRadialGradient(-2, -4, 3, 0, 0, 22);
    shellGrad.addColorStop(0, '#f87171');       // Centro carmesí vivo
    shellGrad.addColorStop(0.45, '#dc2626');     // Rojo bermellón
    shellGrad.addColorStop(0.85, '#991b1b');     // Caoba exterior
    shellGrad.addColorStop(1, '#0284c7');        // Borde turquesa característico de Sally Lightfoot
    this.ctx.fillStyle = shellGrad;
    this.ctx.strokeStyle = '#fef08a';
    this.ctx.lineWidth = 1.4;

    this.ctx.beginPath();
    this.ctx.ellipse(0, 0, 22, 16, 0, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.stroke();

    // Tubérculos y patrones decorativos celestes en el caparazón
    this.ctx.fillStyle = '#38bdf8';
    [-8, 0, 8].forEach(sx => {
      this.ctx.beginPath();
      this.ctx.arc(sx, -3, 1.8, 0, Math.PI * 2);
      this.ctx.fill();
    });
    [-12, 12].forEach(sx => {
      this.ctx.beginPath();
      this.ctx.arc(sx, 3, 1.5, 0, Math.PI * 2);
      this.ctx.fill();
    });

    // Pinzas (Quelas / Quelípedos) articuladas en guardia activa con puntas celestes
    const clawWave = Math.sin(phase * 1.2) * 0.28;
    [-1, 1].forEach(side => {
      this.ctx.save();
      this.ctx.translate(side * 15, -6);
      this.ctx.rotate(side * (0.35 + clawWave));

      // Brazo (carpo)
      this.ctx.fillStyle = '#ea580c';
      this.ctx.strokeStyle = '#c2410c';
      this.ctx.lineWidth = 1.2;
      this.ctx.beginPath();
      this.ctx.ellipse(side * 2, -5, 7, 4.5, side * 0.2, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.stroke();

      // Pinza mayor (propodio escarlata con punta turquesa)
      this.ctx.save();
      this.ctx.translate(side * 3, -11);
      this.ctx.rotate(side * 0.2);

      const pincerGrad = this.ctx.createLinearGradient(0, 0, side * 10, -10);
      pincerGrad.addColorStop(0, '#ea580c');
      pincerGrad.addColorStop(0.65, '#dc2626');
      pincerGrad.addColorStop(1, '#38bdf8'); // Punta turquesa icónica
      this.ctx.fillStyle = pincerGrad;

      this.ctx.beginPath();
      this.ctx.moveTo(0, 0);
      this.ctx.lineTo(side * 10, -6);
      this.ctx.lineTo(side * 8, -12);
      this.ctx.lineTo(side * 2, -9);
      this.ctx.closePath();
      this.ctx.fill();
      this.ctx.stroke();

      // Dáctilo móvil (dedo opuesto)
      this.ctx.fillStyle = '#38bdf8';
      this.ctx.beginPath();
      this.ctx.moveTo(side * 4, -9);
      this.ctx.lineTo(side * 9, -12);
      this.ctx.lineTo(side * 5, -13);
      this.ctx.closePath();
      this.ctx.fill();

      this.ctx.restore();
      this.ctx.restore();
    });

    // Ojos pedunculados negros con brillo especular y movilidad independiente
    const eyeTwitch = Math.sin(phase * 2.5) * 0.8;
    [-6, 6].forEach((ox, idx) => {
      // Tallo ocular
      this.ctx.strokeStyle = '#ea580c';
      this.ctx.lineWidth = 2.0;
      this.ctx.beginPath();
      this.ctx.moveTo(ox * 0.7, -10);
      this.ctx.lineTo(ox, -14 + (idx === 0 ? eyeTwitch : -eyeTwitch));
      this.ctx.stroke();

      // Cornea esférica
      this.ctx.fillStyle = '#0f172a';
      this.ctx.beginPath();
      this.ctx.arc(ox, -14 + (idx === 0 ? eyeTwitch : -eyeTwitch), 2.8, 0, Math.PI * 2);
      this.ctx.fill();

      // Destello de córnea húmeda
      this.ctx.fillStyle = '#ffffff';
      this.ctx.beginPath();
      this.ctx.arc(ox + 0.9, -14.8 + (idx === 0 ? eyeTwitch : -eyeTwitch), 1.0, 0, Math.PI * 2);
      this.ctx.fill();
    });

    this.ctx.restore();
  }

  // 2. PULPO MARINO CURIOSO (Octopus cyanea) — HIDROPROPULSIÓN POR SIFÓN, 8 TENTÁCULOS IK Y CROMATÓFOROS
  renderOctopus(o) {
    this.ctx.save();
    this.ctx.translate(o.x, o.y);
    if (o.alpha !== undefined) this.ctx.globalAlpha = Math.max(0, Math.min(1, o.alpha));
    this.ctx.scale(o.scale, o.scale);

    const phase = o.tentaclePhase || 0;
    // Pulsación del manto por sifón hidropropulsor
    const pulseCycle = Math.sin(phase * 1.4);
    const mantleContract = 1.0 + pulseCycle * 0.08;
    const mantleHeight = 1.0 - pulseCycle * 0.05;

    // A. 8 Tentáculos con curvatura hidrodinámica continua y ventosas visibles
    const tentacleAngles = [-1.2, -0.85, -0.5, -0.18, 0.18, 0.5, 0.85, 1.2];
    tentacleAngles.forEach((ang, idx) => {
      const armPhase = phase + idx * 0.65;
      const tWave1 = Math.sin(armPhase) * 18;
      const tWave2 = Math.cos(armPhase * 1.2) * 14;

      this.ctx.save();
      this.ctx.strokeStyle = idx % 2 === 0 ? '#e11d48' : '#be123c';
      this.ctx.lineWidth = 4.8 - Math.abs(ang) * 1.2;
      this.ctx.lineCap = 'round';

      const rootX = ang * 16;
      const rootY = -2;

      this.ctx.beginPath();
      this.ctx.moveTo(rootX, rootY);
      // Segmento 1
      const c1x = rootX + ang * 14 + tWave1 * 0.4;
      const c1y = 12 + Math.abs(ang) * 6;
      // Segmento 2 con rizo en la punta
      const c2x = rootX + ang * 32 + tWave2;
      const c2y = 24 + Math.abs(ang) * 12 + tWave1 * 0.6;

      this.ctx.quadraticCurveTo(c1x, c1y, c2x, c2y);
      this.ctx.stroke();

      // Ventosas circulares pálidas a lo largo del brazo
      this.ctx.fillStyle = '#ffe4e6';
      this.ctx.strokeStyle = '#fb7185';
      this.ctx.lineWidth = 0.8;
      for (let s = 1; s <= 3; s++) {
        const st = s / 3.5;
        const sx = rootX + (c2x - rootX) * st;
        const sy = rootY + (c2y - rootY) * st;
        this.ctx.beginPath();
        this.ctx.arc(sx + (idx % 2 === 0 ? 2 : -2), sy, 2.0 - st * 0.6, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.stroke();
      }
      this.ctx.restore();
    });

    // B. Sifón hidropropulsor (Hyponome) expulsando agua
    this.ctx.save();
    this.ctx.fillStyle = '#be123c';
    this.ctx.beginPath();
    this.ctx.ellipse(0, 4, 6, 9, 0, 0, Math.PI * 2);
    this.ctx.fill();

    // Turbulencia de chorro de agua subacuático
    if (pulseCycle < -0.3) {
      this.ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
      this.ctx.lineWidth = 1.4;
      this.ctx.beginPath();
      this.ctx.moveTo(0, 12);
      this.ctx.lineTo(0, 24);
      this.ctx.stroke();
    }
    this.ctx.restore();

    // C. Manto (Cabeza) redondeada elástica con volumen 3D y cromatóforos
    this.ctx.save();
    this.ctx.scale(mantleContract, mantleHeight);

    const mantleGrad = this.ctx.createRadialGradient(-4, -18, 4, 0, -14, 26);
    mantleGrad.addColorStop(0, '#fda4af');       // Cúspide rosácea
    mantleGrad.addColorStop(0.45, '#f43f5e');     // Coral encendido
    mantleGrad.addColorStop(0.85, '#be123c');     // Rubí profundo
    mantleGrad.addColorStop(1, '#881337');        // Sombra de pliegue
    this.ctx.fillStyle = mantleGrad;
    this.ctx.strokeStyle = '#4c0519';
    this.ctx.lineWidth = 1.8;

    this.ctx.beginPath();
    this.ctx.ellipse(0, -16, 24, 20, 0, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.stroke();

    // Ondas de cromatóforos dinámicos en la piel
    this.ctx.fillStyle = 'rgba(251, 191, 36, 0.42)'; // Moteado dorado
    for (let cm = -14; cm <= 14; cm += 7) {
      this.ctx.beginPath();
      this.ctx.arc(cm, -18 + Math.sin(cm + phase) * 4, 1.6, 0, Math.PI * 2);
      this.ctx.fill();
    }
    this.ctx.restore();

    // D. Ojos de cefalópodo con pupila horizontal dorada y ceja prominente
    [-10, 10].forEach(ex => {
      // Borde periocular
      this.ctx.fillStyle = '#9f1239';
      this.ctx.beginPath();
      this.ctx.ellipse(ex, -13, 6.5, 5, 0, 0, Math.PI * 2);
      this.ctx.fill();

      // Iris dorado brillante
      this.ctx.fillStyle = '#fbbf24';
      this.ctx.beginPath();
      this.ctx.ellipse(ex, -13, 5, 3.8, 0, 0, Math.PI * 2);
      this.ctx.fill();

      // Pupila horizontal de pulpo
      this.ctx.fillStyle = '#000000';
      this.ctx.fillRect(ex - 3.8, -14.2, 7.6, 2.4);

      // Destello especular
      this.ctx.fillStyle = '#ffffff';
      this.ctx.beginPath();
      this.ctx.arc(ex + 1.2, -14.6, 0.8, 0, Math.PI * 2);
      this.ctx.fill();
    });

    this.ctx.restore();
  }

  // 3. GAVIOTA COSTERA (Larus argentatus) — CINEMÁTICA AERODINÁMICA ARTICULAR Y PLANEADOR OROGRÁFICO
  renderSeagull(g) {
    this.ctx.save();
    this.ctx.translate(g.x, g.y);
    this.ctx.scale(g.scale * g.facing, g.scale);

    // Cinemática: planeo orográfico en V o aleteo articular no lineal
    const isGliding = g.isGliding;
    const flapRaw = Math.sin(g.wingPhase);
    const flap = isGliding ? 0.05 : (flapRaw > 0 ? Math.pow(flapRaw, 0.8) : -Math.pow(-flapRaw, 1.2));
    const elbowFlex = isGliding ? 0.06 : (flap < 0 ? 0.38 : 0.04);
    const rollTilt = isGliding ? Math.sin(g.wingPhase * 0.3) * 0.07 : flap * 0.03;
    this.ctx.rotate(rollTilt);

    // A. Ala trasera (en perspectiva tridimensional lejana)
    this.ctx.save();
    this.ctx.fillStyle = '#94a3b8';
    this.ctx.beginPath();
    this.ctx.moveTo(0, -6);
    this.ctx.quadraticCurveTo(-22, -flap * 26 - 16, -46, -flap * 22 - 12 + elbowFlex * 22);
    this.ctx.lineTo(-72, -flap * 20 - 6);
    this.ctx.quadraticCurveTo(-38, -flap * 10 + 4, 0, -2);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.restore();

    // B. Cola en abanico blanco níveo (timón aerodinámico con inclinación)
    this.ctx.save();
    this.ctx.fillStyle = '#ffffff';
    this.ctx.strokeStyle = '#e2e8f0';
    this.ctx.lineWidth = 1.0;
    this.ctx.beginPath();
    this.ctx.moveTo(-18, 2);
    this.ctx.lineTo(-46, -2 + rollTilt * 12);
    this.ctx.lineTo(-44, 7 + rollTilt * 12);
    this.ctx.lineTo(-18, 5);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();
    this.ctx.restore();

    // C. Cuerpo fusiforme aerodinámico blanco inmaculado
    this.ctx.save();
    const bodyGrad = this.ctx.createLinearGradient(0, -14, 0, 14);
    bodyGrad.addColorStop(0, '#f8fafc');
    bodyGrad.addColorStop(0.5, '#ffffff');
    bodyGrad.addColorStop(1, '#e2e8f0');
    this.ctx.fillStyle = bodyGrad;

    this.ctx.beginPath();
    this.ctx.moveTo(38, -2);
    this.ctx.bezierCurveTo(28, -14, 14, -16, 0, -12);
    this.ctx.bezierCurveTo(-16, -10, -24, 0, -32, 2);
    this.ctx.bezierCurveTo(-20, 12, -4, 14, 12, 12);
    this.ctx.bezierCurveTo(26, 10, 34, 4, 38, -2);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.restore();

    // D. Ala delantera principal con manto gris perla, primarias negras y espejos blancos
    this.ctx.save();
    this.ctx.translate(8, -4);
    this.ctx.rotate(flap * 0.62);

    // Manto grisáceo alar
    const wingGrad = this.ctx.createLinearGradient(0, 0, -42, flap * 24 + 18);
    wingGrad.addColorStop(0, '#cbd5e1');
    wingGrad.addColorStop(0.65, '#94a3b8');
    wingGrad.addColorStop(1, '#64748b');
    this.ctx.fillStyle = wingGrad;

    this.ctx.beginPath();
    this.ctx.moveTo(0, 0);
    this.ctx.quadraticCurveTo(-16, 26, -42, 42);
    this.ctx.lineTo(-68, 52);
    this.ctx.quadraticCurveTo(-34, 28, 2, 4);
    this.ctx.closePath();
    this.ctx.fill();

    // Remeras primarias negras de alto contraste
    this.ctx.fillStyle = '#0f172a';
    this.ctx.beginPath();
    this.ctx.moveTo(-42, 42);
    this.ctx.lineTo(-68, 52);
    this.ctx.lineTo(-52, 28);
    this.ctx.closePath();
    this.ctx.fill();

    // Espejos alares blancos en las puntas (White Mirrors de gaviota adulta)
    this.ctx.fillStyle = '#ffffff';
    this.ctx.beginPath();
    this.ctx.arc(-60, 48, 2.4, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.beginPath();
    this.ctx.arc(-52, 38, 1.8, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.restore();

    // E. Pico amarillo cetrino con punto gonys escarlata brillante
    this.ctx.fillStyle = '#eab308';
    this.ctx.beginPath();
    this.ctx.moveTo(36, -5);
    this.ctx.lineTo(55, -1);
    this.ctx.lineTo(51, 3.8);
    this.ctx.lineTo(36, 1.5);
    this.ctx.closePath();
    this.ctx.fill();

    // Gonys Spot rojo intenso en mandíbula inferior (señal visual biológica)
    this.ctx.fillStyle = '#ef4444';
    this.ctx.beginPath();
    this.ctx.arc(46, 1.6, 2.2, 0, Math.PI * 2);
    this.ctx.fill();

    // F. Ojo amarillo pálido con pupila negra profunda
    this.ctx.fillStyle = '#fef08a';
    this.ctx.beginPath();
    this.ctx.arc(26, -5, 2.8, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.fillStyle = '#0f172a';
    this.ctx.beginPath();
    this.ctx.arc(26.2, -5, 1.4, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.fillStyle = '#ffffff';
    this.ctx.beginPath();
    this.ctx.arc(26.8, -5.5, 0.5, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.restore();
  }

  // 4. TORTUGA CAREY (Eretmochelys imbricata) — VUELO SUBACUÁTICO EN FIGURA DE 8 Y ESCUDOS DE CAREY
  renderTurtle(t) {
    this.renderMarineAnimalUnified(t, () => {
      const facing = t.facing || (t.vx < 0 ? -1 : 1);
      this.ctx.scale(t.scale * facing, t.scale);
      this.renderTurtleBody(t);
    });
  }

  renderTurtleBody(t) {
    const fPhase = t.flipperPhase || 0;
    // Cinemática de vuelo subacuático: batido dorsoventral con torsión pronación/supinación
    const flap = Math.sin(fPhase);
    const twistAngle = Math.cos(fPhase) * 0.28; // Torsión alar para empuje continuo
    const causticsTime = (this.gameTime || 0) * 3.0;

    // A. Aletas traseras (timón estabilizador de profundidad y rumbo)
    this.ctx.save();
    this.ctx.fillStyle = '#92400e';
    this.ctx.strokeStyle = '#451a03';
    this.ctx.lineWidth = 1.2;

    // Aleta trasera lejana
    this.ctx.beginPath();
    this.ctx.moveTo(-34, 2);
    this.ctx.quadraticCurveTo(-50, 6 + flap * 3, -58, 14 + flap * 4);
    this.ctx.quadraticCurveTo(-44, 18, -28, 10);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();
    this.ctx.restore();

    // B. Plastrón ventral (vientre córneo amarillo marfil con rebote oceánico)
    this.ctx.save();
    const plastronGrad = this.ctx.createLinearGradient(0, 0, 0, 14);
    plastronGrad.addColorStop(0, '#fef08a');
    plastronGrad.addColorStop(0.65, '#fde047');
    plastronGrad.addColorStop(1, '#ca8a04');
    this.ctx.fillStyle = plastronGrad;
    this.ctx.strokeStyle = '#854d0e';
    this.ctx.lineWidth = 1.2;

    this.ctx.beginPath();
    this.ctx.moveTo(-32, 6);
    this.ctx.quadraticCurveTo(0, 14, 26, 6);
    this.ctx.lineTo(22, 0);
    this.ctx.lineTo(-28, 0);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();
    this.ctx.restore();

    // C. Caparazón abombado estilizado (carey miel, ámbar y caoba con escudos imbricados)
    this.ctx.save();
    const shellGrad = this.ctx.createLinearGradient(0, -28, 0, 8);
    shellGrad.addColorStop(0, '#fbbf24');       // Ámbar dorado superior
    shellGrad.addColorStop(0.35, '#d97706');     // Miel tostada
    shellGrad.addColorStop(0.70, '#92400e');     // Caoba carey
    shellGrad.addColorStop(1, '#451a03');        // Borde marginal oscuro
    this.ctx.fillStyle = shellGrad;
    this.ctx.strokeStyle = '#451a03';
    this.ctx.lineWidth = 1.8;

    this.ctx.beginPath();
    this.ctx.moveTo(34, 4);
    this.ctx.bezierCurveTo(28, -22, 4, -28, -8, -26);
    this.ctx.bezierCurveTo(-26, -22, -38, -10, -42, 4);
    this.ctx.quadraticCurveTo(-4, 6, 34, 4);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();

    // Red de cáusticas marinas proyectadas sobre el caparazón
    this.ctx.strokeStyle = 'rgba(254, 240, 138, 0.45)';
    this.ctx.lineWidth = 1.6;
    for (let c = -28; c <= 20; c += 14) {
      const cy = -8 + Math.sin(causticsTime + c * 0.2) * 5;
      this.ctx.beginPath();
      this.ctx.moveTo(c, 2);
      this.ctx.quadraticCurveTo(c + 6, cy, c + 12, -20);
      this.ctx.stroke();
    }

    // Líneas de escudos imbricados (solapados con bisel dorado)
    this.ctx.strokeStyle = '#fef08a';
    this.ctx.lineWidth = 1.4;
    [-24, -8, 8].forEach(sx => {
      this.ctx.beginPath();
      this.ctx.moveTo(sx, 1);
      this.ctx.quadraticCurveTo(sx + 8, -14, sx + 14, -22);
      this.ctx.stroke();
    });
    this.ctx.restore();

    // D. Cuello y Cabeza con pico córneo de halcón (Hawkbill) y placas cefálicas
    this.ctx.save();
    this.ctx.fillStyle = '#b45309';
    this.ctx.strokeStyle = '#451a03';
    this.ctx.lineWidth = 1.2;

    this.ctx.beginPath();
    this.ctx.moveTo(26, -4);
    this.ctx.quadraticCurveTo(40, -10, 48, -8);
    this.ctx.bezierCurveTo(58, -6, 62, -1, 60, 3);
    this.ctx.bezierCurveTo(56, 8, 44, 6, 28, 4);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();

    // Placas escamadas cefálicas amarillas
    this.ctx.fillStyle = '#fde047';
    this.ctx.beginPath();
    this.ctx.arc(38, -5, 2.2, 0, Math.PI * 2);
    this.ctx.arc(43, -2, 1.8, 0, Math.PI * 2);
    this.ctx.fill();

    // Pico córneo ganchudo de rapaz marina
    this.ctx.fillStyle = '#fef08a';
    this.ctx.beginPath();
    this.ctx.moveTo(54, -4);
    this.ctx.lineTo(64, -1);
    this.ctx.lineTo(56, 5);
    this.ctx.closePath();
    this.ctx.fill();

    // Ojo vivaz con iris miel
    this.ctx.fillStyle = '#fde047';
    this.ctx.beginPath();
    this.ctx.arc(48, -4, 2.8, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.fillStyle = '#0f172a';
    this.ctx.beginPath();
    this.ctx.arc(48.5, -4, 1.5, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.fillStyle = '#ffffff';
    this.ctx.beginPath();
    this.ctx.arc(49.2, -4.6, 0.6, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.restore();

    // E. Aleta natatoria delantera principal (Hidroala en figura de 8 con torsión propulsiva)
    this.ctx.save();
    this.ctx.translate(16, 2);
    this.ctx.rotate(0.28 + flap * 0.44 + twistAngle * 0.35);

    const flipperGrad = this.ctx.createLinearGradient(0, 0, 48, 28);
    flipperGrad.addColorStop(0, '#92400e');
    flipperGrad.addColorStop(0.45, '#d97706');
    flipperGrad.addColorStop(0.85, '#f59e0b');
    flipperGrad.addColorStop(1, '#fef08a');
    this.ctx.fillStyle = flipperGrad;
    this.ctx.strokeStyle = '#451a03';
    this.ctx.lineWidth = 1.6;

    this.ctx.beginPath();
    this.ctx.moveTo(0, -4);
    // Borde de ataque con doble curvatura aerodinámica
    this.ctx.bezierCurveTo(18, -6, 42, 6, 60, 26);
    // Borde de fuga festoneado
    this.ctx.bezierCurveTo(48, 32, 28, 26, 10, 16);
    this.ctx.bezierCurveTo(4, 10, 0, 4, 0, -4);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();

    // Escamas oscuras y reflejos en la aleta
    this.ctx.fillStyle = '#451a03';
    this.ctx.beginPath();
    this.ctx.arc(20, 8, 2.2, 0, Math.PI * 2);
    this.ctx.arc(34, 15, 2.5, 0, Math.PI * 2);
    this.ctx.arc(46, 22, 1.8, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.restore();

    // F. Estela hidrodinámica de vórtices y burbujas liberadas en el agua
    this.ctx.fillStyle = 'rgba(224, 242, 254, 0.70)';
    const bubbleTime = fPhase * 2.5;
    for (let b = 1; b <= 5; b++) {
      const bx = -48 - b * 10 + Math.sin(bubbleTime + b) * 4;
      const by = 8 + Math.cos(bubbleTime + b * 1.4) * 6;
      this.ctx.beginPath();
      this.ctx.arc(bx, by, 1.3 + (b % 3) * 0.9, 0, Math.PI * 2);
      this.ctx.fill();
    }
  }

  // 5. DELFÍN MANCHADO (Stenella attenuata) — CINEMÁTICA DE MANADA, FLEXIÓN CAUDAL Y ESTELA KELVIN
  renderDolphin(d) {
    this.renderMarineAnimalUnified(d, () => {
      // 1. Delfín acompañante en profundidad (Manada en sincronía boids con retraso de fase)
      this.ctx.save();
      const podLag = Math.sin((d.progress || 0) * Math.PI) * 0.16;
      this.ctx.translate(-46, 20 - podLag * 18);
      this.ctx.rotate(d.angle * 0.90 + 0.04);
      this.ctx.scale(d.scale * 0.76 * (d.facing || 1), d.scale * 0.76);
      this.ctx.globalAlpha = 0.82;
      this.renderDolphinBody(d, true);
      this.ctx.restore();

      // 2. Delfín líder acrobático en primer plano con inclinación de banqueo
      this.ctx.save();
      this.ctx.rotate(d.angle);
      this.ctx.scale(d.scale * (d.facing || 1), d.scale);
      this.renderDolphinBody(d, false);
      this.ctx.restore();
    });
  }

  renderDolphinBody(d, isCompanion = false) {
    // Flexión biomecánica no lineal del pedúnculo caudal durante el salto acrobático
    const p = d.progress || 0.5;
    const caudalFlex = Math.sin(p * Math.PI * 4.2) * 0.24;
    const isExhaling = p > 0.35 && p < 0.65;

    // A. Cuerpo torpedo countershaded de tres tonos (Capa dorsal oscura, parche torácico grisáceo y vientre nacarado)
    const capeGrad = this.ctx.createLinearGradient(0, -28, 0, 24);
    capeGrad.addColorStop(0, isCompanion ? '#1e293b' : '#0f172a');     // Capa dorsal cetácea profunda
    capeGrad.addColorStop(0.38, isCompanion ? '#475569' : '#334155');   // Pizarra intermedio
    capeGrad.addColorStop(0.72, isCompanion ? '#94a3b8' : '#64748b');   // Flancos grisáceos
    capeGrad.addColorStop(0.92, isCompanion ? '#cbd5e1' : '#f1f5f9');   // Vientre perla
    capeGrad.addColorStop(1, '#ffffff');

    this.ctx.fillStyle = capeGrad;
    this.ctx.strokeStyle = isCompanion ? '#1e293b' : '#0f172a';
    this.ctx.lineWidth = 1.6;

    this.ctx.beginPath();
    this.ctx.moveTo(82, 1);
    // Rostro y melón redondeado
    this.ctx.bezierCurveTo(72, -3, 62, -15, 42, -17);
    // Lomo aerodinámico
    this.ctx.bezierCurveTo(18, -19, -16, -17, -46, -7);
    // Pedúnculo caudal articulado
    this.ctx.bezierCurveTo(-66, -1, -80, 2, -94, 4 + caudalFlex * 19);
    this.ctx.lineTo(-94, 10 + caudalFlex * 19);
    // Quilla ventral
    this.ctx.bezierCurveTo(-70, 13, -44, 18, -10, 20);
    this.ctx.bezierCurveTo(20, 22, 48, 18, 66, 9);
    this.ctx.lineTo(82, 1);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();

    // Moteado sutil en el flanco (característico de Stenella attenuata)
    if (!isCompanion) {
      this.ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      for (let s = -28; s <= 32; s += 12) {
        this.ctx.beginPath();
        this.ctx.arc(s, 2 + (s % 5) * 1.5, 1.2, 0, Math.PI * 2);
        this.ctx.fill();
      }
    }

    // B. Aleta dorsal falciforme con curvatura ganchuda hidrodinámica
    this.ctx.save();
    this.ctx.fillStyle = isCompanion ? '#334155' : '#1e293b';
    this.ctx.strokeStyle = '#0f172a';
    this.ctx.lineWidth = 1.2;

    this.ctx.beginPath();
    this.ctx.moveTo(-6, -18);
    this.ctx.bezierCurveTo(-3, -42, 12, -45, 20, -42);
    this.ctx.quadraticCurveTo(8, -32, 14, -17);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();
    this.ctx.restore();

    // C. Aleta pectoral con ángulo de ataque cambered
    this.ctx.save();
    this.ctx.fillStyle = isCompanion ? '#475569' : '#334155';
    this.ctx.strokeStyle = '#0f172a';
    this.ctx.lineWidth = 1.2;

    this.ctx.beginPath();
    this.ctx.moveTo(22, 9);
    this.ctx.bezierCurveTo(14, 28, 4, 44, -7, 48);
    this.ctx.bezierCurveTo(-1, 36, 8, 22, 14, 11);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();
    this.ctx.restore();

    // D. Aleta caudal bilobulada con empuje elástico y muesca central
    this.ctx.save();
    this.ctx.translate(-94, 7 + caudalFlex * 19);
    this.ctx.rotate(caudalFlex * 1.45);

    const flukeGrad = this.ctx.createLinearGradient(0, 0, -28, 0);
    flukeGrad.addColorStop(0, isCompanion ? '#334155' : '#1e293b');
    flukeGrad.addColorStop(1, isCompanion ? '#475569' : '#0f172a');
    this.ctx.fillStyle = flukeGrad;
    this.ctx.strokeStyle = '#0f172a';
    this.ctx.lineWidth = 1.3;

    this.ctx.beginPath();
    this.ctx.moveTo(0, 0);
    // Lóbulo superior
    this.ctx.bezierCurveTo(-8, -14, -22, -23, -30, -26);
    this.ctx.bezierCurveTo(-26, -14, -18, -5, -11, 0);
    // Muesca central en V
    // Lóbulo inferior
    this.ctx.bezierCurveTo(-18, 5, -26, 14, -30, 26);
    this.ctx.bezierCurveTo(-22, 23, -8, 14, 0, 0);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();
    this.ctx.restore();

    // E. Ojo inteligente, melón y línea de comisura bucal
    this.ctx.fillStyle = '#0f172a';
    this.ctx.beginPath();
    this.ctx.arc(48, -2, 2.9, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.fillStyle = '#ffffff';
    this.ctx.beginPath();
    this.ctx.arc(49, -2.8, 1.1, 0, Math.PI * 2);
    this.ctx.fill();

    // Línea de sonrisa de delfín
    this.ctx.strokeStyle = '#334155';
    this.ctx.lineWidth = 1.1;
    this.ctx.beginPath();
    this.ctx.moveTo(80, 2);
    this.ctx.quadraticCurveTo(62, 3, 52, 2);
    this.ctx.stroke();

    // F. Micro-vapor del espiráculo al romper la superficie
    if (isExhaling && !isCompanion) {
      this.ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      this.ctx.beginPath();
      this.ctx.ellipse(36, -20, 5, 2.5, -0.2, 0, Math.PI * 2);
      this.ctx.fill();
    }

    // G. Estela de agua y gotas de espuma al saltar (Estela Kelvin aerodinámica)
    this.ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    this.ctx.beginPath();
    this.ctx.ellipse(-88, 8 + caudalFlex * 15, 15, 5.5, 0.1, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.fillStyle = 'rgba(224, 242, 254, 0.90)';
    this.ctx.beginPath();
    this.ctx.arc(-98, 4 + caudalFlex * 15, 2.6, 0, Math.PI * 2);
    this.ctx.arc(-94, 15 + caudalFlex * 15, 2.2, 0, Math.PI * 2);
    this.ctx.arc(-82, 17 + caudalFlex * 15, 3.0, 0, Math.PI * 2);
    this.ctx.fill();
  }

  // =========================================================================
  // OLEAJE, PECES Y PARTÍCULAS
  // =========================================================================
  renderMultiLayerWaves() {
    const speed = this.levelConfig.waveSpeed || 1.0;
    const t = this.gameTime * speed;

    this.ctx.save();

    // 8 Capas Progresivas de Oleaje con Gradientes de Profundidad Oceánica
    const waveLayers = [
      // 1. Swell del Horizonte Lejano (Z ~ 0.42)
      { yRatio: 0.418, amp: 2.0, freq: 0.007, phase: t * 0.9, color: 'rgba(186, 230, 253, 0.35)', lw: 1.0, fill: 'rgba(14, 165, 233, 0.06)', bandH: 12 },
      // 2. Swell de Fondo Marino (Z ~ 0.45)
      { yRatio: 0.442, amp: 2.8, freq: 0.009, phase: t * 1.2 + 1.2, color: 'rgba(125, 211, 252, 0.40)', lw: 1.2, fill: 'rgba(2, 132, 199, 0.08)', bandH: 14 },
      // 3. Ondulación Media Lejana (Z ~ 0.48)
      { yRatio: 0.470, amp: 3.8, freq: 0.011, phase: t * 1.5 + 2.5, color: 'rgba(56, 189, 248, 0.45)', lw: 1.4, fill: 'rgba(2, 132, 199, 0.10)', bandH: 18 },
      // 4. Rompiente Media Principal (Z ~ 0.52)
      { yRatio: 0.500, amp: 5.0, freq: 0.013, phase: t * 1.9 + 3.8, color: 'rgba(255, 255, 255, 0.55)', lw: 1.6, fill: 'rgba(3, 105, 161, 0.12)', bandH: 22 },
      // 5. Swell Intermedio (Z ~ 0.56)
      { yRatio: 0.534, amp: 6.2, freq: 0.015, phase: t * 2.3 + 4.9, color: 'rgba(224, 242, 254, 0.60)', lw: 1.8, fill: 'rgba(7, 89, 133, 0.14)', bandH: 26 },
      // 6. Ola Cercana (Z ~ 0.60)
      { yRatio: 0.568, amp: 7.5, freq: 0.017, phase: t * 2.7 + 6.1, color: 'rgba(255, 255, 255, 0.65)', lw: 2.0, fill: 'rgba(12, 74, 110, 0.16)', bandH: 30 },
      // 7. Oleaje Frontal (Z ~ 0.65)
      { yRatio: 0.605, amp: 8.5, freq: 0.019, phase: t * 3.1 + 7.4, color: 'rgba(240, 249, 255, 0.70)', lw: 2.2, fill: 'rgba(12, 74, 110, 0.18)', bandH: 34 },
      // 8. Rompiente Espumosa de Primer Plano (Z ~ 0.70)
      { yRatio: 0.645, amp: 9.5, freq: 0.022, phase: t * 3.6 + 8.6, color: 'rgba(255, 255, 255, 0.75)', lw: 2.4, fill: 'rgba(8, 47, 73, 0.20)', bandH: 38 }
    ];

    waveLayers.forEach(w => {
      const baseY = this.height * w.yRatio;

      // 1. Masa de agua translúcida volumétrica bajo la cresta
      const bandGrad = this.ctx.createLinearGradient(0, baseY - w.amp, 0, baseY + w.bandH);
      bandGrad.addColorStop(0, 'rgba(14, 165, 233, 0.04)');
      bandGrad.addColorStop(0.3, w.fill);
      bandGrad.addColorStop(1, 'rgba(2, 44, 88, 0)');
      this.ctx.fillStyle = bandGrad;
      this.ctx.fillRect(0, baseY - w.amp, this.width, w.bandH + w.amp * 2);

      // 2. Cresta espumosa con armónicos ondulantes
      this.ctx.strokeStyle = w.color;
      this.ctx.lineWidth = w.lw;
      this.ctx.beginPath();
      for (let x = 0; x <= this.width; x += 14) {
        const y = baseY + Math.sin(x * w.freq + w.phase) * w.amp + Math.cos(x * (w.freq * 0.5) + w.phase * 0.7) * (w.amp * 0.35);
        if (x === 0) this.ctx.moveTo(x, y);
        else this.ctx.lineTo(x, y);
      }
      this.ctx.stroke();

      // 3. Puntos de espuma marina que derivan con la cresta
      if (w.yRatio >= 0.52) {
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
        const startX = Math.abs((w.phase * 35) % 180);
        for (let fx = startX; fx < this.width; fx += 160) {
          const fy = baseY + Math.sin(fx * w.freq + w.phase) * w.amp;
          this.ctx.beginPath();
          this.ctx.arc(fx, fy + 1.5, 1.6, 0, Math.PI * 2);
          this.ctx.fill();
        }
      }
    });

    this.ctx.restore();
  }

  renderFlyingFishes() {
    if (!this.flyingFishes || this.flyingFishes.length === 0) return;
    this.ctx.save();
    this.flyingFishes.forEach(f => {
      this.ctx.save();
      this.ctx.translate(f.x, f.y);
      if (f.alpha !== undefined) this.ctx.globalAlpha = Math.max(0, Math.min(1, f.alpha));
      this.ctx.scale(f.scale, f.scale);

      // Inclinación aerodinámica y banqueo angular según la fase de vuelo y efecto suelo
      const p = f.progress || 0;
      const glidePitch = (p - 0.5) * 0.48;
      const bankAngle = Math.sin(p * Math.PI) * 0.08;
      this.ctx.rotate(glidePitch + bankAngle);

      const distToWater = Math.abs(f.y - f.waterY);
      const isTaxiing = distToWater < 16 * f.scale;

      // 1. Estela hidrodinámica de taxi acuático en la superficie (Batido caudal a 60 Hz)
      if (isTaxiing) {
        const taxiPhase = (this.gameTime || 0) * 60;
        const taxiSway = Math.sin(taxiPhase) * 4.0;

        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        this.ctx.lineWidth = 1.4;
        this.ctx.beginPath();
        this.ctx.ellipse(-16 + taxiSway * 0.5, 6, 12, 2.8, 0, 0, Math.PI * 2);
        this.ctx.stroke();

        this.ctx.fillStyle = 'rgba(224, 242, 254, 0.90)';
        this.ctx.beginPath();
        this.ctx.arc(-22 + taxiSway, 5, 1.8, 0, Math.PI * 2);
        this.ctx.arc(-18 - taxiSway, 7, 1.4, 0, Math.PI * 2);
        this.ctx.arc(-14 + taxiSway * 0.8, 6, 1.6, 0, Math.PI * 2);
        this.ctx.fill();
      }

      // 2. Ala pectoral lejana (en perspectiva tridimensional con flutter elástico)
      const wingFlutter = Math.sin(f.finPhase) * 2.8;
      this.ctx.save();
      this.ctx.translate(-2, -4);
      this.ctx.rotate(-0.38 + wingFlutter * 0.06);

      const farWingGrad = this.ctx.createLinearGradient(0, 0, 22, -32);
      farWingGrad.addColorStop(0, 'rgba(37, 99, 235, 0.70)');
      farWingGrad.addColorStop(0.35, 'rgba(56, 189, 248, 0.65)');
      farWingGrad.addColorStop(0.75, 'rgba(192, 132, 252, 0.55)');
      farWingGrad.addColorStop(1, 'rgba(255, 255, 255, 0.90)');
      this.ctx.fillStyle = farWingGrad;

      this.ctx.beginPath();
      this.ctx.moveTo(0, 0);
      this.ctx.quadraticCurveTo(12, -22, 26, -32);
      this.ctx.quadraticCurveTo(10, -26, -8, -10);
      this.ctx.closePath();
      this.ctx.fill();
      this.ctx.restore();

      // 3. Aletas pélvicas secundarias ventrales (estabilizadores tipo cuatro alas - Cheilopogon)
      this.ctx.save();
      this.ctx.translate(-8, 3);
      this.ctx.rotate(0.18 + wingFlutter * 0.04);
      this.ctx.fillStyle = 'rgba(56, 189, 248, 0.75)';
      this.ctx.beginPath();
      this.ctx.moveTo(0, 0);
      this.ctx.lineTo(8, 8);
      this.ctx.lineTo(4, 9);
      this.ctx.lineTo(-4, 2);
      this.ctx.closePath();
      this.ctx.fill();
      this.ctx.restore();

      // 4. Cola bifurcada hipocerca (Lóbulo inferior hipertrofiado para propulsión en superficie)
      const tailBeat = isTaxiing ? Math.sin((this.gameTime || 0) * 55) * 3.5 : 0;
      this.ctx.save();
      this.ctx.translate(-14, 0);
      this.ctx.rotate(tailBeat * 0.08);

      this.ctx.fillStyle = '#1e3a8a';
      this.ctx.strokeStyle = '#0f172a';
      this.ctx.lineWidth = 1.0;
      this.ctx.beginPath();
      this.ctx.moveTo(0, 0);
      this.ctx.lineTo(-10, -7);
      this.ctx.lineTo(-7, 0);
      this.ctx.lineTo(-15, 11); // Lóbulo inferior hipocerco alargado
      this.ctx.lineTo(-6, 3);
      this.ctx.closePath();
      this.ctx.fill();
      this.ctx.stroke();
      this.ctx.restore();

      // 5. Cuerpo fusiforme torpedo countershaded (Azul cobalto dorsal y plata ventral especular)
      const bodyGrad = this.ctx.createLinearGradient(0, -7, 0, 6);
      bodyGrad.addColorStop(0, '#172554');       // Azul abisal superior
      bodyGrad.addColorStop(0.35, '#2563eb');     // Azul zafiro
      bodyGrad.addColorStop(0.70, '#93c5fd');     // Reflejo celeste
      bodyGrad.addColorStop(0.90, '#ffffff');     // Vientre plateado nacarado
      bodyGrad.addColorStop(1, '#e2e8f0');
      this.ctx.fillStyle = bodyGrad;
      this.ctx.strokeStyle = '#0f172a';
      this.ctx.lineWidth = 1.1;

      this.ctx.beginPath();
      this.ctx.moveTo(20, 0);
      this.ctx.bezierCurveTo(14, -6, -4, -7, -16, -2);
      this.ctx.lineTo(-16, 2);
      this.ctx.bezierCurveTo(-4, 6, 14, 5, 20, 0);
      this.ctx.closePath();
      this.ctx.fill();
      this.ctx.stroke();

      // Línea lateral iridiscente turquesa (Iridophores de alta refracción)
      this.ctx.strokeStyle = 'rgba(56, 189, 248, 0.95)';
      this.ctx.lineWidth = 1.0;
      this.ctx.beginPath();
      this.ctx.moveTo(16, 0);
      this.ctx.quadraticCurveTo(0, 0.6, -14, 0);
      this.ctx.stroke();

      // 6. Ala pectoral delantera principal (Planeador delta translúcido iridiscente con radios)
      this.ctx.save();
      this.ctx.translate(2, 0);
      this.ctx.rotate(0.22 + wingFlutter * 0.08);

      const wingGrad = this.ctx.createLinearGradient(0, 0, 32, 42);
      wingGrad.addColorStop(0, 'rgba(29, 78, 216, 0.90)');      // Raíz azul real
      wingGrad.addColorStop(0.25, 'rgba(56, 189, 248, 0.85)');   // Turquesa eléctrico
      wingGrad.addColorStop(0.55, 'rgba(192, 132, 252, 0.75)');  // Refracción violeta iridiscente
      wingGrad.addColorStop(0.85, 'rgba(224, 242, 254, 0.80)');  // Nácar
      wingGrad.addColorStop(1, 'rgba(255, 255, 255, 0.98)');     // Borde cristalino
      this.ctx.fillStyle = wingGrad;
      this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      this.ctx.lineWidth = 1.2;

      this.ctx.beginPath();
      this.ctx.moveTo(0, 0);
      // Borde de ataque con catenaria delta aerodinámica
      this.ctx.bezierCurveTo(16, 22, 28, 38, 34, 46);
      // Borde de fuga cóncavo
      this.ctx.bezierCurveTo(18, 38, 4, 26, -10, 10);
      this.ctx.closePath();
      this.ctx.fill();
      this.ctx.stroke();

      // Radios alares estructurales delicados
      this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      this.ctx.lineWidth = 0.8;
      for (let r = 1; r <= 4; r++) {
        this.ctx.beginPath();
        this.ctx.moveTo(0, 0);
        this.ctx.lineTo(8 + r * 6, 18 + r * 7);
        this.ctx.stroke();
      }
      this.ctx.restore();

      // 7. Ojo esférico cristalino con pupila negra dilatada y reflejo estelar
      this.ctx.fillStyle = '#fde047';
      this.ctx.beginPath();
      this.ctx.arc(14, -1.2, 2.0, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.fillStyle = '#0f172a';
      this.ctx.beginPath();
      this.ctx.arc(14.3, -1.2, 1.1, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.fillStyle = '#ffffff';
      this.ctx.beginPath();
      this.ctx.arc(14.8, -1.6, 0.6, 0, Math.PI * 2);
      this.ctx.fill();

      this.ctx.restore();
    });
    this.ctx.restore();
  }

  renderLensSplashes() {
    if (!this.lensSplashes || this.lensSplashes.length === 0) return;
    this.ctx.save();
    this.lensSplashes.forEach(d => {
      this.ctx.beginPath();
      this.ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
      this.ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.55, d.life * 0.3)})`;
      this.ctx.fill();
      this.ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(0.85, d.life * 0.45)})`;
      this.ctx.lineWidth = 1.5;
      this.ctx.stroke();

      this.ctx.beginPath();
      this.ctx.arc(d.x - d.size * 0.3, d.y - d.size * 0.3, d.size * 0.25, 0, Math.PI * 2);
      this.ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.9, d.life * 0.5)})`;
      this.ctx.fill();
    });
    this.ctx.restore();
  }

  // RETÍCULA FOTOGRÁFICA DINÁMICA (SNAP VIEWFINDER)
  renderSnapshotReticle() {
    if (!this.activeReticle) return;
    const { x, y, color, haloColor, badgeText, life, maxLife, scale } = this.activeReticle;
    const alpha = Math.max(0, Math.min(1, life / (maxLife || 0.45)));
    const r = 85 * (scale || 1.0);

    this.ctx.save();
    this.ctx.translate(x, y);
    this.ctx.globalAlpha = alpha;

    // Halo exterior de enfoque
    this.ctx.fillStyle = haloColor || 'rgba(245, 158, 11, 0.35)';
    this.ctx.beginPath();
    this.ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2);
    this.ctx.fill();

    // Anillo de lente
    this.ctx.strokeStyle = color || '#f59e0b';
    this.ctx.lineWidth = 2.5;
    this.ctx.beginPath();
    this.ctx.arc(0, 0, r, 0, Math.PI * 2);
    this.ctx.stroke();

    // 4 Soportes DSLR de encuadre
    this.ctx.lineWidth = 4.5;
    const corner = 24;

    this.ctx.beginPath();
    this.ctx.moveTo(-r, -r + corner);
    this.ctx.lineTo(-r, -r);
    this.ctx.lineTo(-r + corner, -r);
    this.ctx.stroke();

    this.ctx.beginPath();
    this.ctx.moveTo(r - corner, -r);
    this.ctx.lineTo(r, -r);
    this.ctx.lineTo(r, -r + corner);
    this.ctx.stroke();

    this.ctx.beginPath();
    this.ctx.moveTo(-r, r - corner);
    this.ctx.lineTo(-r, r);
    this.ctx.lineTo(-r + corner, r);
    this.ctx.stroke();

    this.ctx.beginPath();
    this.ctx.moveTo(r - corner, r);
    this.ctx.lineTo(r, r);
    this.ctx.lineTo(r, r - corner);
    this.ctx.stroke();

    // Cruz central
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.moveTo(-14, 0);
    this.ctx.lineTo(14, 0);
    this.ctx.moveTo(0, -14);
    this.ctx.lineTo(0, 14);
    this.ctx.stroke();

    this.ctx.fillStyle = color || '#f59e0b';
    this.ctx.beginPath();
    this.ctx.arc(0, 0, 3, 0, Math.PI * 2);
    this.ctx.fill();

    // Cartel flotante de neuro-feedback
    if (badgeText) {
      this.ctx.font = '800 14px "Fredoka", sans-serif';
      this.ctx.textAlign = 'center';
      this.ctx.fillStyle = '#ffffff';
      this.ctx.strokeStyle = color || '#0f172a';
      this.ctx.lineWidth = 4;
      this.ctx.strokeText(badgeText, 0, r + 26);
      this.ctx.fillText(badgeText, 0, r + 26);
    }

    this.ctx.restore();
  }

  // OBTURADOR MECÁNICO DE IRIS DE 6 ASPAS
  renderIrisShutter() {
    const p = this.irisElapsed / this.irisTime;
    let aperture = p < 0.45 ? (1.0 - (p / 0.45)) : ((p - 0.45) / 0.55);

    const cx = this.width * 0.5;
    const cy = this.height * 0.48;
    const maxR = Math.hypot(this.width, this.height) * 0.65;
    const holeR = Math.max(15, maxR * aperture);

    this.ctx.save();
    this.ctx.fillStyle = '#0f172a';
    this.ctx.beginPath();
    this.ctx.rect(0, 0, this.width, this.height);
    this.ctx.arc(cx, cy, holeR, 0, Math.PI * 2, true);
    this.ctx.fill();

    this.ctx.strokeStyle = '#334155';
    this.ctx.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI / 3) + p * 1.5;
      this.ctx.beginPath();
      this.ctx.moveTo(cx + Math.cos(a) * holeR, cy + Math.sin(a) * holeR);
      this.ctx.lineTo(cx + Math.cos(a + 0.6) * (holeR + 180), cy + Math.sin(a + 0.6) * (holeR + 180));
      this.ctx.stroke();
    }
    this.ctx.restore();
  }

  renderParticles() {
    this.ctx.save();
    this.particles.forEach(p => {
      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      this.ctx.fillStyle = p.color;
      this.ctx.globalAlpha = Math.max(0, p.alpha);
      this.ctx.fill();
    });

    this.ripples.forEach(r => {
      this.ctx.beginPath();
      this.ctx.ellipse(r.x, r.y, r.r, r.r * 0.35, 0, 0, Math.PI * 2);
      this.ctx.strokeStyle = `rgba(255, 255, 255, ${r.alpha})`;
      this.ctx.lineWidth = 2;
      this.ctx.stroke();
    });
    this.ctx.restore();
  }

  renderPopups() {
    this.ctx.save();
    this.ctx.font = '800 20px "Fredoka", sans-serif';
    this.ctx.textAlign = 'center';

    this.popups.forEach(pop => {
      this.ctx.fillStyle = pop.color;
      this.ctx.strokeStyle = '#ffffff';
      this.ctx.lineWidth = 4.5;
      this.ctx.strokeText(pop.text, pop.x, pop.y);
      this.ctx.fillText(pop.text, pop.x, pop.y);
    });
    this.ctx.restore();
  }

  renderConfetti() {
    this.ctx.save();
    this.confetti.forEach(c => {
      this.ctx.save();
      this.ctx.translate(c.x, c.y);
      this.ctx.rotate(c.angle);
      this.ctx.fillStyle = c.color;
      this.ctx.fillRect(-c.size * 0.5, -c.size * 0.5, c.size, c.size * 1.5);
      this.ctx.restore();
    });
    this.ctx.restore();
  }
}

// Puente de compatibilidad explícito para exposición en entornos clásicos, módulos ES y Node.js
if (typeof globalThis !== 'undefined') {
  globalThis.WhaleCanvasEngine = WhaleCanvasEngine;
  globalThis.WHALE_LEVELS = WHALE_LEVELS;
  if (!globalThis.GameModule) globalThis.GameModule = BaseGameModule;
  if (!globalThis.SystemClock) globalThis.SystemClock = DefaultClock;
  if (!globalThis.SystemRNG) globalThis.SystemRNG = DefaultRNG;
  if (!globalThis.SystemScheduler) globalThis.SystemScheduler = DefaultScheduler;
}
if (typeof window !== 'undefined') {
  window.WhaleCanvasEngine = WhaleCanvasEngine;
  window.WHALE_LEVELS = WHALE_LEVELS;
  if (!window.GameModule) window.GameModule = BaseGameModule;
  if (!window.SystemClock) window.SystemClock = DefaultClock;
  if (!window.SystemRNG) window.SystemRNG = DefaultRNG;
  if (!window.SystemScheduler) window.SystemScheduler = DefaultScheduler;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    WhaleCanvasEngine,
    WHALE_LEVELS,
    GameModule: (typeof globalThis !== 'undefined' && globalThis.GameModule) || BaseGameModule,
    SystemClock: (typeof globalThis !== 'undefined' && globalThis.SystemClock) || DefaultClock,
    SystemRNG: (typeof globalThis !== 'undefined' && globalThis.SystemRNG) || DefaultRNG,
    SystemScheduler: (typeof globalThis !== 'undefined' && globalThis.SystemScheduler) || DefaultScheduler
  };
}
