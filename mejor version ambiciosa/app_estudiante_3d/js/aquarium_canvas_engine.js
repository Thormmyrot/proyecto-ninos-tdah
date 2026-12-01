/**
 * Neuroaventura: AquariumCanvasEngine (Estación 4 - Parque Acuario Marino)
 * Motor 2.5D en Canvas 2D optimizado a 60 FPS con:
 * 1. Notificaciones compactas laterales (`[🐟]` / `🐟 Alimentar`) que nunca cubren animales,
 *    recintos, barra de herramientas ni el centro de la escena.
 * 2. Fuente única de verdad de iconos y acciones importada de `aquarium_station4_config.js`
 *    (sin mapas de iconos duplicados).
 * 3. Secuencias visuales diferenciadas por cuidado:
 *    - Alimentar (`feed`): comida -> cae al agua -> animal se acerca -> burbujas y respuesta.
 *    - Limpiar (`brush`): cepillo -> partículas de limpieza -> agua más clara y desvanecimiento de algas.
 *    - Revisar (`scan`): libreta/escáner -> indicador de revisión -> respuesta del animal.
 *    - Enriquecimiento (`net`): aro -> movimiento específico acrobático -> respuesta lúdica.
 *    - Vitaminas (`medicine`): gotas -> destello de vitalidad -> respuesta del animal.
 * 4. Integración de `assets_referencia/aquarium-sanctuary-fauna-v1.png` con recorte verificado
 *    para los 6 hábitats y fallback vectorial completo.
 * 5. Cacheo de gradientes en `resize()` y cero asignaciones innecesarias por frame para 60 FPS.
 */

import {
  GameModule,
  SystemClock,
  SystemRNG,
  SystemScheduler
} from './game_module.js';
import {
  AQUARIUM_ACTIONS_CATALOG,
  AQUARIUM_NEED_TYPES,
  AQUARIUM_TOOLS,
  INSTRUCTION_VISIBILITY_MODES
} from './aquarium_station4_config.js';
import { Aquarium3DRenderer } from './aquarium_3d_renderer.js';

// Coordenadas y metadatos de los 6 hábitats marinos del parque
export const AQUARIUM_HABITATS = [
  {
    id: 'turtle',
    title: 'Laguna de Tortugas',
    shortName: 'Tortugas',
    species: 'Tortuga Verde',
    emoji: '🐢',
    type: 'habitat',
    xRatio: 0.36,
    yRatio: 0.44,
    waterColor: '#06b6d4',
    deckColor: '#0284c7',
    notificationAnchor: 'top-left',
    isDistractor: false
  },
  {
    id: 'clownfish',
    title: 'Arrecife Payaso',
    shortName: 'Peces Payaso',
    species: 'Peces Payaso',
    emoji: '🐠',
    type: 'habitat',
    xRatio: 0.54,
    yRatio: 0.54,
    waterColor: '#38bdf8',
    deckColor: '#0369a1',
    notificationAnchor: 'top-right',
    isDistractor: false
  },
  {
    id: 'dolphin',
    title: 'Bahía de Delfines',
    shortName: 'Delfín Saltarín',
    species: 'Delfín Saltarín',
    emoji: '🐬',
    type: 'habitat',
    xRatio: 0.72,
    yRatio: 0.40,
    waterColor: '#0ea5e9',
    deckColor: '#0284c7',
    notificationAnchor: 'top-right',
    isDistractor: false
  },
  {
    id: 'octopus',
    title: 'Gruta del Pulpo',
    shortName: 'Pulpo',
    species: 'Pulpo de Arrecife',
    emoji: '🐙',
    type: 'habitat',
    xRatio: 0.88,
    yRatio: 0.54,
    waterColor: '#6366f1',
    deckColor: '#4338ca',
    notificationAnchor: 'top-right',
    isDistractor: false
  },
  {
    id: 'crab',
    title: 'Roca de Cangrejos',
    shortName: 'Cangrejos',
    species: 'Cangrejo Ermitaño',
    emoji: '🦀',
    type: 'distractor',
    xRatio: 0.42,
    yRatio: 0.77,
    waterColor: '#0d9488',
    deckColor: '#0f766e',
    notificationAnchor: 'top-left',
    isDistractor: true
  },
  {
    id: 'jellyfish',
    title: 'Torre de Medusas',
    shortName: 'Medusas',
    species: 'Medusas de Cristal',
    emoji: '🪼',
    type: 'distractor',
    xRatio: 0.78,
    yRatio: 0.77,
    waterColor: '#8b5cf6',
    deckColor: '#6d28d9',
    notificationAnchor: 'top-right',
    isDistractor: true
  }
];

export const FARM_ZONES = AQUARIUM_HABITATS;

// Recortes verificados sobre assets_referencia/aquarium-sanctuary-fauna-v1.png (1223x1286 RGBA)
export const FAUNA_SPRITE_ATLAS = Object.freeze({
  turtle: Object.freeze({ sx: 15, sy: 18, sw: 585, sh: 410 }),
  clownfish: Object.freeze({ sx: 665, sy: 38, sw: 518, sh: 365 }),
  dolphin: Object.freeze({ sx: 10, sy: 425, sw: 600, sh: 430 }),
  octopus: Object.freeze({ sx: 610, sy: 432, sw: 598, sh: 424 }),
  crab: Object.freeze({ sx: 35, sy: 855, sw: 576, sh: 380 }),
  jellyfish: Object.freeze({ sx: 610, sy: 855, sw: 568, sh: 418 })
});

const ACTION_BY_TOOL = Object.freeze({
  feed: 'feeding',
  brush: 'brushing',
  medicine: 'medicating',
  scan: 'scanning',
  net: 'training'
});

const CORAL_COLORS = Object.freeze(['#f97373', '#fbbf66', '#9b75e4', '#43c6a6']);

export class AquariumCanvasEngine extends GameModule {
  constructor(canvasElement, options = {}, seams = {}) {
    super(seams);

    this.canvas = canvasElement;
    this.ctx = canvasElement ? canvasElement.getContext('2d') : null;
    this.options = options || {};

    this.width = (canvasElement && canvasElement.width) || 960;
    this.height = (canvasElement && canvasElement.height) || 540;

    // Estado del juego sincronizado con el modelo
    this.gameState = {
      state: 'IDLE',
      orders: [],
      currentStepIndex: 0,
      selectedTool: null,
      alarmActive: false,
      instructionVisibility: INSTRUCTION_VISIBILITY_MODES.FULL,
      activeSpecies: ['turtle', 'clownfish', 'dolphin', 'octopus', 'crab', 'jellyfish']
    };

    // Parámetros de animación
    this.time = 0;
    this.frameId = null;
    this.clouds = [];
    this.seabirds = [];
    this.visitors = [];
    this.particles = [];
    this.floatingTexts = [];
    this.habitatAnim = new Map();
    this._cachedGradients = null;

    // Avatar del Acuarista / Cuidador Marino
    this.trainer = {
      x: this.width * 0.42,
      y: this.height * 0.66,
      targetX: this.width * 0.42,
      targetY: this.height * 0.66,
      speed: 380, // px/s
      isWalking: false,
      facing: 1,
      walkCycle: 0,
      actionCycle: 0,
      currentAction: null,
      activeToolId: null,
      actionTimer: 0
    };

    this.destination = null;
    this.pendingHabitat = null;
    this.selectedHabitat = null;
    this.pressedKeys = new Set();
    this.careNeeds = {};
    this.enclosureStates = {};

    // Alarma / Megafonía del acuario
    this.alarmFlash = 0;
    this.alarmIntensity = 0;

    // Sprites de referencia
    this.faunaSpriteSheet = null;
    this.faunaSpriteLoaded = false;

    // Referencias de listeners para limpieza en destroy()
    this._boundPointerDown = null;
    this._boundKeyDown = null;
    this._boundKeyUp = null;
    this._boundBlur = null;

    this._initPark();
    this._buildCachedGradients();
    this._loadReferenceSprites();
    this._bindTouch();
  }

