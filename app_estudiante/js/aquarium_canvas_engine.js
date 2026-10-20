/**
 * Neuroaventura: AquariumCanvasEngine (Estación 4 - Acuario y Parque Marino estilo Simulación FarmVille)
 * Motor 2.5D de alta fidelidad en Canvas 2D con estética de parque temático y acuario interactivo:
 * - Vista panorámica costera junto a la bahía de la Isla de la Plata con agua turquesa, faro y navío del Capitán.
 * - Parque temático marino: Paseos peatonales de losas coralinas, césped esmeralda, palmeras, farolas náuticas y pabellón del acuario.
 * - Visitantes del parque: Familias y niños paseando por los senderos, admirando los estanques, sacando fotos y aplaudiendo.
 * - 6 Hábitats Marinos:
 *     1. turtle: Laguna Costera de Tortugas Verdes (🐢)
 *     2. dolphin: Bahía Acrobática de Delfines (🐬)
 *     3. clownfish: Arrecife de Peces Payaso y Anémonas (🐠)
 *     4. octopus: Gruta del Pulpo de Arrecife (🐙)
 *     5. crab: Rocallosa de Cangrejos Ermitaños (🦀 - Distractor)
 *     6. jellyfish: Torre de Medusas Bioluminiscentes (🪼 - Distractor)
 * - Avatar del Acuarista / Biólogo Marino: Niño/Niña con uniforme náutico, chaleco azul/cian y gorra marinera.
 * - Cuidados interactivos: Alimentación (🐟), Limpieza (🧽), Atención Médica (🩺), Entrenamiento (🎯) y Revisión (📋).
 * - Sistema de partículas ricas: Ondas cáusticas en el agua, salpicaduras, burbujas, destellos, corazones y notas musicales.
 * - Megafonía del parque para eventos de actualización (Updating clínico).
 */

import {
  GameModule,
  SystemClock,
  SystemRNG,
  SystemScheduler
} from './game_module.js';

// Coordenadas y metadatos de los 6 hábitats marinos del parque (estilo FarmVille / Theme Park)
export const AQUARIUM_HABITATS = [
  {
    id: 'turtle',
    title: 'Laguna de Tortugas',
    shortName: 'Tortugas',
    species: 'Tortuga Verde',
    emoji: '🐢',
    type: 'habitat',
    xRatio: 0.17,
    yRatio: 0.38,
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
    xRatio: 0.38,
    yRatio: 0.52,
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
    xRatio: 0.63,
    yRatio: 0.34,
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
    xRatio: 0.83,
    yRatio: 0.52,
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
    xRatio: 0.25,
    yRatio: 0.80,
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
    xRatio: 0.73,
    yRatio: 0.80,
    waterColor: '#8b5cf6',
    deckColor: '#6d28d9',
    isDistractor: true
  }
];

// Alias para compatibilidad total con cualquier referencia previa
export const FARM_ZONES = AQUARIUM_HABITATS;

export class AquariumCanvasEngine extends GameModule {
  constructor(canvasElement, options = {}, seams = {}) {
    super(seams);

    this.canvas = canvasElement;
    this.ctx = canvasElement.getContext('2d');
    this.options = options || {};

    this.width = canvasElement.width || 960;
    this.height = canvasElement.height || 540;

    // Estado del juego sincronizado con el modelo
    this.gameState = {
      state: 'IDLE',
      orders: [],
      currentStepIndex: 0,
      selectedTool: null,
      alarmActive: false
    };

    // Parámetros de animación
    this.time = 0;
    this.clouds = [];
    this.seabirds = [];
    this.palmLeaves = [];
    this.visitors = [];
    this.particles = [];
    this.floatingTexts = [];
    this.habitatAnim = new Map();

    // Avatar del Acuarista / Cuidador Marino
    this.trainer = {
      x: this.width * 0.5,
      y: this.height * 0.65,
      targetX: this.width * 0.5,
      targetY: this.height * 0.65,
      speed: 260, // px/s
      isWalking: false,
      facing: 1,  // 1: derecha, -1: izquierda
      walkCycle: 0,
      actionCycle: 0,
      currentAction: null, // 'feeding', 'brushing', 'medicating', 'training', 'scanning'
      actionTimer: 0
    };
    this.destination = null;
    this.pendingHabitat = null;
    this.pressedKeys = new Set();
    this.careNeeds = {};

    // Alarma / Megafonía del acuario
    this.alarmFlash = 0;
    this.alarmIntensity = 0;

    this._initPark();
    this._bindTouch();
  }

