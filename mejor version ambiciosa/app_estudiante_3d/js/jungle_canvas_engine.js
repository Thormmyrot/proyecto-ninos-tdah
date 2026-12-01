/**
 * Neuroaventura: JungleCanvasEngine (Estación 2 - Selva de los Animales)
 * Motor 2.5D / Pseudo-3D en Canvas con proyección en perspectiva, cámara de
 * seguimiento suave (lerp), avatar de niño explorador con controles directos
 * (Joystick táctil virtual, teclado WASD/flechas y toque/click en sendero),
 * ciclo de caminata articulado, partículas atmosféricas y balizas de sonido espacial.
 */

/**
 * Resuelve la ruta de un recurso gráfico de Estación 2 compatible tanto con el
 * paquete compacto independiente ('assets_referencia/') como con el repositorio principal ('assets/').
 * @param {string} fileName
 * @returns {string}
 */
import {
  FAUNA_CATALOG,
  FAUNA_SPECIES_IDS,
  getFaunaCatalogEntry
} from './animals_fauna_catalog.js';
import { Jungle3DRenderer } from './jungle_3d_renderer.js';

const SHARED_FAUNA_IMAGE_CACHE = new Map();
const SHARED_FAUNA_IMAGE_PROMISES = new Map();

export function resolveStation2AssetUrl(fileName) {
  const raw = String(fileName || '');
  if (raw.startsWith('assets/fauna/') || raw.startsWith('assets/audio/')) {
    return raw;
  }
  const cleanName = raw.replace(/^(\.\/)?(assets_referencia|assets)\//, '');
  const customDir = (typeof window !== 'undefined' && window.NEUROAVENTURA_ASSETS_DIR)
    ? String(window.NEUROAVENTURA_ASSETS_DIR).replace(/\/+$/, '')
    : 'assets';
  return `${customDir}/${cleanName}`;
}

export const FAUNA_ILLUSTRATION_ASSET_PATHS = Object.freeze({
  toucan: FAUNA_CATALOG.toucan.imagePath,
  monkey: FAUNA_CATALOG.monkey.imagePath,
  macaw: FAUNA_CATALOG.macaw.imagePath,
  frog: FAUNA_CATALOG.frog.imagePath,
  jaguar: FAUNA_CATALOG.jaguar.imagePath,
  cabinInterior: 'assets/cabin_interior_explorer.svg'
});

// Se preserva el identificador exportado por compatibilidad de contrato con consumidores existentes
export const REALISTIC_FAUNA_SVG_DATA_URIS = Object.freeze({
  toucan: FAUNA_CATALOG.toucan.imagePath,
  monkey: FAUNA_CATALOG.monkey.imagePath,
  macaw: FAUNA_CATALOG.macaw.imagePath,
  frog: FAUNA_CATALOG.frog.imagePath,
  jaguar: FAUNA_CATALOG.jaguar.imagePath
});

export class JungleCanvasEngine {
  constructor(canvasElement, options = {}) {
    this.canvas = canvasElement;
    this.ctx = canvasElement.getContext('2d');
    this.options = options;

    this.width = canvasElement.width || 960;
    this.height = canvasElement.height || 540;

    // Estado de ejecución y tiempo
    this.isRunning = false;
    this.isPaused = false;
    this.isDestroyed = false;
    this.lastTime = (typeof performance !== 'undefined' && typeof performance.now === 'function') ? performance.now() : Date.now();
    this.animFrameId = null;
    this.elapsedTime = 0;

    // Mundo en coordenadas 2.5D ampliado (X: longitud del sendero del Bosque Seco Tropical, Y: elevación/profundidad)
    this.worldWidth = 5400;
    this.worldHeight = 2400;
    this.pathCenterY = 430;

    // Campo de viento orgánico procedural (estilo A Short Hike / Alba)
    this.windField = {
      phase: 0,
      gustIntensity: 0.35,
      targetGustIntensity: 0.35,
      direction: 1
    };

    // Cortina de Enfoque Auditivo TDAH (EndeavorRx style: reduce carga visual durante LISTENING/RETENTION)
    this.auditoryFocus = {
      active: false,
      intensity: 0,
      targetIntensity: 0,
      activeStepIndex: -1,
      totalSteps: 0,
      pulsePhase: 0,
      lastVocalColor: '#34d399'
    };

    // Cámara con interpolación suave (Lerp + Look-ahead fluido)
    this.camera = {
      x: 240,
      y: 430,
      targetX: 240,
      targetY: 430,
      lerpSpeed: 0.12,
      zoom: 1.0,
      targetZoom: 1.0
    };

    // Caché reutilizable de fotografías reales de fauna (una sola instancia Image por especie)
    this.spriteSheet = null;
    this.spriteLoaded = false;
    this.faunaImageCache = SHARED_FAUNA_IMAGE_CACHE;
    this.faunaImagePromises = SHARED_FAUNA_IMAGE_PROMISES;
    this.activeListeningAnimalId = null;
    this.activeListeningEncounterId = null;
    this.preloadFaunaImages();

    // Avatar del Niño Guardián Juvenil con soporte de profundidad 2.5D y físicas elásticas (Spring)
    this.player = {
      x: 220,
      y: 430,
      vx: 0,
      vy: 0,
      speed: 235, // px/s (movimiento más fluido y ágil en el mapa ampliado)
      facing: 1, // 1: derecha, -1: izquierda
      isMoving: false,
      walkPhase: 0,
      idlePhase: 0,
      tiltAngle: 0,
      leanAngle: 0,
      blinkTimer: 0,
      isBlinking: false,
      waterRippleTimer: 0,
      inPuddle: false,
      wetBootsTimer: 0, // Deja huellas húmedas tras cruzar charcos
      depthScale: 1.0, // Escala calculada según Y (profundidad 2.5D)
      state: 'exploring', // 'exploring', 'listening', 'retaining', 'recalling'
      targetPoint: null, // Para click / tap-to-move
      dustTimer: 0,
      footprintTimer: 0,
      footprintSide: 1,
      // Físicas elásticas (Squash & Stretch) y micro-celebración
      springScaleX: 1.0,
      springScaleY: 1.0,
      springVelX: 0,
      springVelY: 0,
      jumpOffset: 0,
      jumpVel: 0,
      celebrationTimer: 0,
      radioWaveRings: [],
      earCupBlend: 0
    };

    // Entradas de control (Joystick y Teclado)
    this.input = {
      moveX: 0,
      moveY: 0,
      keys: {
        up: false,
        down: false,
        left: false,
        right: false
      }
    };

    // Charcos reflectantes de lluvia en el sendero selvático
    this.puddles = [
      { x: 360, y: 470, rx: 65, ry: 22, rot: -0.06, ripples: [] },
      { x: 740, y: 510, rx: 80, ry: 25, rot: 0.05, ripples: [] },
      { x: 1220, y: 455, rx: 70, ry: 21, rot: -0.04, ripples: [] },
      { x: 1640, y: 495, rx: 85, ry: 26, rot: 0.07, ripples: [] },
      { x: 2080, y: 465, rx: 60, ry: 20, rot: -0.03, ripples: [] }
    ];

    // Árboles monumentales pre-alocados (cero GC en render loop)
    this.worldTrees = [
      { x: 120, y: 350, scale: 0.88, type: 'kapok', hasOrchid: true },
      { x: 420, y: 308, scale: 1.12, type: 'palm', hasOrchid: false },
      { x: 740, y: 304, scale: 1.06, type: 'bamboo', hasOrchid: false },
      { x: 1040, y: 380, scale: 1.28, type: 'kapok', hasOrchid: true },
      { x: 1360, y: 420, scale: 1.16, type: 'palm', hasOrchid: false },
      { x: 1680, y: 375, scale: 1.32, type: 'bamboo', hasOrchid: false },
      { x: 2020, y: 415, scale: 1.24, type: 'kapok', hasOrchid: true },
      { x: 2340, y: 385, scale: 1.26, type: 'palm', hasOrchid: false },
      { x: 2680, y: 420, scale: 1.15, type: 'bamboo', hasOrchid: false },
      { x: 3000, y: 390, scale: 1.32, type: 'kapok', hasOrchid: true },
      // Primer plano (Z mayor que el explorador en ciertos tramos)
      { x: 620, y: 580, scale: 1.42, type: 'palm', hasOrchid: false },
      { x: 1220, y: 590, scale: 1.46, type: 'kapok', hasOrchid: true },
      { x: 1780, y: 585, scale: 1.36, type: 'palm', hasOrchid: false },
      { x: 2420, y: 590, scale: 1.42, type: 'kapok', hasOrchid: true },
      { x: 2950, y: 580, scale: 1.36, type: 'palm', hasOrchid: false },
      // Sector Norte / Río y Dosel Alto
      { x: 650, y: 190, scale: 0.92, type: 'kapok', hasOrchid: true },
      { x: 1100, y: 180, scale: 1.02, type: 'palm', hasOrchid: false },
      { x: 1650, y: 190, scale: 1.06, type: 'bamboo', hasOrchid: false },
      { x: 2150, y: 185, scale: 1.18, type: 'kapok', hasOrchid: true },
      { x: 2750, y: 195, scale: 1.02, type: 'palm', hasOrchid: false },
      // Sector Sur / Humedal y Ruinas + Expansión Oriental de la Reserva (hasta x=5200, y=2100)
      { x: 850, y: 850, scale: 1.26, type: 'palm', hasOrchid: false },
      { x: 1450, y: 920, scale: 1.38, type: 'kapok', hasOrchid: true },
      { x: 2050, y: 880, scale: 1.32, type: 'bamboo', hasOrchid: false },
      { x: 2650, y: 960, scale: 1.42, type: 'kapok', hasOrchid: true },
      { x: 3200, y: 890, scale: 1.32, type: 'palm', hasOrchid: false },
      { x: 3560, y: 390, scale: 1.28, type: 'kapok', hasOrchid: true },
      { x: 3980, y: 420, scale: 1.22, type: 'palm', hasOrchid: false },
      { x: 4420, y: 380, scale: 1.34, type: 'bamboo', hasOrchid: false },
      { x: 4860, y: 410, scale: 1.30, type: 'kapok', hasOrchid: true },
      { x: 3680, y: 620, scale: 1.40, type: 'palm', hasOrchid: false },
      { x: 4260, y: 610, scale: 1.44, type: 'kapok', hasOrchid: true },
      { x: 4780, y: 595, scale: 1.36, type: 'palm', hasOrchid: false },
      { x: 1650, y: 1380, scale: 1.35, type: 'kapok', hasOrchid: true },
      { x: 2450, y: 1460, scale: 1.30, type: 'palm', hasOrchid: false },
      { x: 3350, y: 1420, scale: 1.38, type: 'bamboo', hasOrchid: false },
      { x: 4150, y: 1320, scale: 1.36, type: 'kapok', hasOrchid: true }
    ];

    // Pool reutilizable para ordenamiento Z (evita crear objetos cada frame)
    this._zRenderPool = [];

    // Vegetación tropical y rocas escénicas con profundidad 2.5D (helechos, bromelias, orquídeas, heliconias)
    this.scenicFlora = [
      { x: 130, y: 435, type: 'fern', scale: 1.12 },
      { x: 215, y: 392, type: 'orchid', scale: 0.96 },
      { x: 290, y: 535, type: 'rock', scale: 0.95 },
      { x: 445, y: 455, type: 'heliconia', scale: 1.05 },
      { x: 540, y: 430, type: 'bromeliad', scale: 1.04 },
      { x: 670, y: 545, type: 'fern', scale: 1.25 },
      { x: 790, y: 382, type: 'orchid', scale: 1.02 },
      { x: 890, y: 440, type: 'rock', scale: 1.1 },
      { x: 1015, y: 468, type: 'bromeliad', scale: 1.08 },
      { x: 1110, y: 535, type: 'fern', scale: 1.15 },
      { x: 1295, y: 385, type: 'heliconia', scale: 1.12 },
      { x: 1420, y: 445, type: 'bromeliad', scale: 1.05 },
      { x: 1560, y: 550, type: 'rock', scale: 1.2 },
      { x: 1690, y: 450, type: 'orchid', scale: 1.04 },
      { x: 1830, y: 430, type: 'fern', scale: 1.22 },
      { x: 1980, y: 540, type: 'bromeliad', scale: 1.1 },
      { x: 2140, y: 448, type: 'heliconia', scale: 1.08 },
      { x: 2310, y: 525, type: 'fern', scale: 1.18 },
      { x: 2490, y: 388, type: 'orchid', scale: 1.05 },
      { x: 2660, y: 455, type: 'bromeliad', scale: 1.12 },
      { x: 2840, y: 530, type: 'fern', scale: 1.2 },
      { x: 3040, y: 448, type: 'orchid', scale: 1.06 },
      { x: 1910, y: 890, type: 'heliconia', scale: 1.15 },
      { x: 2380, y: 920, type: 'bromeliad', scale: 1.15 }
    ];

    // Modo de juego, radar y seguimiento de secuencia del diario de campo
    this.recallMode = false;
    this.presentedSequence = [];
    this.userSelection = [];
    this.radarSweepAngle = 0;
    this.targetBeaconToInspect = null;
    this.feedbackEffectTimer = 0;
    this.lastFeedbackOutcome = null;

    // Obstáculos con colisiones físicas sólidas en coordenadas del mundo
    this.collisionTrees = [
      { x: 120, y: 350, r: 24 },
      { x: 420, y: 308, r: 26 },
      { x: 740, y: 304, r: 25 },
      { x: 1040, y: 380, r: 28 },
      { x: 1360, y: 420, r: 26 },
      { x: 1680, y: 375, r: 28 },
      { x: 2020, y: 415, r: 26 },
      { x: 2340, y: 385, r: 28 },
      { x: 2680, y: 420, r: 26 },
      { x: 3000, y: 390, r: 28 },
      { x: 620, y: 580, r: 30 },
      { x: 1220, y: 590, r: 32 },
      { x: 1780, y: 585, r: 28 },
      { x: 2420, y: 590, r: 30 },
      { x: 2950, y: 580, r: 28 },
      { x: 650, y: 190, r: 24 },
      { x: 1100, y: 180, r: 25 },
      { x: 1650, y: 190, r: 26 },
      { x: 2150, y: 185, r: 28 },
      { x: 2750, y: 195, r: 25 },
      { x: 850, y: 850, r: 26 },
      { x: 1450, y: 920, r: 28 },
      { x: 2050, y: 880, r: 28 },
      { x: 2650, y: 960, r: 30 },
      { x: 3200, y: 890, r: 28 }
    ];

    this.collisionBoulders = [
      { x: 290, y: 535, r: 28 },
      { x: 890, y: 440, r: 30 },
      { x: 1560, y: 550, r: 32 }
    ];

    // Corredor de descubrimiento cercado (x: 185..820, y: 350..510) y Puerta Física de Salida
    this.corridor = {
      xMin: 185,
      xMax: 820,
      yMin: 352,
      yMax: 508,
      centerY: 430
    };

    this.gate = {
      x: 820,
      y: 430,
      yMin: 352,
      yMax: 508,
      passageYMin: 386,
      passageYMax: 474,
      isOpen: false,
      crossed: false,
      openProgress: 0,
      completedCount: 0,
      totalRequired: 5
    };

    // Cinco letreros educativos de fauna real dentro del corredor cercado (entre x=240 y x=820)
    const signCoords = [
      { id: 'sign_1', animalId: 'toucan', x: 310, y: 382, trackType: 'bird' },
      { id: 'sign_2', animalId: 'monkey', x: 415, y: 474, trackType: 'paw' },
      { id: 'sign_3', animalId: 'macaw', x: 520, y: 382, trackType: 'bird' },
      { id: 'sign_4', animalId: 'frog', x: 625, y: 474, trackType: 'frog' },
      { id: 'sign_5', animalId: 'jaguar', x: 730, y: 382, trackType: 'feline' }
    ];

    this.fieldSigns = signCoords.map((cfg) => {
      const sp = getFaunaCatalogEntry(cfg.animalId);
      return {
        id: cfg.id,
        animalId: cfg.animalId,
        x: cfg.x,
        y: cfg.y,
        infoConsulted: false,
        soundPlayed: false,
        completed: false,
        discovered: false,
        triggered: false,
        soundRings: [],
        animal: sp,
        label: sp ? sp.habitat : cfg.animalId,
        proximityRadius: 110,
        discoveryRadius: 110,
        isPlayerNear: false,
        inspectAnimationTimer: 0,
        singingTimer: 0,
        celebrationTimer: 0,
        trackType: cfg.trackType
      };
    });

    // Alias de compatibilidad para consumidores que consulten soundBeacons
    this.soundBeacons = this.fieldSigns;

    // Grupos de encuentros activos de 3 animales en el Nivel 1
    this.activeEncounters = [];
    this._nearInteractable = null;
    this._lastInteractableKey = '';
    this._trailSegments = null;

    // Hitos acústicos del entorno selvático (laguna marina/estuario y cascada)
    this.waterLandmarks = [
      { name: 'laguna_manglar', x: 320, y: 580 },
      { name: 'cascada_ceibo', x: 1480, y: 380 },
      { name: 'rio_puente', x: 1720, y: 220 },
      { name: 'humedal_sur', x: 2150, y: 880 }
    ];
    this.canopyY = 220;
    this.spatialAudioTimer = 0;

    // Inicializar físicas elásticas (Squash & Stretch) en cada baliza de fauna
    this.soundBeacons.forEach((b) => {
      b.springScaleX = 1.0;
      b.springScaleY = 1.0;
      b.springVelX = 0;
      b.springVelY = 0;
      b.singingTimer = 0;
      b.celebrationTimer = 0;
      b.breathPhase = Math.random() * Math.PI * 2;
    });

    // Huellas dinámicas en el sendero, notas musicales flotantes y polen con parallax
    this.footprints = [];
    this.musicalNotes = [];
    this.pollenSpores = [];

    // Partículas (polvo de pasos, luciérnagas, polen dorado, polvo solar y detalles de sendero)
    this.particles = [];
    this.fireflies = [];
    this.leaves = [];
    this.sunMotes = [];
    this.trailPebbles = [];
    this.fallenLeaves = [];
    this.dappledLightPatches = [];
    this._initAmbientParticles();

    // Eventos y listeners
    this._bindControls();
    this.resize(this.canvas.clientWidth || 960, this.canvas.clientHeight || 540);
  }

  _initAmbientParticles() {
    // Luciérnagas y esporas bioluminiscentes en zonas de sombra bajo el dosel
    for (let i = 0; i < 42; i++) {
      const isEmerald = i % 3 === 0;
      this.fireflies.push({
        x: (i * 87 + 43) % this.worldWidth,
        y: 130 + ((i * 139) % 860),
        radius: 1.6 + (i % 4) * 0.65,
        alpha: 0.35 + (i % 5) * 0.13,
        phase: (i * 1.17) % (Math.PI * 2),
        speedX: -9 + (i % 7) * 3,
        speedY: -7 + (i % 5) * 3.5,
        color: isEmerald ? 'rgba(110, 231, 183, ' : 'rgba(254, 240, 138, ',
        coreColor: isEmerald ? '#ecfdf5' : '#fef9c3'
      });
    }

    // Hojas tropicales y motas de algodón de ceibo flotando y girando con el viento
    const leafPalette = ['#15803d', '#65a30d', '#84cc16', '#eab308', '#d97706', '#16a34a'];
    for (let i = 0; i < 28; i++) {
      this.leaves.push({
        x: (i * 131) % this.worldWidth,
        y: (i * 67) % 680,
        vx: 16 + (i % 6) * 4.2,
        vy: 15 + (i % 5) * 4.5,
        angle: (i * 0.85) % (Math.PI * 2),
        vAngle: -1.4 + (i % 7) * 0.45,
        tumblePhase: (i * 0.9) % (Math.PI * 2),
        tumbleSpeed: 2.2 + (i % 4) * 0.6,
        size: 5.5 + (i % 5) * 1.3,
        color: leafPalette[i % leafPalette.length],
        veinColor: i % 2 === 0 ? '#dcfce7' : '#fef08a'
      });
    }

    // Polen dorado y esporas flotantes del bosque seco tropical con profundidad Parallax
    for (let i = 0; i < 52; i++) {
      this.pollenSpores.push({
        x: (i * 73) % this.worldWidth,
        y: 110 + ((i * 113) % 980),
        radius: 1.2 + (i % 4) * 0.65,
        alpha: 0.25 + (i % 5) * 0.11,
        phase: (i * 0.77) % (Math.PI * 2),
        parallax: 0.82 + (i % 6) * 0.06,
        driftSpeed: 8 + (i % 5) * 3.2,
        tint: i % 4 === 0 ? 'rgba(167, 243, 208, ' : 'rgba(254, 240, 138, '
      });
    }

    // Motas de polvo luminoso en suspensión dentro de los haces solares ("God Rays")
    for (let i = 0; i < 36; i++) {
      this.sunMotes.push({
        beamIdx: i % 6,
        offsetX: ((i * 29) % 110) - 20,
        y: 20 + ((i * 61) % 660),
        radius: 1.1 + (i % 3) * 0.7,
        phase: i * 0.95,
        speedY: -6 - (i % 4) * 2.5
      });
    }

    // Claros de luz solar filtrada ("Dappled Light") sobre el suelo y el sendero
    for (let i = 0; i < 18; i++) {
      this.dappledLightPatches.push({
        x: 190 + i * 175 + ((i % 3) - 1) * 24,
        y: 395 + ((i * 37) % 65) - 25,
        rx: 38 + (i % 4) * 11,
        ry: 15 + (i % 3) * 5,
        rot: ((i % 5) - 2) * 0.08,
        phase: i * 0.7
      });
    }

    // Guijarros de arcilla/río y hojas secas caídas a lo largo de los senderos (pre-alocados)
    const dryLeafColors = ['#b45309', '#d97706', '#92400e', '#ca8a04', '#78350f'];
    const pebbleColors = ['#78716c', '#57534e', '#a8a29e', '#6c320a', '#44403c'];
    for (let i = 0; i < 68; i++) {
      const tx = 135 + i * 46 + ((i * 17) % 24);
      const side = (i % 2 === 0 ? 1 : -1) * (12 + ((i * 13) % 34));
      const baseTrailY = 415 + Math.sin(tx * 0.005) * 12;
      this.trailPebbles.push({
        x: tx,
        y: baseTrailY + side,
        rx: 2.2 + (i % 4) * 1.1,
        ry: 1.3 + (i % 3) * 0.7,
        rot: (i * 0.6) % Math.PI,
        color: pebbleColors[i % pebbleColors.length]
      });
      if (i % 2 === 0) {
        this.fallenLeaves.push({
          x: tx + 14,
          y: baseTrailY - side * 0.85,
          rx: 4.5 + (i % 3) * 1.4,
          ry: 2.2 + (i % 2) * 0.8,
          rot: (i * 1.1) % (Math.PI * 2),
          color: dryLeafColors[i % dryLeafColors.length]
        });
      }
    }
  }

  /**
   * Precarga una única instancia Image por cada especie del catálogo en el caché reutilizable.
   */
  preloadFaunaImages() {
    if (typeof Image === 'undefined') return Promise.resolve();
    const promises = FAUNA_SPECIES_IDS.map((id) => {
      if (this.faunaImageCache.has(id)) {
        const existing = this.faunaImageCache.get(id);
        if (existing && existing.complete && existing.naturalWidth > 0) {
          return Promise.resolve(existing);
        }
      }
      if (this.faunaImagePromises.has(id)) {
        return this.faunaImagePromises.get(id);
      }
      const sp = getFaunaCatalogEntry(id);
      if (!sp || !sp.imagePath) return Promise.resolve(null);
      const p = new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          img._ready = true;
          this.faunaImageCache.set(id, img);
          resolve(img);
        };
        img.onerror = () => {
          img._failed = true;
          resolve(null);
        };
        img.src = sp.imagePath;
        this.faunaImageCache.set(id, img);
      });
      this.faunaImagePromises.set(id, p);
      return p;
    });
    return Promise.all(promises);
  }

  /**
   * Obtiene la instancia Image en caché para una especie sin recrear objetos durante el render loop.
   */
  getFaunaImage(animalId) {
    const canonicalId = (animalId === 'howler') ? 'monkey' : ((animalId === 'dart_frog' || animalId === 'booby') ? 'frog' : animalId);
    const img = this.faunaImageCache.get(canonicalId);
    if (img && (img._ready || (img.complete && img.naturalWidth > 0))) {
      return img;
    }
    if (!img && typeof Image !== 'undefined' && FAUNA_CATALOG[canonicalId]) {
      this.preloadFaunaImages();
    }
    return null;
  }

  /**
   * Actualiza el estado físico de la puerta del corredor de descubrimiento.
   */
  setGateOpen(isOpen, completedCount = null) {
    if (!this.gate) return;
    const prevOpen = this.gate.isOpen;
    this.gate.isOpen = Boolean(isOpen);
    if (typeof completedCount === 'number') {
      this.gate.completedCount = completedCount;
    }
    if (!prevOpen && this.gate.isOpen) {
      this.triggerRadioPulse('#10b981');
    }
  }

  setGateCrossed(crossed = true) {
    if (!this.gate) return;
    this.gate.crossed = Boolean(crossed);
  }

  setActiveListeningAnimal(animalId, encounterId = null) {
    this.activeListeningAnimalId = animalId || null;
    if (encounterId !== undefined) {
      this.activeListeningEncounterId = encounterId;
    }
  }

  _isVisibleInCamera(x, y, marginX = 210, marginY = 190) {
    const halfW = (this.width || 960) * 0.5 + marginX;
    const halfH = (this.height || 540) * 0.5 + marginY;
    return (
      Math.abs(x - this.camera.x) <= halfW &&
      Math.abs(y - this.camera.y) <= halfH
    );
  }

  /**
   * Impulso elástico (Squash & Stretch) para el explorador o la fauna
   */
  triggerElasticImpulse(target, scaleX = 1.24, scaleY = 0.78) {
    if (!target) return;
    target.springScaleX = scaleX;
    target.springScaleY = scaleY;
  }

  /**
   * Emite ondas desde el radio transceptor del Guardián Juvenil
   */
  triggerRadioPulse(color = '#38bdf8') {
    if (!this.player) return;
    this.player.radioWaveRings.push({ radius: 6, alpha: 0.95, color });
    this.player.radioWaveRings.push({ radius: 16, alpha: 0.65, color });
    this.triggerElasticImpulse(this.player, 1.12, 0.90);
  }

  /**
   * Configura el modo de enfoque auditivo para proteger la memoria de trabajo en TDAH
   */
  setAuditoryFocusState(active, options = {}) {
    this.auditoryFocus.active = Boolean(active);
    this.auditoryFocus.targetIntensity = active ? 1.0 : 0.0;
    if (options.stepIndex !== undefined) this.auditoryFocus.activeStepIndex = options.stepIndex;
    if (options.totalSteps !== undefined) this.auditoryFocus.totalSteps = options.totalSteps;
    if (options.color) this.auditoryFocus.lastVocalColor = options.color;
    this.player.state = active ? 'listening' : (this.recallMode ? 'recalling' : 'exploring');
    this.camera.targetZoom = active ? 1.04 : 1.0;
  }

  /**
   * Activa o desactiva la brisa intensa del Nivel 3 (distractor ambiental)
   */
  setEnvironmentalWindBoost(enabled) {
    this.windField.targetGustIntensity = enabled ? 0.85 : 0.35;
  }

  /**
   * Calcula el desplazamiento de balanceo del viento en una coordenada (x, y)
   */
  _getWindSwayAt(x, y = 400, amplitude = 1.0) {
    const t = this.elapsedTime || 0;
    const gust = this.windField ? this.windField.gustIntensity : 0.35;
    const primary = Math.sin(t * 2.1 + x * 0.0045 + y * 0.002);
    const secondary = Math.cos(t * 3.7 - x * 0.008) * 0.35;
    return (primary + secondary) * (0.65 + gust * 0.95) * amplitude;
  }

  _bindControls() {
    this.onKeyDown = (e) => {
      if (!e || !e.key || this.isPaused || !this.isRunning) return;
      const key = e.key.toLowerCase();
      if (key === 'arrowup' || key === 'w') { this.input.keys.up = true; if (typeof e.preventDefault === 'function') e.preventDefault(); }
      if (key === 'arrowdown' || key === 's') { this.input.keys.down = true; if (typeof e.preventDefault === 'function') e.preventDefault(); }
      if (key === 'arrowleft' || key === 'a') { this.input.keys.left = true; if (typeof e.preventDefault === 'function') e.preventDefault(); }
      if (key === 'arrowright' || key === 'd') { this.input.keys.right = true; if (typeof e.preventDefault === 'function') e.preventDefault(); }
      if (key === 'enter' || key === ' ') {
        if (this.triggerNearestInteraction()) {
          if (typeof e.preventDefault === 'function') e.preventDefault();
          return;
        }
      }
      this._updateKeyboardVector();
    };

    this.onKeyUp = (e) => {
      if (!e || !e.key) return;
      const key = e.key.toLowerCase();
      if (key === 'arrowup' || key === 'w') this.input.keys.up = false;
      if (key === 'arrowdown' || key === 's') this.input.keys.down = false;
      if (key === 'arrowleft' || key === 'a') this.input.keys.left = false;
      if (key === 'arrowright' || key === 'd') this.input.keys.right = false;
      this._updateKeyboardVector();
    };

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('keydown', this.onKeyDown);
      window.addEventListener('keyup', this.onKeyUp);
    }
  }

  _updateKeyboardVector() {
    let dx = 0;
    let dy = 0;
    if (this.input.keys.left) dx -= 1;
    if (this.input.keys.right) dx += 1;
    if (this.input.keys.up) dy -= 1;
    if (this.input.keys.down) dy += 1;

    if (dx !== 0 || dy !== 0) {
      this.player.targetPoint = null; // Interrumpir tap-to-move al pulsar teclas
      const len = Math.hypot(dx, dy) || 1;
      this.input.moveX = dx / len;
      this.input.moveY = dy / len;
    } else {
      this.input.moveX = 0;
      this.input.moveY = 0;
    }
  }

  setJoystickVector(x, y) {
    this.joystickActive = (x !== 0 || y !== 0);
    this.player.targetPoint = null;
    this.input.moveX = Math.max(-1, Math.min(1, x));
    this.input.moveY = Math.max(-1, Math.min(1, y));
  }

  resize(w, h) {
    if (w <= 0 || h <= 0) return;
    this.width = w;
    this.height = h;
    this.canvas.width = w;
    this.canvas.height = h;
  }

  start() {
    if (this.isDestroyed) return;
    this.isRunning = true;
    this.isPaused = false;
    this.lastTime = performance.now();
    this._loop();
  }

  pause() {
    this.isPaused = true;
  }

  resume() {
    if (!this.isRunning || this.isDestroyed) return;
    this.isPaused = false;
    this.lastTime = performance.now();
  }

  stop() {
    this.isRunning = false;
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
  }

  destroy() {
    this.stop();
    this.isDestroyed = true;
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('keydown', this.onKeyDown);
      window.removeEventListener('keyup', this.onKeyUp);
    }
    if (this.canvas && typeof this.canvas.removeEventListener === 'function') {
      if (this.onCanvasClick) this.canvas.removeEventListener('pointerdown', this.onCanvasClick);
      if (this.onCanvasTouchStart) this.canvas.removeEventListener('touchstart', this.onCanvasTouchStart);
    }
    if (this.jungle3D && typeof this.jungle3D.dispose === 'function') {
      this.jungle3D.dispose();
    }
    this.jungle3D = null;
  }

  _ensureJungle3D() {
    if (this.jungle3D !== undefined) return this.jungle3D;
    try {
      const r3d = new Jungle3DRenderer(this.width, this.height);
      this.jungle3D = (r3d && r3d.available) ? r3d : null;
    } catch (_) {
      this.jungle3D = null;
    }
    return this.jungle3D;
  }

  _loop() {
    if (!this.isRunning || this.isDestroyed) return;
    const now = performance.now();
    const dt = Math.min((now - this.lastTime) / 1000, 0.08); // Clamp a 80ms para evitar saltos
    this.lastTime = now;
    this.elapsedTime = (this.elapsedTime || 0) + dt;

    if (!this.isPaused) {
      this.update(dt);
      this.render();
    }

    this.animFrameId = requestAnimationFrame(() => this._loop());
  }

  _cubicBezier(p0, p1, p2, p3, t) {
    const mt = 1 - t;
    return mt * mt * mt * p0 + 3 * mt * mt * t * p1 + 3 * mt * t * t * p2 + t * t * t * p3;
  }

  getRiverCenterY(x) {
    if (x < 450) return 220;
    if (x > 3400) return 190;
    if (x <= 2100) {
      const t = (x - 450) / (2100 - 450);
      return this._cubicBezier(220, 180, 250, 190, t);
    } else {
      const t = (x - 2100) / (3400 - 2100);
      return this._cubicBezier(190, 160, 220, 190, t);
    }
  }

  _ensureTrailSegments() {
    if (this._trailSegments) return this._trailSegments;
    const segments = [];
    const sampleBezier = (x0, y0, cx1, cy1, cx2, cy2, x3, y3, steps = 28) => {
      let prevX = x0;
      let prevY = y0;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const u = 1 - t;
        const x = u * u * u * x0 + 3 * u * u * t * cx1 + 3 * u * t * t * cx2 + t * t * t * x3;
        const y = u * u * u * y0 + 3 * u * u * t * cy1 + 3 * u * t * t * cy2 + t * t * t * y3;
        segments.push({ x1: prevX, y1: prevY, x2: x, y2: y });
        prevX = x;
        prevY = y;
      }
    };

    // A. Sendero Principal
    sampleBezier(120, 430, 340, 400, 480, 410, 780, 420);
    sampleBezier(780, 420, 1040, 430, 1380, 390, 1680, 410);
    sampleBezier(1680, 410, 1980, 430, 2260, 395, 2560, 415);
    sampleBezier(2560, 415, 2840, 435, 3080, 410, 3320, 430);
    sampleBezier(3320, 430, 3780, 445, 4320, 395, 5020, 430);

    // B. Sendero Norte
    sampleBezier(880, 415, 920, 320, 1100, 230, 1245, 220);
    sampleBezier(1520, 220, 1740, 210, 2050, 240, 2350, 215);
    sampleBezier(2350, 215, 2850, 195, 3550, 235, 4450, 215);

    // C. Sendero Sur (incluye cruce sobre la laguna / estanque)
    sampleBezier(1450, 410, 1520, 580, 1680, 840, 1850, 960);
    sampleBezier(1850, 960, 2100, 1180, 2520, 1180, 2780, 960);
    sampleBezier(2780, 960, 2940, 820, 3080, 560, 3180, 430);
    sampleBezier(2320, 1120, 2650, 1480, 3450, 1680, 4250, 1360);
    sampleBezier(4250, 1360, 4650, 1140, 4880, 740, 5020, 430);

    this._trailSegments = segments;
    return segments;
  }

  isOnTrailPath(x, y, halfWidth = 42) {
    const segments = this._ensureTrailSegments();
    const maxDistSq = halfWidth * halfWidth;
    for (let i = 0; i < segments.length; i++) {
      const s = segments[i];
      const dx = s.x2 - s.x1;
      const dy = s.y2 - s.y1;
      const lenSq = dx * dx + dy * dy;
      let t = 0;
      if (lenSq > 0) {
        t = Math.max(0, Math.min(1, ((x - s.x1) * dx + (y - s.y1) * dy) / lenSq));
      }
      const projX = s.x1 + t * dx;
      const projY = s.y1 + t * dy;
      const distSq = (x - projX) * (x - projX) + (y - projY) * (y - projY);
      if (distSq <= maxDistSq) {
        return true;
      }
    }
    return false;
  }

  isObstacleAt(x, y, radius = 12) {
    // 1. Límites estrictos del mundo explorable ampliado (5400 x 2400)
    if (x - radius < 80 || x + radius > this.worldWidth - 80 || y - radius < 130 || y + radius > this.worldHeight - 140) {
      return true;
    }

    // 2. Cabaña del Guía Guardaparque (Centro: 140, 410)
    // Muros exteriores sólidos con entrada/puerta transitable hacia el sendero
    if (x >= 55 - radius && x <= 225 + radius && y >= 320 - radius && y <= 420 + radius) {
      const inDoorway = (x >= 120 && x <= 160 && y >= 355 && y <= 425);
      if (!inDoorway) {
        // Pared trasera de madera
        if (y >= 320 - radius && y <= 355) return true;
        // Pared lateral izquierda
        if (x >= 55 - radius && x <= 120 && y >= 345 && y <= 420) return true;
        // Pared lateral derecha
        if (x >= 160 && x <= 225 + radius && y >= 345 && y <= 420) return true;
      }
    }

    // 3. Río Amazonas y Puente Colgante Funcional (x: 1250 a 1520)
    if (x >= 450 - radius && x <= 3400 + radius) {
      const ry = this.getRiverCenterY(x);
      // El puente permite cruzar exclusivamente sobre su superficie transitable (incluyendo accesos)
      const onBridgeDeck = (x >= 1240 && x <= 1530 && y >= 195 && y <= 245);
      if (onBridgeDeck) {
        return false;
      }
      // Barandillas superior e inferior del puente (sin bloquear entrada izquierda ni salida derecha)
      if (x >= 1240 && x <= 1530 && ((y >= 180 && y < 195) || (y > 245 && y <= 260))) {
        return true;
      }
      // Agua profunda del río fuera del puente (infranqueable)
      if (Math.abs(y - ry) <= 52 + radius) {
        return true;
      }
    }

    // Todo lugar donde esté dibujado el sendero es caminable (incluyendo el camino sobre el estanque/laguna)
    const onTrail = this.isOnTrailPath(x, y, 42);

    // 4. Laguna profunda de los Humedales (Sector Sur)
    if (!onTrail) {
      const ldx = x - 2150;
      const ldy = y - 1050;
      if ((ldx * ldx) / (380 * 380) + (ldy * ldy) / (170 * 170) <= 1.0) {
        return true;
      }
    }

    // 5. Troncos de árboles sólidos (sin bloquear el sendero)
    if (!onTrail && this.collisionTrees) {
      for (let i = 0; i < this.collisionTrees.length; i++) {
        const t = this.collisionTrees[i];
        if (Math.hypot(x - t.x, y - t.y) < t.r + radius) {
          return true;
        }
      }
    }

    // 6. Rocas y peñascos sólidos (sin bloquear el sendero)
    if (!onTrail && this.collisionBoulders) {
      for (let i = 0; i < this.collisionBoulders.length; i++) {
        const b = this.collisionBoulders[i];
        if (Math.hypot(x - b.x, y - b.y) < b.r + radius) {
          return true;
        }
      }
    }

    // 7. Corredor de descubrimiento cercado (x <= 828 o antes de cruzar la puerta)
    if (this.corridor && (x <= this.corridor.xMax + 8 || (this.gate && !this.gate.crossed))) {
      if (y - radius < this.corridor.yMin || y + radius > this.corridor.yMax) {
        return true;
      }
    }

    // 8. Puerta Física de Salida del Corredor (x = 820)
    if (this.gate) {
      if (!this.gate.isOpen) {
        // Mientras la puerta esté cerrada, es imposible cruzar x = 820 o rodearla
        if (x + radius > this.gate.x - 8) {
          return true;
        }
      } else {
        // Con la puerta abierta, los pilares laterales (fuera del vano central) siguen siendo sólidos
        if (Math.abs(x - this.gate.x) < 12 + radius) {
          if (y - radius < this.gate.passageYMin || y + radius > this.gate.passageYMax) {
            return true;
          }
        }
      }
    }

    return false;
  }

  update(dt) {
    // 1. Movimiento del jugador con inercia física y aceleración suave
    let moveX = this.input.moveX;
    let moveY = this.input.moveY;

    const isMoving = Math.abs(moveX) > 0.04 || Math.abs(moveY) > 0.04;
    this.player.isMoving = isMoving;

    if (isMoving) {
      const targetVx = moveX * this.player.speed;
      const targetVy = moveY * this.player.speed * 0.72; // Perspectiva 2.5D en eje vertical
      // Aceleración con inercia orgánica (respuesta con masa y momentum)
      this.player.vx += (targetVx - this.player.vx) * Math.min(1, dt * 11);
      this.player.vy += (targetVy - this.player.vy) * Math.min(1, dt * 11);

      // Resolución de colisiones sólida en coordenadas del mundo
      // Separación independiente por ejes (X e Y) para garantizar deslizamiento diagonal continuo sin trabas
      const pRadius = 12 * (this.player.depthScale || 1.0);
      const stepX = this.player.vx * dt;
      const stepY = this.player.vy * dt;

      // Eje X independiente
      const nextX = this.player.x + stepX;
      if (!this.isObstacleAt(nextX, this.player.y, pRadius)) {
        this.player.x = nextX;
      } else {
        this.player.vx = 0;
      }

      // Eje Y independiente
      const nextY = this.player.y + stepY;
      if (!this.isObstacleAt(this.player.x, nextY, pRadius)) {
        this.player.y = nextY;
      } else {
        this.player.vy = 0;
      }

      if (Math.abs(moveX) > 0.06) {
        this.player.facing = moveX > 0 ? 1 : -1;
      }

      const currentSpeed = Math.hypot(this.player.vx, this.player.vy);
      const prevStrideStep = Math.floor((this.player.walkPhase || 0) / Math.PI);
      this.player.walkPhase += dt * (8.5 + currentSpeed / 20);
      const currStrideStep = Math.floor(this.player.walkPhase / Math.PI);

      // Squash & Stretch rítmico en cada apoyo de paso + balanceo elástico de mochila
      if (currStrideStep !== prevStrideStep) {
        this.player.springVelX += 0.95;
        this.player.springVelY -= 0.95;
      }

      // Inclinación corporal dinámica hacia el avance según velocidad
      const speedNorm = Math.min(1, currentSpeed / this.player.speed);
      const targetLean = (Math.abs(this.player.vx) / this.player.speed) * 0.14 + speedNorm * 0.04;
      this.player.leanAngle += (targetLean - (this.player.leanAngle || 0)) * Math.min(1, dt * 10);

      // Comprobar si el jugador pisa un charco reflectante
      let inPuddle = false;
      for (const pud of this.puddles) {
        const pdx = this.player.x - pud.x;
        const pdy = this.player.y - pud.y;
        if ((pdx * pdx) / (pud.rx * pud.rx) + (pdy * pdy) / (pud.ry * pud.ry) < 1.05) {
          inPuddle = true;
          this.player.waterRippleTimer = (this.player.waterRippleTimer || 0) + dt;
          if (this.player.waterRippleTimer > 0.14) {
            this.player.waterRippleTimer = 0;
            pud.ripples.push({ rx: 6, ry: 2.2, alpha: 0.9 });
            // Gotas de salpicadura de agua translúcida
            for (let s = 0; s < 2; s++) {
              this.particles.push({
                x: this.player.x + (Math.random() - 0.5) * 10,
                y: this.player.y + 4,
                vx: (Math.random() - 0.5) * 35,
                vy: -20 - Math.random() * 25,
                radius: (1.5 + Math.random() * 1.5) * (this.player.depthScale || 1),
                alpha: 0.75,
                color: 'rgba(224, 242, 254, '
              });
            }
          }
          break;
        }
      }
      this.player.inPuddle = inPuddle;
      if (inPuddle) {
        this.player.wetBootsTimer = 2.8;
      } else if (this.player.wetBootsTimer > 0) {
        this.player.wetBootsTimer = Math.max(0, this.player.wetBootsTimer - dt);
      }

      // Huellas dinámicas de botas de guardaparque en el sendero (Game Feel / Juice)
      this.player.footprintTimer = (this.player.footprintTimer || 0) + dt;
      if (this.player.footprintTimer > 0.19) {
        this.player.footprintTimer = 0;
        this.player.footprintSide = (this.player.footprintSide || 1) * -1;
        const moveAngle = Math.atan2(this.player.vy, this.player.vx);
        const perpX = -Math.sin(moveAngle) * 4.5 * this.player.footprintSide;
        const perpY = Math.cos(moveAngle) * 2.8 * this.player.footprintSide;
        this.footprints.push({
          x: this.player.x + perpX,
          y: this.player.y + 4 + perpY,
          angle: moveAngle,
          scale: this.player.depthScale || 1.0,
          alpha: inPuddle || this.player.wetBootsTimer > 0 ? 0.72 : 0.48,
          isWet: inPuddle || this.player.wetBootsTimer > 0
        });
        if (this.footprints.length > 45) {
          this.footprints.shift();
        }
      }

      // Partículas de polvo de pasos en tierra seca si no está en un charco
      if (!inPuddle) {
        this.player.dustTimer += dt;
        if (this.player.dustTimer > 0.13) {
          this.player.dustTimer = 0;
          this.particles.push({
            x: this.player.x - this.player.facing * 9 + (Math.random() - 0.5) * 8,
            y: this.player.y + 5,
            vx: -this.player.vx * 0.15 + (Math.random() - 0.5) * 8,
            vy: -12 + Math.random() * -7,
            radius: (2.2 + Math.random() * 2.2) * (this.player.depthScale || 1),
            alpha: 0.6,
            color: 'rgba(180, 130, 80, '
          });
        }
      }
    } else {
      // Si acaba de detenerse, pequeño squash elástico de asentamiento
      if (Math.hypot(this.player.vx, this.player.vy) > 45) {
        this.triggerElasticImpulse(this.player, 1.08, 0.93);
      }
      // Amortiguación gradual (desaceleración suave en reposo)
      this.player.vx *= Math.max(0, 1 - dt * 10);
      this.player.vy *= Math.max(0, 1 - dt * 10);
      this.player.leanAngle *= Math.max(0, 1 - dt * 8);
      this.player.idlePhase = (this.player.idlePhase || 0) + dt * 2.4;
      this.player.walkPhase = 0;
      this.player.inPuddle = false;
    }

    // Actualizar físicas elásticas (Hooke's law spring-damper) del Niño Explorador
    const kSpring = 165;
    const dSpring = 13;
    const breathTargetX = 1.0 + Math.sin(this.player.idlePhase || 0) * 0.024;
    const breathTargetY = 1.0 - Math.sin(this.player.idlePhase || 0) * 0.024;
    this.player.springVelX += (breathTargetX - (this.player.springScaleX || 1)) * kSpring * dt;
    this.player.springVelY += (breathTargetY - (this.player.springScaleY || 1)) * kSpring * dt;
    this.player.springVelX *= Math.max(0, 1 - dSpring * dt);
    this.player.springVelY *= Math.max(0, 1 - dSpring * dt);
    this.player.springScaleX = (this.player.springScaleX || 1) + this.player.springVelX * dt;
    this.player.springScaleY = (this.player.springScaleY || 1) + this.player.springVelY * dt;

    // Salto de micro-celebración del explorador
    if (this.player.celebrationTimer > 0) {
      this.player.celebrationTimer = Math.max(0, this.player.celebrationTimer - dt);
      this.player.jumpOffset = Math.abs(Math.sin(this.player.celebrationTimer * Math.PI * 3.5)) * 14;
    } else {
      this.player.jumpOffset *= Math.max(0, 1 - dt * 12);
    }

    // Transición suave de pose de escucha (mano en el oído / radio activo)
    const wantEarCup = (this.player.state === 'listening' || this.auditoryFocus.active) ? 1.0 : 0.0;
    this.player.earCupBlend = (this.player.earCupBlend || 0) + (wantEarCup - (this.player.earCupBlend || 0)) * Math.min(1, dt * 8);

    // Ondas del radio transceptor en la mochila
    if (this.player.radioWaveRings) {
      for (let i = this.player.radioWaveRings.length - 1; i >= 0; i--) {
        const rw = this.player.radioWaveRings[i];
        rw.radius += dt * 52;
        rw.alpha -= dt * 0.75;
        if (rw.alpha <= 0) this.player.radioWaveRings.splice(i, 1);
      }
    }

    // Desvanecimiento gradual de huellas en el sendero
    for (let i = this.footprints.length - 1; i >= 0; i--) {
      this.footprints[i].alpha -= dt * 0.065;
      if (this.footprints[i].alpha <= 0.02) {
        this.footprints.splice(i, 1);
      }
    }

    // Actualizar campo de viento y cortina de enfoque auditivo TDAH
    if (this.windField) {
      this.windField.phase += dt * 1.8;
      this.windField.gustIntensity += (this.windField.targetGustIntensity - this.windField.gustIntensity) * Math.min(1, dt * 2.5);
    }
    if (this.auditoryFocus) {
      this.auditoryFocus.pulsePhase += dt * 3.2;
      this.auditoryFocus.intensity += (this.auditoryFocus.targetIntensity - this.auditoryFocus.intensity) * Math.min(1, dt * 5.0);
    }

    // Actualizar ondas de agua de los charcos
    this.puddles.forEach(pud => {
      for (let i = pud.ripples.length - 1; i >= 0; i--) {
        const r = pud.ripples[i];
        r.rx += dt * 32;
        r.ry = r.rx * 0.35;
        r.alpha -= dt * 0.8;
        if (r.alpha <= 0) {
          pud.ripples.splice(i, 1);
        }
      }
    });

    // Parpadeo ocular natural del explorador
    this.player.blinkTimer = (this.player.blinkTimer || 0) + dt;
    if (this.player.blinkTimer > 3.4) {
      this.player.isBlinking = true;
      if (this.player.blinkTimer > 3.58) {
        this.player.isBlinking = false;
        this.player.blinkTimer = 0;
      }
    }

    // Confinar al mundo transitable y respetar corredor cercado y puerta física
    let maxWorldX = this.worldWidth - 80;
    if (this.gate && !this.gate.isOpen) {
      maxWorldX = this.gate.x - 18;
    }
    this.player.x = Math.max(80, Math.min(maxWorldX, this.player.x));
    if (this.corridor && (!this.gate || !this.gate.crossed) && this.player.x <= this.corridor.xMax + 8) {
      this.player.y = Math.max(this.corridor.yMin + 12, Math.min(this.corridor.yMax - 12, this.player.y));
    } else {
      this.player.y = Math.max(130, Math.min(this.worldHeight - 140, this.player.y));
    }

    // Animar apertura de la puerta física y detectar cruce real hacia el Nivel 1
    if (this.gate) {
      const targetProgress = this.gate.isOpen ? 1.0 : 0.0;
      this.gate.openProgress = (this.gate.openProgress || 0) + (targetProgress - (this.gate.openProgress || 0)) * Math.min(1, dt * 6.5);
      if (this.gate.isOpen && !this.gate.crossed && this.player.x > this.gate.x + 14) {
        this.gate.crossed = true;
        if (this.options && typeof this.options.onGateCrossed === 'function') {
          this.options.onGateCrossed();
        }
      }
    }

    // Cálculo dinámico de escala según la profundidad en perspectiva 2.5D
    const depthRatio = Math.max(0, Math.min(1, (this.player.y - 190) / (1150 - 190)));
    this.player.depthScale = 0.88 + depthRatio * 0.42;

    // 2. Cámara sigue suavemente al jugador
    this.camera.targetX = this.player.x;
    this.camera.targetY = this.player.y;

    this.camera.x += (this.camera.targetX - this.camera.x) * this.camera.lerpSpeed;
    this.camera.y += (this.camera.targetY - this.camera.y) * this.camera.lerpSpeed;

    // Confinar cámara a los límites del mundo
    const halfW = this.width / 2;
    const halfH = this.height / 2;
    this.camera.x = Math.max(halfW, Math.min(this.worldWidth - halfW, this.camera.x));
    this.camera.y = Math.max(halfH, Math.min(this.worldHeight - halfH, this.camera.y));

    // Giro continuo del radar táctico
    this.radarSweepAngle = (this.radarSweepAngle || 0) + dt * 2.8;
    if (this.feedbackEffectTimer > 0) this.feedbackEffectTimer -= dt;

    // 3. Actualizar los 5 letreros (fieldSigns) sin abrir modales ni reproducir sonidos por proximidad
    const px = this.player.x;
    const py = this.player.y;
    const now = this.elapsedTime || 0;

    (this.fieldSigns || []).forEach((b) => {
      if (b.inspectAnimationTimer > 0) {
        b.inspectAnimationTimer -= dt;
      }
      if (b.singingTimer > 0) {
        b.singingTimer = Math.max(0, b.singingTimer - dt);
      }
      if (b.celebrationTimer > 0) {
        b.celebrationTimer = Math.max(0, b.celebrationTimer - dt);
      }

      for (let i = b.soundRings.length - 1; i >= 0; i--) {
        const ring = b.soundRings[i];
        ring.radius += dt * 90;
        ring.alpha -= dt * 0.45;
        if (ring.alpha <= 0) {
          b.soundRings.splice(i, 1);
        }
      }

      const dx = b.x - px;
      const dy = (b.y - py) * 1.15;
      const dist = Math.hypot(dx, dy);
      b.isPlayerNear = dist < (b.proximityRadius || 110);
    });

    // Actualización periódica suave del paisaje sonoro espacial (río y dosel)
    this.spatialAudioTimer = (this.spatialAudioTimer || 0) + dt;
    if (this.spatialAudioTimer >= 0.08) {
      this.spatialAudioTimer = 0;
      this._updateEnvironmentalSpatialAudio(px, py);
    }

    // 3.5. Calcular elemento o desafío interactuable más cercano para el botón derecho de interacción
    let nextInteractable = null;
    if (this.gate && this.gate.crossed && this.activeEncounters && this.activeEncounters.length > 0) {
      let bestEncDist = Infinity;
      for (let i = 0; i < this.activeEncounters.length; i++) {
        const enc = this.activeEncounters[i];
        if (enc.completed) continue;
        const dist = Math.hypot(px - enc.x, py - enc.y);
        if (dist <= 155 && dist < bestEncDist) {
          bestEncDist = dist;
          nextInteractable = {
            key: `encounter:${enc.id}`,
            type: 'encounter',
            label: 'Desafío',
            icon: '🎵',
            encounter: enc
          };
        }
      }
    }

    if (!nextInteractable) {
      let bestSignDist = Infinity;
      for (let i = 0; i < (this.fieldSigns || []).length; i++) {
        const s = this.fieldSigns[i];
        if (!s.isPlayerNear) continue;
        const dist = Math.hypot(s.x - px, (s.y - py) * 1.15);
        if (dist < bestSignDist) {
          bestSignDist = dist;
          nextInteractable = {
            key: `sign:${s.id || s.animalId}`,
            type: 'sign',
            label: 'Consultar',
            icon: '📖',
            sign: s
          };
        }
      }
    }

    if (!nextInteractable && Math.hypot(px - 140, py - 415) < 115) {
      nextInteractable = {
        key: 'cabin:guide',
        type: 'cabin',
        label: 'Cabaña',
        icon: '🏕️'
      };
    }

    this._nearInteractable = nextInteractable;
    const nextKey = nextInteractable ? nextInteractable.key : '';
    if (nextKey !== this._lastInteractableKey) {
      this._lastInteractableKey = nextKey;
      if (this.options && typeof this.options.onInteractableChange === 'function') {
        this.options.onInteractableChange(nextInteractable);
      }
    }

    // 4. Actualizar partículas
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.alpha -= dt * 1.2;
      p.radius = Math.max(0.5, p.radius - dt * 2);
      if (p.alpha <= 0) this.particles.splice(i, 1);
    }

    // Luciérnagas
    this.fireflies.forEach(f => {
      f.phase += dt * 2.5;
      f.x += (f.speedX + Math.sin(f.phase) * 15) * dt;
      f.y += (f.speedY + Math.cos(f.phase * 0.8) * 12) * dt;
      if (f.x < 0) f.x = this.worldWidth;
      if (f.x > this.worldWidth) f.x = 0;
      if (f.y < 80) f.y = 550;
      if (f.y > 580) f.y = 100;
    });

    // Hojas reactivas al campo de viento orgánico con rotación y giro 3D (tumble)
    const windBoost = this.windField ? (0.8 + this.windField.gustIntensity * 1.4) : 1.0;
    this.leaves.forEach(l => {
      l.x += (l.vx * windBoost + Math.sin(this.elapsedTime * 2.2 + l.y * 0.022) * 18) * dt;
      l.y += (l.vy + Math.cos(this.elapsedTime * 1.7 + l.x * 0.01) * 4) * dt;
      l.angle += l.vAngle * windBoost * dt;
      l.tumblePhase = (l.tumblePhase || 0) + (l.tumbleSpeed || 2.5) * dt;
      if (l.y > 720) {
        l.y = -20;
        l.x = (l.x + 370) % this.worldWidth;
      }
      if (l.x > this.worldWidth) l.x = 0;
    });

    // Polvo luminoso en suspensión dentro de los rayos de sol
    if (this.sunMotes) {
      this.sunMotes.forEach(m => {
        m.phase += dt * 1.8;
        m.y += m.speedY * dt;
        if (m.y < 10) m.y = 660;
      });
    }

    // Polen dorado y esporas flotantes con brisa
    if (this.pollenSpores) {
      this.pollenSpores.forEach(sp => {
        sp.phase += dt * 1.9;
        sp.x += (sp.driftSpeed * windBoost + Math.sin(sp.phase) * 12) * dt;
        sp.y += Math.cos(sp.phase * 0.85) * 9 * dt;
        if (sp.x > this.worldWidth) sp.x = 0;
        if (sp.x < 0) sp.x = this.worldWidth;
      });
    }

    // Notas musicales y símbolos de celebración flotantes
    if (this.musicalNotes) {
      for (let i = this.musicalNotes.length - 1; i >= 0; i--) {
        const n = this.musicalNotes[i];
        n.x += (n.vx + Math.sin(this.elapsedTime * 5 + i) * 15) * dt;
        n.y += n.vy * dt;
        n.scale = Math.min(1.25, n.scale + dt * 1.4);
        n.alpha -= dt * 0.68;
        if (n.alpha <= 0) this.musicalNotes.splice(i, 1);
      }
    }
  }

  _triggerPositionalBeaconVocalization(beacon, dx, dy, dist) {
    const animal = beacon.animal || beacon.defaultAnimal;
    if (!animal) return;
    beacon.lastVocalizeTime = this.elapsedTime || 0;

    // Disparar ondas acústicas en el canvas 2.5D
    beacon.soundRings.push({ radius: 14, alpha: 1.0 });
    beacon.soundRings.push({ radius: 36, alpha: 0.85 });

    const pan = Math.max(-0.85, Math.min(0.85, dx / 380));
    const AudioEngineInstance = (typeof window !== 'undefined' && window.audioEngine) ||
      (typeof globalThis !== 'undefined' && globalThis.audioEngine);

    if (AudioEngineInstance && typeof AudioEngineInstance.playPositionalAnimalSound === 'function') {
      AudioEngineInstance.playPositionalAnimalSound(animal.id, {
        distance: dist,
        pan,
        maxDistance: 600
      });
    }
  }

  _updateEnvironmentalSpatialAudio(px, py) {
    const AudioEngineInstance = (typeof window !== 'undefined' && window.audioEngine) ||
      (typeof globalThis !== 'undefined' && globalThis.audioEngine);
    if (!AudioEngineInstance || typeof AudioEngineInstance.updateJungleSpatialAmbience !== 'function') return;

    let minWaterDist = Infinity;
    let closestWaterDx = 0;
    (this.waterLandmarks || []).forEach(w => {
      const wdx = w.x - px;
      const wdy = w.y - py;
      const d = Math.hypot(wdx, wdy);
      if (d < minWaterDist) {
        minWaterDist = d;
        closestWaterDx = wdx;
      }
    });

    const riverPan = Math.max(-0.85, Math.min(0.85, closestWaterDx / 400));
    const canopyDist = Math.max(0, py - (this.canopyY || 220));
    const canopyPan = Math.max(-0.4, Math.min(0.4, (px - this.worldWidth / 2) / 800));

    AudioEngineInstance.updateJungleSpatialAmbience({
      riverDistance: minWaterDist,
      riverPan,
      canopyDistance: canopyDist,
      canopyPan
    });
  }

  triggerSoundBeacon(index, animalName, animalEmoji, animalId) {
    if (index >= 0 && index < this.soundBeacons.length) {
      const beacon = this.soundBeacons[index];
      let id = animalId;
      if (!id) {
        const lower = (animalName || '').toLowerCase();
        if (lower.includes('tucán') || lower.includes('toucan')) id = 'toucan';
        else if (lower.includes('mono') || lower.includes('monkey')) id = 'monkey';
        else if (lower.includes('guacamayo') || lower.includes('macaw')) id = 'macaw';
        else if (lower.includes('rana') || lower.includes('frog')) id = 'frog';
        else if (lower.includes('jaguar')) id = 'jaguar';
      }
      beacon.animal = { id: id || 'toucan', name: animalName, emoji: animalEmoji };
      beacon.triggered = true;
      beacon.singingTimer = 1.15;
      beacon.triggerTime = this.elapsedTime || 0;
      beacon.lastVocalizeTime = this.elapsedTime || 0; // Evitar duplicar llamada inmediata de proximidad
      beacon.soundRings.push({ radius: 10, alpha: 1.0 });
      beacon.soundRings.push({ radius: 28, alpha: 0.85 });
      beacon.soundRings.push({ radius: 46, alpha: 0.65 });

      // Impulso elástico (Squash & Stretch) al cantar + notas musicales flotantes
      this.triggerElasticImpulse(beacon, 0.80, 1.28);
      this.triggerRadioPulse('#34d399');
      const symbols = ['♪', '♫', '♬'];
      for (let n = 0; n < 3; n++) {
        this.musicalNotes.push({
          x: beacon.x + (n - 1) * 16,
          y: beacon.y - 68 - n * 6,
          vx: (n - 1) * 18,
          vy: -42 - n * 10,
          symbol: symbols[n % symbols.length],
          color: '#fde047',
          scale: 0.75,
          alpha: 1.0
        });
      }
    }
  }

  _inspectBeacon(beacon) {
    if (!beacon) return;
    const animalId = beacon.animalId || beacon.animal?.id;
    if (!animalId) return;

    beacon.inspectAnimationTimer = 0.85;

    if (this.options && typeof this.options.onSignSelect === 'function') {
      this.options.onSignSelect(beacon);
    } else if (this.options && typeof this.options.onAnimalInspect === 'function') {
      this.options.onAnimalInspect(animalId, beacon);
    }
  }

  startRecallMode(sequence) {
    this.recallMode = true;
    this.presentedSequence = sequence || [];
    this.userSelection = [];
    this.player.state = 'recalling';
  }

  updateDiscoveredSequence(selection) {
    this.userSelection = selection || [];
  }

  showTrialFeedback(result) {
    this.lastFeedbackOutcome = result;
    this.feedbackEffectTimer = 1.6;
    this.setAuditoryFocusState(false);

    if (result && result.isSuccess) {
      // Micro-celebración sincronizada: salto alegre del Guardián y de los animales cercanos
      this.player.celebrationTimer = 1.25;
      this.triggerElasticImpulse(this.player, 0.84, 1.24);
      this.triggerRadioPulse('#fde047');

      this.soundBeacons.forEach((b) => {
        b.celebrationTimer = 1.25;
        this.triggerElasticImpulse(b, 0.82, 1.26);
      });

      const celebrationIcons = ['⭐', '💚', '🎵', '✨'];
      for (let i = 0; i < 6; i++) {
        this.musicalNotes.push({
          x: this.player.x + (i - 2.5) * 22,
          y: this.player.y - 64 - (i % 2) * 12,
          vx: (i - 2.5) * 24,
          vy: -55 - (i % 3) * 14,
          symbol: celebrationIcons[i % celebrationIcons.length],
          color: '#fde047',
          scale: 0.85,
          alpha: 1.0
        });
      }

      for (let i = 0; i < 32; i++) {
        this.particles.push({
          x: this.player.x + (Math.random() - 0.5) * 65,
          y: this.player.y - 45 + (Math.random() - 0.5) * 40,
          vx: (Math.random() - 0.5) * 115,
          vy: -65 - Math.random() * 85,
          radius: 3.5 + Math.random() * 3,
          alpha: 1.0,
          color: Math.random() > 0.4 ? 'rgba(254, 240, 138, ' : 'rgba(52, 211, 153, '
        });
      }
    } else {
      // Feedback amable no punitivo: pulso cálido en el radio para alentar otro intento
      this.triggerElasticImpulse(this.player, 1.08, 0.92);
      this.triggerRadioPulse('#f59e0b');
    }
  }

  teleportPlayerToClearing() {
    // Ya no se confina ni teletransporta forzosamente: se preserva la exploración libre omnidireccional
    this.player.state = 'recalling';
    this.recallMode = true;
  }

  resetPlayer() {
    this.player.x = 240;
    this.player.y = 430;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.facing = 1;
    this.player.isMoving = false;
    this.player.targetPoint = null;
    this.player.state = 'exploring';
    this.recallMode = false;
    this.presentedSequence = [];
    this.userSelection = [];
    this.targetBeaconToInspect = null;
    this.activeListeningAnimalId = null;
    this.activeListeningEncounterId = null;
    this.camera.x = 240;
    this.camera.y = 430;
    this.camera.targetX = 240;
    this.camera.targetY = 430;
    (this.fieldSigns || []).forEach((b) => {
      b.triggered = false;
      b.soundRings = [];
      b.animal = getFaunaCatalogEntry(b.animalId);
      b.isPlayerNear = false;
      b.inspectAnimationTimer = 0;
    });
  }

  // =========================================================================
  // PIPELINE DE RENDERIZADO 2.5D CON PROFUNDIDAD Y ORDENAMIENTO Z
  // =========================================================================
  render() {
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.clearRect(0, 0, this.width, this.height);

    const r3d = this._ensureJungle3D();
    if (r3d && r3d.available && r3d.renderFromEngine(this)) {
      ctx.drawImage(r3d.canvas, 0, 0, this.width, this.height);
      this._renderScreenOverlays(ctx);
      return;
    }

    ctx.save();
    // Centrar vista según cámara
    ctx.translate(this.width / 2 - this.camera.x, this.height / 2 - this.camera.y);

    // 1. Cielo tropical y montañas de fondo (Parallax lejano)
    this._renderSkyAndMountains(ctx);

    // 2. Fondo de selva lejana y dosel vegetal
    this._renderFarCanopy(ctx);

    // 3. Suelo 2.5D: Laguna marina y Sendero de tierra
    this._renderGroundAndTrails(ctx);

    // 3.5 Huellas dinámicas de botas de explorador sobre el sendero
    this._renderDynamicFootprints(ctx);

    // 4. Balizas acústicas y ondas de sonido en el mundo
    this._renderSoundBeacons(ctx);

    // 5. Entidades ordenadas por profundidad Z (Y de base)
    this._renderZOrderedWorld(ctx);

    // 6. Hojas cayendo y partículas
    this._renderAmbientParticles(ctx);

    // 7. Rayos de sol volumétricos y viñeta de luz
    this._renderVolumetricCanopyLight(ctx);

    ctx.restore();

    // 8. Overlays en espacio de pantalla (UI de radar / minimapa / retícula)
    this._renderScreenOverlays(ctx);
  }

  _renderSkyAndMountains(ctx) {
    const camX = this.camera.x;
    // Cielo con degradado cálido ecuatorial
    const skyGrad = ctx.createLinearGradient(0, 0, 0, 360);
    skyGrad.addColorStop(0, '#0284c7');
    skyGrad.addColorStop(0.45, '#38bdf8');
    skyGrad.addColorStop(0.85, '#bae6fd');
    skyGrad.addColorStop(1, '#ecfccb');

    ctx.fillStyle = skyGrad;
    ctx.fillRect(camX - this.width, 0, this.width * 2, 380);

    // Cordillera lejana de la Isla de la Plata con niebla atmosférica
    ctx.fillStyle = 'rgba(15, 118, 110, 0.45)';
    ctx.beginPath();
    ctx.moveTo(camX - this.width, 320);
    for (let x = camX - this.width; x <= camX + this.width; x += 180) {
      const peakY = 220 + Math.sin(x * 0.003) * 60 + Math.cos(x * 0.007) * 30;
      ctx.lineTo(x, peakY);
    }
    ctx.lineTo(camX + this.width, 380);
    ctx.closePath();
    ctx.fill();
  }

  _renderFarCanopy(ctx) {
    const time = this.elapsedTime || performance.now() / 1000;
    // Capa 1: Silueta lejana de árboles gigantes y montañas selváticas
    ctx.fillStyle = '#064e3b';
    ctx.beginPath();
    ctx.moveTo(0, 380);
    for (let x = 0; x <= this.worldWidth; x += 100) {
      const canopyY1 = 240 + Math.sin(x * 0.012) * 28 + Math.cos(x * 0.006) * 18;
      ctx.lineTo(x, canopyY1);
    }
    ctx.lineTo(this.worldWidth, 420);
    ctx.lineTo(0, 420);
    ctx.closePath();
    ctx.fill();

    // Capa 2: Dosel intermedio con copas redondeadas de ceibo y penachos de palmera
    ctx.fillStyle = '#047857';
    ctx.beginPath();
    ctx.moveTo(0, 380);
    for (let x = 0; x <= this.worldWidth; x += 60) {
      const canopyY2 = 275 + Math.sin(x * 0.024 + 1.2) * 22 + Math.sin(x * 0.008) * 12;
      ctx.lineTo(x, canopyY2);
    }
    ctx.lineTo(this.worldWidth, 420);
    ctx.lineTo(0, 420);
    ctx.closePath();
    ctx.fill();

    // Capa 3: Lianas y enredaderas colgantes desde la bóveda superior del dosel
    ctx.strokeStyle = '#065f46';
    ctx.lineWidth = 2.5;
    for (let x = 80; x < this.worldWidth; x += 190) {
      const vineDrop = 70 + Math.sin(x * 0.05) * 35;
      const sway = Math.sin(time * 1.5 + x * 0.01) * 6;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.quadraticCurveTo(x + sway, vineDrop * 0.6, x + sway * 1.2, vineDrop);
      ctx.stroke();

      // Hojas colgantes de la liana superior
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.ellipse(x + sway * 1.2, vineDrop, 5, 3, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /**
   * Renderiza las huellas dinámicas que deja el Guardián Juvenil al recorrer el sendero
   */
  _renderDynamicFootprints(ctx) {
    if (!this.footprints || this.footprints.length === 0) return;
    ctx.save();
    for (let i = 0; i < this.footprints.length; i++) {
      const fp = this.footprints[i];
      ctx.save();
      ctx.translate(fp.x, fp.y);
      ctx.rotate(fp.angle);
      ctx.scale(fp.scale, fp.scale * 0.65);

      ctx.fillStyle = fp.isWet
        ? `rgba(14, 116, 144, ${fp.alpha})`
        : `rgba(56, 22, 4, ${fp.alpha})`;

      // Suela delantera y tacón de bota de guardaparque
      ctx.beginPath();
      ctx.ellipse(2.5, 0, 4.2, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-3.2, 0, 2.4, 2.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  /**
   * Indicador visual de destino cuando el niño toca el sendero (Tap-to-Move)
   */
  _renderTapTargetMarker(ctx, target) {
    const time = this.elapsedTime || performance.now() / 1000;
    const pulse = (time * 2.8) % 1;
    ctx.save();
    ctx.translate(target.x, target.y);

    // 1. Ondas de luz expansivas en el suelo
    ctx.strokeStyle = `rgba(56, 189, 248, ${0.85 * (1 - pulse)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 16 + pulse * 14, 8 + pulse * 7, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 2. Halo dorado
    ctx.fillStyle = 'rgba(245, 158, 11, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3. Marcador brillante con rebote suave
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, -9 - Math.sin(time * 6) * 3, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _renderGroundAndTrails(ctx) {
    const time = this.elapsedTime || performance.now() / 1000;

    // 1. Capa de suelo selvático profundo, arcilla y sotobosque
    const grassGrad = ctx.createLinearGradient(0, 160, 0, this.worldHeight);
    grassGrad.addColorStop(0, '#064e3b');
    grassGrad.addColorStop(0.18, '#065f46');
    grassGrad.addColorStop(0.42, '#14532d');
    grassGrad.addColorStop(0.68, '#166534');
    grassGrad.addColorStop(0.88, '#15803d');
    grassGrad.addColorStop(1, '#0e4a38');

    ctx.fillStyle = grassGrad;
    ctx.fillRect(0, 160, this.worldWidth, this.worldHeight - 160);

    // Bancos de musgo terciopelo dispersos por los 3 sectores de la selva
    ctx.save();
    const mossPatches = [
      // Sector Central / Sendero Principal
      { x: 160, y: 360, rx: 70, ry: 24, c: '#166534' },
      { x: 490, y: 350, rx: 90, ry: 28, c: '#15803d' },
      { x: 860, y: 370, rx: 110, ry: 30, c: '#166534' },
      { x: 1280, y: 360, rx: 85, ry: 25, c: '#15803d' },
      { x: 1720, y: 365, rx: 120, ry: 32, c: '#166534' },
      { x: 2150, y: 355, rx: 95, ry: 26, c: '#15803d' },
      { x: 2650, y: 370, rx: 115, ry: 30, c: '#166534' },
      { x: 3100, y: 365, rx: 130, ry: 34, c: '#15803d' },
      // Sector Norte / Río Amazonas
      { x: 750, y: 220, rx: 120, ry: 30, c: '#0f766e' },
      { x: 1200, y: 200, rx: 140, ry: 32, c: '#115e59' },
      { x: 1850, y: 230, rx: 150, ry: 35, c: '#0f766e' },
      { x: 2400, y: 210, rx: 130, ry: 28, c: '#134e4a' },
      // Sector Sur / Humedal y Ruinas
      { x: 600, y: 880, rx: 160, ry: 45, c: '#14532d' },
      { x: 1300, y: 920, rx: 170, ry: 48, c: '#15803d' },
      { x: 1950, y: 860, rx: 150, ry: 42, c: '#166534' },
      { x: 2700, y: 980, rx: 180, ry: 50, c: '#14532d' },
      { x: 3300, y: 900, rx: 160, ry: 44, c: '#15803d' }
    ];
    mossPatches.forEach(m => {
      ctx.fillStyle = m.c;
      ctx.beginPath();
      ctx.ellipse(m.x, m.y, m.rx, m.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();

    // 2. Río Amazonas Fluvial en el Sector Norte (Nivel 2)
    ctx.save();
    const riverGrad = ctx.createLinearGradient(0, 160, 0, 260);
    riverGrad.addColorStop(0, '#0284c7');
    riverGrad.addColorStop(0.35, '#0ea5e9');
    riverGrad.addColorStop(0.7, '#0369a1');
    riverGrad.addColorStop(1, '#0c4a6e');
    ctx.fillStyle = riverGrad;

    // Lecho del río que fluye de oeste a este
    ctx.beginPath();
    ctx.moveTo(450, 220);
    ctx.bezierCurveTo(900, 180, 1500, 250, 2100, 190);
    ctx.bezierCurveTo(2500, 160, 2900, 220, 3400, 190);
    ctx.lineWidth = 110;
    ctx.lineCap = 'round';
    ctx.strokeStyle = riverGrad;
    ctx.stroke();

    // Ondas y reflejos de corriente
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.4)';
    ctx.lineWidth = 2;
    for (let rx = 550; rx < 3300; rx += 280) {
      const waveShift = Math.sin(time * 2.5 + rx * 0.02) * 8;
      ctx.beginPath();
      ctx.moveTo(rx + waveShift, 205);
      ctx.lineTo(rx + 90 + waveShift, 205);
      ctx.stroke();
    }

    // Puente Colgante de Cuerda y Tablones sobre el Río Amazonas (x: 1250 a 1520, y: 215)
    ctx.fillStyle = '#451a03';
    ctx.fillRect(1240, 190, 18, 50);
    ctx.fillRect(1515, 190, 18, 50);
    // Cuerdas principales
    ctx.strokeStyle = '#ca8a04';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(1248, 195);
    ctx.quadraticCurveTo(1380, 220, 1520, 195);
    ctx.moveTo(1248, 235);
    ctx.quadraticCurveTo(1380, 260, 1520, 235);
    ctx.stroke();
    // Tablones de madera del puente
    ctx.fillStyle = '#78350f';
    ctx.strokeStyle = '#3b1c06';
    ctx.lineWidth = 1.5;
    for (let bx = 1260; bx <= 1505; bx += 18) {
      const sag = Math.sin(((bx - 1260) / 245) * Math.PI) * 12;
      ctx.fillRect(bx, 205 + sag, 14, 28);
      ctx.strokeRect(bx, 205 + sag, 14, 28);
    }
    ctx.restore();

    // 3. Laguna de los Humedales y Nenúfares Gigantes (Sector Sur - Nivel 3)
    ctx.save();
    const lagoonGrad = ctx.createLinearGradient(1700, 850, 2500, 1200);
    lagoonGrad.addColorStop(0, 'rgba(14, 165, 233, 0.9)');
    lagoonGrad.addColorStop(0.4, 'rgba(2, 132, 199, 0.95)');
    lagoonGrad.addColorStop(0.8, 'rgba(3, 105, 161, 0.98)');
    lagoonGrad.addColorStop(1, 'rgba(12, 74, 110, 0.99)');
    ctx.fillStyle = lagoonGrad;
    ctx.beginPath();
    ctx.ellipse(2150, 1050, 380, 170, -0.05, 0, Math.PI * 2);
    ctx.fill();

    // Nenúfares gigantes (Victoria amazónica)
    const lilies = [
      { x: 1950, y: 1010, r: 42 },
      { x: 2150, y: 1100, r: 52 },
      { x: 2350, y: 1020, r: 38 },
      { x: 2050, y: 1130, r: 45 }
    ];
    lilies.forEach(l => {
      ctx.fillStyle = '#15803d';
      ctx.strokeStyle = '#84cc16';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(l.x, l.y, l.r, l.r * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Flor de nenúfar rosa en el centro
      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.arc(l.x, l.y - 2, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(l.x, l.y - 2, 3, 0, Math.PI * 2);
      ctx.fill();
    });

    // Delfín Rosado nadando plácidamente en la laguna tropical con reflejos perlados
    ctx.save();
    const dolphinSwimX = 2160 + Math.sin(time * 0.65) * 95;
    const dolphinSwimY = 1045 + Math.cos(time * 0.9) * 18;
    const dolphinDir = Math.cos(time * 0.65) >= 0 ? 1 : -1;
    ctx.translate(dolphinSwimX, dolphinSwimY);
    ctx.scale(dolphinDir * 1.05, 1.05);
    this._renderJungleDolphin(ctx, time);
    ctx.restore();

    ctx.restore();

    // 4. Red de Senderos No Lineales en 2.5D
    ctx.save();

    // Helper para trazar un sendero con las capas de tierra orgánica y huellas
    const drawTrailPath = (pathFn, widthOuter, widthMid, widthInner) => {
      // 1. Borde de tierra húmeda rica en humus
      ctx.beginPath(); pathFn();
      ctx.lineWidth = widthOuter; ctx.strokeStyle = '#381602'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.stroke();
      // 2. Arcilla intermedia compactada
      ctx.beginPath(); pathFn();
      ctx.lineWidth = widthMid; ctx.strokeStyle = '#6c320a';
      ctx.stroke();
      // 3. Capa de tierra batida ocre
      ctx.beginPath(); pathFn();
      ctx.lineWidth = widthInner; ctx.strokeStyle = '#9a4708';
      ctx.stroke();
      // 4. Textura continua de tierra compactada y huellas orgánicas
      ctx.save();
      ctx.beginPath(); pathFn();
      ctx.lineWidth = Math.max(2.5, widthInner * 0.32);
      ctx.strokeStyle = 'rgba(56, 22, 4, 0.32)';
      ctx.stroke();

      // Franja cálida de arcilla rojiza-ocre soleada
      ctx.beginPath(); pathFn();
      ctx.lineWidth = Math.max(2.2, widthInner * 0.22);
      ctx.strokeStyle = 'rgba(217, 119, 6, 0.28)';
      ctx.stroke();

      // Brillo central de arena fina dorada
      ctx.beginPath(); pathFn();
      ctx.lineWidth = Math.max(1.5, widthInner * 0.11);
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.19)';
      ctx.stroke();
      ctx.restore();
    };

    // A. Sendero Principal Ampliado (Tutorial, Nivel 1 y Reserva Oriental)
    drawTrailPath(() => {
      ctx.moveTo(120, 430);
      ctx.bezierCurveTo(340, 400, 480, 410, 780, 420);
      ctx.bezierCurveTo(1040, 430, 1380, 390, 1680, 410);
      ctx.bezierCurveTo(1980, 430, 2260, 395, 2560, 415);
      ctx.bezierCurveTo(2840, 435, 3080, 410, 3320, 430);
      ctx.bezierCurveTo(3780, 445, 4320, 395, 5020, 430);
    }, 136, 110, 76);

    // B. Sendero Norte Ampliado (Río Amazonas y Dosel Alto - Nivel 2)
    drawTrailPath(() => {
      ctx.moveTo(880, 415);
      ctx.bezierCurveTo(920, 320, 1100, 230, 1245, 220);
      ctx.moveTo(1520, 220);
      ctx.bezierCurveTo(1740, 210, 2050, 240, 2350, 215);
      ctx.bezierCurveTo(2850, 195, 3550, 235, 4450, 215);
    }, 102, 82, 56);

    // C. Sendero Sur Ampliado (Ruinas Antiguas, Humedal y Gran Valle - Nivel 3)
    drawTrailPath(() => {
      ctx.moveTo(1450, 410);
      ctx.bezierCurveTo(1520, 580, 1680, 840, 1850, 960);
      ctx.bezierCurveTo(2100, 1180, 2520, 1180, 2780, 960);
      ctx.bezierCurveTo(2940, 820, 3080, 560, 3180, 430);
      ctx.moveTo(2320, 1120);
      ctx.bezierCurveTo(2650, 1480, 3450, 1680, 4250, 1360);
      ctx.bezierCurveTo(4650, 1140, 4880, 740, 5020, 430);
    }, 108, 86, 58);

    // Losas de piedra de río y peldaños de madera rústica integrados en el sendero
    const trailSteps = [
      { x: 260, y: 418, rx: 14, ry: 7, rot: 0.1, type: 'stone' },
      { x: 390, y: 409, rx: 16, ry: 8, rot: -0.08, type: 'wood' },
      { x: 550, y: 413, rx: 15, ry: 7.5, rot: 0.05, type: 'stone' },
      { x: 690, y: 420, rx: 17, ry: 8, rot: -0.12, type: 'stone' },
      { x: 830, y: 423, rx: 18, ry: 8.5, rot: 0.07, type: 'wood' },
      { x: 970, y: 427, rx: 15, ry: 7, rot: -0.05, type: 'stone' },
      { x: 1130, y: 408, rx: 16, ry: 7.8, rot: 0.09, type: 'stone' },
      { x: 1290, y: 396, rx: 18, ry: 8, rot: -0.06, type: 'wood' },
      { x: 1460, y: 403, rx: 15, ry: 7.2, rot: 0.11, type: 'stone' },
      { x: 1600, y: 411, rx: 17, ry: 8, rot: -0.08, type: 'stone' },
      { x: 1770, y: 420, rx: 16, ry: 7.5, rot: 0.05, type: 'wood' },
      { x: 1940, y: 427, rx: 18, ry: 8.2, rot: -0.1, type: 'stone' },
      { x: 2100, y: 410, rx: 15, ry: 7, rot: 0.08, type: 'stone' },
      { x: 2260, y: 401, rx: 17, ry: 8, rot: -0.07, type: 'wood' },
      { x: 2420, y: 407, rx: 16, ry: 7.6, rot: 0.06, type: 'stone' },
      { x: 2580, y: 416, rx: 18, ry: 8.5, rot: -0.12, type: 'stone' },
      { x: 2740, y: 425, rx: 15, ry: 7.2, rot: 0.05, type: 'wood' },
      { x: 2900, y: 431, rx: 17, ry: 8, rot: -0.08, type: 'stone' },
      { x: 3060, y: 419, rx: 16, ry: 7.5, rot: 0.07, type: 'stone' },
      { x: 3220, y: 426, rx: 18, ry: 8.2, rot: -0.05, type: 'wood' }
    ];

    trailSteps.forEach(s => {
      if (!this._isVisibleInCamera(s.x, s.y, 120, 120)) return;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      // Sombra en el hueco de tierra
      ctx.fillStyle = 'rgba(28, 10, 2, 0.45)';
      ctx.beginPath();
      ctx.ellipse(0, 2.5, s.rx + 2, s.ry + 1.5, 0, 0, Math.PI * 2);
      ctx.fill();

      if (s.type === 'stone') {
        // Losa de piedra volcánica plana biselada
        const stoneGrad = ctx.createLinearGradient(-s.rx, -s.ry, s.rx, s.ry);
        stoneGrad.addColorStop(0, '#64748b');
        stoneGrad.addColorStop(0.5, '#475569');
        stoneGrad.addColorStop(1, '#334155');
        ctx.fillStyle = stoneGrad;
        ctx.beginPath();
        ctx.ellipse(0, 0, s.rx, s.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Resalte de luz en el borde superior
        ctx.strokeStyle = 'rgba(203, 213, 225, 0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(0, -1, s.rx * 0.85, s.ry * 0.6, 0, Math.PI, Math.PI * 2);
        ctx.stroke();

        // Fisuras sutiles de la roca
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(-s.rx * 0.4, 0);
        ctx.lineTo(s.rx * 0.3, 1.5);
        ctx.stroke();
      } else {
        // Rodaja de tronco de madera rústica
        const woodGrad = ctx.createLinearGradient(-s.rx, -s.ry, s.rx, s.ry);
        woodGrad.addColorStop(0, '#78350f');
        woodGrad.addColorStop(0.6, '#542a0c');
        woodGrad.addColorStop(1, '#3b1c06');
        ctx.fillStyle = woodGrad;
        ctx.beginPath();
        ctx.ellipse(0, 0, s.rx, s.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#291404';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Anillos concéntricos de crecimiento del tronco
        ctx.strokeStyle = 'rgba(180, 83, 9, 0.5)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.ellipse(0, 0, s.rx * 0.6, s.ry * 0.6, 0, 0, Math.PI * 2);
        ctx.ellipse(0, 0, s.rx * 0.3, s.ry * 0.3, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    });

    // Carteles de señalización de cruces de senderos
    const renderTrailSign = (sx, sy, line1, line2) => {
      ctx.fillStyle = '#451a03';
      ctx.fillRect(sx - 4, sy - 20, 8, 38);
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(sx - 48, sy - 42, 96, 26, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#78350f';
      ctx.font = 'bold 9px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(line1, sx, sy - 30);
      ctx.fillText(line2, sx, sy - 19);
    };

    renderTrailSign(880, 395, '⬆️ RÍO Y DOSEL', '➡️ SENDERO PRINCIPAL');
    renderTrailSign(1450, 430, '⬇️ RUINAS Y LAGUNA', '➡️ MIRADOR SELVA');

    // Raíces retorcidas de ceibo que cruzan el sendero principal
    const roots = [
      { sx: 460, sy: 390, ex: 510, ey: 450, cp1x: 480, cp1y: 410, cp2x: 470, cp2y: 435, w: 7 },
      { sx: 1020, sy: 395, ex: 1085, ey: 455, cp1x: 1055, cp1y: 415, cp2x: 1030, cp2y: 440, w: 8 },
      { sx: 1620, sy: 385, ex: 1680, ey: 445, cp1x: 1645, cp1y: 405, cp2x: 1660, cp2y: 430, w: 6 },
      { sx: 2220, sy: 395, ex: 2280, ey: 455, cp1x: 2245, cp1y: 415, cp2x: 2260, cp2y: 440, w: 7 }
    ];
    roots.forEach(r => {
      if (!this._isVisibleInCamera(r.sx, r.sy, 160, 140)) return;
      ctx.strokeStyle = 'rgba(28, 12, 4, 0.5)';
      ctx.lineWidth = r.w + 2;
      ctx.beginPath();
      ctx.moveTo(r.sx + 2, r.sy + 2);
      ctx.bezierCurveTo(r.cp1x + 2, r.cp1y + 2, r.cp2x + 2, r.cp2y + 2, r.ex + 2, r.ey + 2);
      ctx.stroke();

      ctx.strokeStyle = '#542a0c';
      ctx.lineWidth = r.w;
      ctx.beginPath();
      ctx.moveTo(r.sx, r.sy);
      ctx.bezierCurveTo(r.cp1x, r.cp1y, r.cp2x, r.cp2y, r.ex, r.ey);
      ctx.stroke();

      ctx.strokeStyle = '#65a30d';
      ctx.lineWidth = r.w * 0.45;
      ctx.beginPath();
      ctx.moveTo(r.cp1x, r.cp1y);
      ctx.lineTo(r.cp2x, r.cp2y);
      ctx.stroke();
    });

    // Guijarros orgánicos y hojas secas caídas sobre los bordes de tierra rojiza/arcilla
    if (this.trailPebbles) {
      for (let i = 0; i < this.trailPebbles.length; i++) {
        const pb = this.trailPebbles[i];
        if (!this._isVisibleInCamera(pb.x, pb.y, 90, 90)) continue;
        ctx.fillStyle = pb.color;
        ctx.beginPath();
        ctx.ellipse(pb.x, pb.y, pb.rx, pb.ry, pb.rot, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (this.fallenLeaves) {
      for (let i = 0; i < this.fallenLeaves.length; i++) {
        const fl = this.fallenLeaves[i];
        if (!this._isVisibleInCamera(fl.x, fl.y, 90, 90)) continue;
        ctx.save();
        ctx.translate(fl.x, fl.y);
        ctx.rotate(fl.rot);
        ctx.fillStyle = fl.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, fl.rx, fl.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.35)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(-fl.rx * 0.7, 0);
        ctx.lineTo(fl.rx * 0.7, 0);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Manchas de luz solar filtrada ("Dappled Canopy Light") sobre el sendero
    if (this.dappledLightPatches) {
      for (let i = 0; i < this.dappledLightPatches.length; i++) {
        const dp = this.dappledLightPatches[i];
        if (!this._isVisibleInCamera(dp.x, dp.y, 150, 120)) continue;
        const pulse = 0.8 + 0.2 * Math.sin(time * 1.6 + dp.phase);
        const swayX = Math.sin(time * 1.2 + dp.phase) * 5;
        ctx.fillStyle = `rgba(254, 240, 138, ${(0.11 * pulse).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(dp.x + swayX, dp.y, dp.rx * pulse, dp.ry * pulse, dp.rot, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // 5. Charcos de lluvia reflectantes sobre el sendero
    this._renderPuddles(ctx, time);

    // 6. Claro de observación final (plataforma circular de madera/piedra)
    ctx.save();
    ctx.translate(3300, 430);
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.ellipse(0, 4, 185, 84, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.ellipse(0, 0, 176, 78, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tablones de madera
    ctx.strokeStyle = '#542a0c';
    ctx.lineWidth = 2;
    for (let x = -140; x <= 140; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, -55);
      ctx.lineTo(x, 55);
      ctx.stroke();
    }

    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.ellipse(0, -4, 155, 66, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Rosa de los vientos en el centro de la plataforma
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, -4, 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⭐ MIRADOR', 0, 0);

    ctx.restore();

    // Densa vegetación perimetral orgánica que delimita visualmente los bordes del mapa
    this._renderDensePerimeterVegetation(ctx);
  }

  _renderDensePerimeterVegetation(ctx) {
    ctx.save();
    // 1. Límite Oeste (bosque impenetrable y lianas)
    const westGrad = ctx.createLinearGradient(0, 0, 95, 0);
    westGrad.addColorStop(0, '#022c22');
    westGrad.addColorStop(0.5, '#064e3b');
    westGrad.addColorStop(1, 'rgba(6, 78, 59, 0)');
    ctx.fillStyle = westGrad;
    ctx.fillRect(0, 140, 95, this.worldHeight - 140);

    // Siluetas de hojas gigantes en borde oeste
    ctx.fillStyle = '#022c22';
    for (let y = 160; y < this.worldHeight; y += 75) {
      ctx.beginPath();
      ctx.ellipse(30, y, 48, 26, 0.35, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Límite Este (acantilado de la selva y bambuzal denso)
    const eastGrad = ctx.createLinearGradient(this.worldWidth - 95, 0, this.worldWidth, 0);
    eastGrad.addColorStop(0, 'rgba(6, 78, 59, 0)');
    eastGrad.addColorStop(0.5, '#064e3b');
    eastGrad.addColorStop(1, '#022c22');
    ctx.fillStyle = eastGrad;
    ctx.fillRect(this.worldWidth - 95, 140, 95, this.worldHeight - 140);

    ctx.fillStyle = '#022c22';
    for (let y = 160; y < this.worldHeight; y += 75) {
      ctx.beginPath();
      ctx.ellipse(this.worldWidth - 30, y, 48, 26, -0.35, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Límite Sur (humedales y manglares impenetrables)
    const southGrad = ctx.createLinearGradient(0, this.worldHeight - 80, 0, this.worldHeight);
    southGrad.addColorStop(0, 'rgba(6, 78, 59, 0)');
    southGrad.addColorStop(0.6, '#064e3b');
    southGrad.addColorStop(1, '#022c22');
    ctx.fillStyle = southGrad;
    ctx.fillRect(0, this.worldHeight - 80, this.worldWidth, 80);

    ctx.restore();
  }

  _renderPuddles(ctx, time) {
    this.puddles.forEach(puddle => {
      if (!this._isVisibleInCamera(puddle.x, puddle.y, 180, 140)) return;
      ctx.save();
      ctx.translate(puddle.x, puddle.y);
      ctx.rotate(puddle.rot);

      // 1. Orilla de lodo húmedo y tierra oscura empapada
      const mudShore = ctx.createRadialGradient(0, 0, puddle.ry * 0.7, 0, 0, puddle.rx + 7);
      mudShore.addColorStop(0, 'rgba(28, 12, 4, 0.65)');
      mudShore.addColorStop(0.6, 'rgba(45, 20, 6, 0.38)');
      mudShore.addColorStop(1, 'rgba(30, 14, 4, 0)');
      ctx.fillStyle = mudShore;
      ctx.beginPath();
      ctx.ellipse(0, 2, puddle.rx + 7, puddle.ry + 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Fondo del charco con agua dulce de lluvia selvática (tonos tierra y turquesa sutil)
      const puddleGrad = ctx.createLinearGradient(-puddle.rx * 0.5, -puddle.ry, puddle.rx * 0.5, puddle.ry);
      puddleGrad.addColorStop(0, '#155e75'); // Turquesa profundo
      puddleGrad.addColorStop(0.35, '#0e7490');
      puddleGrad.addColorStop(0.65, '#164e63');
      puddleGrad.addColorStop(1, '#1e293b'); // Profundidad de limo
      ctx.fillStyle = puddleGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, puddle.rx, puddle.ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // 3. Reflejo del cielo y nubes blancas con Fresnel
      const skyReflection = ctx.createLinearGradient(0, -puddle.ry, 0, puddle.ry * 0.6);
      skyReflection.addColorStop(0, 'rgba(224, 242, 254, 0.55)');
      skyReflection.addColorStop(0.4, 'rgba(186, 230, 253, 0.25)');
      skyReflection.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = skyReflection;
      ctx.beginPath();
      ctx.ellipse(0, -2, puddle.rx * 0.85, puddle.ry * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();

      // 4. Reflejo invertido del explorador si está en el charco o muy cerca
      const dx = this.player.x - puddle.x;
      const dy = this.player.y - puddle.y;
      if (Math.hypot(dx, dy) < puddle.rx + 40) {
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(0, 0, puddle.rx, puddle.ry, 0, 0, Math.PI * 2);
        ctx.clip();

        // Reflejo con silueta invertida y ondulación
        const rippleShift = Math.sin(time * 8) * 1.5;
        ctx.translate(dx + rippleShift, dy * 0.2);
        ctx.scale(this.player.facing * 0.85, -0.6);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.4)';
        ctx.beginPath();
        ctx.ellipse(0, -28, 15, 30, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 5. Ondas concéntricas activas
      puddle.ripples.forEach(rip => {
        ctx.strokeStyle = `rgba(224, 242, 254, ${rip.alpha})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(0, 0, rip.rx, rip.ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      });

      // Ondas ambientales suaves con brillo cáustico
      const ambientWave = Math.sin(time * 2.5 + puddle.x * 0.01) * 0.5 + 0.5;
      ctx.strokeStyle = `rgba(224, 242, 254, ${0.18 * ambientWave})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, puddle.rx * 0.7, puddle.ry * 0.7, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Hojita flotando en la superficie del agua
      const leafSway = Math.sin(time * 1.8 + puddle.x) * 2;
      ctx.fillStyle = '#65a30d';
      ctx.beginPath();
      ctx.ellipse(puddle.rx * 0.35 + leafSway, puddle.ry * 0.2, 5, 2.5, 0.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    });
  }

  _renderSoundBeacons(ctx) {
    const time = this.elapsedTime || performance.now() / 1000;

    // 1. Renderizar cerca del Corredor de Descubrimiento y la Puerta Física de Salida
    this._renderDiscoveryCorridorAndGate(ctx, time);

    // 2. Renderizar los 5 Letreros de Fauna Real (fieldSigns) con fotografía real en caché
    (this.fieldSigns || []).forEach((sign, idx) => {
      if (!this._isVisibleInCamera(sign.x, sign.y, 180, 180)) return;
      const sp = getFaunaCatalogEntry(sign.animalId) || sign.animal;
      if (!sp) return;

      ctx.save();
      ctx.translate(sign.x, sign.y);

      // Sombra en el suelo
      ctx.fillStyle = 'rgba(12, 38, 22, 0.36)';
      ctx.beginPath();
      ctx.ellipse(0, 8, 30, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Poste de madera del letrero
      ctx.fillStyle = '#451a03';
      ctx.fillRect(-5, -24, 10, 32);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-3.5, -22, 7, 28);

      // Ondas acústicas suaves cuando el sonido fue reproducido recientemente
      if (sign.soundRings && sign.soundRings.length > 0) {
        sign.soundRings.forEach((ring) => {
          const alpha = Math.max(0, Math.min(1, ring.alpha));
          ctx.strokeStyle = `rgba(52, 211, 153, ${(alpha * 0.7).toFixed(3)})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.ellipse(0, -48, ring.radius * 0.85, ring.radius * 0.55, 0, 0, Math.PI * 2);
          ctx.stroke();
        });
      }

      // Tablero de madera del letrero educativo
      const boardW = 78;
      const boardH = 74;
      const boardY = -88;
      ctx.fillStyle = sign.completed ? '#064e3b' : '#451a03';
      ctx.strokeStyle = sign.completed ? '#10b981' : (sign.isPlayerNear ? '#fde047' : '#b45309');
      ctx.lineWidth = sign.completed || sign.isPlayerNear ? 2.6 : 2.0;
      ctx.beginPath();
      ctx.roundRect(-boardW / 2, boardY, boardW, boardH, 10);
      ctx.fill();
      ctx.stroke();

      // Marco interior claro para la fotografía real
      ctx.fillStyle = sign.completed ? '#ecfdf5' : '#fffbeb';
      ctx.beginPath();
      ctx.roundRect(-boardW / 2 + 5, boardY + 5, boardW - 10, 46, 7);
      ctx.fill();

      // Fotografía real desde el caché de imágenes (drawImage)
      const img = this.getFaunaImage(sign.animalId);
      if (img) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(-boardW / 2 + 6, boardY + 6, boardW - 12, 44, 6);
        ctx.clip();
        ctx.drawImage(img, -22, boardY + 6, 44, 44);
        ctx.restore();
      }

      // Nombre corto de la especie en la franja inferior del letrero
      ctx.fillStyle = sign.completed ? '#d1fae5' : '#fef3c7';
      ctx.font = 'bold 9.5px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(sp.shortName || sp.name, 0, boardY + 65);

      // Número de letrero (esquina superior izquierda)
      ctx.fillStyle = sign.completed ? '#10b981' : '#d97706';
      ctx.beginPath();
      ctx.arc(-boardW / 2 + 9, boardY + 9, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9.5px "Fredoka", sans-serif';
      ctx.fillText(String(idx + 1), -boardW / 2 + 9, boardY + 12.5);

      // Icono grande de información (ℹ️) o check de completado (✔) en esquina superior derecha
      ctx.fillStyle = sign.completed ? '#059669' : '#0284c7';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(boardW / 2 - 8, boardY + 8, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px "Fredoka", sans-serif';
      ctx.fillText(sign.completed ? '✔' : 'i', boardW / 2 - 8, boardY + 12);

      // Indicadores discretos de estado (infoConsulted / soundPlayed)
      if (!sign.completed && (sign.infoConsulted || sign.soundPlayed)) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.beginPath();
        ctx.roundRect(-24, boardY - 14, 48, 12, 5);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 8px "Fredoka", sans-serif';
        const statusTxt = `${sign.infoConsulted ? '📖✔' : '📖·'} ${sign.soundPlayed ? '🔊✔' : '🔊·'}`;
        ctx.fillText(statusTxt, 0, boardY - 5);
      }

      ctx.restore();
    });
  }

  getNearInteractable() {
    return this._nearInteractable || null;
  }

  triggerNearestInteraction() {
    if (this.isPaused || !this.isRunning) return false;
    const item = this._nearInteractable;
    if (!item) return false;
    if (item.type === 'encounter' && item.encounter && this.options && typeof this.options.onEncounterTrigger === 'function') {
      this.options.onEncounterTrigger(item.encounter);
      return true;
    }
    if (item.type === 'sign' && item.sign) {
      this._inspectBeacon(item.sign);
      return true;
    }
    if (item.type === 'cabin' && this.options && typeof this.options.onCabinInteract === 'function') {
      this.options.onCabinInteract();
      return true;
    }
    return false;
  }

  _renderDiscoveryCorridorAndGate(ctx, time) {
    if (!this.corridor || !this.gate) return;
    if (!this._isVisibleInCamera(510, 430, 420, 220)) return;

    ctx.save();
    const { xMin, xMax, yMin, yMax } = this.corridor;

    // 1. Cercas laterales de madera y cuerda del corredor (Norte: yMin, Sur: yMax)
    for (const fenceY of [yMin, yMax]) {
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(xMin + 20, fenceY - 12);
      ctx.lineTo(xMax, fenceY - 12);
      ctx.moveTo(xMin + 20, fenceY - 5);
      ctx.lineTo(xMax, fenceY - 5);
      ctx.stroke();

      for (let px = xMin + 24; px <= xMax; px += 64) {
        ctx.fillStyle = '#451a03';
        ctx.fillRect(px - 4, fenceY - 20, 8, 22);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(px - 2.5, fenceY - 19, 5, 19);
      }
    }

    // 2. Puerta Física al final del corredor (x = 820)
    const gx = this.gate.x;
    const isOpen = this.gate.isOpen;
    const openProg = Math.max(0, Math.min(1, this.gate.openProgress || (isOpen ? 1 : 0)));
    const pTop = this.gate.passageYMin;
    const pBot = this.gate.passageYMax;

    // Tramos de cerca que cierran entre las cercas laterales y los pilares de la puerta
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(gx, yMin);
    ctx.lineTo(gx, pTop);
    ctx.moveTo(gx, pBot);
    ctx.lineTo(gx, yMax);
    ctx.stroke();

    // Pilares maestros de la puerta
    for (const py of [pTop, pBot]) {
      ctx.fillStyle = '#3b1c06';
      ctx.fillRect(gx - 8, py - 26, 16, 30);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(gx - 6, py - 24, 12, 26);
      ctx.fillStyle = isOpen ? '#10b981' : '#f59e0b';
      ctx.beginPath();
      ctx.arc(gx, py - 28, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hojas batientes de madera de la puerta
    const halfSpan = (pBot - pTop) / 2;
    const swingX = openProg * 36;
    const swingY = openProg * 14;

    ctx.strokeStyle = isOpen ? '#10b981' : '#b45309';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    // Hoja superior
    ctx.beginPath();
    ctx.moveTo(gx, pTop);
    ctx.lineTo(gx + swingX, pTop + halfSpan - swingY);
    ctx.stroke();
    // Hoja inferior
    ctx.beginPath();
    ctx.moveTo(gx, pBot);
    ctx.lineTo(gx + swingX, pBot - halfSpan + swingY);
    ctx.stroke();

    // Candado central o flecha luminosa de paso hacia el Nivel 1
    const midY = (pTop + pBot) / 2;
    if (!isOpen) {
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(gx, midY, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 12px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🔒', gx, midY + 4);
    } else if (!this.gate.crossed) {
      const pulse = Math.sin(time * 5) * 4;
      ctx.fillStyle = 'rgba(16, 185, 129, 0.28)';
      ctx.beginPath();
      ctx.ellipse(gx + 18, midY, 26, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 13px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('➡️', gx + 14 + pulse, midY + 4);
    }

    // Cartel superior del arco de la puerta
    ctx.fillStyle = isOpen ? 'rgba(6, 78, 59, 0.94)' : 'rgba(30, 41, 59, 0.94)';
    ctx.strokeStyle = isOpen ? '#34d399' : '#f59e0b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(gx - 74, yMin - 46, 148, 24, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isOpen ? '#ecfdf5' : '#fef3c7';
    ctx.font = 'bold 9.5px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    const doneCount = (this.fieldSigns || []).filter((s) => s.completed).length;
    const gateLabel = isOpen
      ? '🔓 PUERTA ABIERTA · CRUZA AL NIVEL 1'
      : `🔒 PUERTA CERRADA · GUÍA ${doneCount}/5`;
    ctx.fillText(gateLabel, gx, yMin - 31);

    ctx.restore();
  }

  // 1. TUCÁN TOCO (Ramphastos toco) - Pico degradado naranja brillante con punta negra, babero blanco níveo, ojos vivaces, balanceo y parpadeo
  _renderJungleToucan(ctx, time, singingIntensity = 0) {
    const bob = Math.sin(time * 4.6) * 2.8;
    const headTilt = Math.sin(time * 2.8) * 0.08 + (singingIntensity > 0 ? Math.sin(time * 12) * 0.1 : 0);
    const beakOpen = (singingIntensity > 0 ? Math.abs(Math.sin(time * 11)) * 0.22 : Math.max(0, Math.sin(time * 4.5) - 0.6) * 0.14);
    const isBlinking = Math.sin(time * 1.9 + 0.7) > 0.95;

    // Rama de ceibo con musgo y orquídea epífita
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.roundRect(-34, 10, 68, 8.5, 4);
    ctx.fill();
    ctx.fillStyle = '#65a30d';
    ctx.beginPath();
    ctx.ellipse(-12, 11, 14, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hojas y flor de orquídea rosada en el extremo de la rama
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.ellipse(-28, 14, 9, 4, -0.35, 0, Math.PI * 2);
    ctx.ellipse(28, 14, 8, 3.5, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.arc(30, 10, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(30, 10, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(0, bob);

    // Cola negra azabache con coberteras infracaudales escarlata
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.moveTo(-12, 5);
    ctx.lineTo(-30, 25);
    ctx.lineTo(-19, 28);
    ctx.lineTo(-5, 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.ellipse(-13, 11, 5, 3.2, -0.4, 0, Math.PI * 2);
    ctx.fill();

    // Cuerpo compacto negro terciopelo con brillo azulado sutil en el ala
    const bodyGrad = ctx.createLinearGradient(-20, -14, 12, 14);
    bodyGrad.addColorStop(0, '#1e293b');
    bodyGrad.addColorStop(0.45, '#0f172a');
    bodyGrad.addColorStop(1, '#020617');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(-4, 0, 19, 15.5, -0.22, 0, Math.PI * 2);
    ctx.fill();

    // Ala plegada con reflejo sedoso
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(-7, 1, 12, 8.5, -0.18, 0, Math.PI * 2);
    ctx.fill();

    // Patas gris-azuladas aferradas a la rama
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-5, 11); ctx.lineTo(-5, 14);
    ctx.moveTo(2, 11); ctx.lineTo(2, 14);
    ctx.stroke();

    // Cabeza articulada con balanceo natural
    ctx.save();
    ctx.translate(4, -10);
    ctx.rotate(headTilt);

    // Corona y nuca negra azabache
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(2, -4, 11.5, 0, Math.PI * 2);
    ctx.fill();

    // Babero blanco níveo icónico del Tucán Toco (con fino borde inferior dorado/carmesí)
    const bibGrad = ctx.createLinearGradient(-4, -10, 10, 14);
    bibGrad.addColorStop(0, '#ffffff');
    bibGrad.addColorStop(0.75, '#f8fafc');
    bibGrad.addColorStop(1, '#e2e8f0');
    ctx.fillStyle = bibGrad;
    ctx.beginPath();
    ctx.moveTo(-2, -9);
    ctx.quadraticCurveTo(13, -6, 11, 8);
    ctx.quadraticCurveTo(3, 14, -4, 7);
    ctx.quadraticCurveTo(-6, 0, -2, -9);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-4, 7);
    ctx.quadraticCurveTo(3, 14, 11, 8);
    ctx.stroke();

    // Anillo periocular naranja cálido y piel orbital azul cobalto vivo
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(3.5, -5.5, 5.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.arc(3.5, -5.5, 4.1, 0, Math.PI * 2);
    ctx.fill();

    // Ojo vivaz con parpadeo natural
    if (isBlinking) {
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(1, -5.5);
      ctx.quadraticCurveTo(3.5, -3.5, 6, -5.5);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#020617';
      ctx.beginPath();
      ctx.arc(3.5, -5.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(4.3, -6.4, 1.05, 0, Math.PI * 2);
      ctx.arc(2.7, -4.7, 0.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Gran pico del Tucán Toco: degradado naranja brillante con punta negra azabache
    // Mandíbula superior
    ctx.save();
    ctx.translate(10, -7);
    ctx.rotate(-beakOpen);

    const beakGrad = ctx.createLinearGradient(0, -9, 36, 4);
    beakGrad.addColorStop(0, '#fde047');
    beakGrad.addColorStop(0.22, '#fb923c');
    beakGrad.addColorStop(0.68, '#f97316');
    beakGrad.addColorStop(1, '#ea580c');
    ctx.fillStyle = beakGrad;

    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.bezierCurveTo(16, -12, 32, -5, 37, 3);
    ctx.lineTo(0, 2);
    ctx.closePath();
    ctx.fill();

    // Brillo dorsal del culmen
    ctx.strokeStyle = 'rgba(254, 249, 195, 0.75)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(2, -5.5);
    ctx.quadraticCurveTo(18, -9.5, 28, -3);
    ctx.stroke();

    // Punta negra brillante característica del Tucán Toco
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.moveTo(27, -3.5);
    ctx.quadraticCurveTo(34, -0.5, 37, 3);
    ctx.lineTo(29, 2.3);
    ctx.quadraticCurveTo(26, -0.5, 27, -3.5);
    ctx.closePath();
    ctx.fill();

    // Banda basal negra junto al rostro
    ctx.fillStyle = '#09090b';
    ctx.fillRect(-1, -6, 2.2, 8);
    ctx.restore();

    // Mandíbula inferior articulada
    ctx.save();
    ctx.translate(10, -5);
    ctx.rotate(beakOpen * 0.85);
    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(33, 1);
    ctx.quadraticCurveTo(22, 5.5, 0, 4.5);
    ctx.closePath();
    ctx.fill();
    // Punta negra inferior
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(31, 1.5, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore(); // Cabeza
    ctx.restore(); // Cuerpo
  }

  // 2. MONO AULLADOR ROJO (Alouatta seniculus) - Pelaje cobrizo cálido, cola prensil, expresión curiosa e inflado de garganta al aullar
  _renderJungleMonkey(ctx, time, singingIntensity = 0) {
    const swing = Math.sin(time * 2.8) * 0.14;
    const armWave = Math.sin(time * 4.5) * 0.22;
    const howlCycle = singingIntensity > 0
      ? (0.65 + Math.sin(time * 9) * 0.35)
      : Math.max(0, Math.sin(time * 2.2) - 0.55) * 0.85;
    const isBlinking = Math.sin(time * 2.1 + 1.4) > 0.95;

    // Liana leñosa con hojas tropicales
    ctx.strokeStyle = '#5c2d11';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(0, -52);
    ctx.quadraticCurveTo(Math.sin(time * 2) * 7, -22, 0, 2);
    ctx.stroke();

    ctx.save();
    ctx.rotate(swing);

    // Larga cola prensil cobriza sujetándose en espiral a la rama/liana
    const tailCurl = Math.sin(time * 3.4) * 0.18;
    ctx.strokeStyle = '#9a3412';
    ctx.lineWidth = 5.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-9, 11);
    ctx.bezierCurveTo(-28, 18, -36, -6 + tailCurl * 12, -20, -20);
    ctx.quadraticCurveTo(-12, -26, -15, -17);
    ctx.stroke();

    // Cuerpo robusto con pelaje cobrizo cálido degradado (Alouatta seniculus)
    const furGrad = ctx.createLinearGradient(-16, -16, 16, 18);
    furGrad.addColorStop(0, '#f97316'); // Reflejo dorado cobrizo en lomo
    furGrad.addColorStop(0.5, '#c2410c'); // Terracota rojizo intenso
    furGrad.addColorStop(1, '#7c2d12'); // Caoba profundo en sombra
    ctx.fillStyle = furGrad;
    ctx.beginPath();
    ctx.ellipse(-1, 4, 17, 20, 0.12, 0, Math.PI * 2);
    ctx.fill();

    // Pecho y pelaje medio con brillo cobrizo anaranjado
    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.ellipse(3, 2, 11.5, 14, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Brazo derecho aferrado a la liana superior
    ctx.strokeStyle = '#9a3412';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(6, -6);
    ctx.quadraticCurveTo(13, -22, 2, -33);
    ctx.stroke();

    // Brazo izquierdo expresivo
    ctx.save();
    ctx.translate(-8, -4);
    ctx.rotate(armWave);
    ctx.strokeStyle = '#c2410c';
    ctx.lineWidth = 4.8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-14, -12, -22, -7);
    ctx.stroke();
    ctx.fillStyle = '#431407';
    ctx.beginPath();
    ctx.arc(-22, -7, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Cabeza con barba cobriza y postura de inflado de garganta (hueso hioides resonador)
    ctx.save();
    ctx.translate(2, -16);
    ctx.rotate(-howlCycle * 0.18); // Levanta ligeramente el mentón al aullar

    // Saco gular / garganta inflada al aullar (característica clave del Mono Aullador Rojo)
    const throatRadius = 6.5 + howlCycle * 6.5;
    const throatGrad = ctx.createRadialGradient(5, 6, 1, 4, 6, throatRadius);
    throatGrad.addColorStop(0, '#fb923c');
    throatGrad.addColorStop(0.65, '#9a3412');
    throatGrad.addColorStop(1, '#431407');
    ctx.fillStyle = throatGrad;
    ctx.beginPath();
    ctx.ellipse(4.5, 6.5, throatRadius, throatRadius * 0.88, 0.15, 0, Math.PI * 2);
    ctx.fill();

    // Cráneo y melena cobriza oscura
    ctx.fillStyle = '#7c2d12';
    ctx.beginPath();
    ctx.arc(0, -2, 12.2, 0, Math.PI * 2);
    ctx.fill();

    // Mechones de pelaje cobrizo en la coronilla
    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.ellipse(-1, -12, 8, 4, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Rostro expresivo en tono cacao cálido
    ctx.fillStyle = '#5c2d11';
    ctx.beginPath();
    ctx.ellipse(3.5, -1, 8.2, 8.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Orejas redondeadas atentas
    ctx.fillStyle = '#7c2d12';
    ctx.beginPath();
    ctx.arc(-8, -2, 3.6, 0, Math.PI * 2);
    ctx.arc(10, -2, 3.6, 0, Math.PI * 2);
    ctx.fill();

    // Ojos vivaces y curiosos
    if (isBlinking) {
      ctx.strokeStyle = '#271206';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -3); ctx.lineTo(3, -3);
      ctx.moveTo(5, -3); ctx.lineTo(8, -3);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(1.5, -3, 2.3, 0, Math.PI * 2);
      ctx.arc(6.8, -3, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(1.8, -3, 1.4, 0, Math.PI * 2);
      ctx.arc(7.1, -3, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(2.2, -3.5, 0.6, 0, Math.PI * 2);
      ctx.arc(7.5, -3.5, 0.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Boca en "O" resonante al aullar o sonrisa curiosa en reposo
    if (howlCycle > 0.25) {
      ctx.fillStyle = '#271206';
      ctx.beginPath();
      ctx.ellipse(5.5, 2.8, 2.2 + howlCycle * 1.6, 2.0 + howlCycle * 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#fed7aa';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(4.8, 2, 2.8, 0.15, Math.PI - 0.15);
      ctx.stroke();
    }

    ctx.restore(); // Cabeza
    ctx.restore(); // Cuerpo
  }

  // 3. DELFÍN ROSADO (Inia geoffrensis) - Color rosado pastel perlado con reflejos en la laguna
  _renderJungleDolphin(ctx, time, singingIntensity = 0) {
    const leap = Math.sin(time * 3.4);
    const yOffset = -leap * 14;
    const angle = leap * 0.28;

    // Espejo de agua de la laguna con reflejos rosados y turquesas
    const waterGrad = ctx.createRadialGradient(0, 16, 4, 0, 16, 42);
    waterGrad.addColorStop(0, 'rgba(244, 114, 182, 0.32)');
    waterGrad.addColorStop(0.55, 'rgba(56, 189, 248, 0.35)');
    waterGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
    ctx.fillStyle = waterGrad;
    ctx.beginPath();
    ctx.ellipse(0, 16, 42, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Anillos de ondas cristalinas en la laguna
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.7)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 16, 26 + Math.abs(leap) * 8, 7, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Reflejo perlado invertido del delfín sobre el agua
    ctx.fillStyle = 'rgba(251, 207, 232, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 18, 20, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Gotas de rocío acuático y destellos perlados
    ctx.fillStyle = '#fdf2f8';
    for (let i = 0; i < 4; i++) {
      const dropX = -20 + i * 14 + Math.sin(time * 7 + i) * 5;
      const dropY = 9 - Math.abs(Math.sin(time * 5.5 + i)) * 13;
      ctx.beginPath();
      ctx.arc(dropX, dropY, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(0, yOffset);
    ctx.rotate(-angle);

    // Cuerpo hidrodinámico color rosado pastel perlado (Inia geoffrensis)
    const dolphinGrad = ctx.createLinearGradient(0, -18, 0, 14);
    dolphinGrad.addColorStop(0, '#ec4899'); // Rosa coral suave dorsal
    dolphinGrad.addColorStop(0.38, '#f472b6'); // Rosado pastel medio
    dolphinGrad.addColorStop(0.75, '#fbcfe8'); // Rosa perlado luminoso
    dolphinGrad.addColorStop(1, '#fdf2f8'); // Vientre nacarado blanco-rosa
    ctx.fillStyle = dolphinGrad;

    ctx.beginPath();
    // Rostro con melón prominente y hocico alargado típico del delfín amazónico
    ctx.moveTo(31, 3);
    ctx.quadraticCurveTo(24, 0, 20, -6);
    ctx.bezierCurveTo(14, -16, -2, -18, -16, -11);
    ctx.bezierCurveTo(-27, -5, -34, 4, -39, 8);
    ctx.lineTo(-39, 12);
    ctx.bezierCurveTo(-24, 14, -4, 12, 14, 8);
    ctx.quadraticCurveTo(24, 6, 31, 3);
    ctx.closePath();
    ctx.fill();

    // Brillo nacarado húmedo a lo largo del lomo
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(14, -9);
    ctx.quadraticCurveTo(-2, -15, -20, -7);
    ctx.stroke();

    // Cresta dorsal baja y alargada característica del Delfín Rosado
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.moveTo(-12, -12);
    ctx.quadraticCurveTo(-3, -21, 5, -14);
    ctx.closePath();
    ctx.fill();

    // Aleta pectoral amplia y flexible
    ctx.fillStyle = '#db2777';
    ctx.beginPath();
    ctx.moveTo(7, 3);
    ctx.quadraticCurveTo(4, 15, -3, 16);
    ctx.quadraticCurveTo(0, 8, 7, 3);
    ctx.closePath();
    ctx.fill();

    // Aleta caudal
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.moveTo(-38, 10);
    ctx.lineTo(-47, 3);
    ctx.lineTo(-43, 10);
    ctx.lineTo(-47, 17);
    ctx.closePath();
    ctx.fill();

    // Ojo amable con brillo y sonrisa serena
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(16, -3.5, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(16.7, -4.2, 0.75, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#be185d';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(30, 3);
    ctx.quadraticCurveTo(22, 5, 16, 1.5);
    ctx.stroke();

    ctx.restore();
  }

  // 4. JAGUAR DEL DOSEL (Panthera onca) - Rosetas estilizadas, pelaje dorado con sombras suaves y porte noble
  _renderJungleJaguar(ctx, time, singingIntensity = 0) {
    const breath = Math.sin(time * 3.2) * 1.4;
    const tailSwish = Math.sin(time * 3.5) * 7.5;
    const earTwitch = Math.sin(time * 5.2) > 0.85 ? 0.15 : 0;
    const isBlinking = Math.sin(time * 1.7 + 2.1) > 0.95;

    // Roca de altar ancestral / rama gruesa del dosel con musgo esmeralda
    const rockGrad = ctx.createLinearGradient(-36, 2, 36, 20);
    rockGrad.addColorStop(0, '#78716c');
    rockGrad.addColorStop(0.6, '#57534e');
    rockGrad.addColorStop(1, '#292524');
    ctx.fillStyle = rockGrad;
    ctx.beginPath();
    ctx.roundRect(-36, 4, 72, 16, 8);
    ctx.fill();
    ctx.fillStyle = '#65a30d';
    ctx.beginPath();
    ctx.ellipse(-4, 6, 26, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(0, breath);

    // Cola larga con movimiento orgánico y anillos en la punta
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 5.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-20, 2);
    ctx.bezierCurveTo(-35, 5, -43, -9 + tailSwish, -33, -18);
    ctx.stroke();
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 5.2;
    ctx.beginPath();
    ctx.moveTo(-36, -14);
    ctx.lineTo(-33, -18);
    ctx.stroke();

    // Cuerpo musculoso con pelaje dorado cálido y sombra ventral suave
    const bodyGrad = ctx.createLinearGradient(-18, -15, 18, 12);
    bodyGrad.addColorStop(0, '#fde047'); // Luz dorada dorsal
    bodyGrad.addColorStop(0.38, '#f59e0b'); // Oro intenso
    bodyGrad.addColorStop(0.78, '#d97706'); // Ámbar cálido
    bodyGrad.addColorStop(1, '#92400e'); // Sombra suave inferior
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(-2, -1, 24.5, 14.2, -0.05, 0, Math.PI * 2);
    ctx.fill();

    // Pecho crema luminoso
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.ellipse(12, 3, 9, 8.5, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Rosetas estilizadas auténticas (anillo oscuro abierto con centro leonado y punto central)
    const rosettes = [
      { x: -14, y: -4, r: 3.4 },
      { x: -5, y: -6, r: 3.8 },
      { x: 4, y: -4, r: 3.5 },
      { x: -10, y: 3, r: 3.1 },
      { x: -1, y: 2, r: 3.3 }
    ];
    rosettes.forEach(ros => {
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.arc(ros.x, ros.y, ros.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#271206';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(ros.x, ros.y, ros.r, 0.3, Math.PI * 1.75);
      ctx.stroke();

      ctx.fillStyle = '#271206';
      ctx.beginPath();
      ctx.arc(ros.x, ros.y, 0.9, 0, Math.PI * 2);
      ctx.fill();
    });

    // Patas delanteras nobles y firmes con almohadillas
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.roundRect(7, -1, 7.5, 14, 3.5);
    ctx.roundRect(16.5, -1, 7.5, 14, 3.5);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.ellipse(11, 12, 4.2, 2.4, 0, 0, Math.PI * 2);
    ctx.ellipse(20.5, 12, 4.2, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cabeza felina de porte noble
    const headGrad = ctx.createRadialGradient(15, -16, 2, 16, -14, 12);
    headGrad.addColorStop(0, '#fde047');
    headGrad.addColorStop(0.65, '#f59e0b');
    headGrad.addColorStop(1, '#b45309');
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.arc(16, -14, 11.5, 0, Math.PI * 2);
    ctx.fill();

    // Orejas redondeadas con reverso negro y mancha blanca central
    ctx.save();
    ctx.translate(10, -22);
    ctx.rotate(-earTwitch);
    ctx.fillStyle = '#1c1917';
    ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath(); ctx.arc(0, 0, 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#1c1917';
    ctx.beginPath(); ctx.arc(20.5, -22, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath(); ctx.arc(20.5, -22, 2, 0, Math.PI * 2); ctx.fill();

    // Hocico marfil, nariz rosada-terracota y expresión serena
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.ellipse(22, -11.5, 5.5, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.moveTo(22.5, -14.5);
    ctx.lineTo(26, -14.5);
    ctx.lineTo(24.2, -12);
    ctx.closePath();
    ctx.fill();

    // Ojos ámbar-esmeralda luminosos
    if (isBlinking) {
      ctx.strokeStyle = '#271206';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(13.5, -16);
      ctx.lineTo(18, -16);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#bef264';
      ctx.beginPath();
      ctx.arc(16, -16, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(16.2, -16, 1.1, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(16.8, -16.8, 0.75, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bigotes blancos finos
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(24, -12); ctx.lineTo(34, -13.5);
    ctx.moveTo(24, -10.5); ctx.lineTo(33, -9.5);
    ctx.stroke();

    ctx.restore();
  }

  // 5. PIQUERO DE PATAS AZULES (Sula nebouxii) - Reserva / Compatibilidad
  _renderJungleBooby(ctx, time) {
    this._renderJungleFrog(ctx, time);
  }

  // 6. GUACAMAYO ROJO (Ara macao) - Plumaje escarlata con plumas azules y amarillas intensas que ondean suavemente
  _renderJungleMacaw(ctx, time, singingIntensity = 0) {
    const bob = Math.sin(time * 4.8) * 2.5;
    const wingWave = Math.sin(time * 5.6) * 0.14 + (singingIntensity > 0 ? Math.sin(time * 12) * 0.12 : 0);
    const tailSway = Math.sin(time * 3.4) * 5.5;
    const isBlinking = Math.sin(time * 2.0 + 0.4) > 0.95;

    // Rama florida del dosel alto
    ctx.strokeStyle = '#5c381e';
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-36, 12);
    ctx.quadraticCurveTo(0, 18, 36, 12);
    ctx.stroke();

    ctx.save();
    ctx.translate(0, bob);

    // Largas plumas caudales escarlata y azul zafiro que ondean suavemente con el viento
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.moveTo(-5, 8);
    ctx.quadraticCurveTo(-12 + tailSway * 0.5, 26, -16 + tailSway, 43);
    ctx.lineTo(-7 + tailSway, 45);
    ctx.quadraticCurveTo(-2 + tailSway * 0.4, 26, 2, 10);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(-8, 6);
    ctx.quadraticCurveTo(-16 + tailSway * 0.6, 28, -21 + tailSway * 1.15, 49);
    ctx.lineTo(-12 + tailSway * 1.15, 50);
    ctx.quadraticCurveTo(-6 + tailSway * 0.5, 28, 0, 8);
    ctx.closePath();
    ctx.fill();

    // Cuerpo escarlata intenso con gradiente luminoso
    const bodyGrad = ctx.createLinearGradient(-16, -18, 14, 16);
    bodyGrad.addColorStop(0, '#ff4d4d');
    bodyGrad.addColorStop(0.45, '#ef4444');
    bodyGrad.addColorStop(1, '#b91c1c');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(-2, 0, 16.5, 18.5, -0.15, 0, Math.PI * 2);
    ctx.fill();

    // Ala tricolor icónica (Rojo escarlata, Amarillo sol intenso, Azul cobalto/cerúleo) con plumas que ondean
    ctx.save();
    ctx.translate(-4, -5);
    ctx.rotate(wingWave);

    // Coberteras superiores escarlata
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 8.2, 0.38, 0, Math.PI * 2);
    ctx.fill();

    // Franja media de plumas amarillas oro intenso
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.ellipse(2, 6.5, 10.5, 6.2, 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Plumas de vuelo azul cobalto y turquesa brillante
    const blueWingGrad = ctx.createLinearGradient(-4, 8, 12, 18);
    blueWingGrad.addColorStop(0, '#38bdf8');
    blueWingGrad.addColorStop(0.45, '#2563eb');
    blueWingGrad.addColorStop(1, '#1e3a8a');
    ctx.fillStyle = blueWingGrad;
    ctx.beginPath();
    ctx.ellipse(4.5, 13, 9.5, 5.5, 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Cabeza escarlata con penacho sutil
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(6, -14, 11.2, 0, Math.PI * 2);
    ctx.fill();

    // Parche facial blanco marfil con finas líneas de plumas rojas
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.ellipse(8.2, -14, 6.8, 6.2, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(8, -14, 4.6, 0.4, Math.PI * 0.9);
    ctx.stroke();

    // Ojo amarillo ámbar vivaz con parpadeo
    if (isBlinking) {
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(6, -15); ctx.lineTo(10, -15);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(8.2, -15, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(8.4, -15, 1.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(8.9, -15.6, 0.7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pico curvado potente (mandíbula superior hueso marfil, inferior negra)
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.moveTo(12, -18.5);
    ctx.quadraticCurveTo(25, -14.5, 20.5, -3.5);
    ctx.quadraticCurveTo(15.5, -9, 12, -10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(14.2, -8.2, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // 7. RANA CALZONUDA DE OJOS ROJOS (Agalychnis callidryas) - Ojos rojos saltones con pupilas verticales, cuerpo esmeralda, costados azules/naranjas y hoja con gotas de rocío
  _renderJungleFrog(ctx, time, singingIntensity = 0) {
    const throatPulse = (singingIntensity > 0 ? Math.abs(Math.sin(time * 10)) * 4.2 : Math.sin(time * 6.5) * 1.8);
    const bodyBreath = Math.sin(time * 4) * 1.1;
    const eyeBlink = Math.sin(time * 1.8 + 1.1) > 0.96 ? 0.15 : 1.0;

    // Gran hoja brillante de platanillo / Heliconia con nervaduras y gotas de rocío cristalinas
    const leafGrad = ctx.createLinearGradient(-34, 0, 34, 20);
    leafGrad.addColorStop(0, '#15803d');
    leafGrad.addColorStop(0.5, '#16a34a');
    leafGrad.addColorStop(1, '#14532d');
    ctx.fillStyle = leafGrad;
    ctx.beginPath();
    ctx.ellipse(0, 10, 35, 13.5, -0.04, 0, Math.PI * 2);
    ctx.fill();

    // Brillo húmedo especular en la hoja
    ctx.fillStyle = 'rgba(134, 239, 172, 0.25)';
    ctx.beginPath();
    ctx.ellipse(-6, 6, 22, 5.5, -0.06, 0, Math.PI * 2);
    ctx.fill();

    // Nervadura central y secundarias de la hoja
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-31, 11);
    ctx.quadraticCurveTo(0, 9, 31, 10);
    ctx.stroke();

    // Gotas de rocío cristalinas sobre la hoja ("gotas de rocío")
    const dewdrops = [
      { x: -23, y: 12, r: 2.6 },
      { x: 22, y: 8, r: 3.1 },
      { x: 27, y: 13, r: 2.0 }
    ];
    dewdrops.forEach(d => {
      ctx.fillStyle = 'rgba(186, 230, 253, 0.78)';
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(d.x - d.r * 0.3, d.y - d.r * 0.35, d.r * 0.38, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.save();
    ctx.translate(0, -2 + bodyBreath * 0.5);

    // Patas traseras con "calzones" azules y pies anaranjados brillantes
    ctx.fillStyle = '#0284c7'; // Azul cobalto intenso en muslos/costados
    ctx.beginPath();
    ctx.ellipse(-15, 5, 9.5, 5, -0.35, 0, Math.PI * 2);
    ctx.ellipse(15, 5, 9.5, 5, 0.35, 0, Math.PI * 2);
    ctx.fill();

    // Ventosas esféricas anaranjadas ("calzonuda" / manos y pies naranjas)
    ctx.fillStyle = '#f97316';
    [-22, -18, -10, 10, 18, 22].forEach((tx, idx) => {
      const ty = (idx === 2 || idx === 3) ? 10 : 8.5;
      ctx.beginPath();
      ctx.arc(tx, ty, 2.4, 0, Math.PI * 2);
      ctx.fill();
    });

    // Cuerpo verde esmeralda brillante (Agalychnis callidryas)
    const frogGrad = ctx.createRadialGradient(-2, -2, 2, 0, 2, 16);
    frogGrad.addColorStop(0, '#86efac');
    frogGrad.addColorStop(0.45, '#22c55e');
    frogGrad.addColorStop(1, '#15803d');
    ctx.fillStyle = frogGrad;
    ctx.beginPath();
    ctx.ellipse(0, 1.5, 14.5, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Costados azules eléctricos con barras verticales crema/naranja
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.ellipse(-10.5, 3.5, 4.5, 6.5, 0.2, 0, Math.PI * 2);
    ctx.ellipse(10.5, 3.5, 4.5, 6.5, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-11, 0); ctx.lineTo(-9, 6);
    ctx.moveTo(11, 0); ctx.lineTo(9, 6);
    ctx.stroke();

    // Saco vocal blanco-crema/turquesa que se infla al croar
    const sacGrad = ctx.createRadialGradient(0, -3, 1, 0, -3, 6.5 + throatPulse);
    sacGrad.addColorStop(0, '#ffffff');
    sacGrad.addColorStop(0.7, '#bae6fd');
    sacGrad.addColorStop(1, '#38bdf8');
    ctx.fillStyle = sacGrad;
    ctx.beginPath();
    ctx.arc(0, -3.5, 5.5 + throatPulse * 0.75, 0, Math.PI * 2);
    ctx.fill();

    // Cabeza ancha verde esmeralda
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.ellipse(0, -7.5, 10.5, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sonrisa anfibia amable
    ctx.strokeStyle = '#065f46';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, -6.5, 6.5, 0.15, Math.PI - 0.15);
    ctx.stroke();

    // Ojos rojos saltones hipnóticos con pupilas verticales negras
    const eyePositions = [-7.2, 7.2];
    eyePositions.forEach(ex => {
      // Base del párpado esmeralda/dorado
      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.arc(ex, -12.5, 5.2, 0, Math.PI * 2);
      ctx.fill();

      // Globo ocular rojo carmesí hipnótico
      const eyeGrad = ctx.createRadialGradient(ex - 1, -13.5, 0.5, ex, -12.5, 4.5);
      eyeGrad.addColorStop(0, '#ff6b6b');
      eyeGrad.addColorStop(0.55, '#ef4444');
      eyeGrad.addColorStop(1, '#991b1b');
      ctx.fillStyle = eyeGrad;
      ctx.beginPath();
      ctx.ellipse(ex, -12.5, 4.4, 4.4 * eyeBlink, 0, 0, Math.PI * 2);
      ctx.fill();

      // Pupila vertical negra característica
      if (eyeBlink > 0.3) {
        ctx.fillStyle = '#09090b';
        ctx.beginPath();
        ctx.ellipse(ex, -12.5, 1.15, 3.3 * eyeBlink, 0, 0, Math.PI * 2);
        ctx.fill();

        // Doble destello especular húmedo
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex - 1.3, -14, 1.1, 0, Math.PI * 2);
        ctx.arc(ex + 1.1, -11.2, 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    ctx.restore();
  }

  // 8. CABAÑA DEL GUÍA EXPLORADOR (Exterior en la entrada del sendero)
  _renderCabinExterior(ctx, x, y) {
    const time = this.elapsedTime || performance.now() / 1000;
    ctx.save();
    ctx.translate(x, y);

    // Sombra ambiental orgánica en el suelo
    const shadowGrad = ctx.createRadialGradient(0, 18, 20, 0, 18, 115);
    shadowGrad.addColorStop(0, 'rgba(15, 23, 42, 0.65)');
    shadowGrad.addColorStop(0.6, 'rgba(20, 10, 4, 0.35)');
    shadowGrad.addColorStop(1, 'rgba(20, 10, 4, 0)');
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.ellipse(0, 18, 115, 38, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cimientos de piedra volcánica con musgo
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(-84, 5, 168, 12, 3);
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Bloques de piedra
    for (let bx = -76; bx < 80; bx += 22) {
      ctx.fillStyle = (bx % 44 === 0) ? '#475569' : '#334155';
      ctx.fillRect(bx, 6, 20, 10);
      ctx.strokeRect(bx, 6, 20, 10);
      // Manchas de musgo en la base
      ctx.fillStyle = 'rgba(34, 197, 94, 0.4)';
      ctx.fillRect(bx + 2, 12, 8, 4);
    }

    // Muros de troncos de madera con ensambles machihembrados
    const wallGrad = ctx.createLinearGradient(-80, -90, 80, 10);
    wallGrad.addColorStop(0, '#5c2d11');
    wallGrad.addColorStop(0.5, '#45220c');
    wallGrad.addColorStop(1, '#2c1406');
    ctx.fillStyle = wallGrad;
    ctx.beginPath();
    ctx.roundRect(-80, -90, 160, 95, 6);
    ctx.fill();
    ctx.strokeStyle = '#1c0c04';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Líneas de troncos horizontales con volumen y hendiduras
    for (let py = -75; py <= -5; py += 15) {
      // Sombra inferior del tronco
      ctx.strokeStyle = '#1a0b03';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-80, py + 14);
      ctx.lineTo(80, py + 14);
      ctx.stroke();

      // Brillo superior del tronco redondeado
      ctx.strokeStyle = 'rgba(180, 83, 9, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-78, py + 2);
      ctx.lineTo(78, py + 2);
      ctx.stroke();

      // Nudos de madera y vetas
      const knotX = ((py * 37) % 110) - 50;
      ctx.fillStyle = '#261205';
      ctx.beginPath();
      ctx.ellipse(knotX, py + 7, 4, 2.5, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ensambles de esquinas (cabezas de troncos salientes)
    for (const cx of [-84, 80]) {
      for (let py = -76; py <= -6; py += 15) {
        ctx.fillStyle = '#3a1a08';
        ctx.strokeStyle = '#1a0b03';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx + 2, py + 7, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Anillos de crecimiento del tronco
        ctx.strokeStyle = '#6c3210';
        ctx.beginPath();
        ctx.arc(cx + 2, py + 7, 3, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Puerta de madera con bisagras de hierro forjado
    ctx.fillStyle = '#1c0d05';
    ctx.beginPath();
    ctx.roundRect(-22, -48, 44, 54, 4);
    ctx.fill();

    // Resplandor cálido interior acogedor
    const doorGlow = ctx.createRadialGradient(0, -20, 3, 0, -20, 32);
    doorGlow.addColorStop(0, '#fef08a');
    doorGlow.addColorStop(0.5, 'rgba(245, 158, 11, 0.7)');
    doorGlow.addColorStop(1, 'rgba(180, 83, 9, 0)');
    ctx.fillStyle = doorGlow;
    ctx.fillRect(-22, -48, 44, 54);

    // Marco de la puerta
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 3;
    ctx.strokeRect(-22, -48, 44, 54);

    // Ventana con celosía, cortinas y luz cálida
    ctx.save();
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(34, -64, 32, 28);
    // Luz interior con degradado
    const winGrad = ctx.createRadialGradient(50, -50, 2, 50, -50, 22);
    winGrad.addColorStop(0, '#fef08a');
    winGrad.addColorStop(0.7, '#f59e0b');
    winGrad.addColorStop(1, '#d97706');
    ctx.fillStyle = winGrad;
    ctx.fillRect(34, -64, 32, 28);
    // Marco exterior con relieve
    ctx.strokeStyle = '#291404';
    ctx.lineWidth = 2.8;
    ctx.strokeRect(33, -65, 34, 30);
    // Celosía en cruz
    ctx.strokeStyle = '#542a0c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(50, -64); ctx.lineTo(50, -36);
    ctx.moveTo(34, -50); ctx.lineTo(66, -50);
    ctx.stroke();
    // Brillo diagonal en el cristal
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(37, -61); ctx.lineTo(46, -42);
    ctx.stroke();
    ctx.restore();

    // Farol de expedición de latón colgante al lado de la puerta con luz viva
    ctx.save();
    ctx.translate(-34, -42);
    // Soporte de forja
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(0, 0);
    ctx.lineTo(0, 6);
    ctx.stroke();

    // Luz volumétrica que parpadea sutilmente
    const flicker = Math.sin(time * 8.5) * 0.08 + Math.cos(time * 14) * 0.05;
    const lanternGlow = ctx.createRadialGradient(0, 12, 2, 0, 12, 38 + flicker * 10);
    lanternGlow.addColorStop(0, 'rgba(254, 240, 138, 0.9)');
    lanternGlow.addColorStop(0.35, 'rgba(245, 158, 11, 0.45)');
    lanternGlow.addColorStop(0.8, 'rgba(217, 119, 6, 0.15)');
    lanternGlow.addColorStop(1, 'rgba(217, 119, 6, 0)');
    ctx.fillStyle = lanternGlow;
    ctx.beginPath();
    ctx.arc(0, 12, 38 + flicker * 10, 0, Math.PI * 2);
    ctx.fill();

    // Cuerpo del farol de latón
    ctx.fillStyle = '#b45309';
    ctx.fillRect(-4, 6, 8, 3); // Tapa
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-3.5, 9, 7, 8); // Cristal iluminado
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1;
    ctx.strokeRect(-3.5, 9, 7, 8);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-4, 17, 8, 2.5); // Base
    ctx.restore();

    // Techo a dos aguas de paja tropical y bambú con aleros salientes
    // Alero inferior de bambú
    ctx.strokeStyle = '#291404';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-102, -87);
    ctx.lineTo(0, -147);
    ctx.lineTo(102, -87);
    ctx.stroke();

    // Relleno de paja en capas
    const thatchGrad = ctx.createLinearGradient(0, -148, 0, -86);
    thatchGrad.addColorStop(0, '#854d0e');
    thatchGrad.addColorStop(0.5, '#a16207');
    thatchGrad.addColorStop(1, '#713f12');
    ctx.fillStyle = thatchGrad;
    ctx.beginPath();
    ctx.moveTo(-100, -88);
    ctx.lineTo(0, -146);
    ctx.lineTo(100, -88);
    ctx.closePath();
    ctx.fill();

    // Textura de paja / frondas de palma sobre el techo
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.35)';
    ctx.lineWidth = 1.8;
    for (let tx = -80; tx <= 80; tx += 14) {
      const ty = -88 - (1 - Math.abs(tx) / 100) * 56;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + (tx < 0 ? -6 : 6), ty + 12);
      ctx.stroke();
    }

    // Caballete central del tejado (cumbrera de bambú)
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-12, -148);
    ctx.lineTo(12, -148);
    ctx.stroke();

    // Antena de radio de guardaparque con LED intermitente
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(70, -100);
    ctx.lineTo(82, -165);
    ctx.stroke();
    // Aislador cerámico
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(71, -102, 3, 0, Math.PI * 2);
    ctx.fill();
    // LED de baliza roja intermitente en la punta
    const beaconOn = (time * 3) % 1 > 0.45;
    ctx.fillStyle = beaconOn ? '#ef4444' : '#7f1d1d';
    ctx.beginPath();
    ctx.arc(82, -165, beaconOn ? 4 : 2.5, 0, Math.PI * 2);
    ctx.fill();
    if (beaconOn) {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
      ctx.beginPath();
      ctx.arc(82, -165, 9, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cartel rústico de madera tallada: "🏕️ CABAÑA DEL GUÍA"
    ctx.save();
    ctx.translate(0, -78);
    // Cadenas que sostienen el cartel
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-38, -12); ctx.lineTo(-38, 0);
    ctx.moveTo(38, -12); ctx.lineTo(38, 0);
    ctx.stroke();

    // Tablón tallado de madera noble
    const signGrad = ctx.createLinearGradient(0, 0, 0, 20);
    signGrad.addColorStop(0, '#fef3c7');
    signGrad.addColorStop(1, '#fde68a');
    ctx.fillStyle = signGrad;
    ctx.beginPath();
    ctx.roundRect(-58, 0, 116, 20, 5);
    ctx.fill();
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Clavos de hierro en las 4 esquinas del letrero
    ctx.fillStyle = '#451a03';
    for (const [nx, ny] of [[-53, 5], [53, 5], [-53, 15], [53, 15]]) {
      ctx.beginPath();
      ctx.arc(nx, ny, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#78350f';
    ctx.font = 'bold 9.5px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🏕️ CABAÑA DEL GUÍA', 0, 10.5);
    ctx.restore();

    ctx.restore();
  }

  _pushZItem(z, kind, data) {
    const pool = this._zRenderPool || (this._zRenderPool = []);
    const idx = this._zRenderCount || 0;
    if (idx < pool.length) {
      const slot = pool[idx];
      slot.z = z;
      slot.kind = kind;
      slot.data = data;
    } else {
      pool.push({ z, kind, data });
    }
    this._zRenderCount = idx + 1;
  }

  _computeOccluderAlpha(kind, obj) {
    if (!this.player || !obj) return 1.0;
    const px = this.player.x;
    const py = this.player.y;
    const ox = obj.x;
    const oy = obj.y;
    const scale = obj.scale || 1.0;

    // Determinar si el avatar del jugador se encuentra detrás del objeto (árbol, cabaña o follaje alto)
    let isOccluding = false;
    let targetMinAlpha = 0.28;

    if (kind === 'tree') {
      const canopyHalfW = 112 * scale;
      const canopyHeight = 265 * scale;
      const dx = Math.abs(px - ox);
      const dy = oy - py; // positivo cuando el árbol tiene base Y mayor o su copa cubre al jugador
      if (dx < canopyHalfW && dy > -24 && dy < canopyHeight) {
        isOccluding = true;
        targetMinAlpha = 0.26;
      }
    } else if (kind === 'cabin') {
      const dx = Math.abs(px - ox);
      const dy = oy - py;
      if (dx < 105 && dy > -18 && dy < 160) {
        isOccluding = true;
        targetMinAlpha = 0.32;
      }
    } else if (kind === 'flora') {
      const dx = Math.abs(px - ox);
      const dy = oy - py;
      if (dx < 44 * scale && dy > -10 && dy < 65 * scale) {
        isOccluding = true;
        targetMinAlpha = 0.35;
      }
    }

    const desired = isOccluding ? targetMinAlpha : 1.0;
    const prev = typeof obj._occlusionAlpha === 'number' ? obj._occlusionAlpha : 1.0;
    obj._occlusionAlpha = prev + (desired - prev) * 0.22;
    if (isOccluding) {
      this.player.isOccluded = true;
    }
    return Math.max(0.22, Math.min(1.0, obj._occlusionAlpha));
  }

  _renderPlayerOcclusionBeacon(ctx, p) {
    if (!p || !p.isOccluded) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    const scale = p.depthScale || 1.0;
    ctx.scale(scale, scale);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.92)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.ellipse(0, -32, 22, 36, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  _renderZOrderedWorld(ctx) {
    this._zRenderCount = 0;
    if (this.player) {
      this.player.isOccluded = false;
    }
    if (!this._cabinRenderData) {
      this._cabinRenderData = { x: 140, y: 410 };
    }

    // Cabaña del Guía Guardaparque (con culling por cámara)
    if (this._isVisibleInCamera(140, 410, 260, 240)) {
      this._pushZItem(410, 'cabin', this._cabinRenderData);
    }

    // Árboles escénicos visibles en cámara
    if (this.worldTrees) {
      for (let i = 0; i < this.worldTrees.length; i++) {
        const t = this.worldTrees[i];
        if (this._isVisibleInCamera(t.x, t.y, 240, 260)) {
          this._pushZItem(t.y, 'tree', t);
        }
      }
    }

    // Flora escénica visible en cámara
    if (this.scenicFlora) {
      for (let i = 0; i < this.scenicFlora.length; i++) {
        const f = this.scenicFlora[i];
        if (this._isVisibleInCamera(f.x, f.y, 140, 140)) {
          this._pushZItem(f.y, 'flora', f);
        }
      }
    }

    // Grupos de encuentros de 3 animales (visibles en Nivel 1 tras cruzar la puerta)
    if (this.activeEncounters && this.activeEncounters.length > 0) {
      for (let i = 0; i < this.activeEncounters.length; i++) {
        const enc = this.activeEncounters[i];
        if (!enc.completed && this._isVisibleInCamera(enc.x, enc.y, 220, 200)) {
          this._pushZItem(enc.y, 'encounter', enc);
        }
      }
    }

    // Avatar del explorador
    this._pushZItem(this.player.y, 'player', this.player);

    // Ordenamiento por inserción in-place sobre el slice activo (0 allocations por frame)
    const pool = this._zRenderPool;
    const count = this._zRenderCount;
    for (let i = 1; i < count; i++) {
      const current = pool[i];
      let j = i - 1;
      while (j >= 0 && pool[j].z > current.z) {
        pool[j + 1] = pool[j];
        j--;
      }
      pool[j + 1] = current;
    }

    for (let i = 0; i < count; i++) {
      const item = pool[i];
      if (item.kind === 'cabin') {
        const alpha = this._computeOccluderAlpha('cabin', item.data);
        ctx.save();
        ctx.globalAlpha = alpha;
        this._renderCabinExterior(ctx, item.data.x, item.data.y);
        ctx.restore();
      } else if (item.kind === 'tree') {
        const alpha = this._computeOccluderAlpha('tree', item.data);
        ctx.save();
        ctx.globalAlpha = alpha;
        this._renderTree(ctx, item.data);
        ctx.restore();
      } else if (item.kind === 'flora') {
        const alpha = this._computeOccluderAlpha('flora', item.data);
        ctx.save();
        ctx.globalAlpha = alpha;
        this._renderScenicFlora(ctx, item.data);
        ctx.restore();
      } else if (item.kind === 'encounter') {
        this._renderEncounterGroup(ctx, item.data);
      } else if (item.kind === 'player') {
        this._renderPlayerAvatar(ctx, item.data);
      }
    }

    // El óvalo punteado celeste de oclusión permanece oculto por solicitud de diseño
  }

  setEncounters(encounters) {
    this.activeEncounters = encounters || [];
  }

  resetChallengeTriggers(resetCompletedEncounters = false) {
    if (Array.isArray(this.fieldSigns)) {
      this.fieldSigns.forEach((b) => {
        b.declinedWaitLeave = false;
        b.promptCooldownUntil = 0;
      });
    }
    if (Array.isArray(this.activeEncounters)) {
      this.activeEncounters.forEach((enc) => {
        if (resetCompletedEncounters) {
          enc.completed = false;
        }
        if (!enc.completed) {
          enc.triggered = false;
          enc.declinedWaitLeave = false;
          enc.promptCooldownUntil = 0;
        }
      });
    }
  }

  _renderAnimalSpecies(ctx, animalId, time) {
    const img = this.getFaunaImage(animalId);
    if (img) {
      const bob = Math.sin(time * 3.2) * 2.0;
      ctx.drawImage(img, -28, -46 + bob, 56, 56);
    }
  }

  _renderEncounterGroup(ctx, enc) {
    const time = this.elapsedTime || performance.now() / 1000;
    ctx.save();
    ctx.translate(enc.x, enc.y);

    // Sombra suave en el suelo del grupo
    ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 92, 24, 0, 0, Math.PI * 2);
    ctx.fill();

    // Resplandor cálido en zona de activación
    const dist = Math.hypot(this.player.x - enc.x, this.player.y - enc.y);
    if (dist < 180) {
      const pulse = Math.sin(time * 4) * 0.06 + 0.96;
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.ellipse(0, 12, 94 * pulse, 27 * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Renderizar los 3 animales reales del encuentro mediante drawImage() desde el caché
    const positions = [
      { dx: -54, dy: 4, scale: 0.94 },
      { dx: 0, dy: -10, scale: 1.02 },
      { dx: 54, dy: 4, scale: 0.94 }
    ];

    const isListeningHere = Boolean(
      this.auditoryFocus &&
      this.auditoryFocus.active &&
      this.activeListeningAnimalId &&
      (!this.activeListeningEncounterId || this.activeListeningEncounterId === enc.id)
    );

    (enc.animals || []).forEach((animalId, i) => {
      const pos = positions[i] || { dx: 0, dy: 0, scale: 1 };
      const sp = getFaunaCatalogEntry(animalId);
      const isVocalizingNow = isListeningHere && this.activeListeningAnimalId === animalId;
      const isDimmed = isListeningHere && this.activeListeningAnimalId !== animalId;

      ctx.save();
      ctx.translate(pos.dx, pos.dy);
      const activeScale = isVocalizingNow ? pos.scale * 1.14 : (isDimmed ? pos.scale * 0.90 : pos.scale);
      ctx.scale(activeScale, activeScale);
      ctx.globalAlpha = isDimmed ? 0.38 : 1.0;

      // Halo suave en el animal que vocaliza actualmente durante LISTENING (sin números ni partículas extras)
      if (isVocalizingNow) {
        ctx.fillStyle = 'rgba(253, 224, 71, 0.32)';
        ctx.beginPath();
        ctx.arc(0, -24, 34, 0, Math.PI * 2);
        ctx.fill();
      }

      // Tarjeta fotográfica circular/redondeada con imagen real de la especie
      ctx.fillStyle = isVocalizingNow ? '#ecfdf5' : '#fffbeb';
      ctx.strokeStyle = isVocalizingNow ? '#10b981' : (sp?.color || '#b45309');
      ctx.lineWidth = isVocalizingNow ? 3.2 : 2.2;
      ctx.beginPath();
      ctx.roundRect(-26, -50, 52, 52, 12);
      ctx.fill();
      ctx.stroke();

      const img = this.getFaunaImage(animalId);
      if (img) {
        ctx.drawImage(img, -23, -47, 46, 46);
      }

      if (sp) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.beginPath();
        ctx.roundRect(-28, 4, 56, 14, 5);
        ctx.fill();
        ctx.fillStyle = isVocalizingNow ? '#fde047' : '#f8fafc';
        ctx.font = 'bold 8.5px "Fredoka", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(sp.shortName || sp.name, 0, 14);
      }

      ctx.restore();
    });

    // Insignia identificadora de desafío
    ctx.fillStyle = 'rgba(6, 78, 59, 0.92)';
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-52, -86, 104, 22, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 10px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🎵 DESAFÍO (3 ANIMALES)', 0, -72);

    ctx.restore();
  }

  _renderScenicFlora(ctx, item) {
    const time = this.elapsedTime || performance.now() / 1000;
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.scale(item.scale, item.scale);

    const sway = this._getWindSwayAt(item.x, item.y, 0.095);

    if (item.type === 'fern') {
      // Helecho tropical multicapa con frondas oscilantes y brotes en espiral (fiddleheads)
      ctx.fillStyle = 'rgba(12, 38, 22, 0.30)';
      ctx.beginPath();
      ctx.ellipse(0, 4, 32, 9.5, 0, 0, Math.PI * 2);
      ctx.fill();

      const fronds = [-1.05, -0.68, -0.32, 0.0, 0.32, 0.68, 1.05];
      fronds.forEach((ang, i) => {
        ctx.save();
        ctx.rotate(ang + sway * (i % 2 === 0 ? 1.1 : -0.85));
        const fernGrad = ctx.createLinearGradient(0, 0, 0, -42);
        fernGrad.addColorStop(0, '#064e3b');
        fernGrad.addColorStop(0.45, '#15803d');
        fernGrad.addColorStop(1, '#84cc16');
        ctx.fillStyle = fernGrad;

        ctx.beginPath();
        ctx.moveTo(-2.2, 0);
        ctx.lineTo(-8, -16);
        ctx.lineTo(-4.5, -20);
        ctx.lineTo(-7, -31);
        ctx.lineTo(0, -44);
        ctx.lineTo(7, -31);
        ctx.lineTo(4.5, -20);
        ctx.lineTo(8, -16);
        ctx.lineTo(2.2, 0);
        ctx.closePath();
        ctx.fill();

        // Raquis central luminoso
        ctx.strokeStyle = 'rgba(190, 242, 100, 0.65)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, -2);
        ctx.lineTo(0, -39);
        ctx.stroke();
        ctx.restore();
      });
    } else if (item.type === 'rock') {
      // Roca volcánica redondeada con musgo esmeralda y pequeñas flores silvestres
      ctx.fillStyle = 'rgba(12, 38, 22, 0.35)';
      ctx.beginPath();
      ctx.ellipse(0, 5, 27, 11.5, 0, 0, Math.PI * 2);
      ctx.fill();

      const rockGrad = ctx.createLinearGradient(-18, -15, 18, 8);
      rockGrad.addColorStop(0, '#78716c');
      rockGrad.addColorStop(0.6, '#57534e');
      rockGrad.addColorStop(1, '#292524');
      ctx.fillStyle = rockGrad;
      ctx.beginPath();
      ctx.ellipse(0, -4, 22, 13.5, -0.05, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.ellipse(-3, -11, 15, 6.2, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#84cc16';
      ctx.beginPath();
      ctx.ellipse(-4, -13, 8.5, 3.2, -0.1, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.type === 'bromeliad') {
      // Bromelia roseta con reserva de agua brillante e inflorescencia escarlata/dorada
      ctx.fillStyle = 'rgba(12, 38, 22, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 3, 24, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();

      for (let a = -1.2; a <= 1.2; a += 0.3) {
        ctx.save();
        ctx.rotate(a + sway * 0.45);
        const leafGrad = ctx.createLinearGradient(0, 0, 0, -26);
        leafGrad.addColorStop(0, '#14532d');
        leafGrad.addColorStop(0.65, '#16a34a');
        leafGrad.addColorStop(1, '#a3e635');
        ctx.fillStyle = leafGrad;
        ctx.beginPath();
        ctx.ellipse(0, -13, 3.8, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Bráctea floral carmesí y pétalos amarillos
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.ellipse(0, -13, 4.8, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, -20, 2.5, 0, Math.PI * 2);
      ctx.arc(-2.5, -15, 1.8, 0, Math.PI * 2);
      ctx.arc(2.5, -15, 1.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.type === 'orchid') {
      // Orquídea tropical ecuatoriana (Cattleya / Oncidium) con labelo dorado y pétalos magenta
      ctx.fillStyle = 'rgba(12, 38, 22, 0.25)';
      ctx.beginPath();
      ctx.ellipse(0, 3, 20, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Hojas arqueadas carnosas
      ctx.fillStyle = '#15803d';
      [-0.7, -0.25, 0.25, 0.7].forEach(a => {
        ctx.save();
        ctx.rotate(a + sway * 0.5);
        ctx.beginPath();
        ctx.ellipse(0, -11, 3.5, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Vara floral arqueada con 3 flores de orquídea
      ctx.save();
      ctx.rotate(sway * 0.9);
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.quadraticCurveTo(6, -20, 2, -32);
      ctx.stroke();

      const blooms = [
        { x: 3, y: -18, s: 0.95 },
        { x: 5, y: -25, s: 1.05 },
        { x: 2, y: -32, s: 0.9 }
      ];
      blooms.forEach(b => {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.scale(b.s, b.s);
        ctx.fillStyle = '#ec4899';
        for (let p = 0; p < 5; p++) {
          ctx.save();
          ctx.rotate((p * Math.PI * 2) / 5);
          ctx.beginPath();
          ctx.ellipse(0, -3.5, 2.2, 3.8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        // Labelo central amarillo oro y carmesí
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#be185d';
        ctx.beginPath();
        ctx.arc(0, 0.5, 1.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
      ctx.restore();
    } else if (item.type === 'heliconia') {
      // Platanillo / Heliconia tropical con brácteas escarlata y puntas amarillo oro
      ctx.fillStyle = 'rgba(12, 38, 22, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 4, 24, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Grandes hojas de platanillo
      [-0.55, 0.55].forEach(a => {
        ctx.save();
        ctx.rotate(a + sway * 0.7);
        const hGrad = ctx.createLinearGradient(0, 0, 0, -34);
        hGrad.addColorStop(0, '#166534');
        hGrad.addColorStop(1, '#4ade80');
        ctx.fillStyle = hGrad;
        ctx.beginPath();
        ctx.ellipse(0, -18, 6.5, 17, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Inflorescencia escalonada roja y amarilla
      ctx.save();
      ctx.rotate(sway * 0.8);
      for (let k = 0; k < 4; k++) {
        const dir = k % 2 === 0 ? 1 : -1;
        const hy = -12 - k * 6;
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(0, hy);
        ctx.lineTo(dir * 9, hy - 3);
        ctx.lineTo(0, hy - 5.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(dir * 7.5, hy - 3, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  _renderTree(ctx, tree) {
    const time = this.elapsedTime || performance.now() / 1000;
    ctx.save();
    ctx.translate(tree.x, tree.y);
    ctx.scale(tree.scale, tree.scale);

    // 1. Sombra amplia y difusa en el suelo
    ctx.fillStyle = 'rgba(12, 38, 22, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 6, 72, 23, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Raíces tabulares monumentales del Ceibo (buttress roots) con volumen 3D y luces laterales
    const rootGrad = ctx.createLinearGradient(-48, -45, 48, 12);
    rootGrad.addColorStop(0, '#78350f');
    rootGrad.addColorStop(0.45, '#542a0c');
    rootGrad.addColorStop(1, '#291404');
    ctx.fillStyle = rootGrad;

    // Raíz tabular izquierda
    ctx.beginPath();
    ctx.moveTo(-16, -48);
    ctx.quadraticCurveTo(-40, -14, -56, 11);
    ctx.lineTo(-24, 11);
    ctx.quadraticCurveTo(-14, -10, -6, -46);
    ctx.closePath();
    ctx.fill();

    // Raíz tabular derecha
    ctx.beginPath();
    ctx.moveTo(16, -48);
    ctx.quadraticCurveTo(40, -14, 58, 11);
    ctx.lineTo(26, 11);
    ctx.quadraticCurveTo(14, -10, 6, -46);
    ctx.closePath();
    ctx.fill();

    // Raíz tabular central frontal
    ctx.fillStyle = '#3b1c06';
    ctx.beginPath();
    ctx.moveTo(-6, -34);
    ctx.quadraticCurveTo(-10, -4, -14, 13);
    ctx.lineTo(12, 13);
    ctx.quadraticCurveTo(8, -4, 5, -34);
    ctx.closePath();
    ctx.fill();

    // Aristas iluminadas de las raíces tabulares
    ctx.strokeStyle = 'rgba(217, 119, 6, 0.38)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-15, -44);
    ctx.quadraticCurveTo(-36, -12, -52, 9);
    ctx.moveTo(15, -44);
    ctx.quadraticCurveTo(36, -12, 52, 9);
    ctx.stroke();

    // Musgo aterciopelado en la base de las raíces
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.ellipse(-34, 7, 13, 5, -0.2, 0, Math.PI * 2);
    ctx.ellipse(36, 7, 15, 5, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // 3. Tronco principal con corteza detallada, vetas fotosintéticas de Ceibo y sombreado cilíndrico
    const trunkGrad = ctx.createLinearGradient(-24, -195, 24, 0);
    trunkGrad.addColorStop(0, '#854d0e');
    trunkGrad.addColorStop(0.32, '#5c2d11');
    trunkGrad.addColorStop(0.72, '#3b1c06');
    trunkGrad.addColorStop(1, '#261203');
    ctx.fillStyle = trunkGrad;

    ctx.beginPath();
    ctx.moveTo(-19, 0);
    // Silueta abombada característica del Ceibo del Bosque Seco Tropical
    ctx.bezierCurveTo(-24, -55, -14, -135, -16, -195);
    ctx.lineTo(16, -195);
    ctx.bezierCurveTo(14, -135, 24, -55, 19, 0);
    ctx.closePath();
    ctx.fill();

    // Vetas fotosintéticas verdosas y surcos verticales de la corteza del Ceibo
    ctx.strokeStyle = 'rgba(101, 163, 13, 0.32)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-8, -182);
    ctx.quadraticCurveTo(-13, -95, -9, -18);
    ctx.moveTo(4, -175);
    ctx.quadraticCurveTo(8, -90, 5, -24);
    ctx.stroke();

    ctx.strokeStyle = '#291404';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-3, -185);
    ctx.quadraticCurveTo(-6, -100, -4, -16);
    ctx.moveTo(9, -168);
    ctx.quadraticCurveTo(6, -88, 8, -22);
    ctx.stroke();

    // Manchas de líquenes y musgo en el tronco
    ctx.fillStyle = '#65a30d';
    ctx.beginPath();
    ctx.ellipse(-9, -122, 6, 14, 0.1, 0, Math.PI * 2);
    ctx.ellipse(8, -68, 5, 11, -0.15, 0, Math.PI * 2);
    ctx.fill();

    // Lianas colgantes oscilantes con la brisa y flores de liana
    const lianaSway = this._getWindSwayAt(tree.x, tree.y, 9.5);
    ctx.strokeStyle = '#3f6212';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-14, -182);
    ctx.quadraticCurveTo(-23 + lianaSway, -92, -19 + lianaSway * 1.3, -18);
    ctx.stroke();

    // Hojitas y flores en la liana
    for (let ly = -145; ly <= -40; ly += 34) {
      const lx = -18 + lianaSway * ((ly + 180) / 160);
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.ellipse(lx - 4, ly, 5.5, 3, -0.4, 0, Math.PI * 2);
      ctx.fill();
      if (ly === -111) {
        ctx.fillStyle = '#f472b6';
        ctx.beginPath();
        ctx.arc(lx + 3, ly + 2, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Epífita / Bromelia y Orquídea silvestre en la horqueta del tronco
    ctx.save();
    ctx.translate(11, -150);
    ctx.fillStyle = '#15803d';
    for (let bAngle = -0.8; bAngle <= 0.8; bAngle += 0.4) {
      ctx.save();
      ctx.rotate(bAngle);
      ctx.beginPath();
      ctx.ellipse(0, -10, 3, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = tree.hasOrchid ? '#ec4899' : '#ea580c';
    ctx.beginPath();
    ctx.ellipse(0, -12, 3, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, -15, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4. Copa de hojas en capas volumétricas reactivas al campo de viento (windField)
    const windSway = this._getWindSwayAt(tree.x, tree.y - 180, 8.2);

    if (tree.type === 'palm') {
      ctx.save();
      ctx.translate(windSway * 0.45, -195);
      // Frondas de palmera tropical con nervadura central y volumen
      const palmLeaves = [
        { angle: -2.35, length: 78, w: 21 },
        { angle: -1.72, length: 85, w: 23 },
        { angle: -1.05, length: 88, w: 24 },
        { angle: -0.38, length: 80, w: 21 },
        { angle: 0.32, length: 79, w: 22 },
        { angle: 0.95, length: 86, w: 23 },
        { angle: 1.62, length: 82, w: 21 }
      ];
      palmLeaves.forEach((pl, i) => {
        ctx.save();
        ctx.rotate(pl.angle + (windSway * 0.024 * (i % 2 === 0 ? 1 : -0.8)));
        const grad = ctx.createLinearGradient(0, 0, pl.length, 0);
        grad.addColorStop(0, '#064e3b');
        grad.addColorStop(0.45, '#15803d');
        grad.addColorStop(0.82, '#22c55e');
        grad.addColorStop(1, '#a3e635');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(pl.length * 0.5, -pl.w * 0.65, pl.length, 0);
        ctx.quadraticCurveTo(pl.length * 0.5, pl.w * 0.55, 0, 0);
        ctx.fill();

        // Raquis iluminado de la fronda
        ctx.strokeStyle = 'rgba(217, 249, 157, 0.5)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(pl.length * 0.5, -pl.w * 0.1, pl.length * 0.92, 0);
        ctx.stroke();
        ctx.restore();
      });
      // Racimo de cocos tropicales
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.arc(-4.5, 2, 6, 0, Math.PI * 2);
      ctx.arc(4.5, 2, 6, 0, Math.PI * 2);
      ctx.arc(0, 8, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      // Copa monumental del Ceibo en capas con luz cenital dorada y sombra profunda
      ctx.save();
      ctx.translate(windSway * 0.55, -195);
      const layers = [
        { y: -32, r: 68, c: '#064e3b' },
        { y: -22, r: 62, c: '#14532d' },
        { y: -11, r: 56, c: '#166534' },
        { y: 3, r: 49, c: '#15803d' },
        { y: 15, r: 42, c: '#22c55e' },
        { y: -26, r: 34, c: '#84cc16' } // Corona superior bañada por el sol
      ];
      layers.forEach((l, idx) => {
        ctx.fillStyle = l.c;
        const subOffset = Math.sin(time * 2.3 + idx * 0.9) * 3.5;
        ctx.beginPath();
        ctx.arc(-24 + subOffset, l.y, l.r * 0.84, 0, Math.PI * 2);
        ctx.arc(24 - subOffset, l.y - 4, l.r * 0.86, 0, Math.PI * 2);
        ctx.arc(0, l.y - 14, l.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    ctx.restore();
  }

  _renderPlayerAvatar(ctx, p) {
    const time = this.elapsedTime || performance.now() / 1000;
    ctx.save();
    ctx.translate(p.x, p.y);

    const facing = p.facing || 1;
    const depthScale = p.depthScale || 1.0;
    const isMoving = p.isMoving;
    const walkPhase = p.walkPhase || 0;
    const idlePhase = p.idlePhase || 0;

    // Ciclos cinemáticos continuos: zancada y respiración
    const walkCycle = Math.sin(walkPhase);
    const cosCycle = Math.cos(walkPhase);
    const walkBob = isMoving ? Math.abs(Math.sin(walkPhase * 2)) * 3.6 : Math.sin(idlePhase) * 1.4;
    const tiltAngle = isMoving ? (p.leanAngle || 0) + walkCycle * 0.03 : 0;
    const armSwing = isMoving ? -walkCycle * 0.52 : Math.sin(idlePhase) * 0.06;

    // 1. Sombra dinámica de proyección en el suelo (escalada en 2.5D)
    ctx.save();
    ctx.fillStyle = 'rgba(12, 38, 22, 0.36)';
    const shadowRx = (22 + (isMoving ? Math.abs(walkCycle) * 3 : 0)) * depthScale;
    const shadowRy = 7.5 * depthScale;
    ctx.beginPath();
    ctx.ellipse(0, 4, shadowRx, shadowRy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Aplicar escala de profundidad 2.5D, física elástica (Squash & Stretch), salto celebratorio y balanceo
    const sx = (p.springScaleX || 1.0) * depthScale;
    const sy = (p.springScaleY || 1.0) * depthScale;
    const jumpY = p.jumpOffset || 0;
    ctx.scale(facing * sx, sy);
    ctx.rotate(tiltAngle);
    ctx.translate(0, -walkBob - jumpY);

    // Ondas concéntricas del Radio Transceptor VHF en la antena de la mochila
    if (p.radioWaveRings && p.radioWaveRings.length > 0) {
      ctx.save();
      ctx.translate(-20, -70);
      p.radioWaveRings.forEach((rw) => {
        ctx.strokeStyle = rw.color === '#fde047'
          ? `rgba(253, 224, 71, ${rw.alpha})`
          : (rw.color === '#f59e0b' ? `rgba(245, 158, 11, ${rw.alpha})` : `rgba(56, 189, 248, ${rw.alpha})`);
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, rw.radius, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.restore();
    }

    // 3. Renderizado del Niño Explorador con Ilustración Indie Estilizada y Articulación Completa
    this._renderIndieExplorer(ctx, p, walkCycle, cosCycle, walkBob, armSwing, isMoving, time);

    // Icono de estado acústico si está escuchando (pulso sutil sin emoji de oreja)
    if (p.state === 'listening') {
      ctx.save();
      ctx.translate(0, -100);
      const pulse = (time * 3) % 1;
      ctx.strokeStyle = `rgba(52, 211, 153, ${1 - pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 16 + pulse * 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  /**
   * Ilustración Indie Estilizada del Niño Explorador:
   * Proporciones juveniles, ropa detallada (chaleco caqui de guardaparque con bolsillos y botones,
   * camisa con cuello y badana terracota, mochila técnica con cantimplora y mapa, botas de montaña
   * con cordones y suela estriada, sombrero safari de ala ancha con cinta verde y hebilla de latón,
   * rostro expresivo con ojos vivaces y parpadeo natural).
   */
  _renderIndieExplorer(ctx, p, walkCycle, cosCycle, walkBob, armSwing, isMoving, time) {
    const legPhaseBack = isMoving ? -walkCycle * 0.44 : 0;
    const legPhaseFront = isMoving ? walkCycle * 0.44 : 0;
    const kneeBendBack = isMoving ? Math.max(0, -cosCycle) * 0.5 : 0;
    const kneeBendFront = isMoving ? Math.max(0, cosCycle) * 0.5 : 0;

    // =========================================================================
    // 1. PIERNA TRASERA (Back Leg)
    // =========================================================================
    ctx.save();
    ctx.translate(-4, -28);
    ctx.rotate(legPhaseBack);

    // Muslo con bermuda cargo azul marino de montaña
    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath();
    ctx.roundRect(-4, 0, 8, 14, [2, 2, 1, 1]);
    ctx.fill();
    // Dobladillo de la bermuda
    ctx.fillStyle = '#172554';
    ctx.fillRect(-4.5, 12, 9, 2.5);

    // Rodilla y pantorrilla (tono de piel cálido)
    ctx.save();
    ctx.translate(0, 14);
    ctx.rotate(kneeBendBack);
    ctx.fillStyle = '#fed7aa';
    ctx.fillRect(-3, 0, 6, 10);

    // Calcetín de montaña enrollado con ribete
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(-3.5, 8, 7, 5);
    ctx.fillStyle = '#dc2626'; // Línea roja en el calcetín
    ctx.fillRect(-3.5, 9.5, 7, 1);

    // Bota de senderismo de cuero marrón cálido
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.roundRect(-4, 12, 10, 8, [2, 4, 1, 2]);
    ctx.fill();
    // Suela estriada de caucho
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(-5, 18, 12, 2.5);
    // Cordones de la bota
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-2, 14);
    ctx.lineTo(2, 16);
    ctx.moveTo(2, 14);
    ctx.lineTo(-2, 16);
    ctx.stroke();

    ctx.restore(); // Rodilla
    ctx.restore(); // Cadera

    // =========================================================================
    // 2. BRAZO TRASERO (Back Arm)
    // =========================================================================
    ctx.save();
    ctx.translate(-3, -48);
    ctx.rotate(-armSwing * 0.7);

    // Manga de camisa caqui arremangada
    ctx.fillStyle = '#ca8a04';
    ctx.beginPath();
    ctx.roundRect(-3, 0, 6, 10, 2);
    ctx.fill();
    ctx.fillStyle = '#a16207';
    ctx.fillRect(-3.5, 8.5, 7, 2);

    // Antebrazo y mano
    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    ctx.roundRect(-2.5, 10, 5, 10, 2);
    ctx.fill();
    // Mano relajada
    ctx.beginPath();
    ctx.arc(0, 21, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // =========================================================================
    // 3. MOCHILA TÉCNICA DE EXPEDICIÓN CON BALANCEO ELÁSTICO, ANTENA Y CANTIMPLORA
    // =========================================================================
    const backpackLag = isMoving ? Math.sin((p.walkPhase || 0) * 2 - 0.55) * 2.2 : Math.sin(time * 2.4) * 0.5;
    const backpackTilt = isMoving ? Math.cos(p.walkPhase || 0) * 0.05 : 0;
    ctx.save();
    ctx.translate(-13, -56 + backpackLag);
    ctx.rotate(backpackTilt);

    // Cuerpo principal de la mochila (lona caqui/ocre reforzada)
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.roundRect(-6, 0, 14, 28, 5);
    ctx.fill();

    // Bolsillo frontal de la mochila con cremallera
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.roundRect(-7, 8, 13, 14, 3);
    ctx.fill();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-5, 12);
    ctx.lineTo(4, 12);
    ctx.stroke();

    // Cantimplora metálica lateral con reflejo
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.roundRect(-9, 10, 4, 12, 2);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-8.5, 11, 1.5, 10);
    // Tapón de cantimplora
    ctx.fillStyle = '#334155';
    ctx.fillRect(-9, 8, 4, 2);

    // Mapa enrollado de la isla asomando por la solapa superior
    ctx.save();
    ctx.translate(1, -5);
    ctx.rotate(0.18 + (isMoving ? walkCycle * 0.05 : 0));
    ctx.fillStyle = '#fef3c7'; // Papel pergamino
    ctx.beginPath();
    ctx.roundRect(-3, -8, 6, 12, 2);
    ctx.fill();
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 1;
    ctx.stroke();
    // Cuerda atada al mapa
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-3, -2);
    ctx.lineTo(3, -2);
    ctx.stroke();
    ctx.restore();

    // Walkie-talkie / antena de radio
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.lineTo(-7, -14);
    ctx.stroke();
    // LED de radio parpadeante verde
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(-7, -14, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore(); // Mochila

    // =========================================================================
    // 4. TORSO, CHALECO DE GUARDAPARQUE Y PAÑUELO
    // =========================================================================
    ctx.save();
    ctx.translate(0, -56);

    // Camisa interior color arena/crema
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.roundRect(-7, 0, 16, 28, [4, 4, 2, 2]);
    ctx.fill();

    // Chaleco caqui de guardaparque (abierto con solapas)
    ctx.fillStyle = '#ca8a04';
    ctx.beginPath();
    ctx.roundRect(-7.5, 2, 17, 26, [3, 3, 2, 2]);
    ctx.fill();

    // Forro y pliegues del chaleco
    ctx.fillStyle = '#a16207';
    ctx.fillRect(0, 3, 2, 24);

    // Bolsillos frontales del chaleco con solapas y botones de latón
    // Bolsillo superior (con insignia ecológica)
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.roundRect(2, 6, 6, 6, 1.5);
    ctx.fill();
    // Botón de latón
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(5, 7.5, 1, 0, Math.PI * 2);
    ctx.fill();

    // Insignia de guardaparque en el pecho (escudo verde)
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.moveTo(-5, 7);
    ctx.lineTo(-2, 7);
    ctx.lineTo(-3.5, 11);
    ctx.closePath();
    ctx.fill();

    // Bolsillo inferior para brújula/herramientas
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.roundRect(2, 15, 6.5, 7, 1.5);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(5.2, 16.5, 1, 0, Math.PI * 2);
    ctx.fill();

    // Cinturón de cuero con hebilla metálica
    ctx.fillStyle = '#451a03';
    ctx.fillRect(-7, 26, 16, 3);
    ctx.fillStyle = '#f59e0b';
    ctx.strokeRect(-1, 25.5, 5, 4);

    // Pañuelo de Guardaparque con puntas ondeando al caminar / brisa
    const scarfFlutter = isMoving ? Math.sin(time * 11) * 2.4 : Math.sin(time * 3.2) * 0.9;
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(-5, 0.5);
    ctx.lineTo(6, 0.5);
    ctx.lineTo(3, 6.5);
    ctx.lineTo(-2, 5.5);
    ctx.closePath();
    ctx.fill();
    // Puntas del pañuelo flotando hacia atrás
    ctx.beginPath();
    ctx.moveTo(-3, 2);
    ctx.quadraticCurveTo(-9, 3 + scarfFlutter * 0.5, -12, 5.5 + scarfFlutter);
    ctx.lineTo(-9, 7.5 + scarfFlutter);
    ctx.closePath();
    ctx.fill();
    // Nudo y ribete dorado del pañuelo
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(1.5, 2.2, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Correas de la mochila sobre los hombros
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-5, 2);
    ctx.lineTo(-4, 26);
    ctx.stroke();

    ctx.restore(); // Torso

    // =========================================================================
    // 5. PIERNA DELANTERA (Front Leg)
    // =========================================================================
    ctx.save();
    ctx.translate(3, -28);
    ctx.rotate(legPhaseFront);

    // Muslo con bermuda cargo azul marino
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.roundRect(-4, 0, 8.5, 14, [2, 2, 1, 1]);
    ctx.fill();
    // Bolsillo cargo lateral en el pantalón
    ctx.fillStyle = '#1e40af';
    ctx.fillRect(0, 4, 4.5, 6);
    // Dobladillo
    ctx.fillStyle = '#172554';
    ctx.fillRect(-4.5, 12, 9.5, 2.5);

    // Rodilla y pantorrilla (tono de piel cálido)
    ctx.save();
    ctx.translate(0, 14);
    ctx.rotate(kneeBendFront);
    ctx.fillStyle = '#fed7aa';
    ctx.fillRect(-3, 0, 6, 10);

    // Calcetín de montaña enrollado
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-3.5, 8, 7.5, 5);
    ctx.fillStyle = '#0284c7'; // Línea azul en el calcetín
    ctx.fillRect(-3.5, 9.5, 7.5, 1);

    // Bota de senderismo de cuero
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.roundRect(-4, 12, 11, 8.5, [2, 4, 1, 2]);
    ctx.fill();
    // Puntera reforzada
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.arc(4, 16, 3, 0, Math.PI * 2);
    ctx.fill();
    // Suela estriada
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(-5, 18.5, 13, 2.5);
    // Cordones
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-2, 14);
    ctx.lineTo(3, 16.5);
    ctx.moveTo(3, 14);
    ctx.lineTo(-2, 16.5);
    ctx.stroke();

    ctx.restore(); // Rodilla delantera
    ctx.restore(); // Cadera delantera

    // =========================================================================
    // 6. BRAZO DELANTERO (Front Arm) Y TRANSCEPTOR / POSE DE ESCUCHA ACTIVA
    // =========================================================================
    ctx.save();
    ctx.translate(4, -48);
    const earCupRot = (p.earCupBlend || 0) * -2.15;
    ctx.rotate(armSwing * (1 - (p.earCupBlend || 0)) + earCupRot);

    // Manga de camisa caqui arremangada
    ctx.fillStyle = '#ca8a04';
    ctx.beginPath();
    ctx.roundRect(-3, 0, 6.5, 10, 2);
    ctx.fill();
    ctx.fillStyle = '#a16207';
    ctx.fillRect(-3.5, 8.5, 7.5, 2);

    // Antebrazo en tono de piel
    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    ctx.roundRect(-2.5, 10, 5, 11, 2);
    ctx.fill();

    // Reloj / Brújula de expedición en la muñeca
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-3, 16, 6, 3);
    ctx.fillStyle = '#38bdf8'; // Cristal de la brújula
    ctx.beginPath();
    ctx.arc(0, 17.5, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Mano juvenil semiabierta
    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    ctx.arc(0, 22, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // =========================================================================
    // 7. CUELLO, CABEZA, ROSTRO EXPRESIVO Y CABELLO
    // =========================================================================
    ctx.save();
    ctx.translate(1, -60);

    // Cuello en tono de piel cálido
    ctx.fillStyle = '#fed7aa';
    ctx.fillRect(-2.5, -4, 5, 6);

    // Cabeza / Rostro juvenil
    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    ctx.arc(1, -12, 11.5, 0, Math.PI * 2);
    ctx.fill();

    // Mejillas sonrosadas estilizadas indie
    ctx.fillStyle = 'rgba(244, 63, 94, 0.26)';
    ctx.beginPath();
    ctx.ellipse(5.5, -9, 3.2, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pecas suaves en nariz y pómulo
    ctx.fillStyle = 'rgba(180, 83, 9, 0.45)';
    ctx.beginPath();
    ctx.arc(3.5, -10, 0.6, 0, Math.PI * 2);
    ctx.arc(5, -11, 0.6, 0, Math.PI * 2);
    ctx.arc(6.5, -9.5, 0.6, 0, Math.PI * 2);
    ctx.fill();

    // Ojo expresivo estilizado
    if (p.isBlinking) {
      // Ojo cerrado parpadeando (arco estilizado)
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(5, -12, 3, 0.1, Math.PI * 0.9);
      ctx.stroke();
    } else {
      // Ojo grande abierto con iris chocolate y brillos
      ctx.fillStyle = '#ffffff'; // Esclerótica
      ctx.beginPath();
      ctx.ellipse(5, -12, 3.6, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Iris castaño avellana
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.arc(5.4, -12, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Pupila negra
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(5.6, -12, 1.4, 0, Math.PI * 2);
      ctx.fill();

      // Destellos especulares gemelos (estilo ilustración indie)
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(6.2, -13, 0.9, 0, Math.PI * 2);
      ctx.arc(4.8, -11, 0.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ceja castaña expresiva
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(3, -16.5);
    ctx.quadraticCurveTo(5.5, -18, 8, -16);
    ctx.stroke();

    // Micro-expresión: Sonrisa de asombro ('wow') al escuchar/celebrar o sonrisa cálida de expedición
    const isAweOrListening = (p.celebrationTimer > 0) || (p.earCupBlend > 0.35);
    if (isAweOrListening) {
      // Sonrisa de asombro encantada
      ctx.fillStyle = '#9a3412';
      ctx.beginPath();
      ctx.arc(5.2, -6.8, 2.5, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fda4af';
      ctx.beginPath();
      ctx.arc(5.2, -5.8, 1.3, 0, Math.PI);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#9a3412';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(4.5, -7.5, 3.2, 0.1, Math.PI * 0.75);
      ctx.stroke();
    }

    // Gesto de atención auditiva: ondas suaves junto al oído cuando lleva la mano a la oreja
    if ((p.earCupBlend || 0) > 0.25) {
      ctx.save();
      ctx.strokeStyle = `rgba(253, 224, 71, ${(p.earCupBlend * 0.85).toFixed(2)})`;
      ctx.lineWidth = 1.4;
      for (let w = 0; w < 2; w++) {
        const rWave = 6 + w * 4 + ((time * 8) % 3);
        ctx.beginPath();
        ctx.arc(9, -11, rWave, -0.6, 0.6);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Mechones de cabello castaño ondeando bajo el sombrero
    const hairSway = isMoving ? Math.sin(time * 6) * 1.5 : 0;
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.arc(-5 + hairSway * 0.3, -13, 5, 0, Math.PI * 2);
    ctx.arc(-2, -18, 5, 0, Math.PI * 2);
    ctx.arc(2, -19, 4.5, 0, Math.PI * 2);
    ctx.arc(7, -17, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // =========================================================================
    // 8. SOMBRERO SAFARI DE EXPEDICIÓN (Ala ancha con cinta verde, hebilla y pluma)
    // =========================================================================
    ctx.save();
    ctx.translate(1, -19);
    ctx.rotate((p.earCupBlend || 0) * -0.06);

    // Pequeña pluma tropical naranja/amarilla sujeta en la cinta del sombrero
    ctx.save();
    ctx.translate(-5, -7);
    ctx.rotate(-0.45);
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.ellipse(0, -4, 2.2, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.ellipse(0, -6, 1.5, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Copa del sombrero safari (con hendidura superior)
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.lineTo(-7, -13);
    ctx.quadraticCurveTo(0, -16, 7, -13);
    ctx.lineTo(9, 0);
    ctx.closePath();
    ctx.fill();

    // Cinta verde bosque de expedición
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.roundRect(-8, -4, 16, 4.5, 1);
    ctx.fill();

    // Hebilla de latón dorado en la cinta
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-1, -4.5, 4, 5);

    // Sombra del ala del sombrero proyectada sobre la frente
    ctx.fillStyle = 'rgba(69, 26, 3, 0.28)';
    ctx.beginPath();
    ctx.ellipse(1, 2, 13, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ala ancha del sombrero con curvatura Bézier orgánica
    const brimGrad = ctx.createLinearGradient(-19, 0, 19, 0);
    brimGrad.addColorStop(0, '#b45309');
    brimGrad.addColorStop(0.5, '#d97706');
    brimGrad.addColorStop(1, '#f59e0b');
    ctx.fillStyle = brimGrad;

    ctx.beginPath();
    ctx.moveTo(-18, 1);
    ctx.quadraticCurveTo(0, -3, 19, 1);
    ctx.quadraticCurveTo(0, 5, -18, 1);
    ctx.closePath();
    ctx.fill();

    // Ribete fino en el borde del ala
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-18, 1);
    ctx.quadraticCurveTo(0, 5, 19, 1);
    ctx.stroke();

    ctx.restore(); // Sombrero
    ctx.restore(); // Cabeza
  }

  _renderAmbientParticles(ctx) {
    const time = this.elapsedTime || 0;

    // Luciérnagas y esporas bioluminiscentes con doble halo suave (60 FPS friendly)
    this.fireflies.forEach(f => {
      if (!this._isVisibleInCamera(f.x, f.y, 80, 80)) return;
      const glowPulse = 0.55 + 0.45 * Math.sin(time * 3.2 + f.phase);
      const a = (f.alpha * glowPulse).toFixed(2);
      ctx.fillStyle = `${f.color}${(f.alpha * glowPulse * 0.32).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.radius * 2.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `${f.color}${a})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
      ctx.fill();
    });

    // Partículas de polvo de pasos y salpicaduras
    this.particles.forEach(p => {
      ctx.fillStyle = `${p.color}${p.alpha})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    });

    // Polen dorado y esporas flotantes con bokeh suave y parallax
    if (this.pollenSpores) {
      this.pollenSpores.forEach(sp => {
        const px = sp.x + (this.camera.x * (1 - sp.parallax));
        if (!this._isVisibleInCamera(px, sp.y, 80, 80)) return;
        const pulseAlpha = sp.alpha * (0.7 + 0.3 * Math.sin(time * 2.5 + sp.phase));
        ctx.fillStyle = `${sp.tint}${pulseAlpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(px, sp.y, sp.radius, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Hojas flotando y girando en 3D al compás de las ráfagas de viento
    this.leaves.forEach(l => {
      if (!this._isVisibleInCamera(l.x, l.y, 80, 80)) return;
      const tumbleScale = 0.35 + 0.65 * Math.abs(Math.cos(l.tumblePhase || 0));
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.rotate(l.angle);
      ctx.scale(1, tumbleScale);
      ctx.fillStyle = l.color;
      ctx.beginPath();
      ctx.moveTo(-l.size, 0);
      ctx.quadraticCurveTo(0, -l.size * 0.65, l.size, 0);
      ctx.quadraticCurveTo(0, l.size * 0.65, -l.size, 0);
      ctx.fill();

      // Nervadura central de la hoja
      ctx.strokeStyle = l.veinColor || 'rgba(254, 240, 138, 0.5)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-l.size * 0.75, 0);
      ctx.lineTo(l.size * 0.75, 0);
      ctx.stroke();
      ctx.restore();
    });

    // Notas musicales y símbolos de celebración flotantes (Alba / A Short Hike juice)
    if (this.musicalNotes && this.musicalNotes.length > 0) {
      ctx.save();
      this.musicalNotes.forEach(n => {
        ctx.save();
        ctx.translate(n.x, n.y);
        ctx.scale(n.scale, n.scale);
        ctx.globalAlpha = Math.max(0, Math.min(1, n.alpha));
        ctx.font = 'bold 18px "Fredoka", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = n.color || '#fde047';
        ctx.shadowColor = 'rgba(6, 78, 59, 0.85)';
        ctx.shadowBlur = 6;
        ctx.fillText(n.symbol, 0, 0);
        ctx.restore();
      });
      ctx.restore();
    }
  }

  _renderVolumetricCanopyLight(ctx) {
    const camX = this.camera.x;
    const time = this.elapsedTime || performance.now() / 1000;

    // Rayos de Sol Volumétricos ("God Rays") estilo Ori / Alba con polvo dorado en suspensión
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    for (let i = 0; i < 6; i++) {
      const beamOffset = Math.sin(time * 0.72 + i * 1.25) * 20;
      const beamPulse = 0.84 + 0.16 * Math.sin(time * 1.5 + i * 0.9);
      const rx = camX - 470 + i * 195 + beamOffset;

      // Haz volumétrico principal amplio
      const rayGrad = ctx.createLinearGradient(rx, 0, rx + 185, 760);
      rayGrad.addColorStop(0, `rgba(254, 249, 195, ${(0.30 * beamPulse).toFixed(3)})`);
      rayGrad.addColorStop(0.32, `rgba(253, 224, 71, ${(0.16 * beamPulse).toFixed(3)})`);
      rayGrad.addColorStop(0.68, `rgba(167, 243, 208, ${(0.06 * beamPulse).toFixed(3)})`);
      rayGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');

      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(rx - 10, 0);
      ctx.lineTo(rx + 84, 0);
      ctx.lineTo(rx + 245, 760);
      ctx.lineTo(rx + 70, 760);
      ctx.closePath();
      ctx.fill();

      // Filamento interior dorado cálido de alta luminosidad
      const coreGrad = ctx.createLinearGradient(rx + 18, 0, rx + 145, 680);
      coreGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.18 * beamPulse).toFixed(3)})`);
      coreGrad.addColorStop(0.45, `rgba(254, 240, 138, ${(0.09 * beamPulse).toFixed(3)})`);
      coreGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.moveTo(rx + 16, 0);
      ctx.lineTo(rx + 46, 0);
      ctx.lineTo(rx + 178, 680);
      ctx.lineTo(rx + 118, 680);
      ctx.closePath();
      ctx.fill();
    }

    // Polvo luminoso flotando dentro de los haces solares
    if (this.sunMotes) {
      for (let i = 0; i < this.sunMotes.length; i++) {
        const m = this.sunMotes[i];
        const beamRx = camX - 470 + m.beamIdx * 195 + Math.sin(time * 0.72 + m.beamIdx * 1.25) * 20;
        const slantX = (m.y / 760) * 140;
        const mx = beamRx + 28 + slantX + m.offsetX + Math.sin(m.phase) * 8;
        const mAlpha = (0.35 + 0.45 * Math.sin(m.phase * 1.3)).toFixed(2);
        ctx.fillStyle = `rgba(254, 249, 195, ${mAlpha})`;
        ctx.beginPath();
        ctx.arc(mx, m.y, m.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Resplandor solar cálido superior y bruma atmosférica a ras de suelo
    const canopySunGrad = ctx.createRadialGradient(camX - 120, 0, 20, camX - 120, 0, 520);
    canopySunGrad.addColorStop(0, 'rgba(254, 240, 138, 0.22)');
    canopySunGrad.addColorStop(0.5, 'rgba(251, 191, 36, 0.08)');
    canopySunGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = canopySunGrad;
    ctx.fillRect(camX - this.width, 0, this.width * 2, 420);

    const fogGrad = ctx.createLinearGradient(0, 350, 0, 445);
    fogGrad.addColorStop(0, 'rgba(209, 250, 229, 0.14)');
    fogGrad.addColorStop(0.5, 'rgba(254, 243, 199, 0.08)');
    fogGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = fogGrad;
    ctx.fillRect(camX - this.width, 350, this.width * 2, 95);

    ctx.restore();
  }

  _renderScreenOverlays(ctx) {
    // 0. Cortina de Enfoque Auditivo TDAH durante LISTENING / RETENTION (reduce carga visual)
    if (this.auditoryFocus && this.auditoryFocus.intensity > 0.02) {
      this._renderAuditoryFocusCurtain(ctx);
    }

    // 1. Radar bioacústico de Guardaparque en la esquina superior derecha
    this._renderTacticalRadar(ctx);

    // 2. Diario de Campo / Secuencia de cantos en la parte superior central
    this._renderFieldJournalHUD(ctx);

    // 3. Aura de feedback amable y no punitivo si hay resultado reciente
    if (this.feedbackEffectTimer > 0) {
      this._renderFeedbackOverlay(ctx);
    }
  }

  /**
   * Cortina de Enfoque Auditivo (EndeavorRx / Baddeley):
   * Atenúa suavemente la periferia visual durante el canto para evitar distracción visoespacial
   * y centrar la atención del niño en la onda acústica del bosque.
   */
  _renderAuditoryFocusCurtain(ctx) {
    const intensity = this.auditoryFocus.intensity;
    const pulse = Math.sin(this.auditoryFocus.pulsePhase || 0) * 0.5 + 0.5;
    const cx = this.width / 2;
    const cy = this.height / 2;

    ctx.save();
    const vignette = ctx.createRadialGradient(
      cx, cy, Math.min(this.width, this.height) * 0.22,
      cx, cy, Math.max(this.width, this.height) * 0.72
    );
    vignette.addColorStop(0, `rgba(6, 78, 59, ${0.12 * intensity})`);
    vignette.addColorStop(0.65, `rgba(4, 47, 46, ${0.42 * intensity})`);
    vignette.addColorStop(1, `rgba(2, 24, 18, ${0.68 * intensity})`);
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, this.width, this.height);

    // Ondas concéntricas de escucha bioacústica en el centro de la pantalla
    for (let r = 0; r < 3; r++) {
      const wavePhase = ((this.auditoryFocus.pulsePhase * 0.45 + r * 0.33) % 1);
      const radius = 34 + wavePhase * 110;
      const alpha = (1 - wavePhase) * 0.45 * intensity;
      ctx.strokeStyle = `rgba(253, 224, 71, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(cx, cy - 18, radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Indicador diegético compacto en un costado (esquina superior izquierda, sin tapar el centro)
    if (this.auditoryFocus.totalSteps > 0) {
      const pillW = 216;
      const pillH = 30;
      const leftX = 16;
      const topY = 66;
      ctx.fillStyle = `rgba(6, 78, 59, ${0.9 * intensity})`;
      ctx.strokeStyle = `rgba(250, 204, 21, ${(0.6 + pulse * 0.35) * intensity})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(leftX, topY, pillW, pillH, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = `rgba(254, 243, 199, ${intensity})`;
      ctx.font = 'bold 11px "Fredoka", sans-serif';
      ctx.textAlign = 'left';
      const stepNum = Math.min(this.auditoryFocus.activeStepIndex + 1, this.auditoryFocus.totalSteps);
      const label = stepNum > 0
        ? `📻 Canto ${stepNum} de ${this.auditoryFocus.totalSteps}...`
        : '🌿 Reteniendo secuencia...';
      ctx.fillText(label, leftX + 12, topY + 19);
    }
    ctx.restore();
  }

  /**
   * Radar táctico holográfico en perspectiva militar / expedición (Bad 2 Bad: Apocalypse)
   */
  _renderTacticalRadar(ctx) {
    const time = this.elapsedTime || performance.now() / 1000;
    const cx = this.width - 66;
    const cy = 138;
    const r = 50;

    ctx.save();
    ctx.translate(cx, cy);

    // Fondo oscuro de cristal militar con tinte verde bosque
    const bgGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, r);
    bgGrad.addColorStop(0, 'rgba(6, 40, 28, 0.92)');
    bgGrad.addColorStop(0.75, 'rgba(4, 28, 20, 0.94)');
    bgGrad.addColorStop(1, 'rgba(2, 18, 12, 0.98)');
    ctx.fillStyle = bgGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Borde exterior táctico con remaches
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, r - 3, 0, Math.PI * 2);
    ctx.stroke();

    // Anillos de rango de detección concéntricos (15m y 30m)
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2);
    ctx.arc(0, 0, r * 0.75, 0, Math.PI * 2);
    ctx.stroke();

    // Retícula en cruz táctica
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.22)';
    ctx.beginPath();
    ctx.moveTo(-r + 4, 0); ctx.lineTo(r - 4, 0);
    ctx.moveTo(0, -r + 4); ctx.lineTo(0, r - 4);
    ctx.stroke();

    // Línea de barrido de sonar giratoria (Sweep beam)
    const sweep = this.radarSweepAngle || 0;
    const sweepGrad = ctx.createLinearGradient(0, 0, Math.cos(sweep) * r, Math.sin(sweep) * r);
    sweepGrad.addColorStop(0, 'rgba(52, 211, 153, 0.8)');
    sweepGrad.addColorStop(1, 'rgba(56, 189, 248, 0.1)');
    ctx.strokeStyle = sweepGrad;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(sweep) * (r - 4), Math.sin(sweep) * (r - 4));
    ctx.stroke();

    // Sector de estela del barrido
    ctx.save();
    ctx.fillStyle = 'rgba(16, 185, 129, 0.12)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r - 4, sweep - 0.45, sweep);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Rosa de los vientos / Cardinales tácticos
    ctx.font = 'bold 8.5px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ef4444';
    ctx.fillText('N', 0, -r + 11);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.8)';
    ctx.fillText('S', 0, r - 4);
    ctx.fillText('E', r - 7, 3);
    ctx.fillText('W', -r + 8, 3);

    // Blips del radar: muestra los 5 fieldSigns antes de cruzar la puerta y los encuentros después de cruzarla
    const maxRadarRange = 780;
    const radarScale = (r - 8) / maxRadarRange;
    let closestDist = Infinity;
    let closestTargetName = 'Selva';

    const radarTargets = (this.gate && this.gate.crossed && this.activeEncounters && this.activeEncounters.length > 0)
      ? this.activeEncounters
      : (this.fieldSigns || []);

    radarTargets.forEach((item) => {
      const bdx = item.x - this.player.x;
      const bdy = item.y - this.player.y;
      const worldDist = Math.hypot(bdx, bdy);
      const isDone = Boolean(item.completed);
      if (!isDone && worldDist < closestDist) {
        closestDist = worldDist;
        const sp = getFaunaCatalogEntry(item.animalId || item.primaryAnimalId);
        closestTargetName = sp ? (sp.shortName || sp.name) : (item.label || 'Encuentro');
      }

      const angle = Math.atan2(bdy, bdx);
      const blipDist = Math.min(r - 7, worldDist * radarScale);
      const blipX = Math.cos(angle) * blipDist;
      const blipY = Math.sin(angle) * blipDist;

      ctx.fillStyle = isDone ? '#10b981' : ((item.infoConsulted || item.triggered) ? '#f59e0b' : '#38bdf8');
      ctx.beginPath();
      ctx.arc(blipX, blipY, 3.4, 0, Math.PI * 2);
      ctx.fill();
    });

    if (!Number.isFinite(closestDist)) {
      if (this.gate && !this.gate.crossed) {
        closestDist = Math.hypot(this.gate.x - this.player.x, this.gate.y - this.player.y);
        closestTargetName = 'Puerta';
      } else {
        closestDist = 0;
        closestTargetName = 'Completado';
      }
    }

    // Flecha central del Explorador y cono de visión
    const facingAngle = this.player.facing > 0 ? 0 : Math.PI;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 18, facingAngle - 0.45, facingAngle + 0.45);
    ctx.closePath();
    ctx.fill();

    // Marcador triangular del avatar
    ctx.save();
    ctx.rotate(facingAngle);
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-4, -4);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore(); // radar

    // Placa inferior con lectura de distancia
    ctx.save();
    ctx.translate(cx, cy + r + 11);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.6)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-48, -8, 96, 16, 5);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 8.5px "Fredoka", sans-serif';
    ctx.fillStyle = '#a7f3d0';
    ctx.textAlign = 'center';
    const meters = Math.round(closestDist / 22);
    ctx.fillText(`📡 ${meters}m · ${String(closestTargetName || 'Selva').slice(0, 9)}`, 0, 3.5);
    ctx.restore();
  }

  /**
   * Diario de Campo / Secuencia de memoria auditiva diegética en el Canvas (CERO TARJETAS)
   */
  _renderFieldJournalHUD(ctx) {
    const time = this.elapsedTime || performance.now() / 1000;

    if (this.recallMode && this.presentedSequence && this.presentedSequence.length > 0) {
      const span = this.presentedSequence.length;
      const slotW = 44;
      const slotGap = 8;
      const totalW = span * slotW + (span - 1) * slotGap + 24;
      const barH = 44;
      const leftX = 16;
      const topY = 64;

      ctx.save();
      ctx.translate(leftX, topY);

      // Placa de cuero y madera del diario de campo
      const woodGrad = ctx.createLinearGradient(0, 0, 0, barH);
      woodGrad.addColorStop(0, '#78350f');
      woodGrad.addColorStop(0.5, '#542a0c');
      woodGrad.addColorStop(1, '#3b1c06');
      ctx.fillStyle = woodGrad;
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(0, 0, totalW, barH, 10);
      ctx.fill();
      ctx.stroke();

      // Remaches en esquinas
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(6, 6, 2, 0, Math.PI * 2);
      ctx.arc(totalW - 6, 6, 2, 0, Math.PI * 2);
      ctx.arc(6, barH - 6, 2, 0, Math.PI * 2);
      ctx.arc(totalW - 6, barH - 6, 2, 0, Math.PI * 2);
      ctx.fill();

      // Título en pergamino sobre la placa
      ctx.fillStyle = '#fef3c7';
      ctx.font = 'bold 9px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('📖 DIARIO DE CAMPO · SECUENCIA DE CANTOS', totalW / 2, -5);

      // Casillas (Slots de sellos de campo)
      const startX = 18;
      for (let i = 0; i < span; i++) {
        const sx = startX + i * (slotW + slotGap);
        const sy = 6;
        const isFilled = i < this.userSelection.length;
        const isCurrent = i === this.userSelection.length;
        const animalId = isFilled ? this.userSelection[i] : null;

        // Caja del sello
        ctx.fillStyle = isFilled ? '#ecfdf5' : (isCurrent ? '#fffbeb' : 'rgba(28, 12, 4, 0.7)');
        ctx.strokeStyle = isFilled ? '#10b981' : (isCurrent ? '#facc15' : '#78350f');
        ctx.lineWidth = isCurrent ? 2.5 : 1.8;
        ctx.beginPath();
        ctx.roundRect(sx, sy, slotW, barH - 12, 7);
        ctx.fill();
        ctx.stroke();

        // Si es el actual objetivo de búsqueda: halo pulsante
        if (isCurrent) {
          const pulse = Math.sin(time * 6) * 0.5 + 0.5;
          ctx.strokeStyle = `rgba(250, 204, 21, ${0.4 + pulse * 0.5})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(sx - 2, sy - 2, slotW + 4, barH - 8, 8);
          ctx.stroke();

          ctx.fillStyle = '#b45309';
          ctx.font = 'bold 9px "Fredoka", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`${i + 1}º`, sx + slotW / 2, sy + 13);
          ctx.font = 'bold 11px sans-serif';
          ctx.fillStyle = '#d97706';
          ctx.fillText('❓', sx + slotW / 2, sy + 28);
        } else if (isFilled) {
          // Animal sellado con fotografía real en caché
          const slotImg = this.getFaunaImage(animalId);
          if (slotImg) {
            ctx.drawImage(slotImg, sx + slotW / 2 - 11, sy + 4, 22, 22);
          }

          ctx.fillStyle = '#059669';
          ctx.font = 'bold 9px "Fredoka", sans-serif';
          ctx.fillText('✔ OK', sx + slotW / 2, sy + 35);
        } else {
          // Paso futuro
          ctx.fillStyle = '#94a3b8';
          ctx.font = 'bold 10px "Fredoka", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`${i + 1}º`, sx + slotW / 2, sy + 23);
        }
      }

      ctx.restore();
    }
  }

  _renderFeedbackOverlay(ctx) {
    const isSuccess = this.lastFeedbackOutcome && this.lastFeedbackOutcome.isSuccess;
    const alpha = Math.min(0.28, this.feedbackEffectTimer * 0.18);
    ctx.save();
    // Cero castigo visual (nunca rojo estridente en TDAH): verde esmeralda en acierto, ámbar cálido en guía
    const edgeGrad = ctx.createRadialGradient(
      this.width / 2, this.height / 2, Math.min(this.width, this.height) * 0.3,
      this.width / 2, this.height / 2, Math.max(this.width, this.height) * 0.65
    );
    edgeGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    edgeGrad.addColorStop(1, isSuccess ? `rgba(16, 185, 129, ${alpha})` : `rgba(245, 158, 11, ${alpha * 0.85})`);
    ctx.fillStyle = edgeGrad;
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.restore();
  }
}