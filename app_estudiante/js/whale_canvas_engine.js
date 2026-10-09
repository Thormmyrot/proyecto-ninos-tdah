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

const WHALE_LEVELS = [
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
          // Salto pesado amplio a ras de agua (no alto como delfín)
          const jumpH = this.height * 0.18 * w.z;
          w.y = w.waterY - Math.sin(p * Math.PI) * jumpH;
          w.visualOffsetY = w.swimBob * 0.35;
          w.angle = -0.42 + p * 0.84;
          w.bodyRoll = Math.sin(w.visualPhase) * 0.025 + (p - 0.5) * 0.05;
          if (p > 0.35 && !w.spoutDone) {
            w.spoutDone = true;
            this.createWaterSpout(w.x + w.facing * 30 * w.z, w.y - 30 * w.z, w.z);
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
    const flockSize = Math.max(1, Math.min(5, this.levelConfig.birdFlockSize || 3));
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
      rayGrad.addColorStop(0, 'rgba(254, 240, 138, 0.08)');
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
    if (!this.actorCanvas) {
      if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
        this.actorCanvas = document.createElement('canvas');
        this.actorCanvas.width = 900;
        this.actorCanvas.height = 700;
        this.actorCtx = this.actorCanvas.getContext('2d');
      } else if (typeof OffscreenCanvas !== 'undefined') {
        this.actorCanvas = new OffscreenCanvas(900, 700);
        this.actorCtx = this.actorCanvas.getContext('2d');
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
    // ÚNICAMENTE sobre los píxeles del cuerpo sumergidos por debajo de waterY
    const waterY = actor.waterY !== undefined ? actor.waterY : actor.y;
    const localWaterY = 350 + (waterY - actor.y);
    if (localWaterY < 700) {
      this.ctx.save();
      this.ctx.globalCompositeOperation = 'source-atop';
      const depthGrad = this.ctx.createLinearGradient(0, localWaterY, 0, 700);
      depthGrad.addColorStop(0, 'rgba(8, 145, 178, 0.40)');     // Película turquesa superficial
      depthGrad.addColorStop(0.20, 'rgba(2, 132, 199, 0.68)');  // Capa fótica atenuada
      depthGrad.addColorStop(0.55, 'rgba(3, 105, 161, 0.88)');  // Azul cobalto de profundidad
      depthGrad.addColorStop(1.0, 'rgba(2, 28, 60, 0.97)');     // Azul marino abisal
      this.ctx.fillStyle = depthGrad;
      this.ctx.fillRect(0, Math.max(0, localWaterY), 900, 700 - Math.max(0, localWaterY));
      this.ctx.restore();
    }

    // Restaurar contexto del canvas principal y estampar
    this.ctx = origCtx;
    if (this.actorCanvas && this.actorCanvas !== this.canvas) {
      this.ctx.drawImage(this.actorCanvas, actor.x - 450, actor.y - 350);
    }
  }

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
  }

  // Ballena infantil de volumen claro, dibujada como un rig compacto en vez de
  // una imagen rígida. El diseño toma la referencia azul del laboratorio:
  // vientre luminoso, ojo amable, pliegues gulares y cola amplia.
  renderWhaleHero(w) {
    const phase = w.visualPhase || 0;
    const breath = 1 + Math.sin(phase * 0.48) * 0.025;
    const tailKick = w.tailKick ?? Math.sin(phase * 1.45) * 0.18;
    const finWave = w.finWave || Math.sin(phase * 1.12 + 0.8) * 0.16;
    const breachLift = w.behavior === 'breach' ? Math.sin(clamp01(w.progress) * Math.PI) : 0;
    const flukeLift = w.behavior === 'fluke_dive' ? Math.sin(clamp01(w.progress) * Math.PI) : 0;
    const slap = w.behavior === 'pectoral_slap' ? Math.sin(phase * 2.1) * 0.32 : 0;
    const rearFlex = w.bodyFlex || tailKick * 38;

    this.ctx.save();
    this.ctx.scale(breath, 1 - Math.abs(tailKick) * 0.045);

    // Cola: se ancla primero para que el pedúnculo y el cuerpo la integren.
    this.ctx.save();
    this.ctx.translate(-132, 2 - flukeLift * 26 + rearFlex * 0.82);
    this.ctx.rotate(tailKick * 0.50 + flukeLift * 0.16);
    // Plano caudal único en tres cuartos: dos lóbulos con suficiente masa
    // sobreviven la lectura móvil; la V sigue siendo parte del borde exterior.
    this.ctx.scale(1, 0.68 + Math.abs(tailKick) * 0.035);
    const tailGrad = this.ctx.createLinearGradient(-144, -58, 16, 58);
    tailGrad.addColorStop(0, '#1a5fb4');
    tailGrad.addColorStop(0.52, '#278dcc');
    tailGrad.addColorStop(1, '#0b4d91');
    this.ctx.fillStyle = tailGrad;
    this.ctx.strokeStyle = '#083e7a';
    this.ctx.lineWidth = 3;
    this.ctx.beginPath();
    this.ctx.moveTo(16, -9);
    // Lóbulo lejano: queda parcialmente detrás y más corto.
    this.ctx.bezierCurveTo(-16, -19, -49, -43, -84, -47);
    this.ctx.bezierCurveTo(-118, -51, -151, -40, -166, -23);
    // V exterior real: vuelve hacia el cuerpo antes de abrir el lóbulo cercano.
    this.ctx.bezierCurveTo(-155, -10, -140, -3, -116, 0);
    this.ctx.bezierCurveTo(-139, 9, -158, 25, -160, 42);
    // Lóbulo cercano: más lleno, bajo y redondeado que el lejano ocluido.
    this.ctx.bezierCurveTo(-126, 49, -88, 38, -52, 20);
    this.ctx.bezierCurveTo(-25, 10, -5, 5, 16, 9);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();
    this.ctx.strokeStyle = 'rgba(213, 239, 255, 0.7)';
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.moveTo(5, -3);
    this.ctx.bezierCurveTo(-33, -17, -75, -37, -117, -31);
    // Esta línea nace en la V y aclara la superposición sin crear dos pétalos.
    this.ctx.moveTo(-119, 0);
    this.ctx.quadraticCurveTo(-78, 2, -35, 8);
    this.ctx.stroke();
    this.ctx.restore();

    // Aleta trasera, con un desfase pequeño respecto a la cola.
    this.ctx.save();
    this.ctx.translate(-28, 18 + rearFlex * 0.56);
    this.ctx.rotate(-0.28 + finWave * 0.42 + rearFlex * 0.012);
    this.ctx.fillStyle = '#176eb3';
    this.ctx.strokeStyle = '#083e7a';
    this.ctx.lineWidth = 2.5;
    this.ctx.beginPath();
    this.ctx.moveTo(4, -4);
    this.ctx.bezierCurveTo(-18, 23, -46, 65, -66, 91);
    this.ctx.bezierCurveTo(-46, 86, -18, 44, 12, 8);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();
    this.ctx.restore();

    // Cuerpo dorsal: forma suave y azul saturado, legible sobre el océano.
    const bodyGrad = this.ctx.createLinearGradient(-132, -58, 132, 62);
    bodyGrad.addColorStop(0, '#1463aa');
    bodyGrad.addColorStop(0.30, '#237fc2');
    bodyGrad.addColorStop(0.68, '#46acd8');
    bodyGrad.addColorStop(1, '#1e76ba');
    this.ctx.fillStyle = bodyGrad;
    this.ctx.strokeStyle = '#073f7f';
    this.ctx.lineWidth = 3.5;
    this.ctx.beginPath();
    // Cráneo dominante y torso posterior en huso corto: distribución de masa
    // propia de una jorobada cartoon, no de un pez torpedo.
    this.ctx.moveTo(176, -45);
    this.ctx.bezierCurveTo(165, -73, 128, -87, 66, -85);
    this.ctx.bezierCurveTo(3, -80, -56, -51 + rearFlex * 0.24, -107, -24 + rearFlex);
    this.ctx.bezierCurveTo(-132, -12 + rearFlex * 1.16, -143, -2 + rearFlex * 1.18, -132, 8 + rearFlex);
    this.ctx.bezierCurveTo(-99, 43 + rearFlex * 0.72, -40, 66 + rearFlex * 0.22, 28, 66);
    this.ctx.bezierCurveTo(91, 65, 141, 55, 171, 49);
    // Frente redondeada: un arco continuo sustituye el morro en punta.
    this.ctx.bezierCurveTo(204, 39, 207, -17, 176, -45);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();

    // Volumen dorsal y manchas amigables inspiradas en la referencia.
    const sheen = this.ctx.createLinearGradient(-88, -42, 91, 19);
    sheen.addColorStop(0, 'rgba(156, 227, 250, 0.12)');
    sheen.addColorStop(0.55, 'rgba(213, 246, 255, 0.52)');
    sheen.addColorStop(1, 'rgba(213, 246, 255, 0)');
    this.ctx.fillStyle = sheen;
    this.ctx.beginPath();
    this.ctx.ellipse(56, -43, 112, 28, -0.12, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.fillStyle = 'rgba(16, 84, 158, 0.46)';
    [[0, -48, 5], [30, -56, 3], [61, -49, 5], [94, -39, 3], [122, -30, 4], [148, -22, 3]].forEach(([x, y, r]) => {
      this.ctx.beginPath();
      this.ctx.ellipse(x, y, r, r * 0.55, -0.2, 0, Math.PI * 2);
      this.ctx.fill();
    });

    // Vientre claro y sus pliegues: refuerzan la silueta de jorobada.
    const bellyGrad = this.ctx.createLinearGradient(18, 2, 16, 55);
    bellyGrad.addColorStop(0, '#f6fdff');
    bellyGrad.addColorStop(0.62, '#c9e8fb');
    bellyGrad.addColorStop(1, '#8cc5e7');
    this.ctx.fillStyle = bellyGrad;
    this.ctx.beginPath();
    this.ctx.moveTo(183, 23);
    this.ctx.bezierCurveTo(138, 53, 79, 67, 15, 63);
    this.ctx.bezierCurveTo(-35, 57 + rearFlex * 0.3, -78, 34 + rearFlex * 0.78, -103, 12 + rearFlex);
    this.ctx.bezierCurveTo(-58, 26 + rearFlex * 0.38, -3, 34, 54, 30);
    this.ctx.bezierCurveTo(111, 28, 159, 17, 183, 23);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.strokeStyle = 'rgba(47, 116, 164, 0.48)';
    this.ctx.lineWidth = 1.35;
    for (let g = 0; g < 10; g++) {
      const x = 154 - g * 21;
      this.ctx.beginPath();
      this.ctx.moveTo(x, 19 + g * 0.8);
      this.ctx.bezierCurveTo(x - 30, 42, x - 59, 49, x - 83, 32);
      this.ctx.stroke();
    }

    // Aleta delantera: raíz de hombro amplia, borde blando y punta redondeada.
    this.ctx.save();
    this.ctx.translate(74, 19 - breachLift * 6);
    this.ctx.rotate(0.37 + finWave * 0.52 + slap);
    const finGrad = this.ctx.createLinearGradient(-4, 0, -68, 94);
    finGrad.addColorStop(0, '#2a8fc9');
    finGrad.addColorStop(0.52, '#5fb9df');
    finGrad.addColorStop(1, '#d7f2ff');
    this.ctx.fillStyle = finGrad;
    this.ctx.strokeStyle = '#0b528f';
    this.ctx.lineWidth = 2.8;
    this.ctx.beginPath();
    this.ctx.moveTo(16, -8);
    this.ctx.bezierCurveTo(0, 20, -25, 58, -52, 88);
    this.ctx.bezierCurveTo(-67, 105, -83, 106, -88, 94);
    this.ctx.bezierCurveTo(-94, 80, -73, 53, -48, 27);
    this.ctx.bezierCurveTo(-27, 5, -5, -7, 12, -11);
    this.ctx.bezierCurveTo(15, -11, 17, -10, 16, -8);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();
    this.ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let bump = 1; bump <= 5; bump++) {
      this.ctx.beginPath();
      this.ctx.arc(-bump * 12, bump * 18, 2.3, 0, Math.PI * 2);
      this.ctx.fill();
    }
    this.ctx.restore();

    // Cara: ojo cálido, sonrisa ligera y respiraderos sin estética clínica.
    this.ctx.fillStyle = '#0a4b89';
    this.ctx.beginPath();
    this.ctx.moveTo(-13, -61);
    this.ctx.bezierCurveTo(-14, -66, -18, -69, -22, -66);
    this.ctx.bezierCurveTo(-20, -62, -18, -58, -16, -54);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.fillStyle = '#083d72';
    this.ctx.beginPath();
    this.ctx.ellipse(143, -20, 9.5, 7.4, 0.08, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.fillStyle = '#ffffff';
    this.ctx.beginPath();
    this.ctx.arc(145.8, -22.5, 2.5, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.strokeStyle = 'rgba(6, 55, 104, 0.72)';
    this.ctx.lineWidth = 2.1;
    this.ctx.beginPath();
    this.ctx.quadraticCurveTo(160, 17, 177, 10);
    this.ctx.stroke();
    this.ctx.fillStyle = '#073a6d';
    this.ctx.beginPath();
    this.ctx.ellipse(38, -64, 4.5, 2, -0.25, 0, Math.PI * 2);
    this.ctx.ellipse(47, -63, 4.5, 2, -0.25, 0, Math.PI * 2);
    this.ctx.fill();

    // Arco de agua sólo en el salto: comunica peso y entrada, no añade actores.
    if (w.behavior === 'breach' && breachLift > 0.08) {
      this.ctx.save();
      this.ctx.globalAlpha *= 0.34 + breachLift * 0.28;
      this.ctx.strokeStyle = '#e4f8ff';
      this.ctx.lineWidth = 3.2;
      this.ctx.beginPath();
      this.ctx.arc(-8, 72, 46 + breachLift * 18, Math.PI * 0.08, Math.PI * 0.92);
      this.ctx.stroke();
      this.ctx.restore();
    }
    this.ctx.restore();
  }

  // Renderers anteriores conservados temporalmente como rollback hasta el gate
  // visual humano. No se invocan ni cargan assets en runtime: renderWhaleHero
  // es la unica ruta productiva de la ballena.
  renderWhaleRigBack(w) {
    const phase = w.visualPhase || 0;
    const swim = Math.sin(phase);
    const tailSwing = swim * 0.16 + (w.behavior === 'fluke_dive' ? Math.sin(phase * 0.7) * 0.22 : 0);
    const depthGlow = 0.10 + (w.z || 0.8) * 0.08;

    this.ctx.save();
    this.ctx.translate(-168, 4 + swim * 2.5);
    this.ctx.rotate(tailSwing);
    this.ctx.globalAlpha *= 0.72;
    this.ctx.fillStyle = `rgba(3, 15, 38, ${0.72 + depthGlow})`;
    this.ctx.beginPath();
    this.ctx.moveTo(8, 0);
    this.ctx.bezierCurveTo(-28, -24, -58, -42, -86, -34);
    this.ctx.bezierCurveTo(-62, -12, -34, -4, -8, 0);
    this.ctx.bezierCurveTo(-34, 5, -62, 14, -86, 36);
    this.ctx.bezierCurveTo(-54, 43, -25, 25, 8, 0);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.restore();
  }

  renderWhaleRigFront(w) {
    const phase = w.visualPhase || 0;
    const finWave = Math.sin(phase * 1.17 + 0.8);
    const breachLift = w.behavior === 'breach' ? Math.sin(clamp01(w.progress) * Math.PI) : 0;
    const impact = w.impactPulse || 0;

    this.ctx.save();
    this.ctx.translate(18, 18 - breachLift * 5);
    this.ctx.rotate(0.34 + finWave * 0.16 + impact * 0.08);
    this.ctx.globalAlpha *= 0.82;
    this.ctx.fillStyle = '#dbeafe';
    this.ctx.beginPath();
    this.ctx.moveTo(0, 0);
    this.ctx.bezierCurveTo(-12, 28, -34, 70, -56, 98);
    this.ctx.bezierCurveTo(-40, 89, -17, 53, 8, 12);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.strokeStyle = 'rgba(15, 23, 42, 0.58)';
    this.ctx.lineWidth = 1.8;
    this.ctx.stroke();
    this.ctx.restore();

    if (w.behavior === 'breach' && (w.progress > 0.18 && w.progress < 0.96)) {
      this.ctx.save();
      this.ctx.globalAlpha *= 0.35 + breachLift * 0.25;
      this.ctx.strokeStyle = 'rgba(224, 242, 254, 0.9)';
      this.ctx.lineWidth = 2.4;
      this.ctx.beginPath();
      this.ctx.arc(0, 72, 42 + breachLift * 12, Math.PI * 0.08, Math.PI * 0.92);
      this.ctx.stroke();
      this.ctx.restore();
    }
  }

  renderWhaleBody(w) {
    const p = w.progress;

    // --- A. ALETA PECTORAL TRASERA ("MEGAPTERA") ---
    this.ctx.save();
    this.ctx.translate(-16, 12);
    this.ctx.rotate(-0.25 + Math.sin(p * Math.PI * 2) * 0.12);
    const backFinGrad = this.ctx.createLinearGradient(0, 0, -45, 95);
    backFinGrad.addColorStop(0, '#0f172a');
    backFinGrad.addColorStop(0.5, '#1e293b');
    backFinGrad.addColorStop(1, '#e2e8f0');
    this.ctx.fillStyle = backFinGrad;
    this.ctx.beginPath();
    this.ctx.moveTo(0, 0);
    this.ctx.bezierCurveTo(-22, 32, -54, 74, -80, 106);
    this.ctx.bezierCurveTo(-72, 88, -48, 52, -26, 20);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.restore();

    // --- B. CUERPO DORSAL DE LA BALLENA JOROBADA ---
    const dorsalGrad = this.ctx.createLinearGradient(-160, -50, 130, 50);
    dorsalGrad.addColorStop(0, '#020617');
    dorsalGrad.addColorStop(0.25, '#0f172a');
    dorsalGrad.addColorStop(0.65, '#1e293b');
    dorsalGrad.addColorStop(1, '#1e3a8a');
    this.ctx.fillStyle = dorsalGrad;

    this.ctx.beginPath();
    this.ctx.moveTo(148, -6);
    this.ctx.bezierCurveTo(122, -36, 78, -44, 38, -46);
    this.ctx.bezierCurveTo(12, -47, -15, -48, -42, -42);
    this.ctx.bezierCurveTo(-68, -38, -88, -29, -118, -16);
    this.ctx.bezierCurveTo(-144, -8, -158, -4, -172, -2);
    this.ctx.lineTo(-172, 6);
    this.ctx.bezierCurveTo(-152, 16, -118, 27, -78, 36);
    this.ctx.bezierCurveTo(-22, 50, 46, 48, 114, 22);
    this.ctx.bezierCurveTo(138, 12, 154, 3, 148, -6);
    this.ctx.closePath();
    this.ctx.fill();

    // Brillo húmedo dorsal
    this.ctx.save();
    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    this.ctx.lineWidth = 3.2;
    this.ctx.beginPath();
    this.ctx.moveTo(112, -32);
    this.ctx.bezierCurveTo(62, -42, -8, -44, -72, -34);
    this.ctx.stroke();
    this.ctx.restore();

    // --- C. VIENTRE PERLADO CON PLIEGUES GULARES ---
    const bellyGrad = this.ctx.createLinearGradient(0, 0, 0, 48);
    bellyGrad.addColorStop(0, '#f8fafc');
    bellyGrad.addColorStop(0.5, '#e2e8f0');
    bellyGrad.addColorStop(1, '#94a3b8');

    this.ctx.save();
    this.ctx.fillStyle = bellyGrad;
    this.ctx.beginPath();
    this.ctx.moveTo(132, 8);
    this.ctx.bezierCurveTo(92, 28, 42, 45, -28, 38);
    this.ctx.bezierCurveTo(-66, 32, -92, 22, -106, 12);
    this.ctx.bezierCurveTo(-72, 17, -22, 23, 42, 19);
    this.ctx.bezierCurveTo(82, 15, 118, 10, 132, 8);
    this.ctx.closePath();
    this.ctx.fill();

    // 14 Pliegues gulares
    this.ctx.strokeStyle = 'rgba(30, 41, 59, 0.45)';
    this.ctx.lineWidth = 1.3;
    for (let g = 0; g < 14; g++) {
      const yOff = 10 + g * 2.3;
      this.ctx.beginPath();
      this.ctx.moveTo(126 - g * 4.2, yOff);
      this.ctx.bezierCurveTo(72 - g * 3.2, yOff + 12, 12 - g * 4, yOff + 14, -62 - g * 2, yOff + 4);
      this.ctx.stroke();
    }
    this.ctx.restore();

    // --- D. ALETA DORSAL FALCIFORME GANCHUDA ---
    this.ctx.fillStyle = '#0f172a';
    this.ctx.beginPath();
    this.ctx.moveTo(-62, -39);
    this.ctx.bezierCurveTo(-70, -56, -80, -60, -86, -58);
    this.ctx.quadraticCurveTo(-78, -48, -74, -36);
    this.ctx.closePath();
    this.ctx.fill();

    // --- E. ALETA CAUDAL BILOBULADA CON MUESCA EN V ---
    this.ctx.save();
    this.ctx.translate(-172, 2);
    const flukeWag = Math.sin(p * Math.PI * 3.2) * 0.14;
    this.ctx.rotate(flukeWag);

    const flukeGrad = this.ctx.createLinearGradient(0, -52, -42, 52);
    flukeGrad.addColorStop(0, '#020617');
    flukeGrad.addColorStop(0.5, '#1e293b');
    flukeGrad.addColorStop(1, '#0f172a');
    this.ctx.fillStyle = flukeGrad;

    this.ctx.beginPath();
    this.ctx.moveTo(0, 0);
    this.ctx.bezierCurveTo(-16, -26, -32, -52, -56, -58);
    this.ctx.bezierCurveTo(-48, -36, -36, -22, -26, -5);
    this.ctx.lineTo(-21, 0);
    this.ctx.bezierCurveTo(-36, 22, -48, 36, -56, 58);
    this.ctx.bezierCurveTo(-32, 52, -16, 26, 0, 0);
    this.ctx.closePath();
    this.ctx.fill();

    // Huella dactilar blanca ventral
    this.ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
    this.ctx.beginPath();
    this.ctx.moveTo(-7, 0);
    this.ctx.bezierCurveTo(-20, -20, -30, -34, -45, -40);
    this.ctx.bezierCurveTo(-38, -25, -30, -15, -22, -2);
    this.ctx.lineTo(-17, 0);
    this.ctx.bezierCurveTo(-30, 15, -38, 25, -45, 40);
    this.ctx.bezierCurveTo(-30, 34, -20, 20, -7, 0);
    this.ctx.fill();
    this.ctx.restore();

    // --- F. ALETA PECTORAL DELANTERA GIGANTE CON TUBÉRCULOS ---
    this.ctx.save();
    const frontFinRot = 0.42 + Math.sin(p * Math.PI) * 0.22;
    this.ctx.translate(12, 15);
    this.ctx.rotate(frontFinRot);

    const frontFinGrad = this.ctx.createLinearGradient(0, 0, -50, 115);
    frontFinGrad.addColorStop(0, '#1e293b');
    frontFinGrad.addColorStop(0.2, '#f8fafc');
    frontFinGrad.addColorStop(0.8, '#e2e8f0');
    frontFinGrad.addColorStop(1, '#ffffff');

    this.ctx.fillStyle = frontFinGrad;
    this.ctx.beginPath();
    this.ctx.moveTo(0, 0);
    this.ctx.bezierCurveTo(-20, 36, -48, 78, -82, 120);
    this.ctx.bezierCurveTo(-78, 122, -68, 116, -60, 105);
    this.ctx.bezierCurveTo(-44, 72, -28, 42, -14, 14);
    this.ctx.closePath();
    this.ctx.fill();

    this.ctx.strokeStyle = '#0f172a';
    this.ctx.lineWidth = 1.6;
    this.ctx.stroke();

    // Nódulos festoneados en el borde
    this.ctx.fillStyle = '#ffffff';
    for (let f = 1; f <= 6; f++) {
      this.ctx.beginPath();
      this.ctx.arc(-f * 13, f * 19, 2.4, 0, Math.PI * 2);
      this.ctx.fill();
    }
    this.ctx.restore();

    // --- G. TUBÉRCULOS CEFÁLICOS 3D ---
    const tubercles = [
      { x: 142, y: -4 }, { x: 132, y: -13 }, { x: 118, y: -22 }, { x: 100, y: -30 },
      { x: 82, y: -36 }, { x: 62, y: -40 }, { x: 126, y: -2 }, { x: 112, y: -8 },
      { x: 136, y: 4 }, { x: 122, y: 13 }, { x: 106, y: 17 }
    ];
    tubercles.forEach(tb => {
      this.ctx.fillStyle = '#020617';
      this.ctx.beginPath();
      this.ctx.arc(tb.x, tb.y + 1, 3.2, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.fillStyle = '#334155';
      this.ctx.beginPath();
      this.ctx.arc(tb.x, tb.y, 2.8, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.fillStyle = '#cbd5e1';
      this.ctx.beginPath();
      this.ctx.arc(tb.x + 0.8, tb.y - 0.8, 1.2, 0, Math.PI * 2);
      this.ctx.fill();
    });

    // --- H. DOBLE ESPIRÁCULO ---
    this.ctx.fillStyle = '#020617';
    this.ctx.beginPath();
    this.ctx.ellipse(40, -44, 4.5, 2.0, -0.2, 0, Math.PI * 2);
    this.ctx.ellipse(48, -43, 4.5, 2.0, -0.2, 0, Math.PI * 2);
    this.ctx.fill();

    // --- I. OJO MAMÍFERO ---
    const eyeX = 96;
    const eyeY = -4;
    this.ctx.fillStyle = '#0f172a';
    this.ctx.beginPath();
    this.ctx.ellipse(eyeX, eyeY, 5.8, 4.2, 0, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.fillStyle = '#000000';
    this.ctx.beginPath();
    this.ctx.arc(eyeX, eyeY, 2.2, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.fillStyle = '#ffffff';
    this.ctx.beginPath();
    this.ctx.arc(eyeX + 1.0, eyeY - 1.0, 1.1, 0, Math.PI * 2);
    this.ctx.fill();
  }

  // COMPORTAMIENTO ESPECÍFICO: COLETAZO DE INMERSIÓN (FLUKE DIVE)
  renderWhaleFlukeDive(w) {
    const p = w.progress;
    // Elevación de la aleta caudal: emerge a partir de p > 0.25 y se zambulle en p > 0.75
    const flukeLift = Math.sin(p * Math.PI) * 75;

    this.ctx.save();
    this.ctx.translate(0, -flukeLift);

    // Pedúnculo caudal
    const pedGrad = this.ctx.createLinearGradient(-30, 0, 30, 80);
    pedGrad.addColorStop(0, '#020617');
    pedGrad.addColorStop(1, '#1e293b');
    this.ctx.fillStyle = pedGrad;
    this.ctx.beginPath();
    this.ctx.moveTo(-24, 60);
    this.ctx.lineTo(-14, 0);
    this.ctx.lineTo(14, 0);
    this.ctx.lineTo(24, 60);
    this.ctx.closePath();
    this.ctx.fill();

    // Aleta caudal gigante con muesca en V y bordes aserrados
    const flukeGrad = this.ctx.createLinearGradient(-120, -50, 120, 20);
    flukeGrad.addColorStop(0, '#020617');
    flukeGrad.addColorStop(0.5, '#0f172a');
    flukeGrad.addColorStop(1, '#1e293b');
    this.ctx.fillStyle = flukeGrad;

    this.ctx.beginPath();
    this.ctx.moveTo(0, 0);
    // Lóbulo izquierdo
    this.ctx.bezierCurveTo(-35, -28, -75, -52, -115, -45);
    this.ctx.bezierCurveTo(-95, -18, -60, -4, -18, 0);
    // Muesca central en V profunda
    this.ctx.lineTo(0, -8);
    // Lóbulo derecho
    this.ctx.lineTo(18, 0);
    this.ctx.bezierCurveTo(60, -4, 95, -18, 115, -45);
    this.ctx.bezierCurveTo(75, -52, 35, -28, 0, 0);
    this.ctx.closePath();
    this.ctx.fill();

    // Patrón ventral blanco de identificación
    this.ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
    this.ctx.beginPath();
    this.ctx.moveTo(0, -4);
    this.ctx.bezierCurveTo(-25, -20, -65, -34, -85, -28);
    this.ctx.bezierCurveTo(-65, -12, -35, -4, -12, -2);
    this.ctx.lineTo(0, -6);
    this.ctx.lineTo(12, -2);
    this.ctx.bezierCurveTo(35, -4, 65, -12, 85, -28);
    this.ctx.bezierCurveTo(65, -34, 25, -20, 0, -4);
    this.ctx.fill();

    // Cascada de agua escurriendo de la aleta caudal
    this.ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (let c = -100; c <= 100; c += 16) {
      const dropH = 15 + ((this.gameTime * 180 + c * 7) % 55);
      this.ctx.beginPath();
      this.ctx.arc(c, dropH, 2.2, 0, Math.PI * 2);
      this.ctx.fill();
    }

    this.ctx.restore();
  }

  // COMPORTAMIENTO ESPECÍFICO: PALMADA PECTORAL (PECTORAL SLAP)
  renderWhalePectoralSlap(w) {
    // Lomo arqueado lateralmente
    this.ctx.fillStyle = '#0f172a';
    this.ctx.beginPath();
    this.ctx.ellipse(0, 10, 110, 28, 0, 0, Math.PI * 2);
    this.ctx.fill();

    // Aleta pectoral gigante alzada batiendo
    const slapAngle = -0.65 + Math.sin(w.flipperPhase) * 0.45;
    this.ctx.save();
    this.ctx.translate(15, 6);
    this.ctx.rotate(slapAngle);

    const finGrad = this.ctx.createLinearGradient(0, 0, 0, -110);
    finGrad.addColorStop(0, '#1e293b');
    finGrad.addColorStop(0.3, '#f8fafc');
    finGrad.addColorStop(1, '#ffffff');
    this.ctx.fillStyle = finGrad;

    this.ctx.beginPath();
    this.ctx.moveTo(0, 0);
    this.ctx.bezierCurveTo(-14, -36, -26, -78, -32, -115);
    this.ctx.bezierCurveTo(-22, -118, -10, -88, 12, -35);
    this.ctx.closePath();
    this.ctx.fill();

    this.ctx.strokeStyle = '#0f172a';
    this.ctx.lineWidth = 1.6;
    this.ctx.stroke();

    // Tubérculos blancos en la aleta
    this.ctx.fillStyle = '#ffffff';
    for (let k = 1; k <= 5; k++) {
      this.ctx.beginPath();
      this.ctx.arc(-k * 5.5, -k * 21, 2.5, 0, Math.PI * 2);
      this.ctx.fill();
    }
    this.ctx.restore();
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

  // PIQUERO DE PATAS AZULES (Sula nebouxii) - Vuelo en bandada con patas turquesas vivas
  renderBlueFootedBooby(b) {
    this.ctx.save();
    this.ctx.translate(b.x, b.y);
    this.ctx.scale(b.scale * b.facing, b.scale);

    // Atenuación atmosférica lejana
    if (b.z < 0.65) {
      this.ctx.globalAlpha = 0.85;
    }

    const flap = b.isGliding ? 0.05 : Math.sin(b.wingPhase);

    // 1. Patas palmeadas azul turquesa brillante (Iconic Blue Feet!)
    this.ctx.save();
    this.ctx.fillStyle = '#06b6d4'; // Turquesa vivo característico de Galápagos
    this.ctx.strokeStyle = '#0284c7';
    this.ctx.lineWidth = 1.2;
    // Pata izquierda
    this.ctx.beginPath();
    this.ctx.moveTo(-10, 8);
    this.ctx.lineTo(-24, 18);
    this.ctx.lineTo(-30, 22);
    this.ctx.lineTo(-22, 23);
    this.ctx.lineTo(-16, 21);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();
    // Pata derecha
    this.ctx.beginPath();
    this.ctx.moveTo(-6, 9);
    this.ctx.lineTo(-18, 19);
    this.ctx.lineTo(-24, 24);
    this.ctx.lineTo(-16, 25);
    this.ctx.lineTo(-12, 22);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();
    this.ctx.restore();

    // 2. Ala trasera (en perspectiva)
    this.ctx.save();
    this.ctx.translate(2, -4);
    this.ctx.rotate(-flap * 0.55);
    const backWingGrad = this.ctx.createLinearGradient(0, 0, -20, -50);
    backWingGrad.addColorStop(0, '#78350f');
    backWingGrad.addColorStop(0.5, '#451a03');
    backWingGrad.addColorStop(1, '#1e293b');
    this.ctx.fillStyle = backWingGrad;
    this.ctx.beginPath();
    this.ctx.moveTo(0, 0);
    this.ctx.bezierCurveTo(-14, -28, -32, -60, -48, -75);
    this.ctx.bezierCurveTo(-38, -55, -20, -28, -6, -8);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.restore();

    // 3. Cola en cuña puntiaguda
    this.ctx.fillStyle = '#451a03';
    this.ctx.beginPath();
    this.ctx.moveTo(-22, 2);
    this.ctx.lineTo(-46, 6);
    this.ctx.lineTo(-24, 8);
    this.ctx.closePath();
    this.ctx.fill();

    // 4. Cuerpo aerodinámico blanco perlado con dorso pardo moteado
    const bodyGrad = this.ctx.createLinearGradient(0, -12, 0, 14);
    bodyGrad.addColorStop(0, '#592c0c'); // Manto café canela
    bodyGrad.addColorStop(0.35, '#a16207');
    bodyGrad.addColorStop(0.55, '#fef08a');
    bodyGrad.addColorStop(1, '#ffffff'); // Pecho blanco inmaculado
    this.ctx.fillStyle = bodyGrad;

    this.ctx.beginPath();
    this.ctx.moveTo(34, -2);
    this.ctx.bezierCurveTo(24, -12, 8, -13, -10, -8);
    this.ctx.bezierCurveTo(-22, -4, -26, 4, -20, 8);
    this.ctx.bezierCurveTo(-8, 14, 16, 12, 34, -2);
    this.ctx.closePath();
    this.ctx.fill();

    // Plumas estriadas en cuello
    this.ctx.strokeStyle = 'rgba(120, 53, 15, 0.45)';
    this.ctx.lineWidth = 1.0;
    for (let s = 0; s < 4; s++) {
      this.ctx.beginPath();
      this.ctx.moveTo(10 + s * 5, -8);
      this.ctx.lineTo(8 + s * 4, -3);
      this.ctx.stroke();
    }

    // 5. Cabeza afilada y Pico cónico alargado azul grisáceo
    this.ctx.fillStyle = '#f8fafc';
    this.ctx.beginPath();
    this.ctx.ellipse(26, -5, 11, 7, -0.15, 0, Math.PI * 2);
    this.ctx.fill();

    // Pico azulado cónico largo
    const beakGrad = this.ctx.createLinearGradient(34, -5, 62, -2);
    beakGrad.addColorStop(0, '#38bdf8');
    beakGrad.addColorStop(0.6, '#0284c7');
    beakGrad.addColorStop(1, '#0369a1');
    this.ctx.fillStyle = beakGrad;
    this.ctx.beginPath();
    this.ctx.moveTo(34, -8);
    this.ctx.lineTo(64, -2);
    this.ctx.lineTo(34, 0);
    this.ctx.closePath();
    this.ctx.fill();

    // Ojo amarillo brillante con pupila negra
    this.ctx.fillStyle = '#fde047';
    this.ctx.beginPath();
    this.ctx.arc(28, -6, 2.6, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.fillStyle = '#0f172a';
    this.ctx.beginPath();
    this.ctx.arc(28.5, -6, 1.3, 0, Math.PI * 2);
    this.ctx.fill();

    // 6. Ala delantera principal con batido dinámico
    this.ctx.save();
    this.ctx.translate(6, -2);
    this.ctx.rotate(flap * 0.65);
    const frontWingGrad = this.ctx.createLinearGradient(0, 0, -25, 75);
    frontWingGrad.addColorStop(0, '#78350f');
    frontWingGrad.addColorStop(0.4, '#451a03');
    frontWingGrad.addColorStop(1, '#1e293b');
    this.ctx.fillStyle = frontWingGrad;

    this.ctx.beginPath();
    this.ctx.moveTo(0, 0);
    this.ctx.bezierCurveTo(-16, 28, -38, 62, -56, 82);
    this.ctx.bezierCurveTo(-44, 58, -26, 28, -8, 8);
    this.ctx.closePath();
    this.ctx.fill();

    // Remeras primarias blancas en el borde de ataque
    this.ctx.strokeStyle = '#f8fafc';
    this.ctx.lineWidth = 1.3;
    this.ctx.beginPath();
    this.ctx.moveTo(0, 0);
    this.ctx.lineTo(-14, 24);
    this.ctx.stroke();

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
    // 1. Nado ondulante de cola en el agua
    const tailWag = Math.sin(ig.tailPhase) * 16;

    // Cola aplanada lateralmente (timón natatorio)
    this.ctx.save();
    this.ctx.translate(-40, 2);
    const tailGrad = this.ctx.createLinearGradient(0, -6, -55, 6);
    tailGrad.addColorStop(0, '#1e293b');
    tailGrad.addColorStop(0.5, '#0f172a');
    tailGrad.addColorStop(1, '#020617');
    this.ctx.fillStyle = tailGrad;

    this.ctx.beginPath();
    this.ctx.moveTo(0, -6);
    this.ctx.bezierCurveTo(-22, -8 + tailWag * 0.5, -45, -4 + tailWag, -65, tailWag * 1.2);
    this.ctx.bezierCurveTo(-45, 6 + tailWag, -22, 8 + tailWag * 0.5, 0, 6);
    this.ctx.closePath();
    this.ctx.fill();

    // Cresta de espinas en la cola
    this.ctx.fillStyle = '#334155';
    for (let s = 1; s <= 5; s++) {
      const sx = -s * 11;
      const sy = (s / 5) * tailWag - 6;
      this.ctx.beginPath();
      this.ctx.moveTo(sx, sy);
      this.ctx.lineTo(sx - 3, sy - 5);
      this.ctx.lineTo(sx - 6, sy);
      this.ctx.fill();
    }
    this.ctx.restore();

    // 2. Patas traseras pegadas al cuerpo
    this.ctx.fillStyle = '#0f172a';
    this.ctx.beginPath();
    this.ctx.ellipse(-26, 6, 12, 4, 0.2, 0, Math.PI * 2);
    this.ctx.fill();

    // 3. Tronco robusto color basalto / carbón
    const bodyGrad = this.ctx.createLinearGradient(0, -14, 0, 10);
    bodyGrad.addColorStop(0, '#334155');
    bodyGrad.addColorStop(0.4, '#1e293b');
    bodyGrad.addColorStop(1, '#0f172a');
    this.ctx.fillStyle = bodyGrad;

    this.ctx.beginPath();
    this.ctx.moveTo(28, -2);
    this.ctx.bezierCurveTo(20, -12, -10, -13, -40, -4);
    this.ctx.bezierCurveTo(-38, 7, -10, 10, 20, 6);
    this.ctx.closePath();
    this.ctx.fill();

    // 4. Cresta dorsal espinosa prominente
    this.ctx.fillStyle = '#475569';
    for (let c = -34; c <= 22; c += 7) {
      this.ctx.beginPath();
      this.ctx.moveTo(c - 3, -11);
      this.ctx.lineTo(c, -19);
      this.ctx.lineTo(c + 3, -11);
      this.ctx.fill();
    }

    // 5. Pata delantera pegada al torso
    this.ctx.fillStyle = '#0f172a';
    this.ctx.beginPath();
    this.ctx.ellipse(6, 6, 10, 3.5, 0.1, 0, Math.PI * 2);
    this.ctx.fill();

    // 6. Cabeza chata / hocico romo para raspar algas de roca
    this.ctx.fillStyle = '#1e293b';
    this.ctx.beginPath();
    this.ctx.moveTo(26, -6);
    this.ctx.lineTo(44, -5);
    this.ctx.bezierCurveTo(49, -4, 49, 3, 44, 5);
    this.ctx.lineTo(26, 4);
    this.ctx.closePath();
    this.ctx.fill();

    // Costra blanca de sal expulsada en el hocico y frente
    this.ctx.fillStyle = '#e2e8f0';
    this.ctx.beginPath();
    this.ctx.arc(38, -6, 2.2, 0, Math.PI * 2);
    this.ctx.arc(44, -3, 1.8, 0, Math.PI * 2);
    this.ctx.arc(42, -5, 1.5, 0, Math.PI * 2);
    this.ctx.fill();

    // Ojo reptiliano con pupila vertical
    this.ctx.fillStyle = '#b45309';
    this.ctx.beginPath();
    this.ctx.arc(33, -4, 2.4, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.fillStyle = '#000000';
    this.ctx.fillRect(32.5, -6, 1.0, 4);
  }

  renderMarineIguanaBaskingBody(ig) {
    // Sombra en la roca
    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    this.ctx.beginPath();
    this.ctx.ellipse(0, 14, 38, 10, 0, 0, Math.PI * 2);
    this.ctx.fill();

    // Cuerpo acostado en la roca
    this.ctx.fillStyle = '#1e293b';
    this.ctx.beginPath();
    this.ctx.ellipse(0, 0, 36, 12, 0, 0, Math.PI * 2);
    this.ctx.fill();

    // Cresta dorsal
    this.ctx.fillStyle = '#475569';
    for (let c = -28; c <= 22; c += 6) {
      this.ctx.beginPath();
      this.ctx.moveTo(c - 2, -10);
      this.ctx.lineTo(c, -17);
      this.ctx.lineTo(c + 2, -10);
      this.ctx.fill();
    }

    // Cabeza alzada
    this.ctx.fillStyle = '#0f172a';
    this.ctx.beginPath();
    this.ctx.moveTo(28, -6);
    this.ctx.lineTo(46, -10);
    this.ctx.bezierCurveTo(52, -9, 52, -2, 46, 0);
    this.ctx.lineTo(28, 4);
    this.ctx.closePath();
    this.ctx.fill();

    // Costra de sal
    this.ctx.fillStyle = '#f8fafc';
    this.ctx.beginPath();
    this.ctx.arc(46, -9, 2.5, 0, Math.PI * 2);
    this.ctx.arc(42, -10, 1.8, 0, Math.PI * 2);
    this.ctx.fill();

    // Ojo
    this.ctx.fillStyle = '#f59e0b';
    this.ctx.beginPath();
    this.ctx.arc(36, -6, 2.2, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.fillStyle = '#000000';
    this.ctx.fillRect(35.5, -8, 1, 3.8);

    // Garras largas de roca volcánica
    this.ctx.strokeStyle = '#94a3b8';
    this.ctx.lineWidth = 1.8;
    [-14, 16].forEach(legX => {
      this.ctx.beginPath();
      this.ctx.moveTo(legX, 6);
      this.ctx.lineTo(legX + 6, 14);
      this.ctx.stroke();
    });
  }

  // 1. CANGREJO DE ROCA SALLY LIGHTFOOT (Grapsus grapsus)
  renderCrab(c) {
    this.ctx.save();
    this.ctx.translate(c.x, c.y);
    if (c.alpha !== undefined) this.ctx.globalAlpha = Math.max(0, Math.min(1, c.alpha));
    this.ctx.scale(c.scale, c.scale);

    // Sombra en la roca
    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    this.ctx.beginPath();
    this.ctx.ellipse(0, 16, 24, 8, 0, 0, Math.PI * 2);
    this.ctx.fill();

    // 8 Patas articuladas escarlata
    this.ctx.strokeStyle = '#dc2626';
    this.ctx.lineWidth = 3.2;
    const legAngles = [-0.9, -0.6, 0.6, 0.9];
    legAngles.forEach((a, idx) => {
      const legStep = Math.sin(c.clawPhase + idx) * 3;
      // Pata izquierda
      this.ctx.beginPath();
      this.ctx.moveTo(-12, 4);
      this.ctx.lineTo(-24, 10 + legStep);
      this.ctx.lineTo(-34, 18);
      this.ctx.stroke();
      // Pata derecha
      this.ctx.beginPath();
      this.ctx.moveTo(12, 4);
      this.ctx.lineTo(24, 10 - legStep);
      this.ctx.lineTo(34, 18);
      this.ctx.stroke();
    });

    // Caparazón rojo bermellón brillante
    const shellGrad = this.ctx.createRadialGradient(0, -2, 4, 0, 0, 18);
    shellGrad.addColorStop(0, '#f87171');
    shellGrad.addColorStop(0.6, '#dc2626');
    shellGrad.addColorStop(1, '#991b1b');
    this.ctx.fillStyle = shellGrad;
    this.ctx.beginPath();
    this.ctx.ellipse(0, 0, 20, 14, 0, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.strokeStyle = '#fef08a';
    this.ctx.lineWidth = 1.2;
    this.ctx.stroke();

    // Pinzas (Quelas) grandes levantadas
    const wave = Math.sin(c.clawPhase) * 0.25;
    [-1, 1].forEach(side => {
      this.ctx.save();
      this.ctx.translate(side * 14, -6);
      this.ctx.rotate(side * (0.4 + wave));
      this.ctx.fillStyle = '#ea580c';
      this.ctx.beginPath();
      this.ctx.ellipse(0, -8, 8, 5, 0, 0, Math.PI * 2);
      this.ctx.fill();
      // Punta azul / blanca de la pinza
      this.ctx.fillStyle = '#38bdf8';
      this.ctx.beginPath();
      this.ctx.arc(0, -12, 3.2, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.restore();
    });

    // Ojos pedunculados negros vigilantes
    [-5, 5].forEach(ox => {
      this.ctx.fillStyle = '#000000';
      this.ctx.beginPath();
      this.ctx.arc(ox, -12, 2.5, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.fillStyle = '#ffffff';
      this.ctx.beginPath();
      this.ctx.arc(ox + 0.8, -12.8, 0.9, 0, Math.PI * 2);
      this.ctx.fill();
    });

    this.ctx.restore();
  }

  // 2. PULPO MARINO CURIOSO (Octopus)
  renderOctopus(o) {
    this.ctx.save();
    this.ctx.translate(o.x, o.y);
    if (o.alpha !== undefined) this.ctx.globalAlpha = Math.max(0, Math.min(1, o.alpha));
    this.ctx.scale(o.scale, o.scale);

    // Cabeza (Manto) redondeada coral
    const headGrad = this.ctx.createRadialGradient(0, -14, 5, 0, -10, 24);
    headGrad.addColorStop(0, '#fb7185');
    headGrad.addColorStop(0.7, '#e11d48');
    headGrad.addColorStop(1, '#9f1239');
    this.ctx.fillStyle = headGrad;
    this.ctx.beginPath();
    this.ctx.ellipse(0, -14, 22, 18, 0, 0, Math.PI * 2);
    this.ctx.fill();

    // Ojos con pupila horizontal dorada
    [-9, 9].forEach(ex => {
      this.ctx.fillStyle = '#fbbf24';
      this.ctx.beginPath();
      this.ctx.ellipse(ex, -12, 5, 4, 0, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.fillStyle = '#000000';
      this.ctx.fillRect(ex - 3, -13, 6, 2);
    });

    // 4 Tentáculos ondulantes con ventosas en superficie
    this.ctx.strokeStyle = '#e11d48';
    this.ctx.lineWidth = 5;
    this.ctx.lineCap = 'round';
    for (let t = -2; t <= 2; t++) {
      if (t === 0) continue;
      const tWave = Math.sin(o.tentaclePhase + t) * 16;
      this.ctx.beginPath();
      this.ctx.moveTo(t * 8, -4);
      this.ctx.quadraticCurveTo(t * 18, 6 + tWave, t * 28, -8 + tWave * 0.5);
      this.ctx.stroke();

      // Ventosas pálidas
      this.ctx.fillStyle = '#fecdd3';
      this.ctx.beginPath();
      this.ctx.arc(t * 18, 4 + tWave * 0.8, 2.5, 0, Math.PI * 2);
      this.ctx.fill();
    }

    this.ctx.restore();
  }

  // 3. GAVIOTA COSTERA (Larus argentatus) CON CINEMÁTICA DE VUELO ARTICULAR REAL
  renderSeagull(g) {
    this.ctx.save();
    this.ctx.translate(g.x, g.y);
    this.ctx.scale(g.scale * g.facing, g.scale);

    // Cinemática: Si planea, alas extendidas en V; si aletea, flexión hombro-codo-muñeca
    const isGliding = g.isGliding;
    const flap = isGliding ? 0 : Math.sin(g.wingPhase);
    const elbowFlex = isGliding ? 0.08 : (flap < 0 ? 0.35 : 0.05); // Flexiona en la subida

    // Ala trasera
    this.ctx.save();
    this.ctx.fillStyle = '#94a3b8';
    this.ctx.beginPath();
    this.ctx.moveTo(0, -6);
    this.ctx.quadraticCurveTo(-22, -flap * 24 - 15, -48, -flap * 20 - 10 + elbowFlex * 20);
    this.ctx.lineTo(-68, -flap * 18 - 5);
    this.ctx.quadraticCurveTo(-38, -flap * 10 + 4, 0, -2);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.restore();

    // Cola blanca
    this.ctx.fillStyle = '#ffffff';
    this.ctx.beginPath();
    this.ctx.moveTo(-18, 2);
    this.ctx.lineTo(-44, -2);
    this.ctx.lineTo(-42, 6);
    this.ctx.closePath();
    this.ctx.fill();

    // Cuerpo hidrodinámico blanco
    this.ctx.fillStyle = '#ffffff';
    this.ctx.beginPath();
    this.ctx.moveTo(36, -2);
    this.ctx.bezierCurveTo(28, -13, 14, -15, 0, -11);
    this.ctx.bezierCurveTo(-16, -9, -24, 0, -32, 2);
    this.ctx.bezierCurveTo(-20, 11, -4, 13, 10, 11);
    this.ctx.bezierCurveTo(24, 9, 32, 4, 36, -2);
    this.ctx.closePath();
    this.ctx.fill();

    // Ala delantera con manto gris y primarias negras
    this.ctx.save();
    this.ctx.fillStyle = '#cbd5e1';
    this.ctx.beginPath();
    this.ctx.moveTo(8, -4);
    this.ctx.quadraticCurveTo(-14, flap * 24 - 15, -40, flap * 22 - 10);
    this.ctx.lineTo(-62, flap * 20 - 4);
    this.ctx.quadraticCurveTo(-32, flap * 10 + 6, 2, 2);
    this.ctx.closePath();
    this.ctx.fill();

    // Remeras primarias negras con espejos blancos
    this.ctx.fillStyle = '#0f172a';
    this.ctx.beginPath();
    this.ctx.moveTo(-40, flap * 22 - 10);
    this.ctx.lineTo(-62, flap * 20 - 4);
    this.ctx.lineTo(-48, flap * 14 + 2);
    this.ctx.closePath();
    this.ctx.fill();

    this.ctx.fillStyle = '#ffffff';
    this.ctx.beginPath();
    this.ctx.arc(-55, flap * 20 - 3, 2.2, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.restore();

    // Pico amarillo con gonys spot rojo
    this.ctx.fillStyle = '#eab308';
    this.ctx.beginPath();
    this.ctx.moveTo(34, -5);
    this.ctx.lineTo(52, -1);
    this.ctx.lineTo(48, 3.5);
    this.ctx.lineTo(34, 1);
    this.ctx.closePath();
    this.ctx.fill();

    this.ctx.fillStyle = '#ef4444';
    this.ctx.beginPath();
    this.ctx.arc(44, 1.4, 2.0, 0, Math.PI * 2);
    this.ctx.fill();

    // Ojo amarillo
    this.ctx.fillStyle = '#fde047';
    this.ctx.beginPath();
    this.ctx.arc(24, -5, 2.6, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.fillStyle = '#000000';
    this.ctx.beginPath();
    this.ctx.arc(24, -5, 1.4, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.restore();
  }

  // 4. TORTUGA CAREY (Eretmochelys imbricata) - PERFIL LATERAL NATATORIO
  renderTurtle(t) {
    this.renderMarineAnimalUnified(t, () => {
      const facing = t.facing || (t.vx < 0 ? -1 : 1);
      this.ctx.scale(t.scale * facing, t.scale);
      this.renderTurtleBody(t);
    });
  }

  renderTurtleBody(t) {
    const flap = Math.sin(t.flipperPhase || 0);

    // Aleta trasera (timón de dirección)
    this.ctx.save();
    this.ctx.translate(-36, 4);
    this.ctx.rotate(-flap * 0.16);
    this.ctx.translate(36, -4);
    this.ctx.fillStyle = '#b45309';
    this.ctx.beginPath();
    this.ctx.moveTo(-36, 4);
    this.ctx.quadraticCurveTo(-52, 8, -60, 15);
    this.ctx.quadraticCurveTo(-45, 18, -30, 10);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.restore();

    // Plastrón ventral (vientre amarillento)
    this.ctx.fillStyle = '#fef08a';
    this.ctx.beginPath();
    this.ctx.moveTo(-32, 6);
    this.ctx.quadraticCurveTo(0, 13, 26, 6);
    this.ctx.lineTo(22, 0);
    this.ctx.lineTo(-28, 0);
    this.ctx.closePath();
    this.ctx.fill();

    // Caparazón abombado en perfil (carey miel y caoba con escudos solapados)
    const shellGrad = this.ctx.createLinearGradient(0, -26, 0, 8);
    shellGrad.addColorStop(0, '#f59e0b');
    shellGrad.addColorStop(0.35, '#b45309');
    shellGrad.addColorStop(0.75, '#78350f');
    shellGrad.addColorStop(1, '#451a03');
    this.ctx.fillStyle = shellGrad;

    this.ctx.beginPath();
    this.ctx.moveTo(32, 4);
    this.ctx.bezierCurveTo(26, -20, 2, -26, -8, -24);
    this.ctx.bezierCurveTo(-24, -20, -36, -9, -40, 4);
    this.ctx.quadraticCurveTo(-4, 6, 32, 4);
    this.ctx.closePath();
    this.ctx.fill();

    // Líneas de escudos del caparazón imbricado
    this.ctx.strokeStyle = '#fef08a';
    this.ctx.lineWidth = 1.6;
    this.ctx.beginPath();
    this.ctx.moveTo(-26, 0);
    this.ctx.quadraticCurveTo(-16, -16, -8, -22);
    this.ctx.moveTo(-8, 2);
    this.ctx.quadraticCurveTo(2, -16, 8, -22);
    this.ctx.moveTo(10, 2);
    this.ctx.quadraticCurveTo(16, -12, 22, -16);
    this.ctx.stroke();

    // Cuello y Cabeza con pico de halcón
    this.ctx.fillStyle = '#b45309';
    this.ctx.beginPath();
    this.ctx.moveTo(26, -4);
    this.ctx.quadraticCurveTo(38, -9, 46, -7);
    this.ctx.bezierCurveTo(56, -5, 60, -1, 58, 3);
    this.ctx.bezierCurveTo(54, 7, 42, 5, 28, 3);
    this.ctx.closePath();
    this.ctx.fill();

    // Pico córneo amarillento
    this.ctx.fillStyle = '#fde047';
    this.ctx.beginPath();
    this.ctx.moveTo(52, -3);
    this.ctx.lineTo(61, 0);
    this.ctx.lineTo(54, 4);
    this.ctx.closePath();
    this.ctx.fill();

    // Ojo vivaz
    this.ctx.fillStyle = '#fef08a';
    this.ctx.beginPath();
    this.ctx.arc(46, -3.5, 2.6, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.fillStyle = '#0f172a';
    this.ctx.beginPath();
    this.ctx.arc(46.5, -3.5, 1.5, 0, Math.PI * 2);
    this.ctx.fill();

    // Aleta delantera natatoria principal (paleta arqueada con batido rítmico)
    this.ctx.save();
    this.ctx.translate(16, 2);
    this.ctx.rotate(0.30 + flap * 0.40);
    const flipperGrad = this.ctx.createLinearGradient(0, 0, 42, 24);
    flipperGrad.addColorStop(0, '#92400e');
    flipperGrad.addColorStop(0.5, '#d97706');
    flipperGrad.addColorStop(1, '#f59e0b');
    this.ctx.fillStyle = flipperGrad;

    this.ctx.beginPath();
    this.ctx.moveTo(0, -3);
    this.ctx.bezierCurveTo(16, -4, 38, 7, 54, 24);
    this.ctx.bezierCurveTo(44, 30, 26, 24, 10, 15);
    this.ctx.bezierCurveTo(4, 9, 0, 4, 0, -3);
    this.ctx.closePath();
    this.ctx.fill();

    // Manchas escamadas
    this.ctx.fillStyle = '#451a03';
    this.ctx.beginPath();
    this.ctx.arc(18, 9, 2.0, 0, Math.PI * 2);
    this.ctx.arc(30, 16, 2.2, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.restore();
  }

  // 5. DELFÍN MANCHADO (Stenella attenuata)
  renderDolphin(d) {
    this.renderMarineAnimalUnified(d, () => {
      this.ctx.rotate(d.angle);
      this.ctx.scale(d.scale * (d.facing || 1), d.scale);
      this.renderDolphinBody(d);
    });
  }

  renderDolphinBody(d) {
    const swimPhase = clamp01(d.progress || 0) * Math.PI * 4;
    const tailBeat = Math.sin(swimPhase) * 0.16;
    const flipperSweep = Math.sin(swimPhase + 0.9) * 0.10;

    // Cuerpo torpedo countershaded
    const capeGrad = this.ctx.createLinearGradient(0, -28, 0, 24);
    capeGrad.addColorStop(0, '#1e293b');
    capeGrad.addColorStop(0.45, '#475569');
    capeGrad.addColorStop(0.85, '#94a3b8');
    capeGrad.addColorStop(1, '#f8fafc');

    this.ctx.fillStyle = capeGrad;
    this.ctx.beginPath();
    this.ctx.moveTo(80, 2);
    this.ctx.bezierCurveTo(65, -4, 55, -16, 38, -18);
    this.ctx.bezierCurveTo(14, -20, -16, -18, -45, -7);
    this.ctx.bezierCurveTo(-65, -1, -80, 2, -92, 4);
    this.ctx.lineTo(-92, 10);
    this.ctx.bezierCurveTo(-68, 13, -44, 18, -10, 20);
    this.ctx.bezierCurveTo(20, 22, 48, 18, 64, 9);
    this.ctx.lineTo(80, 2);
    this.ctx.closePath();
    this.ctx.fill();

    // Aleta dorsal falciforme
    this.ctx.fillStyle = '#1e293b';
    this.ctx.beginPath();
    this.ctx.moveTo(-6, -19);
    this.ctx.bezierCurveTo(-3, -42, 11, -44, 18, -42);
    this.ctx.quadraticCurveTo(8, -32, 14, -18);
    this.ctx.closePath();
    this.ctx.fill();

    // Aleta pectoral articulada desde el hombro.
    this.ctx.save();
    this.ctx.translate(22, 9);
    this.ctx.rotate(flipperSweep);
    this.ctx.translate(-22, -9);
    this.ctx.fillStyle = '#334155';
    this.ctx.beginPath();
    this.ctx.moveTo(22, 9);
    this.ctx.bezierCurveTo(14, 28, 4, 42, -6, 46);
    this.ctx.bezierCurveTo(0, 34, 8, 22, 14, 11);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.restore();

    // Aleta caudal bilobulada
    this.ctx.save();
    this.ctx.translate(-92, 7);
    this.ctx.rotate(tailBeat);
    this.ctx.fillStyle = '#1e293b';
    this.ctx.beginPath();
    this.ctx.moveTo(0, 0);
    this.ctx.bezierCurveTo(-8, -14, -20, -22, -28, -25);
    this.ctx.bezierCurveTo(-24, -14, -16, -5, -10, 0);
    this.ctx.bezierCurveTo(-16, 5, -24, 14, -28, 25);
    this.ctx.bezierCurveTo(-20, 22, -8, 14, 0, 0);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.restore();

    // Ojo y línea de comisura bucal
    this.ctx.fillStyle = '#000000';
    this.ctx.beginPath();
    this.ctx.arc(46, -2, 2.8, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.fillStyle = '#ffffff';
    this.ctx.beginPath();
    this.ctx.arc(47, -3, 1.0, 0, Math.PI * 2);
    this.ctx.fill();
  }

  // =========================================================================
  // OLEAJE, PECES Y PARTÍCULAS
  // =========================================================================
  renderMultiLayerWaves() {
    const speed = this.levelConfig.waveSpeed || 1.0;
    const t = this.gameTime * speed;

    this.ctx.save();

    // 8 capas suaves de oleaje: conservan la geometría y el movimiento,
    // pero dejan respirar la silueta de los actores en la zona de juego.
    const waveLayers = [
      // 1. Swell del Horizonte Lejano (Z ~ 0.42)
      { yRatio: 0.418, amp: 2.0, freq: 0.007, phase: t * 0.9, color: 'rgba(186, 230, 253, 0.12)', lw: 0.7, fill: 'rgba(14, 165, 233, 0.04)', bandH: 12, segment: 132, gap: 74 },
      // 2. Swell de Fondo Marino (Z ~ 0.45)
      { yRatio: 0.442, amp: 2.8, freq: 0.009, phase: t * 1.2 + 1.2, color: 'rgba(125, 211, 252, 0.14)', lw: 0.8, fill: 'rgba(2, 132, 199, 0.05)', bandH: 14, segment: 146, gap: 70 },
      // 3. Ondulación Media Lejana (Z ~ 0.48)
      { yRatio: 0.470, amp: 3.8, freq: 0.011, phase: t * 1.5 + 2.5, color: 'rgba(56, 189, 248, 0.16)', lw: 0.9, fill: 'rgba(2, 132, 199, 0.06)', bandH: 18, segment: 160, gap: 66 },
      // 4. Rompiente Media Principal (Z ~ 0.52)
      { yRatio: 0.500, amp: 5.0, freq: 0.013, phase: t * 1.9 + 3.8, color: 'rgba(217, 242, 238, 0.18)', lw: 1.0, fill: 'rgba(3, 105, 161, 0.07)', bandH: 22, segment: 174, gap: 62 },
      // 5. Swell Intermedio (Z ~ 0.56)
      { yRatio: 0.534, amp: 6.2, freq: 0.015, phase: t * 2.3 + 4.9, color: 'rgba(217, 242, 238, 0.20)', lw: 1.1, fill: 'rgba(7, 89, 133, 0.08)', bandH: 26, segment: 188, gap: 58 },
      // 6. Ola Cercana (Z ~ 0.60)
      { yRatio: 0.568, amp: 7.5, freq: 0.017, phase: t * 2.7 + 6.1, color: 'rgba(217, 242, 238, 0.23)', lw: 1.2, fill: 'rgba(12, 74, 110, 0.09)', bandH: 30, segment: 202, gap: 54 },
      // 7. Oleaje Frontal (Z ~ 0.65)
      { yRatio: 0.605, amp: 8.5, freq: 0.019, phase: t * 3.1 + 7.4, color: 'rgba(217, 242, 238, 0.25)', lw: 1.3, fill: 'rgba(12, 74, 110, 0.10)', bandH: 34, segment: 216, gap: 50 },
      // 8. Rompiente Espumosa de Primer Plano (Z ~ 0.70)
      { yRatio: 0.645, amp: 9.5, freq: 0.022, phase: t * 3.6 + 8.6, color: 'rgba(217, 242, 238, 0.28)', lw: 1.4, fill: 'rgba(8, 47, 73, 0.11)', bandH: 38, segment: 230, gap: 46 }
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
      const crestGradient = this.ctx.createLinearGradient(0, 0, this.width, 0);
      crestGradient.addColorStop(0, 'rgba(217, 242, 238, 0)');
      crestGradient.addColorStop(0.08, w.color);
      crestGradient.addColorStop(0.92, w.color);
      crestGradient.addColorStop(1, 'rgba(217, 242, 238, 0)');
      this.ctx.strokeStyle = crestGradient;
      this.ctx.lineWidth = w.lw;
      this.ctx.beginPath();
      for (let x = 0; x <= this.width; x += 14) {
        const y = baseY + Math.sin(x * w.freq + w.phase) * w.amp + Math.cos(x * (w.freq * 0.5) + w.phase * 0.7) * (w.amp * 0.35);
        const cycle = w.segment + w.gap;
        const inGap = ((x + w.phase * 18) % cycle) >= w.segment;
        if (x === 0 || inGap) this.ctx.moveTo(x, y);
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

      this.ctx.fillStyle = '#93c5fd';
      this.ctx.beginPath();
      this.ctx.ellipse(0, 0, 16, 5, 0, 0, Math.PI * 2);
      this.ctx.fill();

      const wingFlutter = Math.sin(f.finPhase) * 6;
      this.ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      this.ctx.beginPath();
      this.ctx.ellipse(-2, -6 + wingFlutter, 10, 4, -Math.PI * 0.25, 0, Math.PI * 2);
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
      const badgeWidth = this.ctx.measureText(badgeText).width;
      const badgeHalfWidth = Math.min(this.width * 0.48, badgeWidth * 0.5 + 8);
      const badgeScreenX = Math.max(badgeHalfWidth, Math.min(this.width - badgeHalfWidth, x));
      const preferredBadgeY = y + r + 26;
      const badgeScreenY = preferredBadgeY > this.height - 44
        ? Math.max(22, y - r - 18)
        : preferredBadgeY;
      const badgeLocalX = badgeScreenX - x;
      const badgeLocalY = badgeScreenY - y;
      this.ctx.strokeText(badgeText, badgeLocalX, badgeLocalY);
      this.ctx.fillText(badgeText, badgeLocalX, badgeLocalY);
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
      const textWidth = this.ctx.measureText(pop.text).width;
      const halfWidth = Math.min(this.width * 0.48, textWidth * 0.5 + 8);
      const x = Math.max(halfWidth, Math.min(this.width - halfWidth, pop.x));
      const y = Math.max(24, Math.min(this.height - 18, pop.y));
      this.ctx.strokeText(pop.text, x, y);
      this.ctx.fillText(pop.text, x, y);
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