  _buildCachedGradients() {
    if (!this.ctx || typeof this.ctx.createLinearGradient !== 'function') {
      this._cachedGradients = null;
      return;
    }
    const ctx = this.ctx;
    const w = this.width || 960;
    const h = this.height || 540;
    const tankHeight = Math.max(58, Math.min(84, h * 0.148));
    const ty = -tankHeight / 2;

    const wall = ctx.createLinearGradient(0, 0, 0, h);
    wall.addColorStop(0, '#031827');
    wall.addColorStop(0.48, '#075275');
    wall.addColorStop(1, '#12314a');

    const ocean = ctx.createLinearGradient(0, h * 0.1, 0, h * 0.5);
    ocean.addColorStop(0, '#026d93');
    ocean.addColorStop(0.6, '#064963');
    ocean.addColorStop(1, '#063048');

    const floor = ctx.createLinearGradient(0, h * 0.46, 0, h);
    floor.addColorStop(0, '#778d96');
    floor.addColorStop(0.25, '#b1c6c6');
    floor.addColorStop(1, '#506a75');

    const waterDefault = ctx.createLinearGradient(0, ty, 0, -ty);
    waterDefault.addColorStop(0, '#0891b2');
    waterDefault.addColorStop(1, '#043a58');

    const waterClownfish = ctx.createLinearGradient(0, ty, 0, -ty);
    waterClownfish.addColorStop(0, '#06b6d4');
    waterClownfish.addColorStop(1, '#0369a1');

    const waterJellyfish = ctx.createLinearGradient(0, ty, 0, -ty);
    waterJellyfish.addColorStop(0, '#312e81');
    waterJellyfish.addColorStop(1, '#1e1b4b');

    this._cachedGradients = {
      wall,
      ocean,
      floor,
      waterDefault,
      waterClownfish,
      waterJellyfish
    };
  }