  _initPark() {
    // 1. Nubes tropicales suaves
    this.clouds = [
      { x: this.width * 0.1, y: 30, speed: 10, scale: 1.1, opacity: 0.85 },
      { x: this.width * 0.45, y: 45, speed: 7, scale: 0.85, opacity: 0.75 },
      { x: this.width * 0.8, y: 20, speed: 12, scale: 1.25, opacity: 0.9 }
    ];

    // 2. Aves marinas (gaviotas y pelícanos) volando sobre la bahía
    this.seabirds = [
      { x: this.width * 0.25, y: 55, speed: 38, wingPhase: 0, scale: 0.9 },
      { x: this.width * 0.70, y: 40, speed: 45, wingPhase: 1.4, scale: 1.1 },
      { x: this.width * 0.85, y: 70, speed: 32, wingPhase: 2.8, scale: 0.75 }
    ];

    // 3. Visitantes animados del parque (Familias y niños)
    this.visitors = [
      {
        x: this.width * 0.22,
        y: this.height * 0.46,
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
        x: this.width * 0.48,
        y: this.height * 0.60,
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
        y: this.height * 0.46,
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

    // 4. Estados de animación de hábitats marinos
    AQUARIUM_HABITATS.forEach((h) => {
      this.habitatAnim.set(h.id, {
        waterPhase: this.random() * Math.PI * 2,
        creaturePhase: this.random() * Math.PI * 2,
        successPop: 0,
        mistakeShake: 0,
        dolphinJump: 0,
        turtlePaddle: 0,
        octopusWave: 0
      });
    });
  }

  _bindTouch() {
    if (!this.canvas) return;

    const handlePointer = (evt) => {
      if (this.isPaused || !this.isRunning) return;
      const rect = this.canvas.getBoundingClientRect();
      const clientX = evt.clientX;
      const clientY = evt.clientY;

      const x = ((clientX - rect.left) / rect.width) * this.width;
      const y = ((clientY - rect.top) / rect.height) * this.height;

      // Detectar toque sobre alguno de los 6 hábitats marinos
      let clickedHabitat = null;
      let minDistance = Math.max(48, Math.min(this.width, this.height) * 0.12);

      AQUARIUM_HABITATS.forEach((hab) => {
        const hx = hab.xRatio * this.width;
        const hy = hab.yRatio * this.height;
        const dist = Math.hypot(x - hx, y - hy);
        const bubbleHit = Math.abs(x - hx) < 62 && y >= hy - Math.max(110, this.height * .17) && y < hy - 35;
        if (dist < minDistance || (bubbleHit && !clickedHabitat)) {
          minDistance = dist;
          clickedHabitat = hab;
        }
      });

      if (clickedHabitat) {
        this.moveToHabitat(clickedHabitat.id);
        this.options.onHabitatSelect?.(clickedHabitat.id);
      } else {
        this.pendingHabitat = null;
        this.moveTo(x, y);
        this.options.onGroundTouch?.();
      }
    };

    this.canvas.addEventListener('pointerdown', handlePointer, { passive: true });
    if (typeof window === 'undefined') return;
    window.addEventListener('keydown', (event) => {
      if (!this.isRunning || this.isPaused || !this.canvas.closest('.app-screen.active')) return;
      const key = event.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright'].includes(key)) {
        event.preventDefault();
        this.pressedKeys.add(key);
        this.pendingHabitat = null;
        this.destination = null;
        this.options.onGroundTouch?.();
      }
    });
    window.addEventListener('keyup', (event) => this.pressedKeys.delete(event.key.toLowerCase()));
    window.addEventListener('blur', () => this.pressedKeys.clear());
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
    this.pendingHabitat = speciesId;
    this.moveTo(habitat.xRatio * this.width, habitat.yRatio * this.height + 46);
  }

  setCareNeeds(needs) { this.careNeeds = needs || {}; }

  start() {
    super.start();
    this.lastFrameTime = this.now();
    this._scheduleFrame();
  }

  pause() {
    super.pause();
  }

  resume() {
    super.resume();
    this.lastFrameTime = this.now();
    this._scheduleFrame();
  }

  stop() {
    super.stop();
  }

  destroy() {
    super.destroy();
    this.particles = [];
    this.floatingTexts = [];
  }

  _scheduleFrame() {
    if (!this.isRunning || this.isPaused || this.isDestroyed) return;
    this.scheduler.requestFrame(() => this._loop());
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
    const oldWidth = this.width;
    const oldHeight = this.height;
    this.width = w || 960;
    this.height = h || 540;
    this.canvas.width = this.width;
    this.canvas.height = this.height;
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
    // Compatible con llamadas externas del coordinador
  }

  setGameState(statePatch = {}) {
    this.gameState = { ...this.gameState, ...statePatch };
    if (statePatch.alarmActive) {
      this.alarmIntensity = 1.0;
    }
  }

  triggerCareEffect(habitatId, isSuccess, points = 15) {
    const habitat = AQUARIUM_HABITATS.find((h) => h.id === habitatId);
    if (!habitat) return;

    const hx = habitat.xRatio * this.width;
    const hy = habitat.yRatio * this.height;
    const anim = this.habitatAnim.get(habitatId);

    if (isSuccess) {
      if (anim) {
        anim.successPop = 1.0;
        if (habitatId === 'dolphin') anim.dolphinJump = 1.0;
        if (habitatId === 'turtle') anim.turtlePaddle = 1.0;
        if (habitatId === 'octopus') anim.octopusWave = 1.0;
      }

      // Acción correspondiente del acuarista
      const tool = this.gameState.selectedTool;
      if (tool === 'feed') this.trainer.currentAction = 'feeding';
      else if (tool === 'brush') this.trainer.currentAction = 'brushing';
      else if (tool === 'medicine') this.trainer.currentAction = 'medicating';
      else if (tool === 'net') this.trainer.currentAction = 'training';
      else this.trainer.currentAction = 'scanning';
      this.trainer.actionTimer = 0.9;

      // Partículas marinas según el hábitat y cuidado
      if (habitatId === 'dolphin' || habitatId === 'turtle') {
        // Salpicaduras de agua y corazones marinos
        for (let i = 0; i < 8; i++) {
          this.particles.push({
            type: 'splash',
            x: hx + (this.random() - 0.5) * 35,
            y: hy + (this.random() - 0.5) * 15,
            vx: (this.random() - 0.5) * 60,
            vy: -40 - this.random() * 50,
            life: 0.8,
            color: '#38bdf8',
            size: 4 + this.random() * 4
          });
        }
        for (let i = 0; i < 4; i++) {
          this.particles.push({
            type: 'heart',
            x: hx + (this.random() - 0.5) * 30,
            y: hy - 15,
            vx: (this.random() - 0.5) * 25,
            vy: -35 - this.random() * 25,
            life: 1.0,
            size: 14 + this.random() * 5
          });
        }
      } else {
        // Burbujas nacaradas y estrellas doradas
        for (let i = 0; i < 10; i++) {
          this.particles.push({
            type: 'bubble',
            x: hx + (this.random() - 0.5) * 40,
            y: hy + (this.random() - 0.5) * 20,
            vx: (this.random() - 0.5) * 30,
            vy: -30 - this.random() * 40,
            life: 0.9,
            color: '#bae6fd',
            size: 5 + this.random() * 5
          });
          this.particles.push({
            type: 'star',
            x: hx + (this.random() - 0.5) * 45,
            y: hy,
            vx: (this.random() - 0.5) * 90,
            vy: -50 - this.random() * 60,
            life: 0.9,
            color: '#facc15',
            size: 5 + this.random() * 4
          });
        }
      }

      // Notación musical si fue entrenamiento
      if (tool === 'net') {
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

      // Texto flotante de puntuación
      this.floatingTexts.push({
        text: points > 0 ? `+${points} ⭐` : '¡Cuidado listo!',
        x: hx,
        y: hy - 25,
        life: 1.0,
        color: '#fbbf24'
      });
    } else {
      if (anim) anim.mistakeShake = 0.5;

      // Gotas y burbujas de aviso formativo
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
        // Pausar y cambiar de destino
        v.targetX = (0.2 + this.random() * 0.6) * this.width;
      }
      if (v.isPhoto) {
        v.photoTimer += dt;
        if (v.photoTimer > 3.5) {
          v.photoTimer = 0;
          // Destello de cámara del visitante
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

    // 4. Movimiento del acuarista por teclado o destino táctil.
    const axisX = Number(this.pressedKeys.has('d') || this.pressedKeys.has('arrowright')) - Number(this.pressedKeys.has('a') || this.pressedKeys.has('arrowleft'));
    const axisY = Number(this.pressedKeys.has('s') || this.pressedKeys.has('arrowdown')) - Number(this.pressedKeys.has('w') || this.pressedKeys.has('arrowup'));
    if (axisX || axisY) {
      const length = Math.hypot(axisX, axisY);
      this.trainer.x = Math.max(24, Math.min(this.width - 24, this.trainer.x + axisX / length * this.trainer.speed * dt));
      this.trainer.y = Math.max(this.height * 0.28, Math.min(this.height * 0.9, this.trainer.y + axisY / length * this.trainer.speed * dt));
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
      this.trainer.actionCycle += dt * 8;
      if (this.trainer.actionTimer <= 0) {
        this.trainer.currentAction = null;
      }
    }

    // 5. Animación de hábitats marinos
    this.habitatAnim.forEach((anim) => {
      anim.waterPhase += dt * 2.5;
      anim.creaturePhase += dt * 2.0;
      if (anim.successPop > 0) anim.successPop = Math.max(0, anim.successPop - dt * 2.5);
      if (anim.mistakeShake > 0) anim.mistakeShake = Math.max(0, anim.mistakeShake - dt * 2.5);
      if (anim.dolphinJump > 0) anim.dolphinJump = Math.max(0, anim.dolphinJump - dt * 1.5);
      if (anim.turtlePaddle > 0) anim.turtlePaddle = Math.max(0, anim.turtlePaddle - dt * 2.0);
      if (anim.octopusWave > 0) anim.octopusWave = Math.max(0, anim.octopusWave - dt * 2.0);
    });

    // 6. Partículas
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += (p.vx || 0) * dt;
      p.y += (p.vy || 0) * dt;
      p.life -= dt * 1.3;
      if (p.type === 'star' || p.type === 'splash') p.vy += 120 * dt; // Gravedad
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    // 7. Textos flotantes
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const t = this.floatingTexts[i];
      t.y -= 35 * dt;
      t.life -= dt * 1.1;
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
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    // 1. Cielo y Océano de la Bahía (Isla de la Plata)
    this._renderAquariumArchitecture(ctx);

    // 2. Pabellón de Bienvenida, Faro y Navío
    // La arquitectura interior se pinta como una sola escena continua.

    // 3. Suelo del Parque: Césped, Paseos Adoquinados y Palmeras

    // 4. Visitantes y Turistas paseando
    this._renderVisitors(ctx);

    // 5. Los 6 Hábitats de Especies Marinas
    this._renderHabitats(ctx);

    // 6. Avatar del Acuarista / Cuidador Marino
    this._renderAcuarista(ctx);

    this._renderWaypointAndNeeds(ctx);

    // 7. Partículas y textos flotantes
    this._renderParticles(ctx);

    // 8. Resplandor de Megafonía / Alarma de Updating
    if (this.alarmIntensity > 0) {
      this._renderAlarmAlert(ctx);
    }
  }

  _renderSkyAndOcean(ctx) {
    const horizonY = this.height * 0.28;

    // Cielo azul tropical
    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
    skyGrad.addColorStop(0, '#0284c7');
    skyGrad.addColorStop(0.65, '#38bdf8');
    skyGrad.addColorStop(1, '#bae6fd');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, this.width, horizonY);

    // Sol radiante en la esquina
    const sunX = this.width * 0.88;
    const sunY = 50;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 65);
    sunGlow.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
    sunGlow.addColorStop(0.4, 'rgba(250, 204, 21, 0.45)');
    sunGlow.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 65, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 20, 0, Math.PI * 2);
    ctx.fill();

    // Nubes
    this.clouds.forEach((c) => {
      ctx.fillStyle = `rgba(255, 255, 255, ${c.opacity})`;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 20 * c.scale, 0, Math.PI * 2);
      ctx.arc(c.x + 18 * c.scale, c.y - 8 * c.scale, 25 * c.scale, 0, Math.PI * 2);
      ctx.arc(c.x + 42 * c.scale, c.y, 22 * c.scale, 0, Math.PI * 2);
      ctx.arc(c.x + 22 * c.scale, c.y + 8 * c.scale, 18 * c.scale, 0, Math.PI * 2);
      ctx.fill();
    });

    // Franja del Mar de la Bahía en el horizonte
    const oceanGrad = ctx.createLinearGradient(0, horizonY - 18, 0, horizonY + 22);
    oceanGrad.addColorStop(0, '#0369a1');
    oceanGrad.addColorStop(0.5, '#0284c7');
    oceanGrad.addColorStop(1, '#0ea5e9');
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, horizonY - 18, this.width, 40);

