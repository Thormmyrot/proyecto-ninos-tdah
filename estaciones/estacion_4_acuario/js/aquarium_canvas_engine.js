/**
 * Neuroaventura: AquariumCanvasEngine (Estación 4 - Acuario y Parque Marino estilo Simulación)
 * Motor 2.5D de alta fidelidad en Canvas 2D con ciclo visual completo de cuidado de hábitats:
 * 1. Recinto muestra su necesidad real mediante globo flotante consistente (🐟 Alimentar, 🧽 Limpiar, 📋 Revisar, 🩺 Medicar, 🎯 Entrenar).
 * 2. Selección visual del recinto con halo táctil y confirmación de destino.
 * 3. Desplazamiento fluido del acuarista hacia el recinto seleccionado.
 * 4. Animación reconocible y diferenciada por herramienta sobre el recinto (alimento cayendo, cepillo limpiando algas, escaneo con libreta, vitaminas, aro).
 * 5. Respuesta visual inmediata del animal y cambio de estado físico del tanque (desaparición de algas, nado alegre, sello de verificación).
 * 6. Integración verificada de sprites desde `assets_referencia/aquarium-sanctuary-fauna-v1.png` con recorte exacto y fallback vectorial.
 * 7. Gestión estricta de ciclo de vida (`cancelFrame` y desregistro de listeners en `destroy()`).
 */

import {
  GameModule,
  SystemClock,
  SystemRNG,
  SystemScheduler
} from './game_module.js';
import {
  AQUARIUM_NEED_TYPES,
  AQUARIUM_TOOLS
} from './aquarium_game_model.js';