  _loadReferenceSprites() {
    if (typeof Image === 'undefined') return;
    const candidatePaths = [
      ...(typeof window !== 'undefined' && window.__AQUARIUM_FAUNA_SPRITE_DATA_URI ? [window.__AQUARIUM_FAUNA_SPRITE_DATA_URI] : []),
      './assets/aquarium-sanctuary-fauna-v1.png',
      './assets_referencia/aquarium-sanctuary-fauna-v1.png',
      '../assets/aquarium-sanctuary-fauna-v1.png'
    ];
    let pathIndex = 0;
    const img = new Image();
    img.decoding = 'async';

    const tryNext = () => {
      if (pathIndex >= candidatePaths.length) return;
      img.src = candidatePaths[pathIndex++];
    };

    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        this.faunaSpriteSheet = img;
        this.faunaSpriteLoaded = true;
      }
    };
    img.onerror = () => {
      tryNext();
    };
    tryNext();
  }

  _initPark() {
    this.clouds = [
      { x: this.width * 0.1, y: 30, speed: 10, scale: 1.1, opacity: 0.85 },
      { x: this.width * 0.45, y: 45, speed: 7, scale: 0.85, opacity: 0.75 },
      { x: this.width * 0.8, y: 20, speed: 12, scale: 1.25, opacity: 0.9 }
    ];

    this.seabirds = [
      { x: this.width * 0.25, y: 55, speed: 38, wingPhase: 0, scale: 0.9 },
      { x: this.width * 0.70, y: 40, speed: 45, wingPhase: 1.4, scale: 1.1 },
      { x: this.width * 0.85, y: 70, speed: 32, wingPhase: 2.8, scale: 0.75 }
    ];

    this.visitors = [
      {
        x: this.width * 0.22,
        y: this.height * 0.48,
        targetX: this.width * 0.35,
        speed: 22,
        color: '#f43f5e',
        capColor: '#38bdf8',
        item: '📸',
        isPhoto: true,
        photoTimer: 0,
        bobPhase: 0
      },
      {
        x: this.width * 0.50,
        y: this.height * 0.62,
        targetX: this.width * 0.58,
        speed: 18,
        color: '#eab308',
        capColor: '#10b981',
        item: '🍦',
        isPhoto: false,
        photoTimer: 0,
        bobPhase: 1.2
      },
      {
        x: this.width * 0.75,
        y: this.height * 0.48,
        targetX: this.width * 0.65,
        speed: 20,
        color: '#8b5cf6',
        capColor: '#f97316',
        item: '🎈',
        isPhoto: true,
        photoTimer: 0,
        bobPhase: 2.5
      }
    ];

    AQUARIUM_HABITATS.forEach((h) => {
      const existing = this.habitatAnim.get(h.id);
      this.habitatAnim.set(h.id, {
        waterPhase: existing ? existing.waterPhase : this.random() * Math.PI * 2,
        creaturePhase: existing ? existing.creaturePhase : this.random() * Math.PI * 2,
        successPop: 0,
        mistakeShake: 0,
        feedApproach: 0,
        cleanClarityBoost: 0,
        scanHighlight: 0,
        trainingArc: 0,
        vitalityGlow: 0,
        toolEffect: null
      });
    });
  }

  _bindTouch() {
    if (!this.canvas || typeof this.canvas.addEventListener !== 'function') return;

    this._boundPointerDown = (evt) => {
      if (this.isPaused || !this.isRunning || this.isDestroyed) return;
      const rect = this.canvas.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) return;

      const x = ((evt.clientX - rect.left) / rect.width) * this.width;
      const y = ((evt.clientY - rect.top) / rect.height) * this.height;

      const clickedHabitat = this.findHabitatAtPoint(x, y);
      if (clickedHabitat) {
        this.selectedHabitat = clickedHabitat.id;
        this.moveToHabitat(clickedHabitat.id);
        this.options.onHabitatSelect?.(clickedHabitat.id);
      } else {
        this.pendingHabitat = null;
        this.moveTo(x, y);
        this.options.onGroundTouch?.({ x, y, reason: 'GROUND_OR_DECORATION' });
      }
    };

    this.canvas.addEventListener('pointerdown', this._boundPointerDown, { passive: true });

    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;

    this._boundKeyDown = (event) => {
      if (!this.isRunning || this.isPaused || this.isDestroyed) return;
      if (this.canvas.closest && !this.canvas.closest('.app-screen.active')) return;
      const key = (event.key || '').toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright'].includes(key)) {
        event.preventDefault();
        this.pressedKeys.add(key);
        this.pendingHabitat = null;
        this.destination = null;
        this.options.onGroundTouch?.({ key, reason: 'KEEPER_MOVEMENT' });
      }
    };
    this._boundKeyUp = (event) => {
      this.pressedKeys.delete((event.key || '').toLowerCase());
    };
    this._boundBlur = () => {
      this.pressedKeys.clear();
    };

    window.addEventListener('keydown', this._boundKeyDown);
    window.addEventListener('keyup', this._boundKeyUp);
    window.addEventListener('blur', this._boundBlur);
  }

  _unbindTouch() {
    if (this.canvas && this._boundPointerDown && typeof this.canvas.removeEventListener === 'function') {
      this.canvas.removeEventListener('pointerdown', this._boundPointerDown);
    }
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      if (this._boundKeyDown) window.removeEventListener('keydown', this._boundKeyDown);
      if (this._boundKeyUp) window.removeEventListener('keyup', this._boundKeyUp);
      if (this._boundBlur) window.removeEventListener('blur', this._boundBlur);
    }
    this._boundPointerDown = null;
    this._boundKeyDown = null;
    this._boundKeyUp = null;
    this._boundBlur = null;
  }

  /**
   * Calcula las coordenadas de la insignia compacta lateral de un recinto.
   * Nunca cubre al animal ni el centro del tanque.
   */
  _getCompactNotificationBounds(hab) {
    const hx = hab.xRatio * this.width;
    const hy = hab.yRatio * this.height;
    const tankWidth = Math.max(84, Math.min(124, this.width * 0.112));
    const tankHeight = Math.max(58, Math.min(84, this.height * 0.148));
    const anchorLeft = hab.notificationAnchor === 'top-left';
    const badgeW = 86;
    const badgeH = 22;
    const cx = anchorLeft
      ? hx - tankWidth * 0.36
      : hx + tankWidth * 0.36;
    const cy = hy - tankHeight * 0.5 - 14;
    return {
      cx,
      cy,
      x: cx - badgeW / 2,
      y: cy - badgeH / 2,
      width: badgeW,
      height: badgeH
    };
  }

  /**
   * Detecta si un punto (en coordenadas de Canvas) cae sobre un recinto o su insignia compacta lateral.
   * @param {number} x
   * @param {number} y
   * @returns {Object|null}
   */
  findHabitatAtPoint(x, y) {
    let clickedHabitat = null;
    let minDistance = Math.max(66, Math.min(this.width, this.height) * 0.16);

    for (let i = 0; i < AQUARIUM_HABITATS.length; i++) {
      const hab = AQUARIUM_HABITATS[i];
      const hx = hab.xRatio * this.width;
      const hy = hab.yRatio * this.height;
      const dist = Math.hypot(x - hx, y - hy);
      const nb = this._getCompactNotificationBounds(hab);
      const badgeHit = (
        x >= nb.x - 8 &&
        x <= nb.x + nb.width + 8 &&
        y >= nb.y - 8 &&
        y <= nb.y + nb.height + 8
      );
      if (dist < minDistance || (badgeHit && !clickedHabitat)) {
        minDistance = Math.min(minDistance, dist);
        clickedHabitat = hab;
      }
    }

    return clickedHabitat;
  }

  setSelectedHabitat(speciesId) {
    this.selectedHabitat = speciesId || null;
  }

  isAtHabitat(speciesId) {
    const habitat = AQUARIUM_HABITATS.find((item) => item.id === speciesId);
    if (!habitat) return false;
    const targetX = Math.max(24, Math.min(this.width - 24, habitat.xRatio * this.width));
    const targetY = Math.max(this.height * 0.28, Math.min(this.height * 0.9, habitat.yRatio * this.height + 44));
    return Math.hypot(this.trainer.x - targetX, this.trainer.y - targetY) <= 14;
  }

  moveTo(x, y) {
    const targetX = Math.max(24, Math.min(this.width - 24, x));
    const targetY = Math.max(this.height * 0.28, Math.min(this.height * 0.9, y));
    this.destination = { x: targetX, y: targetY };
    this.trainer.targetX = targetX;
    this.trainer.targetY = targetY;
  }

  moveToHabitat(speciesId) {
    const habitat = AQUARIUM_HABITATS.find((item) => item.id === speciesId);
    if (!habitat) return;
    this.selectedHabitat = speciesId;
    this.pendingHabitat = speciesId;
    this.moveTo(habitat.xRatio * this.width, habitat.yRatio * this.height + 44);

    if (this.isAtHabitat(speciesId)) {
      this.pendingHabitat = null;
      this.destination = null;
      this.options.onHabitatArrive?.(speciesId);
    }
  }

  setCareNeeds(needs) {
    this.careNeeds = needs || {};
  }

  setEnclosureStates(enclosures) {
    this.enclosureStates = enclosures || {};
  }

  start() {
    super.start();
    this.lastFrameTime = this.now();
    this._scheduleFrame();
  }

  pause() {
    super.pause();
    this._cancelScheduledFrame();
    this.pressedKeys.clear();
  }

  resume() {
    super.resume();
    this.lastFrameTime = this.now();
    this._scheduleFrame();
  }

  stop() {
    super.stop();
    this._cancelScheduledFrame();
    this.pressedKeys.clear();
  }

  destroy() {
    this._cancelScheduledFrame();
    this._unbindTouch();
    if (this.aquarium3D && typeof this.aquarium3D.dispose === 'function') {
      this.aquarium3D.dispose();
    }
    this.aquarium3D = null;
    super.destroy();
    this.particles = [];
    this.floatingTexts = [];
    this.pressedKeys.clear();
  }

  _ensureAquarium3D() {
    if (this.aquarium3D !== undefined) return this.aquarium3D;
    try {
      const r3d = new Aquarium3DRenderer(this.width, this.height);
      this.aquarium3D = (r3d && r3d.available) ? r3d : null;
    } catch (_) {
      this.aquarium3D = null;
    }
    return this.aquarium3D;
  }

  _cancelScheduledFrame() {
    if (this.frameId !== null) {
      this.scheduler.cancelFrame(this.frameId);
      this.frameId = null;
    }
  }

  _scheduleFrame() {
    if (!this.isRunning || this.isPaused || this.isDestroyed) return;
    this._cancelScheduledFrame();
    this.frameId = this.scheduler.requestFrame(() => {
      this.frameId = null;
      this._loop();
    });
  }

  _loop() {
    if (!this.isRunning || this.isPaused || this.isDestroyed) return;

    const now = this.now();
    const elapsed = Math.max(0, (now - this.lastFrameTime) / 1000);
    const dt = Math.min(0.1, elapsed);
    this.lastFrameTime = now;

    this.options.onTick?.(elapsed);
    this.update(dt);
    this.render();

    this._scheduleFrame();
  }

  resize(w, h) {
    const oldWidth = this.width || 960;
    const oldHeight = this.height || 540;
    this.width = w || 960;
    this.height = h || 540;
    if (this.canvas) {
      this.canvas.width = this.width;
      this.canvas.height = this.height;
    }
    this.trainer.x *= this.width / oldWidth;
    this.trainer.y *= this.height / oldHeight;
    this.trainer.targetX *= this.width / oldWidth;
    this.trainer.targetY *= this.height / oldHeight;
    if (this.destination) {
      this.destination.x *= this.width / oldWidth;
      this.destination.y *= this.height / oldHeight;
    }
    this._initPark();
    this._buildCachedGradients();
  }

  setSpeciesData(species) {
    if (Array.isArray(species) && species.length > 0) {
      this.gameState.activeSpecies = [...species];
    }
  }

  setGameState(statePatch = {}) {
    this.gameState = { ...this.gameState, ...statePatch };
    if (statePatch.alarmActive) {
      this.alarmIntensity = 1.0;
    }
  }

  /**
   * Dispara la secuencia visual completa de la herramienta utilizada y la reacción del animal/hábitat:
   * - Alimentar: comida -> agua -> animal se acerca -> burbujas/respuesta
   * - Limpiar: cepillo -> partículas de limpieza -> agua más clara
   * - Revisar: libreta/escáner -> indicador de revisión -> animal responde
   * - Enriquecimiento: aro -> movimiento específico -> respuesta
   * - Medicar: vitaminas -> gotas -> destello de vitalidad
   */
  triggerCareEffect(habitatId, isSuccess, points = 15, explicitToolId = null) {
    const habitat = AQUARIUM_HABITATS.find((h) => h.id === habitatId);
    if (!habitat) return;

    const hx = habitat.xRatio * this.width;
    const hy = habitat.yRatio * this.height;
    const anim = this.habitatAnim.get(habitatId);
    const tool = explicitToolId || this.gameState.selectedTool || 'scan';
    const actionDef = AQUARIUM_ACTIONS_CATALOG[tool] || AQUARIUM_TOOLS[tool];

    if (isSuccess) {
      if (anim) {
        anim.successPop = 1.0;
        anim.toolEffect = {
          toolId: tool,
          timer: 1.35,
          duration: 1.35,
          isSuccess: true
        };
        if (tool === 'feed') anim.feedApproach = 1.0;
        else if (tool === 'brush') anim.cleanClarityBoost = 1.0;
        else if (tool === 'scan') anim.scanHighlight = 1.0;
        else if (tool === 'net') anim.trainingArc = 1.0;
        else if (tool === 'medicine') anim.vitalityGlow = 1.0;
      }

      // Acción visible del acuarista sincronizada con la herramienta utilizada
      this.trainer.currentAction = ACTION_BY_TOOL[tool] || 'scanning';
      this.trainer.activeToolId = tool;
      this.trainer.actionTimer = 1.15;

      if (tool === 'feed') {
        // Comida cae al agua + burbujas ascendentes de respuesta del animal
        for (let i = 0; i < 7; i++) {
          this.particles.push({
            type: 'pellets',
            x: hx + (this.random() - 0.5) * 32,
            y: hy - 22 - this.random() * 8,
            vx: (this.random() - 0.5) * 12,
            vy: 24 + this.random() * 18,
            life: 0.95,
            color: i % 2 === 0 ? '#fb923c' : '#facc15',
            size: 3.5 + this.random() * 1.8
          });
        }
        for (let i = 0; i < 6; i++) {
          this.particles.push({
            type: 'bubble',
            x: hx + (this.random() - 0.5) * 28,
            y: hy + 4,
            vx: (this.random() - 0.5) * 16,
            vy: -32 - this.random() * 22,
            life: 1.05,
            color: '#bae6fd',
            size: 3.5 + this.random() * 3.5
          });
        }
      } else if (tool === 'brush') {
        // Partículas de limpieza y burbujas oxigenantes
        for (let i = 0; i < 12; i++) {
          this.particles.push({
            type: 'bubble',
            x: hx + (this.random() - 0.5) * 52,
            y: hy + (this.random() - 0.5) * 24,
            vx: (this.random() - 0.5) * 34,
            vy: -34 - this.random() * 32,
            life: 0.95,
            color: i % 2 === 0 ? '#e0f2fe' : '#67e8f9',
            size: 4 + this.random() * 4.5
          });
        }
      } else if (tool === 'scan') {
        // Destellos de verificación del escáner/libreta
        for (let i = 0; i < 6; i++) {
          this.particles.push({
            type: 'star',
            x: hx + (this.random() - 0.5) * 44,
            y: hy + (this.random() - 0.5) * 18,
            vx: (this.random() - 0.5) * 40,
            vy: -38 - this.random() * 28,
            life: 0.9,
            color: '#38bdf8',
            size: 4 + this.random() * 2.5
          });
        }
      } else if (tool === 'medicine') {
        // Gotas vitamínicas y destellos verdes de salud
        for (let i = 0; i < 7; i++) {
          this.particles.push({
            type: 'star',
            x: hx + (this.random() - 0.5) * 38,
            y: hy,
            vx: (this.random() - 0.5) * 44,
            vy: -36 - this.random() * 30,
            life: 0.95,
            color: '#34d399',
            size: 4.5 + this.random() * 2.5
          });
        }
      } else if (tool === 'net') {
        // Salpicaduras y respuesta acrobática en el aro
        for (let i = 0; i < 6; i++) {
          this.particles.push({
            type: 'splash',
            x: hx + (this.random() - 0.5) * 36,
            y: hy - 14,
            vx: (this.random() - 0.5) * 46,
            vy: -44 - this.random() * 24,
            life: 0.9,
            color: '#7dd3fc',
            size: 4.5 + this.random() * 2.5
          });
        }
      }

      const actionLabel = actionDef?.actionName || 'Cuidado';
      this.floatingTexts.push({
        text: points > 0 ? `✔ ${actionLabel} (+${points})` : `✔ ${actionLabel}`,
        x: hx,
        y: hy - 30,
        life: 1.1,
        color: '#fde047'
      });
    } else {
      if (anim) {
        anim.mistakeShake = 0.55;
        anim.toolEffect = {
          toolId: tool,
          timer: 0.55,
          duration: 0.55,
          isSuccess: false
        };
      }

      for (let i = 0; i < 5; i++) {
        this.particles.push({
          type: 'dust',
          x: hx + (this.random() - 0.5) * 28,
          y: hy,
          vx: (this.random() - 0.5) * 32,
          vy: -18 - this.random() * 18,
          life: 0.55,
          size: 4.5 + this.random() * 3.5
        });
      }
    }
  }

  update(dt) {
    this.time += dt;

    // 1. Nubes
    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      c.x += c.speed * dt;
      if (c.x > this.width + 120) c.x = -120;
    }

    // 2. Aves marinas
    for (let i = 0; i < this.seabirds.length; i++) {
      const b = this.seabirds[i];
      b.x -= b.speed * dt;
      b.wingPhase += dt * 7;
      if (b.x < -80) {
        b.x = this.width + 60;
        b.y = 35 + this.random() * 50;
      }
    }

    // 3. Visitantes paseando por el parque
    for (let i = 0; i < this.visitors.length; i++) {
      const v = this.visitors[i];
      v.bobPhase += dt * 5;
      const dx = v.targetX - v.x;
      if (Math.abs(dx) > 4) {
        v.x += Math.sign(dx) * v.speed * dt;
      } else {
        v.targetX = (0.2 + this.random() * 0.6) * this.width;
      }
      if (v.isPhoto) {
        v.photoTimer += dt;
        if (v.photoTimer > 3.5) {
          v.photoTimer = 0;
          this.particles.push({
            type: 'flash',
            x: v.x,
            y: v.y - 18,
            life: 0.25,
            size: 14
          });
        }
      }
    }

    // 4. Movimiento del acuarista por teclado o destino táctil
    const axisX = Number(this.pressedKeys.has('d') || this.pressedKeys.has('arrowright'))
      - Number(this.pressedKeys.has('a') || this.pressedKeys.has('arrowleft'));
    const axisY = Number(this.pressedKeys.has('s') || this.pressedKeys.has('arrowdown'))
      - Number(this.pressedKeys.has('w') || this.pressedKeys.has('arrowup'));

    if (axisX || axisY) {
      const length = Math.hypot(axisX, axisY);
      this.trainer.x = Math.max(24, Math.min(this.width - 24, this.trainer.x + (axisX / length) * this.trainer.speed * dt));
      this.trainer.y = Math.max(this.height * 0.28, Math.min(this.height * 0.9, this.trainer.y + (axisY / length) * this.trainer.speed * dt));
      this.trainer.targetX = this.trainer.x;
      this.trainer.targetY = this.trainer.y;
      this.trainer.isWalking = true;
      if (axisX) this.trainer.facing = Math.sign(axisX);
      this.trainer.walkCycle += dt * 12;
    } else {
      const dx = this.trainer.targetX - this.trainer.x;
      const dy = this.trainer.targetY - this.trainer.y;
      const dist = Math.hypot(dx, dy);

      if (dist > 6) {
        this.trainer.isWalking = true;
        const step = Math.min(dist, this.trainer.speed * dt);
        this.trainer.x += (dx / dist) * step;
        this.trainer.y += (dy / dist) * step;
        this.trainer.facing = dx >= 0 ? 1 : -1;
        this.trainer.walkCycle += dt * 9;
      } else {
        this.trainer.isWalking = false;
        this.trainer.walkCycle = 0;
        if (this.pendingHabitat) {
          const arrived = this.pendingHabitat;
          this.pendingHabitat = null;
          this.destination = null;
          this.options.onHabitatArrive?.(arrived);
        } else if (this.destination) {
          this.destination = null;
        }
      }
    }

    if (this.trainer.actionTimer > 0) {
      this.trainer.actionTimer -= dt;
      this.trainer.actionCycle += dt * 10;
      if (this.trainer.actionTimer <= 0) {
        this.trainer.currentAction = null;
        this.trainer.activeToolId = null;
      }
    }

    // 5. Animación de hábitats marinos y respuestas específicas por herramienta
    this.habitatAnim.forEach((anim) => {
      anim.waterPhase += dt * 2.5;
      anim.creaturePhase += dt * 2.1;
      if (anim.successPop > 0) anim.successPop = Math.max(0, anim.successPop - dt * 2.2);
      if (anim.mistakeShake > 0) anim.mistakeShake = Math.max(0, anim.mistakeShake - dt * 2.5);
      if (anim.feedApproach > 0) anim.feedApproach = Math.max(0, anim.feedApproach - dt * 1.1);
      if (anim.cleanClarityBoost > 0) anim.cleanClarityBoost = Math.max(0, anim.cleanClarityBoost - dt * 0.9);
      if (anim.scanHighlight > 0) anim.scanHighlight = Math.max(0, anim.scanHighlight - dt * 1.1);
      if (anim.trainingArc > 0) anim.trainingArc = Math.max(0, anim.trainingArc - dt * 1.15);
      if (anim.vitalityGlow > 0) anim.vitalityGlow = Math.max(0, anim.vitalityGlow - dt * 1.0);
      if (anim.toolEffect) {
        anim.toolEffect.timer -= dt;
        if (anim.toolEffect.timer <= 0) {
          anim.toolEffect = null;
        }
      }
    });

    // 6. Partículas
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += (p.vx || 0) * dt;
      p.y += (p.vy || 0) * dt;
      p.life -= dt * 1.15;
      if (p.type === 'star' || p.type === 'splash') p.vy += 110 * dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    // 7. Textos flotantes
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const t = this.floatingTexts[i];
      t.y -= 30 * dt;
      t.life -= dt * 1.0;
      if (t.life <= 0) {
        this.floatingTexts.splice(i, 1);
      }
    }

    // 8. Megafonía / Alarma del parque
    if (this.alarmIntensity > 0) {
      this.alarmIntensity = Math.max(0, this.alarmIntensity - dt * 0.45);
      this.alarmFlash = Math.sin(this.time * 12) * 0.5 + 0.5;
    }
  }

  render() {
    if (!this.ctx) return;
    if (!this._cachedGradients) {
      this._buildCachedGradients();
    }
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    const r3d = this._ensureAquarium3D();
    if (r3d && r3d.available && r3d.renderFromEngine(this, AQUARIUM_HABITATS)) {
      ctx.drawImage(r3d.canvas, 0, 0, this.width, this.height);
      const activeList = this.gameState.activeSpecies || [];
      for (let i = 0; i < AQUARIUM_HABITATS.length; i++) {
        const hab = AQUARIUM_HABITATS[i];
        const hx = hab.xRatio * this.width;
        const hy = hab.yRatio * this.height;
        const enclosure = this.enclosureStates[hab.id] || null;
        const isActiveInPhase = enclosure
          ? enclosure.activeInPhase
          : (activeList.length === 0 || activeList.includes(hab.id));
        const isSelected = this.selectedHabitat === hab.id;
        ctx.save();
        ctx.translate(hx, hy);
        if (!isActiveInPhase) ctx.globalAlpha = 0.58;
        this._renderMarineSign(ctx, hab, enclosure, isSelected);
        ctx.restore();
      }
      this._renderWaypointAndNeeds(ctx);
      this._renderParticles(ctx);
      if (this.alarmIntensity > 0) {
        this._renderAlarmAlert(ctx);
      }
      return;
    }

    // 1. Arquitectura interior del Oceanario y Galería de Hábitats
    this._renderAquariumArchitecture(ctx);

    // 2. Visitantes del parque
    this._renderVisitors(ctx);

    // 3. Los 6 Hábitats de Especies Marinas + Animación de herramienta
    this._renderHabitats(ctx);

    // 4. Avatar del Acuarista / Biólogo Marino
    this._renderAcuarista(ctx);

    // 5. Indicador de destino y Notificaciones Compactas Laterales
    this._renderWaypointAndNeeds(ctx);

    // 6. Partículas y textos flotantes
    this._renderParticles(ctx);

    // 7. Resplandor de Megafonía / Alarma de Updating
    if (this.alarmIntensity > 0) {
      this._renderAlarmAlert(ctx);
    }
  }

  _renderVisitors(ctx) {
    for (let i = 0; i < this.visitors.length; i++) {
      const v = this.visitors[i];
      ctx.save();
      const bob = Math.sin(v.bobPhase) * 2;
      ctx.translate(v.x, v.y + bob);

      ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
      ctx.beginPath();
      ctx.ellipse(0, 14, 10, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-3, 6);
      ctx.lineTo(-3, 14);
      ctx.moveTo(3, 6);
      ctx.lineTo(3, 14);
      ctx.stroke();

      ctx.fillStyle = v.color;
      ctx.beginPath();
      ctx.roundRect(-7, -4, 14, 12, 3);
      ctx.fill();

      ctx.fillStyle = '#fed7aa';
      ctx.beginPath();
      ctx.arc(0, -9, 6.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = v.capColor;
      ctx.beginPath();
      ctx.arc(0, -12, 6.5, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(-2, -13, 8, 2.5);

      ctx.font = '12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(v.item, 10, -4);

      ctx.restore();
    }
  }

  _renderHabitats(ctx) {
    const activeList = this.gameState.activeSpecies || [];

    for (let i = 0; i < AQUARIUM_HABITATS.length; i++) {
      const hab = AQUARIUM_HABITATS[i];
      const hx = hab.xRatio * this.width;
      const hy = hab.yRatio * this.height;
      const anim = this.habitatAnim.get(hab.id);
      const enclosure = this.enclosureStates[hab.id] || null;
      const isActiveInPhase = enclosure
        ? enclosure.activeInPhase
        : (activeList.length === 0 || activeList.includes(hab.id));
      const isSelected = this.selectedHabitat === hab.id;
      const hasActiveNeed = Boolean(enclosure && enclosure.activeNeed);

      ctx.save();
      const shakeOffset = anim ? Math.sin(this.time * 30) * anim.mistakeShake * 8 : 0;
      ctx.translate(hx + shakeOffset, hy);

      if (!isActiveInPhase) {
        ctx.globalAlpha = 0.52;
      }

      const scale = 1.0 + (anim ? anim.successPop * 0.16 : 0);
      ctx.scale(scale, scale);

      // Halo táctil si el recinto está seleccionado o tiene necesidad activa
      if (isSelected || hasActiveNeed) {
        ctx.save();
        const pulse = Math.sin(this.time * 5) * 2.5;
        ctx.strokeStyle = isSelected ? '#38bdf8' : '#fde047';
        ctx.lineWidth = isSelected ? 3.2 : 2.2;
        ctx.fillStyle = isSelected ? 'rgba(56, 189, 248, 0.16)' : 'rgba(250, 204, 21, 0.12)';
        ctx.beginPath();
        ctx.ellipse(0, 24, 56 + pulse, 21 + pulse * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Sombra proyectada del hábitat en el suelo
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 26, 52, 19, 0, 0, Math.PI * 2);
      ctx.fill();

      this._renderGlassTank(ctx, hab, anim, enclosure);

      // Animación reconocible de la herramienta aplicada sobre el recinto
      if (anim && anim.toolEffect) {
        this._renderToolActionAnimation(ctx, hab, anim);
      }

      // Cartel náutico del hábitat con su emoji y nombre corto
      this._renderMarineSign(ctx, hab, enclosure, isSelected);

      ctx.restore();
    }
  }

  _renderGlassTank(ctx, hab, anim, enclosure) {
    const tankWidth = Math.max(84, Math.min(124, this.width * 0.112));
    const tankHeight = Math.max(58, Math.min(84, this.height * 0.148));
    const x = -tankWidth / 2;
    const y = -tankHeight / 2;
    const vc = enclosure?.visualCondition || {};
    const waterPhase = anim ? anim.waterPhase : 0;
    const creaturePhase = anim ? anim.creaturePhase : 0;

    // Fondo acuático con gradiente precalculado (0 asignaciones por frame)
    if (this._cachedGradients) {
      ctx.fillStyle = hab.id === 'jellyfish'
        ? this._cachedGradients.waterJellyfish
        : (hab.id === 'clownfish' ? this._cachedGradients.waterClownfish : this._cachedGradients.waterDefault);
    } else {
      ctx.fillStyle = hab.waterColor || '#0891b2';
    }
    ctx.beginPath();
    ctx.roundRect(x, y, tankWidth, tankHeight, 13);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x + 4, y + 4, tankWidth - 8, tankHeight - 8, 10);
    ctx.clip();

    // Claridad extra del agua cuando se limpia con el cepillo (`brush`) o está limpio
    const clarityBoost = anim ? anim.cleanClarityBoost : 0;
    if (clarityBoost > 0 || (vc.algaeLevel === 0 && vc.careCompletedCount > 0)) {
      ctx.fillStyle = `rgba(186, 230, 253, ${0.12 + clarityBoost * 0.22})`;
      ctx.fillRect(x + 4, y + 4, tankWidth - 8, tankHeight - 8);
    }

    // Destello de vitalidad (`medicine`)
    if (anim && anim.vitalityGlow > 0) {
      ctx.fillStyle = `rgba(52, 211, 153, ${anim.vitalityGlow * 0.25})`;
      ctx.fillRect(x + 4, y + 4, tankWidth - 8, tankHeight - 8);
    }

    // Ondas cáusticas interiores
    for (let i = 0; i < 4; i++) {
      const caustic = Math.sin(this.time * 1.7 + i * 2 + waterPhase) * 4;
      ctx.strokeStyle = `rgba(167, 243, 252, ${0.14 + i * 0.03})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(-tankWidth * 0.25 + i * tankWidth * 0.18 + caustic, 5 + i * 5, 16, 4, -0.2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Corales, algas marinas mecidas por la corriente y microburbujas de oxígeno
    for (let b = 0; b < 3; b++) {
      const bx = x + 16 + b * (tankWidth - 32) * 0.45 + Math.sin(this.time * 2 + b + waterPhase) * 3;
      const by = -y - 6 - ((this.time * (14 + b * 4) + b * 19) % Math.max(24, tankHeight - 16));
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.52)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(bx, by, 2 + (b % 2), 0, Math.PI * 2);
      ctx.stroke();
    }

    if (hab.id === 'clownfish') {
      const sway = Math.sin(this.time * 2.2 + waterPhase) * 3;
      for (let c = -28; c <= 28; c += 14) {
        ctx.fillStyle = c % 28 === 0 ? '#f472b6' : '#fb7185';
        ctx.beginPath();
        ctx.ellipse(c + sway * 0.5, -y - 9, 6.5, 10, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      for (let i = 0; i < 5; i++) {
        const cx = x + 14 + i * (tankWidth - 28) / 4;
        const kelpSway = Math.sin(this.time * 1.9 + i + waterPhase) * 3;
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.65)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(cx, -y - 3);
        ctx.quadraticCurveTo(cx + kelpSway, -y - 12, cx - kelpSway * 0.5, -y - 20);
        ctx.stroke();

        ctx.fillStyle = CORAL_COLORS[i % 4];
        ctx.beginPath();
        ctx.arc(cx, -y - 7, 4.5 + (i % 2), Math.PI, 0);
        ctx.fill();
      }
    }

    // Movimiento específico del animal y respuesta diferenciada al cuidado:
    // - feedApproach: el animal asciende hacia la comida en la superficie
    // - trainingArc: salto/acrobacia hacia el aro superior
    // - scanHighlight: giro de saludo hacia el frente del cristal
    const feedLift = anim && anim.feedApproach > 0 ? -11 * Math.sin(anim.feedApproach * Math.PI) : 0;
    const trainingJump = anim && anim.trainingArc > 0 ? -15 * Math.sin(anim.trainingArc * Math.PI) : 0;
    const scanPulse = anim && anim.scanHighlight > 0 ? Math.sin(anim.scanHighlight * Math.PI * 2) * 4 : 0;

    const swimX = Math.sin(this.time * 1.6 + creaturePhase) * 6.5 + scanPulse;
    const swimY = -3 + Math.sin(this.time * 2.1 + creaturePhase) * 3.5 + feedLift + trainingJump;

    const crop = FAUNA_SPRITE_ATLAS[hab.id];
    if (this.faunaSpriteLoaded && this.faunaSpriteSheet && crop) {
      const maxSpriteW = tankWidth * 0.56;
      const maxSpriteH = tankHeight * 0.64;
      const aspect = crop.sw / crop.sh;
      let drawW = maxSpriteW;
      let drawH = drawW / aspect;
      if (drawH > maxSpriteH) {
        drawH = maxSpriteH;
        drawW = drawH * aspect;
      }
      ctx.drawImage(
        this.faunaSpriteSheet,
        crop.sx,
        crop.sy,
        crop.sw,
        crop.sh,
        swimX - drawW / 2,
        swimY - drawH / 2,
        drawW,
        drawH
      );
    }

    // En Arrecife Payaso, dibujar además el pez payaso naranja/blanco compañero entre las anémonas
    if (hab.id === 'clownfish') {
      const cfx = (this.faunaSpriteLoaded ? 14 : 0) + Math.cos(this.time * 2.1 + creaturePhase) * 8;
      const cfy = swimY + 3;
      ctx.save();
      ctx.translate(cfx, cfy);
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.ellipse(0, 0, 11, 6.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-3.5, -6, 2.8, 12);
      ctx.fillRect(2.5, -5, 2.4, 10);
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(-15, -4.5);
      ctx.lineTo(-15, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(6.5, -1.5, 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (!this.faunaSpriteLoaded) {
      ctx.font = `${Math.max(26, tankHeight * 0.5)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(hab.emoji, swimX, swimY);
    }

    // Representación visual de algas en el cristal cuando requiere limpieza (algaeLevel > 0)
    const brushProgress = (anim && anim.toolEffect && anim.toolEffect.toolId === 'brush' && anim.toolEffect.isSuccess)
      ? 1 - (anim.toolEffect.timer / anim.toolEffect.duration)
      : 0;
    const effectiveAlgae = Math.max(0, (vc.algaeLevel || 0) * (1 - brushProgress));
    if (effectiveAlgae > 0.02) {
      ctx.fillStyle = `rgba(101, 163, 13, ${0.32 * effectiveAlgae})`;
      ctx.fillRect(x + 4, y + 4, tankWidth - 8, tankHeight - 8);
      ctx.fillStyle = `rgba(77, 124, 15, ${0.62 * effectiveAlgae})`;
      ctx.beginPath();
      ctx.arc(x + 18, y + 16, 11, 0, Math.PI * 2);
      ctx.arc(x + tankWidth - 22, y + 20, 12, 0, Math.PI * 2);
      ctx.arc(x + 28, -y - 16, 10, 0, Math.PI * 2);
      ctx.arc(x + tankWidth - 26, -y - 14, 9, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Marco de cristal templado del tanque
    ctx.strokeStyle = vc.verified
      ? '#fde047'
      : (enclosure?.activeNeed ? '#38bdf8' : 'rgba(205, 248, 253, 0.94)');
    ctx.lineWidth = vc.verified ? 4.2 : 3.6;
    ctx.beginPath();
    ctx.roundRect(x, y, tankWidth, tankHeight, 13);
    ctx.stroke();

    // Brillo superior del cristal
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 12, y + 7);
    ctx.lineTo(x + tankWidth * 0.42, y + 7);
    ctx.stroke();

    // Sello compacto de estado verificado o inspeccionado en la esquina inferior del marco
    if (vc.verified || (enclosure?.status === 'SATISFIED' && vc.careCompletedCount > 0)) {
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.arc(-x - 10, -y - 10, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✔', -x - 10, -y - 9.5);
    }

    // Zócalo inferior del tanque
    ctx.fillStyle = '#163c4e';
    ctx.fillRect(x - 8, -y + 3, tankWidth + 16, 8);
    ctx.fillStyle = '#91bec6';
    ctx.fillRect(x - 8, -y + 3, tankWidth + 16, 2);
  }

  /**
   * Dibuja una animación reconocible y específica de la herramienta utilizada sobre el recinto.
   */
  _renderToolActionAnimation(ctx, hab, anim) {
    const effect = anim.toolEffect;
    if (!effect) return;
    const progress = 1 - Math.max(0, effect.timer / (effect.duration || 1));
    const tankWidth = Math.max(84, Math.min(124, this.width * 0.112));
    const tankHeight = Math.max(58, Math.min(84, this.height * 0.148));
    const actionIcon = AQUARIUM_ACTIONS_CATALOG[effect.toolId]?.icon || '✨';

    ctx.save();
    if (!effect.isSuccess) {
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-tankWidth / 2 - 4, -tankHeight / 2 - 4, tankWidth + 8, tankHeight + 8, 15);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (effect.toolId === 'scan') {
      // Barrido luminoso vertical de inspección con indicador de revisión 📋 ✔
      const scanY = -tankHeight / 2 + progress * tankHeight;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-tankWidth / 2 + 4, scanY);
      ctx.lineTo(tankWidth / 2 - 4, scanY);
      ctx.stroke();

      ctx.fillStyle = 'rgba(56, 189, 248, 0.2)';
      ctx.fillRect(-tankWidth / 2 + 4, -tankHeight / 2 + 4, tankWidth - 8, Math.max(4, scanY + tankHeight / 2 - 4));

      ctx.font = '20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(actionIcon, tankWidth / 2 - 10, scanY - 6);
    } else if (effect.toolId === 'brush') {
      // Cepillo limpiando el cristal de lado a lado con espuma clarificadora
      const sweepX = Math.sin(progress * Math.PI * 3) * (tankWidth * 0.34);
      const sweepY = -tankHeight * 0.18 + progress * (tankHeight * 0.36);

      ctx.fillStyle = 'rgba(224, 242, 254, 0.78)';
      ctx.beginPath();
      ctx.arc(sweepX - 8, sweepY, 8.5, 0, Math.PI * 2);
      ctx.arc(sweepX + 8, sweepY + 3, 6.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '22px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(actionIcon, sweepX, sweepY);
    } else if (effect.toolId === 'feed') {
      // Comida cayendo al agua mientras el animal se acerca y salen burbujas
      const dropY = -tankHeight / 2 - 8 + progress * (tankHeight * 0.52);
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(actionIcon, -10 + Math.sin(progress * 8) * 5, dropY);

      ctx.fillStyle = '#fb923c';
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.arc(i * 11, dropY + 9 + Math.abs(i) * 4, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (effect.toolId === 'medicine') {
      // Kit de vitaminas y gotas saludables
      const medY = -tankHeight * 0.25 + Math.sin(progress * Math.PI) * -9;
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(actionIcon, 0, medY);
    } else if (effect.toolId === 'net') {
      // Aro de enriquecimiento sobre el hábitat con estela dorada
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(0, -tankHeight / 2 - 5, 19, 8.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  _renderMarineSign(ctx, hab, enclosure, isSelected) {
    const sx = 0;
    const sy = Math.max(58, Math.min(84, this.height * 0.148)) / 2 + 16;

    ctx.fillStyle = isSelected ? '#0c4a6e' : '#103c50';
    ctx.beginPath();
    ctx.roundRect(sx - 54, sy - 9.5, 108, 19, 6);
    ctx.fill();
    ctx.strokeStyle = isSelected
      ? '#fde047'
      : (hab.isDistractor ? '#a5b7cd' : '#75ddea');
    ctx.lineWidth = isSelected ? 2 : 1.4;
    ctx.stroke();

    ctx.fillStyle = '#e6fbff';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${hab.emoji} ${hab.shortName}`, sx, sy);

    if (!hab.isDistractor) {
      const welfare = Math.max(0, Math.min(100, Number(enclosure?.welfare ?? 100)));
      const barW = 86;
      const barH = 7;
      const bx = sx - barW / 2;
      const by = sy + 13;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.beginPath();
      ctx.roundRect(bx, by, barW, barH, 3.5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.lineWidth = 1;
      ctx.stroke();

      const fillW = Math.max(0, (barW - 2) * (welfare / 100));
      if (fillW > 0) {
        ctx.fillStyle = welfare >= 60 ? '#22c55e' : (welfare >= 30 ? '#f59e0b' : '#ef4444');
        ctx.beginPath();
        ctx.roundRect(bx + 1, by + 1, fillW, barH - 2, 2.5);
        ctx.fill();
      }
    }
  }

  _renderAquariumArchitecture(ctx) {
    const { width: w, height: h } = this;
    ctx.fillStyle = this._cachedGradients ? this._cachedGradients.wall : '#075275';
    ctx.fillRect(0, 0, w, h);

    // Ventanal oceánico monumental con profundidad, peces y luz cáustica
    ctx.fillStyle = this._cachedGradients ? this._cachedGradients.ocean : '#064963';
    ctx.fillRect(w * 0.04, h * 0.1, w * 0.92, h * 0.38);

    ctx.fillStyle = 'rgba(168, 244, 252, 0.055)';
    for (let i = 0; i < 7; i++) {
      const beamX = (i + 0.4) * w / 7 + Math.sin(this.time * 0.5 + i) * 16;
      ctx.beginPath();
      ctx.moveTo(beamX, h * 0.1);
      ctx.lineTo(beamX + 38, h * 0.1);
      ctx.lineTo(beamX + 105, h * 0.47);
      ctx.lineTo(beamX + 55, h * 0.47);
      ctx.fill();
    }

    for (let i = 0; i < 16; i++) {
      const fishX = ((i * 139 + this.time * (7 + (i % 4))) % (w * 0.9)) + w * 0.05;
      const fishY = h * (0.15 + ((i * 17) % 27) / 100) + Math.sin(this.time * 1.6 + i) * 2.5;
      ctx.fillStyle = i % 5 ? 'rgba(171, 224, 235, 0.38)' : 'rgba(255, 205, 111, 0.65)';
      ctx.beginPath();
      ctx.ellipse(fishX, fishY, 3.5 + (i % 3), 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Silueta de mantarraya oceánica en el ventanal panorámico
    const mantaX = ((this.time * 18) % (w * 0.86)) + w * 0.07;
    const mantaY = h * 0.22 + Math.sin(this.time * 1.4) * 8;
    const wingFlap = Math.sin(this.time * 3.2) * 5;
    ctx.fillStyle = 'rgba(12, 74, 110, 0.48)';
    ctx.beginPath();
    ctx.moveTo(mantaX + 18, mantaY);
    ctx.quadraticCurveTo(mantaX, mantaY - 12 + wingFlap, mantaX - 18, mantaY);
    ctx.quadraticCurveTo(mantaX, mantaY + 10 - wingFlap, mantaX + 18, mantaY);
    ctx.fill();

    // Arco de túnel submarino y pasarela de losas
    ctx.strokeStyle = '#b2d8dd';
    ctx.lineWidth = Math.max(7, w * 0.009);
    ctx.beginPath();
    ctx.moveTo(w * 0.31, h * 0.49);
    ctx.quadraticCurveTo(w * 0.5, -h * 0.02, w * 0.69, h * 0.49);
    ctx.stroke();

    ctx.fillStyle = this._cachedGradients ? this._cachedGradients.floor : '#778d96';
    ctx.fillRect(0, h * 0.47, w, h * 0.53);

    ctx.strokeStyle = 'rgba(229, 246, 242, 0.22)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      const y = h * (0.5 + i * i * 0.0065);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }

  /**
   * Renderiza el indicador de destino y las notificaciones compactas laterales de cada recinto.
   * Cumple estrictamente:
   * - tamaño compacto (`[🐟]` o `🐟 Alimentar` de 22px de alto);
   * - posición lateral/esquina exterior del tanque sin cubrir al animal, recinto, barra de herramientas ni centro;
   * - correspondencia 1:1 con la necesidad real del recinto.
   */
  _renderWaypointAndNeeds(ctx) {
    if (this.destination) {
      const { x, y } = this.destination;
      ctx.strokeStyle = 'rgba(255, 246, 170, 0.88)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(x, y + 20, 12 + Math.sin(this.time * 7) * 2, 4.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fff4a4';
      ctx.beginPath();
      ctx.arc(x, y + 20, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    const visibilityMode = this.gameState.instructionVisibility || INSTRUCTION_VISIBILITY_MODES.FULL;
    const pedLevel = Number(this.gameState.pedagogicalLevel || 1);
    if (pedLevel >= 3) {
      return;
    }

    for (let i = 0; i < AQUARIUM_HABITATS.length; i++) {
      const hab = AQUARIUM_HABITATS[i];
      if (hab.isDistractor) continue;

      const enclosure = this.enclosureStates[hab.id];
      let notification = enclosure?.notification || null;

      if (!notification && this.gameState.state === 'EXECUTING_ORDERS') {
        const currentOrder = this.gameState.orders?.[this.gameState.currentStepIndex];
        if (currentOrder && currentOrder.species === hab.id) {
          const needDef = AQUARIUM_NEED_TYPES[currentOrder.tool];
          if (needDef) {
            notification = {
              visible: true,
              text: needDef.badgeText,
              compactBadge: needDef.compactBadge,
              icon: needDef.icon,
              action: needDef.actionName,
              toolId: needDef.toolId,
              needId: needDef.needId,
              origin: 'clinical_order',
              isUrgent: Boolean(this.gameState.alarmActive)
            };
          }
        }
      }

      if (!notification || !notification.visible || !notification.text) continue;

      const bounds = this._getCompactNotificationBounds(hab);
      const floatOffset = Math.sin(this.time * 3.8 + i) * 2;
      const isQueued = Boolean(notification.isQueued);
      const isMinimal = visibilityMode === INSTRUCTION_VISIBILITY_MODES.MINIMAL;
      const rawLabel = isMinimal
        ? (notification.compactBadge || `[${notification.icon || '🐟'}]`)
        : notification.text;
      const displayLabel = isQueued ? `⏳ ${rawLabel}` : rawLabel;

      ctx.save();
      if (isQueued) {
        ctx.globalAlpha = 0.48;
      }
      ctx.font = '700 11px sans-serif';
      const measuredW = ctx.measureText(displayLabel).width;
      const pillW = Math.max(isMinimal ? 40 : 78, Math.min(116, measuredW + 16));
      const pillH = 22;
      const px = bounds.cx - pillW / 2;
      const py = bounds.cy - pillH / 2 + floatOffset;

      const isMatchingToolSelected = Boolean(
        !isQueued && this.gameState.selectedTool && this.gameState.selectedTool === notification.toolId
      );

      ctx.fillStyle = isMatchingToolSelected
        ? 'rgba(236, 253, 245, 0.96)'
        : (isQueued
          ? 'rgba(15, 23, 42, 0.78)'
          : (notification.isUrgent ? 'rgba(254, 242, 242, 0.96)' : 'rgba(15, 23, 42, 0.92)'));
      ctx.strokeStyle = isMatchingToolSelected
        ? '#10b981'
        : (isQueued ? 'rgba(148, 163, 184, 0.85)' : (notification.isUrgent ? '#ef4444' : '#38bdf8'));
      ctx.lineWidth = isQueued ? 1.5 : 2;
      if (isQueued) ctx.setLineDash([4, 3]);

      ctx.beginPath();
      ctx.roundRect(px, py, pillW, pillH, 11);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = isMatchingToolSelected || (!isQueued && notification.isUrgent) ? '#0f172a' : (isQueued ? '#e2e8f0' : '#f8fafc');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(displayLabel, bounds.cx, py + pillH / 2 + 0.5);
      ctx.restore();
    }
  }

  _renderAcuarista(ctx) {
    const f = this.trainer;
    ctx.save();
    ctx.translate(f.x, f.y);

    // Sombra en el suelo
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 22, 15, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale(f.facing, 1);

    const legSwing = Math.sin(f.walkCycle) * 7;

    // Botas náuticas
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-6 + legSwing, 14, 5, 8);
    ctx.fillRect(1 - legSwing, 14, 5, 8);

    // Bermudas de cuidador marino
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(-7, 4, 14, 11);

    // Chaleco de biólogo marino
    ctx.fillStyle = '#06b6d4';
    ctx.beginPath();
    ctx.roundRect(-9, -12, 18, 16, 4);
    ctx.fill();

    // Insignia oficial del parque
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(-4, -6, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Cabeza
    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    ctx.arc(0, -18, 8, 0, Math.PI * 2);
    ctx.fill();

    // Expresión amable
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(3, -19, 1.2, 0, Math.PI * 2);
    ctx.arc(6, -19, 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ea580c';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(4.5, -16, 2.5, 0, Math.PI);
    ctx.stroke();

    // Gorra marinera de biólogo
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -22, 8.5, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#0369a1';
    ctx.fillRect(1, -23, 10, 3);

    // Brazo y herramienta activa desde la fuente única de verdad AQUARIUM_ACTIONS_CATALOG
    const tool = f.activeToolId || this.gameState.selectedTool;
    const handY = -10 + (f.currentAction ? Math.sin(f.actionCycle) * 6 : 0);
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.ellipse(8, -6, 4, 8, 0.3, 0, Math.PI * 2);
    ctx.fill();

    const toolIcon = tool ? (AQUARIUM_ACTIONS_CATALOG[tool]?.icon || AQUARIUM_TOOLS[tool]?.emoji) : null;
    if (toolIcon) {
      ctx.font = '15px sans-serif';
      ctx.fillText(toolIcon, 12, handY);
    }

    ctx.restore();
  }

  _renderParticles(ctx) {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));

      if (p.type === 'star' || p.type === 'pellets') {
        ctx.fillStyle = p.color || '#facc15';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === 'bubble') {
        ctx.strokeStyle = p.color || '#bae6fd';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.type === 'splash') {
        ctx.fillStyle = p.color || '#38bdf8';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.size, p.size * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === 'flash') {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === 'dust') {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.6)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    for (let i = 0; i < this.floatingTexts.length; i++) {
      const t = this.floatingTexts[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, t.life));
      ctx.fillStyle = t.color || '#fbbf24';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }
  }

  _renderAlarmAlert(ctx) {
    ctx.save();
    ctx.fillStyle = `rgba(239, 68, 68, ${this.alarmIntensity * 0.12 * this.alarmFlash})`;
    ctx.fillRect(0, 0, this.width, this.height);

    const bw = Math.min(340, this.width * 0.42);
    const bx = Math.max(12, this.width - bw - 14);
    const by = 10;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, 28, 8);
    ctx.fill();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('📢 MEGAFONÍA: ¡Actualiza el orden de cuidado!', bx + bw / 2, by + 14);
    ctx.restore();
  }
}