    // Olas y brillo en el mar
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) {
      const waveY = horizonY - 10 + i * 5;
      const waveOffset = Math.sin(this.time * 2 + i) * 12;
      ctx.beginPath();
      ctx.moveTo(0, waveY);
      for (let x = 0; x < this.width; x += 60) {
        ctx.quadraticCurveTo(x + 30 + waveOffset, waveY - 2.5, x + 60, waveY);
      }
      ctx.stroke();
    }

    // Aves marinas volando
    this.seabirds.forEach((b) => {
      const wing = Math.sin(b.wingPhase) * 6 * b.scale;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2 * b.scale;
      ctx.beginPath();
      ctx.moveTo(b.x - 10 * b.scale, b.y + wing);
      ctx.quadraticCurveTo(b.x - 4 * b.scale, b.y - 2 * b.scale, b.x, b.y);
      ctx.quadraticCurveTo(b.x + 4 * b.scale, b.y - 2 * b.scale, b.x + 10 * b.scale, b.y + wing);
      ctx.stroke();
    });
  }

  _renderParkBuildings(ctx) {
    const horizonY = this.height * 0.28;

    // 1. Faro Marítimo de la Isla (Esquina derecha)
    const fx = this.width * 0.91;
    const fy = horizonY - 25;
    // Risco rocoso del faro
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.ellipse(fx, fy + 45, 32, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Torre cónica blanca y roja
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(fx - 10, fy + 40);
    ctx.lineTo(fx - 6, fy);
    ctx.lineTo(fx + 6, fy);
    ctx.lineTo(fx + 10, fy + 40);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Franja roja del faro
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(fx - 8.5, fy + 14, 17, 12);

    // Linterna y cúpula del faro
    ctx.fillStyle = '#fde047';
    ctx.fillRect(fx - 5, fy - 6, 10, 6);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(fx, fy - 6, 6, Math.PI, 0);
    ctx.fill();

    // Haz de luz giratorio suave
    const lightAngle = this.time * 1.2;
    ctx.fillStyle = 'rgba(254, 240, 138, 0.22)';
    ctx.beginPath();
    ctx.moveTo(fx, fy - 3);
    ctx.lineTo(fx + Math.cos(lightAngle) * 90 - 15, fy + Math.sin(lightAngle) * 30 - 15);
    ctx.lineTo(fx + Math.cos(lightAngle) * 90 + 15, fy + Math.sin(lightAngle) * 30 + 15);
    ctx.closePath();
    ctx.fill();

    // 2. Barco de la Expedición Marina (fondeado en la bahía a la izquierda)
    const bx = this.width * 0.12;
    const by = horizonY - 6;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(bx - 26, by);
    ctx.lineTo(bx - 20, by + 12);
    ctx.lineTo(bx + 20, by + 12);
    ctx.lineTo(bx + 30, by);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(bx - 12, by - 10, 22, 10);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(bx - 2, by - 16, 4, 6); // Chimenea

    // 3. Pabellón de Entrada del Acuario (Centro-Izquierda)
    const ax = this.width * 0.35;
    const ay = horizonY + 8;
    // Cúpula de cristal celeste
    ctx.fillStyle = 'rgba(186, 230, 253, 0.85)';
    ctx.beginPath();
    ctx.arc(ax, ay, 24, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Fachada y columnas modernas
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ax - 28, ay, 56, 18);
    ctx.strokeStyle = '#0284c7';
    ctx.strokeRect(ax - 28, ay, 56, 18);

    // Letrero del acuario
    ctx.fillStyle = '#0369a1';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🐬 ACUARIO MARINO', ax, ay + 12);

    // Megáfono de avisos sobre el pabellón
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(ax + 20, ay - 14);
    ctx.lineTo(ax + 32, ay - 20);
    ctx.lineTo(ax + 32, ay - 8);
    ctx.closePath();
    ctx.fill();
  }

  _renderGroundAndPaths(ctx) {
    const groundY = this.height * 0.32;

    // Césped principal estilo parque turístico
    const grassGrad = ctx.createLinearGradient(0, groundY, 0, this.height);
    grassGrad.addColorStop(0, '#86efac');
    grassGrad.addColorStop(0.35, '#4ade80');
    grassGrad.addColorStop(1, '#22c55e');
    ctx.fillStyle = grassGrad;
    ctx.fillRect(0, groundY, this.width, this.height - groundY);

    // Cuadrícula isométrica sutil estilo FarmVille / Parque
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1;
    const step = 45;
    for (let x = -this.height; x < this.width + this.height; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, groundY);
      ctx.lineTo(x + (this.height - groundY), this.height);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x, this.height);
      ctx.lineTo(x + (this.height - groundY), groundY);
      ctx.stroke();
    }

    // Paseos peatonales adoquinados de losas coralinas (estilo parque temático)
    ctx.strokeStyle = '#fed7aa';
    ctx.lineWidth = 26;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(this.width * 0.12, this.height * 0.46);
    ctx.quadraticCurveTo(this.width * 0.38, this.height * 0.58, this.width * 0.50, this.height * 0.62);
    ctx.quadraticCurveTo(this.width * 0.68, this.height * 0.66, this.width * 0.88, this.height * 0.54);
    ctx.stroke();

    // Textura de adoquines pulidos centrales
    ctx.strokeStyle = '#ffedd5';
    ctx.lineWidth = 18;
    ctx.stroke();

    // Palmeras decorativas en los bordes del parque
    this._renderPalmTree(ctx, this.width * 0.05, this.height * 0.55);
    this._renderPalmTree(ctx, this.width * 0.94, this.height * 0.60);

    // Farolas náuticas de parque
    this._renderNauticalLamp(ctx, this.width * 0.32, this.height * 0.44);
    this._renderNauticalLamp(ctx, this.width * 0.68, this.height * 0.44);
  }

  _renderPalmTree(ctx, px, py) {
    ctx.save();
    // Tronco curvado de palmera
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px, py + 20);
    ctx.quadraticCurveTo(px + 8, py - 15, px + 5, py - 45);
    ctx.stroke();

    // Hojas de palmera verde esmeralda
    const topX = px + 5;
    const topY = py - 45;
    ctx.fillStyle = '#15803d';
    for (let i = 0; i < 5; i++) {
      const angle = (i * Math.PI / 2.5) - Math.PI / 1.25 + Math.sin(this.time * 1.5 + i) * 0.08;
      ctx.beginPath();
      ctx.ellipse(topX + Math.cos(angle) * 16, topY + Math.sin(angle) * 12, 18, 6, angle, 0, Math.PI * 2);
      ctx.fill();
    }
    // Cocos
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.arc(topX - 3, topY + 2, 3, 0, Math.PI * 2);
    ctx.arc(topX + 3, topY + 2, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _renderNauticalLamp(ctx, lx, ly) {
    ctx.save();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(lx, ly - 32);
    ctx.stroke();

    // Farol
    ctx.fillStyle = 'rgba(254, 240, 138, 0.9)';
    ctx.beginPath();
    ctx.arc(lx, ly - 32, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  _renderVisitors(ctx) {
    this.visitors.forEach((v) => {
      ctx.save();
      const bob = Math.sin(v.bobPhase) * 2;
      ctx.translate(v.x, v.y + bob);

      // Sombra
      ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
      ctx.beginPath();
      ctx.ellipse(0, 14, 10, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Piernas
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-3, 6);
      ctx.lineTo(-3, 14);
      ctx.moveTo(3, 6);
      ctx.lineTo(3, 14);
      ctx.stroke();

      // Camiseta / Cuerpo
      ctx.fillStyle = v.color;
      ctx.beginPath();
      ctx.roundRect(-7, -4, 14, 12, 3);
      ctx.fill();

      // Cabeza
      ctx.fillStyle = '#fed7aa';
      ctx.beginPath();
      ctx.arc(0, -9, 6.5, 0, Math.PI * 2);
      ctx.fill();

      // Gorrita
      ctx.fillStyle = v.capColor;
      ctx.beginPath();
      ctx.arc(0, -12, 6.5, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(-2, -13, 8, 2.5); // Visera

      // Objeto en mano (Cámara 📸, Helado 🍦, Globo 🎈)
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(v.item, 10, -4);

      ctx.restore();
    });
  }

  _renderHabitats(ctx) {
    AQUARIUM_HABITATS.forEach((hab) => {
      const hx = hab.xRatio * this.width;
      const hy = hab.yRatio * this.height;
      const anim = this.habitatAnim.get(hab.id) || {
        waterPhase: 0,
        creaturePhase: 0,
        successPop: 0,
        mistakeShake: 0
      };

      ctx.save();
      ctx.translate(hx + (Math.sin(this.time * 30) * anim.mistakeShake * 8), hy);

      // Efecto pop de acierto
      const scale = 1.0 + anim.successPop * 0.22;
      ctx.scale(scale, scale);

      // Sombra proyectada del hábitat en el suelo
      ctx.fillStyle = 'rgba(0, 0, 0, 0.20)';
      ctx.beginPath();
      ctx.ellipse(0, 26, 52, 19, 0, 0, Math.PI * 2);
      ctx.fill();

      this._renderGlassTank(ctx, hab, anim);

      // Cartel náutico del hábitat con su emoji y nombre
      this._renderMarineSign(ctx, hab.shortName, hab.emoji, hab.isDistractor);

      ctx.restore();
    });
  }

  _renderTurtleLagoon(ctx, anim) {
    // 1. Laguna costera con borde de piedra de arrecife
    ctx.fillStyle = '#0369a1';
    ctx.beginPath();
    ctx.ellipse(0, 0, 48, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Agua turquesa cristalina
    const waterGrad = ctx.createRadialGradient(0, 0, 8, 0, 0, 45);
    waterGrad.addColorStop(0, '#67e8f9');
    waterGrad.addColorStop(0.7, '#06b6d4');
    waterGrad.addColorStop(1, '#0891b2');
    ctx.fillStyle = waterGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 45, 25, 0, 0, Math.PI * 2);
    ctx.fill();

    // Playa de arena en la orilla derecha
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.ellipse(26, 4, 14, 12, 0.3, 0, Math.PI * 2);
    ctx.fill();

    // Tortuga verde marina nadando
    const paddle = Math.sin(anim.waterPhase * 2) * 5;
    const tx = -6 + Math.cos(anim.creaturePhase) * 8;
    const ty = -2 + Math.sin(anim.creaturePhase) * 5;

    // Aletas
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.ellipse(tx - 12, ty - 6 + paddle, 9, 3.5, 0.4, 0, Math.PI * 2);
    ctx.ellipse(tx + 12, ty - 6 - paddle, 9, 3.5, -0.4, 0, Math.PI * 2);
    ctx.ellipse(tx - 8, ty + 10, 6, 2.5, 0.3, 0, Math.PI * 2);
    ctx.ellipse(tx + 8, ty + 10, 6, 2.5, -0.3, 0, Math.PI * 2);
    ctx.fill();

    // Caparazón verde oliva con diseño
    ctx.fillStyle = '#166534';
    ctx.beginPath();
    ctx.ellipse(tx, ty, 14, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#86efac';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Cabeza
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.ellipse(tx, ty - 18, 5, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  _renderDolphinBay(ctx, anim) {
    // 1. Estanque profundo de acrobacias con barandilla de cristal
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.ellipse(0, 0, 50, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Agua azul profunda con reflejos de olas
    const deepGrad = ctx.createRadialGradient(0, 0, 10, 0, 0, 48);
    deepGrad.addColorStop(0, '#38bdf8');
    deepGrad.addColorStop(0.65, '#0284c7');
    deepGrad.addColorStop(1, '#0369a1');
    ctx.fillStyle = deepGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 47, 27, 0, 0, Math.PI * 2);
    ctx.fill();

    // Boyas flotantes náuticas
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(-32, -8, 4.5, 0, Math.PI * 2);
    ctx.arc(32, -8, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Delfín saltarín en arco
    const jump = anim.dolphinJump * 25 + Math.sin(anim.creaturePhase) * 6;
    const dy = -6 - jump;
    const dx = Math.sin(anim.creaturePhase) * 8;

    // Cuerpo aerodinámico del delfín
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.ellipse(dx, dy, 22, 10, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(dx, dy + 3, 16, 5, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Aleta dorsal y cola
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.moveTo(dx - 2, dy - 8);
    ctx.lineTo(dx + 5, dy - 18);
    ctx.lineTo(dx + 8, dy - 8);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(dx - 18, dy);
    ctx.lineTo(dx - 28, dy - 6);
    ctx.lineTo(dx - 28, dy + 6);
    ctx.closePath();
    ctx.fill();

    // Salpicaduras de agua en la base
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.beginPath();
    ctx.arc(dx + 12, 12, 6, 0, Math.PI * 2);
    ctx.arc(dx - 12, 12, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  _renderClownfishReef(ctx, anim) {
    // 1. Tanque de arrecife coralino con cristal transparente
    ctx.fillStyle = '#0891b2';
    ctx.beginPath();
    ctx.roundRect(-44, -22, 88, 44, 12);
    ctx.fill();
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Agua de arrecife
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.roundRect(-41, -19, 82, 38, 9);
    ctx.fill();

    // Anémonas de coral que se mecen suavemente
    const sway = Math.sin(anim.waterPhase) * 4;
    ctx.fillStyle = '#f472b6';
    for (let c = -24; c <= 24; c += 16) {
      ctx.beginPath();
      ctx.ellipse(c + sway * 0.5, 8, 7, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pez payaso con franjas naranjas y blancas
    const fx = -6 + Math.cos(anim.creaturePhase * 1.5) * 14;
    const fy = -4 + Math.sin(anim.creaturePhase) * 6;

    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.ellipse(fx, fy, 13, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Franjas blancas clásicas
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(fx - 4, fy - 7, 3.5, 14);
    ctx.fillRect(fx + 3, fy - 6, 3, 12);

    // Cola y aletas
    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.moveTo(fx - 12, fy);
    ctx.lineTo(fx - 19, fy - 5);
    ctx.lineTo(fx - 19, fy + 5);
    ctx.closePath();
    ctx.fill();
  }

  _renderOctopusGrotto(ctx, anim) {
    // 1. Gruta de roca coralina sombreada
    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath();
    ctx.ellipse(0, 0, 46, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a855f7';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Cueva interior oscura
    ctx.fillStyle = '#312e81';
    ctx.beginPath();
    ctx.ellipse(0, 0, 42, 24, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pulpo violeta inteligente asomando
    const wave = Math.sin(anim.waterPhase) * 5;
    const ox = 0;
    const oy = -2;

    // Tentáculos ondulantes
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let i = -3; i <= 3; i++) {
      const tx = i * 8;
      ctx.beginPath();
      ctx.moveTo(ox + tx * 0.5, oy + 4);
      ctx.quadraticCurveTo(ox + tx, oy + 14 + wave, ox + tx * 1.2, oy + 20);
      ctx.stroke();
    }

    // Cabeza bulbosa del pulpo
    ctx.fillStyle = '#a855f7';
    ctx.beginPath();
    ctx.ellipse(ox, oy - 6, 15, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Grandes ojos curiosos
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ox - 6, oy - 6, 4.5, 0, Math.PI * 2);
    ctx.arc(ox + 6, oy - 6, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(ox - 5, oy - 6, 2.5, 0, Math.PI * 2);
    ctx.arc(ox + 5, oy - 6, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  _renderCrabRocks(ctx, anim) {
    // Poza de marea rocosa (Distractor lúdico)
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.ellipse(0, 0, 40, 24, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rocas marinas
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(-18, -6, 12, 0, Math.PI * 2);
    ctx.arc(16, -4, 14, 0, Math.PI * 2);
    ctx.fill();

    // Cangrejo rojo ermitaño
    const cx = Math.sin(anim.creaturePhase * 2) * 8;
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.ellipse(cx, 4, 10, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    // Pinzas
    ctx.beginPath();
    ctx.arc(cx - 12, 0, 4, 0, Math.PI * 2);
    ctx.arc(cx + 12, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  _renderJellyfishTower(ctx, anim) {
    // Cilindro acrílico de medusas bioluminiscentes (Distractor)
    ctx.fillStyle = 'rgba(76, 29, 149, 0.45)';
    ctx.beginPath();
    ctx.roundRect(-24, -30, 48, 60, 16);
    ctx.fill();
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Medusa pulsante flotando
    const pulse = Math.sin(anim.waterPhase * 2) * 3;
    const jy = -4 + Math.sin(anim.creaturePhase) * 10;

    ctx.fillStyle = 'rgba(232, 121, 249, 0.85)';
    ctx.beginPath();
    ctx.arc(0, jy, 12 + pulse, Math.PI, 0);
    ctx.fill();

    // Tentáculos finos
    ctx.strokeStyle = 'rgba(216, 180, 254, 0.75)';
    ctx.lineWidth = 1.5;
    for (let i = -6; i <= 6; i += 4) {
      ctx.beginPath();
      ctx.moveTo(i, jy);
      ctx.lineTo(i + Math.sin(this.time * 3 + i) * 3, jy + 16);
      ctx.stroke();
    }
  }

  _renderMarineSign(ctx, name, emoji, isDistractor) {
    // Placa de señalética iluminada bajo el cristal.
    const sx = 0;
    const sy = Math.max(54, Math.min(80, this.height * .14)) / 2 + 17;

    ctx.fillStyle = '#103c50';
    ctx.beginPath();
    ctx.roundRect(sx - 53, sy - 10, 106, 20, 5);
    ctx.fill();
    ctx.strokeStyle = isDistractor ? '#a5b7cd' : '#75ddea';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#e6fbff';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${emoji} ${name}`, sx, sy);
  }

  _renderAquariumArchitecture(ctx) {
    const { width: w, height: h } = this;
    const wall = ctx.createLinearGradient(0, 0, 0, h);
    wall.addColorStop(0, '#031827');
    wall.addColorStop(0.48, '#075275');
    wall.addColorStop(1, '#12314a');
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, w, h);

    // Ventanal oceánico monumental con profundidad, peces y luz cáustica.
    const ocean = ctx.createLinearGradient(0, h * .1, 0, h * .5);
    ocean.addColorStop(0, '#026d93');
    ocean.addColorStop(.6, '#064963');
    ocean.addColorStop(1, '#063048');
    ctx.fillStyle = ocean;
    ctx.fillRect(w * .04, h * .1, w * .92, h * .38);
    for (let i = 0; i < 7; i++) {
      const beamX = (i + .4) * w / 7 + Math.sin(this.time * .5 + i) * 16;
      ctx.fillStyle = 'rgba(168, 244, 252, .055)';
      ctx.beginPath();
      ctx.moveTo(beamX, h * .1);
      ctx.lineTo(beamX + 38, h * .1);
      ctx.lineTo(beamX + 105, h * .47);
      ctx.lineTo(beamX + 55, h * .47);
      ctx.fill();
    }
    for (let i = 0; i < 28; i++) {
      const fishX = ((i * 139 + this.time * (7 + i % 4)) % (w * .9)) + w * .05;
      const fishY = h * (.15 + (i * 17 % 27) / 100);
      ctx.fillStyle = i % 5 ? 'rgba(171, 224, 235, .32)' : 'rgba(255, 205, 111, .55)';
      ctx.beginPath();
      ctx.ellipse(fishX, fishY, 3 + i % 3, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(fishX - 3, fishY);
      ctx.lineTo(fishX - 8, fishY - 3);
      ctx.lineTo(fishX - 8, fishY + 3);
      ctx.fill();
    }

    // Arco de túnel submarino, montantes estructurales y pasarela de losas.
    ctx.strokeStyle = '#b2d8dd';
    ctx.lineWidth = Math.max(7, w * .009);
    ctx.beginPath();
    ctx.moveTo(w * .31, h * .49);
    ctx.quadraticCurveTo(w * .5, -h * .02, w * .69, h * .49);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(227, 250, 251, .35)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 5; i++) {
      const x = w * (.31 + i * .076);
      ctx.beginPath();
      ctx.moveTo(x, h * .47);
      ctx.lineTo(x + (x < w * .5 ? 34 : -34), h * .12);
      ctx.stroke();
    }
    const floor = ctx.createLinearGradient(0, h * .46, 0, h);
    floor.addColorStop(0, '#778d96');
    floor.addColorStop(.25, '#b1c6c6');
    floor.addColorStop(1, '#506a75');
    ctx.fillStyle = floor;
    ctx.fillRect(0, h * .47, w, h * .53);
    ctx.strokeStyle = 'rgba(229, 246, 242, .28)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 10; i++) {
      const y = h * (.5 + i * i * .0057);
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    for (let i = -7; i <= 7; i++) {
      ctx.beginPath(); ctx.moveTo(w * .5, h * .47); ctx.lineTo(w * (.5 + i * .12), h); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(35, 83, 96, .5)';
    ctx.beginPath();
    ctx.moveTo(w * .47, h * .5); ctx.lineTo(w * .53, h * .5);
    ctx.lineTo(w * .63, h); ctx.lineTo(w * .37, h); ctx.fill();
    ctx.strokeStyle = 'rgba(185, 249, 249, .5)';
    ctx.lineWidth = 2;
    for (const side of [.08, .92]) {
      const x = w * side;
      ctx.strokeRect(x - 4, h * .13, 8, h * .35);
      ctx.fillStyle = 'rgba(34, 220, 224, .3)';
      ctx.fillRect(x - 9, h * .13, 18, h * .35);
    }
    // Barandillas de vidrio templado junto al paseo central.
    for (const [start, end] of [[.03, .38], [.62, .97]]) {
      ctx.fillStyle = 'rgba(184, 240, 243, .16)';
      ctx.fillRect(w * start, h * .53, w * (end - start), h * .09);
      ctx.strokeStyle = 'rgba(224, 252, 251, .72)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(w * start, h * .53); ctx.lineTo(w * end, h * .53); ctx.stroke();
      for (let x = start; x <= end; x += .08) {
        ctx.fillStyle = '#afcdd2';
        ctx.fillRect(w * x, h * .52, 3, h * .11);
      }
    }
    ctx.fillStyle = '#e8f7f7';
    ctx.font = `700 ${Math.max(11, Math.min(20, w * .018))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('OCEANARIO  •  GALERÍA DE HÁBITATS', w * .5, h * .115);
  }

  _renderGlassTank(ctx, hab, anim) {
    const tankWidth = Math.max(76, Math.min(118, this.width * .105));
    const tankHeight = Math.max(54, Math.min(80, this.height * .14));
    const x = -tankWidth / 2;
    const y = -tankHeight / 2;
    const water = ctx.createLinearGradient(0, y, 0, -y);
    water.addColorStop(0, hab.id === 'jellyfish' ? '#25356f' : '#087898');
    water.addColorStop(1, hab.id === 'jellyfish' ? '#10264e' : '#043a58');
    ctx.fillStyle = water;
    ctx.beginPath(); ctx.roundRect(x, y, tankWidth, tankHeight, 13); ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.roundRect(x + 4, y + 4, tankWidth - 8, tankHeight - 8, 10); ctx.clip();
    for (let i = 0; i < 4; i++) {
      const caustic = Math.sin(this.time * 1.7 + i * 2 + anim.waterPhase) * 4;
      ctx.strokeStyle = `rgba(167, 243, 252, ${.12 + i * .025})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(-tankWidth * .27 + i * tankWidth * .18 + caustic, 6 + i * 5, 17, 4, -.2, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 6; i++) {
      const cx = x + 12 + i * (tankWidth - 22) / 6;
      ctx.fillStyle = ['#f97373', '#fbbf66', '#9b75e4', '#43c6a6'][i % 4];
      ctx.beginPath(); ctx.arc(cx, -y - 8, 4 + i % 3, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx, -y - 8); ctx.lineTo(cx + Math.sin(this.time + i) * 3, -y - 19); ctx.stroke();
    }
    ctx.font = `${Math.max(28, tankHeight * .53)}px sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(hab.emoji, Math.sin(this.time * 1.2 + anim.creaturePhase) * 5, -3 + Math.sin(this.time * 1.5) * 3);
    ctx.restore();
    ctx.strokeStyle = 'rgba(205, 248, 253, .94)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(x, y, tankWidth, tankHeight, 13); ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, .5)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + 13, y + 7); ctx.lineTo(x + tankWidth * .4, y + 7); ctx.stroke();
    ctx.fillStyle = '#163c4e';
    ctx.fillRect(x - 8, -y + 3, tankWidth + 16, 8);
    ctx.fillStyle = '#91bec6';
    ctx.fillRect(x - 8, -y + 3, tankWidth + 16, 2);
  }

  _renderWaypointAndNeeds(ctx) {
    if (this.destination) {
      const { x, y } = this.destination;
      ctx.strokeStyle = 'rgba(255, 246, 170, .88)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(x, y + 20, 13 + Math.sin(this.time * 7) * 2, 5, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#fff4a4';
      ctx.beginPath(); ctx.arc(x, y + 20, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    const labels = { feedingTimer: '🐟 Alimentar', cleaningTimer: '🧽 Limpiar', healthTimer: '🩺 Chequeo', maintenanceTimer: '🔧 Filtros' };
    AQUARIUM_HABITATS.forEach((hab) => {
      const care = this.careNeeds[hab.id];
      if (!care) return;
      const due = Object.keys(labels).find((key) => care[key] <= 0);
      const current = this.gameState.state === 'EXECUTING_ORDERS' && this.gameState.orders[this.gameState.currentStepIndex]?.species === hab.id;
      if (!due && !current) return;
      const label = current ? '✨ Atender' : labels[due];
      const x = hab.xRatio * this.width;
      const y = hab.yRatio * this.height - Math.max(58, this.height * .11) + Math.sin(this.time * 4 + x) * 3;
      ctx.font = '700 12px sans-serif';
      const bubbleWidth = ctx.measureText(label).width + 22;
      ctx.fillStyle = current ? '#fff5bc' : '#e9fbff';
      ctx.strokeStyle = current ? '#ecb746' : '#5bbacb';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(x - bubbleWidth / 2, y - 24, bubbleWidth, 27, 12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#12394b'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, x, y - 11);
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

    // Animación de caminata
    const legSwing = Math.sin(f.walkCycle) * 7;

    // Botas náuticas impermeables
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-6 + legSwing, 14, 5, 8);
    ctx.fillRect(1 - legSwing, 14, 5, 8);

    // Bermudas de cuidador marino
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(-7, 4, 14, 11);

    // Chaleco de biólogo marino (Cian brillante con cuello blanco)
    ctx.fillStyle = '#06b6d4';
    ctx.beginPath();
    ctx.roundRect(-9, -12, 18, 16, 4);
    ctx.fill();

    // Insignia oficial del parque en el pecho
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(-4, -6, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Cabeza del niño/niña acuarista
    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    ctx.arc(0, -18, 8, 0, Math.PI * 2);
    ctx.fill();

    // Cara sonriente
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

    // Gorra marinera de biólogo (blanca con visera azul)
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -22, 8.5, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#0369a1';
    ctx.fillRect(1, -23, 10, 3); // Visera

    // Brazo y herramienta activa: oscila durante el cuidado al llegar.
    const tool = this.gameState.selectedTool;
    const handY = -10 + (f.currentAction ? Math.sin(f.actionCycle) * 6 : 0);
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.ellipse(8, -6, 4, 8, 0.3, 0, Math.PI * 2);
    ctx.fill();

    // Renderizar herramienta sostenida por el acuarista
    if (tool === 'feed') {
      ctx.font = '14px sans-serif';
      ctx.fillText('🐟', 12, handY);
    } else if (tool === 'brush') {
      ctx.font = '14px sans-serif';
      ctx.fillText('🧽', 12, handY);
    } else if (tool === 'medicine') {
      ctx.font = '14px sans-serif';
      ctx.fillText('🩺', 12, handY);
    } else if (tool === 'net') {
      ctx.font = '14px sans-serif';
      ctx.fillText('🎯', 12, handY);
    } else if (tool === 'scan') {
      ctx.font = '14px sans-serif';
      ctx.fillText('📋', 12, handY);
    } else if (tool === 'filter') {
      ctx.font = '14px sans-serif';
      ctx.fillText('🔧', 12, handY);
    }

    ctx.restore();
  }

  _renderParticles(ctx) {
    // 1. Partículas
    this.particles.forEach((p) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));

      if (p.type === 'star') {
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
        ctx.lineWidth = 1.5;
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

    // 2. Textos flotantes (+15 ⭐)
    this.floatingTexts.forEach((t) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, t.life));
      ctx.fillStyle = t.color || '#fbbf24';
      ctx.font = 'bold 18px sans-serif';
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
    // Destello ámbar/rojo de megafonía
    ctx.fillStyle = `rgba(239, 68, 68, ${this.alarmIntensity * 0.18 * this.alarmFlash})`;
    ctx.fillRect(0, 0, this.width, this.height);

    // Banner flotante de megafonía en la parte superior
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
    ctx.fillText('📢 AVISO POR MEGAFONÍA: ¡Nuevo grupo de visitantes!', this.width / 2, by + 17);
    ctx.restore();
  }
}