// Coordenadas y metadatos de los 6 hábitats marinos del parque
export const AQUARIUM_HABITATS = [
  {
    id: 'turtle',
    title: 'Laguna de Tortugas',
    shortName: 'Tortugas',
    species: 'Tortuga Verde',
    emoji: '🐢',
    type: 'habitat',
    xRatio: 0.18,
    yRatio: 0.44,
    waterColor: '#06b6d4',
    deckColor: '#0284c7',
    isDistractor: false
  },
  {
    id: 'clownfish',
    title: 'Arrecife Payaso',
    shortName: 'Peces Payaso',
    species: 'Peces Payaso',
    emoji: '🐠',
    type: 'habitat',
    xRatio: 0.42,
    yRatio: 0.54,
    waterColor: '#38bdf8',
    deckColor: '#0369a1',
    isDistractor: false
  },
  {
    id: 'dolphin',
    title: 'Bahía de Delfines',
    shortName: 'Delfines',
    species: 'Delfín Saltarín',
    emoji: '🐬',
    type: 'habitat',
    xRatio: 0.65,
    yRatio: 0.40,
    waterColor: '#0ea5e9',
    deckColor: '#0284c7',
    isDistractor: false
  },
  {
    id: 'octopus',
    title: 'Gruta del Pulpo',
    shortName: 'Pulpo',
    species: 'Pulpo de Arrecife',
    emoji: '🐙',
    type: 'habitat',
    xRatio: 0.84,
    yRatio: 0.54,
    waterColor: '#6366f1',
    deckColor: '#4338ca',
    isDistractor: false
  },
  {
    id: 'crab',
    title: 'Roca de Cangrejos',
    shortName: 'Cangrejos',
    species: 'Cangrejo Ermitaño',
    emoji: '🦀',
    type: 'distractor',
    xRatio: 0.26,
    yRatio: 0.77,
    waterColor: '#0d9488',
    deckColor: '#0f766e',
    isDistractor: true
  },
  {
    id: 'jellyfish',
    title: 'Torre de Medusas',
    shortName: 'Medusas',
    species: 'Medusas de Cristal',
    emoji: '🪼',
    type: 'distractor',
    xRatio: 0.72,
    yRatio: 0.77,
    waterColor: '#8b5cf6',
    deckColor: '#6d28d9',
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
  net: 'training',
  filter: 'maintenance'
});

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

    // Avatar del Acuarista / Cuidador Marino
    this.trainer = {
      x: this.width * 0.42,
      y: this.height * 0.66,
      targetX: this.width * 0.42,
      targetY: this.height * 0.66,
      speed: 280, // px/s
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
    this._loadReferenceSprites();
    this._bindTouch();
  }

  _loadReferenceSprites() {
    if (typeof Image === 'undefined') return;
    const candidatePaths = [
      ...(typeof window !== 'undefined' && window.__AQUARIUM_FAUNA_SPRITE_DATA_URI ? [window.__AQUARIUM_FAUNA_SPRITE_DATA_URI] : []),
      './assets_referencia/aquarium-sanctuary-fauna-v1.png',
      './assets/aquarium-sanctuary-fauna-v1.png',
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
        dolphinJump: 0,
        turtlePaddle: 0,
        octopusWave: 0,
        clownfishFeedDash: 0,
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
        this.options.onGroundTouch?.();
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
        this.options.onGroundTouch?.();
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
   * Detecta si un punto (en coordenadas de Canvas) cae sobre un recinto o su burbuja de notificación.
   * @param {number} x
   * @param {number} y
   * @returns {Object|null}
   */
  findHabitatAtPoint(x, y) {
    let clickedHabitat = null;
    let minDistance = Math.max(58, Math.min(this.width, this.height) * 0.13);

    AQUARIUM_HABITATS.forEach((hab) => {
      const hx = hab.xRatio * this.width;
      const hy = hab.yRatio * this.height;
      const dist = Math.hypot(x - hx, y - hy);
      const bubbleTop = hy - Math.max(112, this.height * 0.18);
      const bubbleHit = Math.abs(x - hx) <= 68 && y >= bubbleTop && y <= hy + 38;
      if (dist < minDistance || (bubbleHit && !clickedHabitat)) {
        minDistance = Math.min(minDistance, dist);
        clickedHabitat = hab;
      }
    });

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

    // Si el acuarista ya se encuentra junto al recinto, notificar llegada en el próximo tick/inmediato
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
    super.destroy();
    this.particles = [];
    this.floatingTexts = [];
    this.pressedKeys.clear();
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
   * Dispara la animación reconocible de la herramienta utilizada y la reacción del hábitat/especie.
   * @param {string} habitatId
   * @param {boolean} isSuccess
   * @param {number} [points=15]
   * @param {string|null} [explicitToolId=null]
   */
  triggerCareEffect(habitatId, isSuccess, points = 15, explicitToolId = null) {
    const habitat = AQUARIUM_HABITATS.find((h) => h.id === habitatId);
    if (!habitat) return;

    const hx = habitat.xRatio * this.width;
    const hy = habitat.yRatio * this.height;
    const anim = this.habitatAnim.get(habitatId);
    const tool = explicitToolId || this.gameState.selectedTool || 'scan';

    if (isSuccess) {
      if (anim) {
        anim.successPop = 1.0;
        anim.toolEffect = {
          toolId: tool,
          timer: 1.25,
          duration: 1.25,
          isSuccess: true
        };
        if (habitatId === 'dolphin') anim.dolphinJump = 1.0;
        if (habitatId === 'turtle') anim.turtlePaddle = 1.0;
        if (habitatId === 'octopus') anim.octopusWave = 1.0;
        if (habitatId === 'clownfish' && tool === 'feed') anim.clownfishFeedDash = 1.0;
      }

      // Acción visible del acuarista sincronizada con la herramienta utilizada
      this.trainer.currentAction = ACTION_BY_TOOL[tool] || 'scanning';
      this.trainer.activeToolId = tool;
      this.trainer.actionTimer = 1.15;

      // Partículas diferenciadas según la herramienta utilizada
      if (tool === 'feed') {
        for (let i = 0; i < 8; i++) {
          this.particles.push({
            type: 'pellets',
            x: hx + (this.random() - 0.5) * 34,
            y: hy - 22 - this.random() * 10,
            vx: (this.random() - 0.5) * 14,
            vy: 24 + this.random() * 20,
            life: 0.95,
            color: i % 2 === 0 ? '#fb923c' : '#facc15',
            size: 3.5 + this.random() * 2
          });
        }
        for (let i = 0; i < 4; i++) {
          this.particles.push({
            type: 'heart',
            x: hx + (this.random() - 0.5) * 32,
            y: hy - 12,
            vx: (this.random() - 0.5) * 24,
            vy: -32 - this.random() * 22,
            life: 1.0,
            size: 14 + this.random() * 4
          });
        }
      } else if (tool === 'brush') {
        for (let i = 0; i < 12; i++) {
          this.particles.push({
            type: 'bubble',
            x: hx + (this.random() - 0.5) * 52,
            y: hy + (this.random() - 0.5) * 24,
            vx: (this.random() - 0.5) * 36,
            vy: -35 - this.random() * 35,
            life: 0.95,
            color: '#e0f2fe',
            size: 4 + this.random() * 5
          });
        }
      } else if (tool === 'scan') {
        for (let i = 0; i < 6; i++) {
          this.particles.push({
            type: 'star',
            x: hx + (this.random() - 0.5) * 44,
            y: hy + (this.random() - 0.5) * 18,
            vx: (this.random() - 0.5) * 45,
            vy: -40 - this.random() * 30,
            life: 0.9,
            color: '#38bdf8',
            size: 4 + this.random() * 3
          });
        }
      } else if (tool === 'medicine') {
        for (let i = 0; i < 7; i++) {
          this.particles.push({
            type: 'star',
            x: hx + (this.random() - 0.5) * 40,
            y: hy,
            vx: (this.random() - 0.5) * 50,
            vy: -38 - this.random() * 35,
            life: 0.95,
            color: '#34d399',
            size: 5 + this.random() * 3
          });
        }
      } else if (tool === 'net') {
        this.particles.push({
          type: 'note',
          x: hx,
          y: hy - 20,
          vx: 15,
          vy: -35,
          life: 1.0,
          size: 18
        });
      }

      const actionLabel = AQUARIUM_TOOLS[tool]?.actionName || 'Cuidado';
      this.floatingTexts.push({
        text: points > 0 ? `✔ ${actionLabel} (+${points} ⭐)` : `✔ ${actionLabel} listo`,
        x: hx,
        y: hy - 30,
        life: 1.15,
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

      for (let i = 0; i < 6; i++) {
        this.particles.push({
          type: 'dust',
          x: hx + (this.random() - 0.5) * 30,
          y: hy,
          vx: (this.random() - 0.5) * 35,
          vy: -20 - this.random() * 20,
          life: 0.6,
          size: 5 + this.random() * 4
        });
      }
    }
  }

  update(dt) {
    this.time += dt;

    // 1. Nubes
    this.clouds.forEach((c) => {
      c.x += c.speed * dt;
      if (c.x > this.width + 120) c.x = -120;
    });

    // 2. Aves marinas
    this.seabirds.forEach((b) => {
      b.x -= b.speed * dt;
      b.wingPhase += dt * 7;
      if (b.x < -80) {
        b.x = this.width + 60;
        b.y = 35 + this.random() * 50;
      }
    });

    // 3. Visitantes paseando por el parque
    this.visitors.forEach((v) => {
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
    });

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

    // 5. Animación de hábitats marinos y efectos de herramientas
    this.habitatAnim.forEach((anim) => {
      anim.waterPhase += dt * 2.5;
      anim.creaturePhase += dt * 2.0;
      if (anim.successPop > 0) anim.successPop = Math.max(0, anim.successPop - dt * 2.2);
      if (anim.mistakeShake > 0) anim.mistakeShake = Math.max(0, anim.mistakeShake - dt * 2.5);
      if (anim.dolphinJump > 0) anim.dolphinJump = Math.max(0, anim.dolphinJump - dt * 1.5);
      if (anim.turtlePaddle > 0) anim.turtlePaddle = Math.max(0, anim.turtlePaddle - dt * 2.0);
      if (anim.octopusWave > 0) anim.octopusWave = Math.max(0, anim.octopusWave - dt * 2.0);
      if (anim.clownfishFeedDash > 0) anim.clownfishFeedDash = Math.max(0, anim.clownfishFeedDash - dt * 1.4);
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
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    // 1. Arquitectura interior del Oceanario y Galería de Hábitats
    this._renderAquariumArchitecture(ctx);

    // 2. Visitantes del parque
    this._renderVisitors(ctx);

    // 3. Los 6 Hábitats de Especies Marinas + Animación de herramienta
    this._renderHabitats(ctx);

    // 4. Avatar del Acuarista / Biólogo Marino
    this._renderAcuarista(ctx);

    // 5. Indicador de destino y Globos de Necesidad consistentes
    this._renderWaypointAndNeeds(ctx);

    // 6. Partículas y textos flotantes
    this._renderParticles(ctx);

    // 7. Resplandor de Megafonía / Alarma de Updating
    if (this.alarmIntensity > 0) {
      this._renderAlarmAlert(ctx);
    }
  }

  _renderVisitors(ctx) {
    this.visitors.forEach((v) => {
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
    });
  }

  _renderHabitats(ctx) {
    const activeSpeciesSet = new Set(this.gameState.activeSpecies || AQUARIUM_HABITATS.map((h) => h.id));

    AQUARIUM_HABITATS.forEach((hab) => {
      const hx = hab.xRatio * this.width;
      const hy = hab.yRatio * this.height;
      const anim = this.habitatAnim.get(hab.id) || {
        waterPhase: 0,
        creaturePhase: 0,
        successPop: 0,
        mistakeShake: 0,
        clownfishFeedDash: 0,
        toolEffect: null
      };
      const enclosure = this.enclosureStates[hab.id] || null;
      const isActiveInPhase = enclosure ? enclosure.activeInPhase : activeSpeciesSet.has(hab.id);
      const isSelected = this.selectedHabitat === hab.id;
      const hasActiveNeed = Boolean(enclosure && enclosure.activeNeed);

      ctx.save();
      ctx.translate(hx + (Math.sin(this.time * 30) * anim.mistakeShake * 8), hy);

      if (!isActiveInPhase) {
        ctx.globalAlpha = 0.52;
      }

      const scale = 1.0 + anim.successPop * 0.18;
      ctx.scale(scale, scale);

      // Halo táctil si el recinto está seleccionado o tiene necesidad prioritaria
      if (isSelected || hasActiveNeed) {
        ctx.save();
        const pulse = Math.sin(this.time * 5) * 3;
        ctx.strokeStyle = isSelected ? '#38bdf8' : '#fde047';
        ctx.lineWidth = isSelected ? 3.5 : 2.5;
        ctx.fillStyle = isSelected ? 'rgba(56, 189, 248, 0.18)' : 'rgba(250, 204, 21, 0.14)';
        ctx.beginPath();
        ctx.ellipse(0, 24, 58 + pulse, 22 + pulse * 0.4, 0, 0, Math.PI * 2);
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
      if (anim.toolEffect) {
        this._renderToolActionAnimation(ctx, hab, anim);
      }

      // Cartel náutico del hábitat con su emoji, nombre e indicador de estado
      this._renderMarineSign(ctx, hab, enclosure, isSelected);

      ctx.restore();
    });
  }

  _renderGlassTank(ctx, hab, anim, enclosure) {
    const tankWidth = Math.max(84, Math.min(124, this.width * 0.112));
    const tankHeight = Math.max(58, Math.min(84, this.height * 0.148));
    const x = -tankWidth / 2;
    const y = -tankHeight / 2;
    const vc = enclosure?.visualCondition || {};

    // Fondo acuático según especie y claridad del agua
    const water = ctx.createLinearGradient(0, y, 0, -y);
    if (hab.id === 'jellyfish') {
      water.addColorStop(0, '#312e81');
      water.addColorStop(1, '#1e1b4b');
    } else if (hab.id === 'clownfish') {
      water.addColorStop(0, '#06b6d4');
      water.addColorStop(1, '#0369a1');
    } else {
      water.addColorStop(0, '#0891b2');
      water.addColorStop(1, '#043a58');
    }
    ctx.fillStyle = water;
    ctx.beginPath();
    ctx.roundRect(x, y, tankWidth, tankHeight, 13);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x + 4, y + 4, tankWidth - 8, tankHeight - 8, 10);
    ctx.clip();

    // Ondas cáusticas interiores
    for (let i = 0; i < 4; i++) {
      const caustic = Math.sin(this.time * 1.7 + i * 2 + anim.waterPhase) * 4;
      ctx.strokeStyle = `rgba(167, 243, 252, ${0.14 + i * 0.03})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(-tankWidth * 0.25 + i * tankWidth * 0.18 + caustic, 5 + i * 5, 16, 4, -0.2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Corales y anémonas del fondo (especialmente ricos en el Arrecife Payaso)
    if (hab.id === 'clownfish') {
      const sway = Math.sin(this.time * 2.2 + anim.waterPhase) * 3;
      for (let c = -28; c <= 28; c += 14) {
        ctx.fillStyle = c % 28 === 0 ? '#f472b6' : '#fb7185';
        ctx.beginPath();
        ctx.ellipse(c + sway * 0.5, -y - 9, 6.5, 10, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      for (let i = 0; i < 5; i++) {
        const cx = x + 14 + i * (tankWidth - 28) / 4;
        ctx.fillStyle = ['#f97373', '#fbbf66', '#9b75e4', '#43c6a6'][i % 4];
        ctx.beginPath();
        ctx.arc(cx, -y - 7, 4 + (i % 2), Math.PI, 0);
        ctx.fill();
      }
    }

    // Dibujar especie marina usando sprite de referencia (con proporción preservada) o vector
    const feedOffset = anim.clownfishFeedDash > 0 ? -8 * anim.clownfishFeedDash : 0;
    const swimX = Math.sin(this.time * 1.5 + anim.creaturePhase) * 6;
    const swimY = -3 + Math.sin(this.time * 2.0 + anim.creaturePhase) * 3.5 + feedOffset;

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
      const cfx = (this.faunaSpriteLoaded ? 14 : 0) + Math.cos(this.time * 2.1 + anim.creaturePhase) * 8;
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
    const brushProgress = (anim.toolEffect && anim.toolEffect.toolId === 'brush' && anim.toolEffect.isSuccess)
      ? 1 - (anim.toolEffect.timer / anim.toolEffect.duration)
      : 0;
    const effectiveAlgae = Math.max(0, (vc.algaeLevel || 0) * (1 - brushProgress));
    if (effectiveAlgae > 0.02) {
      ctx.fillStyle = `rgba(101, 163, 13, ${0.32 * effectiveAlgae})`;
      ctx.fillRect(x + 4, y + 4, tankWidth - 8, tankHeight - 8);
      const patches = [
        { px: x + 18, py: y + 16, r: 11 },
        { px: x + tankWidth - 22, py: y + 20, r: 12 },
        { px: x + 28, py: -y - 16, r: 10 },
        { px: x + tankWidth - 26, py: -y - 14, r: 9 }
      ];
      ctx.fillStyle = `rgba(77, 124, 15, ${0.62 * effectiveAlgae})`;
      patches.forEach((pt) => {
        ctx.beginPath();
        ctx.arc(pt.px, pt.py, pt.r, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    ctx.restore();

    // Marco de cristal templado del tanque
    ctx.strokeStyle = vc.verified
      ? '#fde047'
      : (enclosure?.activeNeed ? '#38bdf8' : 'rgba(205, 248, 253, 0.94)');
    ctx.lineWidth = vc.verified ? 4.5 : 3.8;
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

    // Sello visual de estado verificado o inspeccionado en la esquina del tanque
    if (vc.verified || (enclosure?.status === 'SATISFIED' && vc.careCompletedCount > 0)) {
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.arc(-x - 10, y + 10, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✔', -x - 10, y + 10.5);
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
      // Barrido luminoso vertical de inspección con retícula y libreta 📋
      const scanY = -tankHeight / 2 + progress * tankHeight;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-tankWidth / 2 + 4, scanY);
      ctx.lineTo(tankWidth / 2 - 4, scanY);
      ctx.stroke();

      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.fillRect(-tankWidth / 2 + 4, -tankHeight / 2 + 4, tankWidth - 8, Math.max(4, scanY + tankHeight / 2 - 4));

      ctx.font = '22px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('📋', tankWidth / 2 - 8, scanY - 8);
    } else if (effect.toolId === 'brush') {
      // Cepillo limpiando el cristal de lado a lado con espuma
      const sweepX = Math.sin(progress * Math.PI * 3) * (tankWidth * 0.34);
      const sweepY = -tankHeight * 0.18 + progress * (tankHeight * 0.36);

      ctx.fillStyle = 'rgba(224, 242, 254, 0.78)';
      ctx.beginPath();
      ctx.arc(sweepX - 8, sweepY, 9, 0, Math.PI * 2);
      ctx.arc(sweepX + 8, sweepY + 3, 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '24px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🧽', sweepX, sweepY);
    } else if (effect.toolId === 'feed') {
      // Ración de pescado y gránulos cayendo al agua
      const dropY = -tankHeight / 2 - 10 + progress * (tankHeight * 0.55);
      ctx.font = '22px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🐟', -10 + Math.sin(progress * 8) * 6, dropY);

      ctx.fillStyle = '#fb923c';
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.arc(i * 12, dropY + 10 + Math.abs(i) * 4, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (effect.toolId === 'medicine') {
      // Kit de vitaminas y cruces verdes de salud
      const medY = -tankHeight * 0.25 + Math.sin(progress * Math.PI) * -10;
      ctx.font = '22px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🩺', 0, medY);
    } else if (effect.toolId === 'net') {
      // Aro de entrenamiento sobre el hábitat
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(0, -tankHeight / 2 - 6, 18, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  _renderMarineSign(ctx, hab, enclosure, isSelected) {
    const sx = 0;
    const sy = Math.max(58, Math.min(84, this.height * 0.148)) / 2 + 17;

    ctx.fillStyle = isSelected ? '#0c4a6e' : '#103c50';
    ctx.beginPath();
    ctx.roundRect(sx - 56, sy - 10, 112, 20, 6);
    ctx.fill();
    ctx.strokeStyle = isSelected
      ? '#fde047'
      : (hab.isDistractor ? '#a5b7cd' : '#75ddea');
    ctx.lineWidth = isSelected ? 2 : 1.5;
    ctx.stroke();

    ctx.fillStyle = '#e6fbff';
    ctx.font = 'bold 10.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${hab.emoji} ${hab.shortName}`, sx, sy);
  }

  _renderAquariumArchitecture(ctx) {
    const { width: w, height: h } = this;
    const wall = ctx.createLinearGradient(0, 0, 0, h);
    wall.addColorStop(0, '#031827');
    wall.addColorStop(0.48, '#075275');
    wall.addColorStop(1, '#12314a');
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, w, h);

    // Ventanal oceánico monumental con profundidad, peces y luz cáustica
    const ocean = ctx.createLinearGradient(0, h * 0.1, 0, h * 0.5);
    ocean.addColorStop(0, '#026d93');
    ocean.addColorStop(0.6, '#064963');
    ocean.addColorStop(1, '#063048');
    ctx.fillStyle = ocean;
    ctx.fillRect(w * 0.04, h * 0.1, w * 0.92, h * 0.38);

    for (let i = 0; i < 7; i++) {
      const beamX = (i + 0.4) * w / 7 + Math.sin(this.time * 0.5 + i) * 16;
      ctx.fillStyle = 'rgba(168, 244, 252, 0.055)';
      ctx.beginPath();
      ctx.moveTo(beamX, h * 0.1);
      ctx.lineTo(beamX + 38, h * 0.1);
      ctx.lineTo(beamX + 105, h * 0.47);
      ctx.lineTo(beamX + 55, h * 0.47);
      ctx.fill();
    }

    for (let i = 0; i < 20; i++) {
      const fishX = ((i * 139 + this.time * (7 + (i % 4))) % (w * 0.9)) + w * 0.05;
      const fishY = h * (0.15 + ((i * 17) % 27) / 100);
      ctx.fillStyle = i % 5 ? 'rgba(171, 224, 235, 0.32)' : 'rgba(255, 205, 111, 0.55)';
      ctx.beginPath();
      ctx.ellipse(fishX, fishY, 3 + (i % 3), 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(fishX - 3, fishY);
      ctx.lineTo(fishX - 8, fishY - 3);
      ctx.lineTo(fishX - 8, fishY + 3);
      ctx.fill();
    }

    // Arco de túnel submarino y pasarela de losas
    ctx.strokeStyle = '#b2d8dd';
    ctx.lineWidth = Math.max(7, w * 0.009);
    ctx.beginPath();
    ctx.moveTo(w * 0.31, h * 0.49);
    ctx.quadraticCurveTo(w * 0.5, -h * 0.02, w * 0.69, h * 0.49);
    ctx.stroke();

    const floor = ctx.createLinearGradient(0, h * 0.46, 0, h);
    floor.addColorStop(0, '#778d96');
    floor.addColorStop(0.25, '#b1c6c6');
    floor.addColorStop(1, '#506a75');
    ctx.fillStyle = floor;
    ctx.fillRect(0, h * 0.47, w, h * 0.53);

    ctx.strokeStyle = 'rgba(229, 246, 242, 0.25)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 9; i++) {
      const y = h * (0.5 + i * i * 0.006);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    for (let i = -6; i <= 6; i++) {
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.47);
      ctx.lineTo(w * (0.5 + i * 0.12), h);
      ctx.stroke();
    }
  }

  /**
   * Renderiza el indicador de destino y los globos de notificación de necesidad de cada recinto.
   * Cumple estrictamente el invariante: la notificación siempre muestra la acción/herramienta
   * correspondiente a la necesidad activa del recinto.
   */
  _renderWaypointAndNeeds(ctx) {
    if (this.destination) {
      const { x, y } = this.destination;
      ctx.strokeStyle = 'rgba(255, 246, 170, 0.88)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(x, y + 20, 13 + Math.sin(this.time * 7) * 2, 5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fff4a4';
      ctx.beginPath();
      ctx.arc(x, y + 20, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    AQUARIUM_HABITATS.forEach((hab) => {
      if (hab.isDistractor) return;

      const enclosure = this.enclosureStates[hab.id];
      let notification = enclosure?.notification || null;

      // Fallback determinista si no se inyectó enclosureStates pero hay orden activa en gameState
      if (!notification && this.gameState.state === 'EXECUTING_ORDERS') {
        const currentOrder = this.gameState.orders?.[this.gameState.currentStepIndex];
        if (currentOrder && currentOrder.species === hab.id) {
          const needDef = AQUARIUM_NEED_TYPES[currentOrder.tool];
          if (needDef) {
            notification = {
              visible: true,
              text: needDef.badgeText,
              toolId: needDef.toolId,
              needId: needDef.needId,
              origin: 'clinical_order',
              isUrgent: Boolean(this.gameState.alarmActive)
            };
          }
        }
      }

      if (!notification || !notification.visible || !notification.text) return;

      const x = hab.xRatio * this.width;
      const tankHeight = Math.max(58, Math.min(84, this.height * 0.148));
      const bounce = Math.sin(this.time * 4.2 + x * 0.02) * 3.5;
      const bubbleCenterY = hab.yRatio * this.height - tankHeight / 2 - 24 + bounce;

      ctx.save();
      ctx.font = '800 12.5px sans-serif';
      const textWidth = ctx.measureText(notification.text).width;
      const bubbleWidth = Math.max(96, textWidth + 24);
      const bubbleHeight = 28;
      const bx = x - bubbleWidth / 2;
      const by = bubbleCenterY - bubbleHeight / 2;

      const isMatchingToolSelected = Boolean(
        this.gameState.selectedTool && this.gameState.selectedTool === notification.toolId
      );

      // Fondo del globo de diálogo con cola triangular hacia el tanque
      ctx.fillStyle = isMatchingToolSelected
        ? '#ecfdf5'
        : (notification.isUrgent ? '#fef2f2' : '#fffbeb');
      ctx.strokeStyle = isMatchingToolSelected
        ? '#10b981'
        : (notification.isUrgent ? '#ef4444' : '#f59e0b');
      ctx.lineWidth = 2.5;

      ctx.beginPath();
      ctx.roundRect(bx, by, bubbleWidth, bubbleHeight, 14);
      ctx.fill();
      ctx.stroke();

      // Puntero inferior del globo señalando al recinto
      ctx.beginPath();
      ctx.moveTo(x - 6, by + bubbleHeight - 1);
      ctx.lineTo(x, by + bubbleHeight + 7);
      ctx.lineTo(x + 6, by + bubbleHeight - 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(notification.text, x, bubbleCenterY + 0.5);
      ctx.restore();
    });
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

    // Brazo y herramienta activa
    const tool = f.activeToolId || this.gameState.selectedTool;
    const handY = -10 + (f.currentAction ? Math.sin(f.actionCycle) * 6 : 0);
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.ellipse(8, -6, 4, 8, 0.3, 0, Math.PI * 2);
    ctx.fill();

    const toolEmojiMap = {
      feed: '🐟',
      brush: '🧽',
      medicine: '🩺',
      net: '🎯',
      scan: '📋',
      filter: '🔧'
    };
    if (tool && toolEmojiMap[tool]) {
      ctx.font = '15px sans-serif';
      ctx.fillText(toolEmojiMap[tool], 12, handY);
    }

    ctx.restore();
  }

  _renderParticles(ctx) {
    this.particles.forEach((p) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));

      if (p.type === 'star' || p.type === 'pellets') {
        ctx.fillStyle = p.color || '#facc15';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === 'heart') {
        ctx.font = `${p.size}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('💖', p.x, p.y);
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
      } else if (p.type === 'note') {
        ctx.font = `${p.size}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('🎶', p.x, p.y);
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
    });

    this.floatingTexts.forEach((t) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, t.life));
      ctx.fillStyle = t.color || '#fbbf24';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    });
  }

  _renderAlarmAlert(ctx) {
    ctx.save();
    ctx.fillStyle = `rgba(239, 68, 68, ${this.alarmIntensity * 0.18 * this.alarmFlash})`;
    ctx.fillRect(0, 0, this.width, this.height);

    const bw = Math.min(480, this.width * 0.75);
    const bx = (this.width - bw) / 2;
    const by = 16;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, 34, 10);
    ctx.fill();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('📢 AVISO POR MEGAFONÍA: ¡Actualiza el orden de cuidado!', this.width / 2, by + 17);
    ctx.restore();
  }
}
