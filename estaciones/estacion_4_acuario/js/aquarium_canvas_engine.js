/**
 * Neuroaventura: AquariumCanvasEngine (Estación 4 - Acuario Marino)
 * Motor 2.5D de alta fidelidad en Canvas con Exploración Submarina Omnidireccional en 360°,
 * Avatar del Niño Buzo Biólogo Marino con nado fluido y articulación completa,
 * 6 Hábitats Temáticos Vivos (Tortugas, Arrecife, Delfines, Pulpo, Cangrejos, Medusas),
 * Sonar Acústico Holográfico (estilo Bad 2 Bad / Subnautica), Bitácora Marina Diegética,
 * Caústicas solares, cardúmenes de peces, boyancia de burbujas, radio del Capitán Pelícano
 * y sistema didáctico de continuación de juego para niños con TDAH.
 */

import {
  GameModule,
  SystemClock,
  SystemRNG,
  SystemScheduler
} from './game_module.js';

// Coordenadas de recorte de sprites en assets/aquarium-sanctuary-fauna-v1.png (1223 x 1286)
const FAUNA_SPRITE_RECTS = Object.freeze({
  turtle:    { sx: 15,  sy: 15,  sw: 585, sh: 405 },
  clownfish: { sx: 615, sy: 25,  sw: 590, sh: 395 },
  dolphin:   { sx: 15,  sy: 435, sw: 585, sh: 405 },
  octopus:   { sx: 615, sy: 435, sw: 590, sh: 405 },
  crab:      { sx: 15,  sy: 865, sw: 585, sh: 405 },
  jellyfish: { sx: 615, sy: 865, sw: 590, sh: 405 }
});

// Configuración de los 6 Hábitats del Mapa 2.5D del Santuario
const AQUARIUM_ZONES = [
  { id: 'turtle',    title: 'Laguna de Tortugas',    emoji: '🐢', xRatio: 0.16, yRatio: 0.30, color: '#10b981', floorTone: '#059669', depthZ: 0.85 },
  { id: 'clownfish', title: 'Arrecife de Coral',     emoji: '🐠', xRatio: 0.36, yRatio: 0.44, color: '#06b6d4', floorTone: '#0d9488', depthZ: 1.00 },
  { id: 'dolphin',   title: 'Bahía de Delfines',     emoji: '🐬', xRatio: 0.62, yRatio: 0.26, color: '#38bdf8', floorTone: '#0284c7', depthZ: 0.82 },
  { id: 'octopus',   title: 'Grieta del Pulpo',      emoji: '🐙', xRatio: 0.84, yRatio: 0.44, color: '#8b5cf6', floorTone: '#6d28d9', depthZ: 1.05 },
  { id: 'crab',      title: 'Playa de Cangrejos',    emoji: '🦀', xRatio: 0.24, yRatio: 0.76, color: '#f59e0b', floorTone: '#d97706', depthZ: 1.20 },
  { id: 'jellyfish', title: 'Fosa de Medusas',       emoji: '🪼', xRatio: 0.70, yRatio: 0.78, color: '#ec4899', floorTone: '#be185d', depthZ: 1.22 }
];

export class AquariumCanvasEngine extends GameModule {
  constructor(canvasElement, options = {}, seams = {}) {
    super(seams);

    this.canvas = canvasElement;
    this.ctx = canvasElement.getContext('2d');
    this.options = options;

    this.width = canvasElement.width || 960;
    this.height = canvasElement.height || 540;

    // Estado del juego
    this.state = 'PREVIEW'; // 'PREVIEW', 'PREVIEW_ORDERS', 'EXECUTING_ORDERS', 'FEEDBACK', 'ALARM_UPDATE', 'VICTORY'
    this.orders = [];
    this.currentStepIndex = 0;
    this.selectedTool = null;
    this.alarmActive = false;
    this.alarmFlashPhase = 0;
    this.welfareScore = 100;
    this.showContinueButton = false;

    // Avatar del Niño Buzo (Explorador Marino Omnidireccional 2.5D)
    this.player = {
      x: this.width * 0.48,
      y: this.height * 0.52,
      vx: 0,
      vy: 0,
      speed: 215, // px/s
      facing: 1, // 1: derecha, -1: izquierda
      isMoving: false,
      swimPhase: 0,
      idlePhase: 0,
      rollAngle: 0,
      depthScale: 1.0,
      bubbleTimer: 0,
      targetPoint: null,
      targetHabitat: null
    };

    // Cámara 2.5D con interpolación suave (lerp)
    this.camera = {
      x: this.width * 0.5,
      y: this.height * 0.5,
      targetX: this.width * 0.5,
      targetY: this.height * 0.5,
      lerpSpeed: 0.08
    };

    // Entradas táctiles y de teclado
    this.input = {
      keys: { up: false, down: false, left: false, right: false },
      pointerDown: false,
      pointerX: 0,
      pointerY: 0
    };

    // Cargar spritesheet de fauna marina
    this.spriteSheet = null;
    this.spriteLoaded = false;
    if (typeof Image !== 'undefined') {
      this.spriteSheet = new Image();
      this.spriteSheet.onload = () => {
        this.spriteLoaded = true;
      };
      this.spriteSheet.src = 'assets/aquarium-sanctuary-fauna-v1.png';
    }

    // Especies activas en el santuario
    this.speciesMap = new Map();
    this.speciesList = [];

    // Partículas y ecosistema ambiental
    this.bubbles = [];
    this.careParticles = [];
    this.schoolFish = [];
    this.seaweeds = [];
    this.sonarSweepAngle = 0;

    this._initBubbles();
    this._initSchoolFish();
    this._initSeaweeds();

    // Tiempo de animación
    this.waterTime = 0;
    this.lastTime = 0;
    this.animFrameId = null;

    // Enlazar controles
    this._bindControls();
  }

  _initBubbles() {
    this.bubbles = [];
    for (let i = 0; i < 50; i++) {
      this.bubbles.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        r: 1.8 + Math.random() * 5.2,
        speed: 26 + Math.random() * 48,
        swayAmp: 12 + Math.random() * 22,
        swayFreq: 0.8 + Math.random() * 1.5,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.25 + Math.random() * 0.55
      });
    }
  }

  _initSchoolFish() {
    this.schoolFish = [];
    for (let i = 0; i < 22; i++) {
      this.schoolFish.push({
        x: Math.random() * this.width,
        y: 80 + Math.random() * (this.height - 180),
        speed: 40 + Math.random() * 45,
        size: 8 + Math.random() * 6,
        phase: Math.random() * Math.PI * 2,
        color: Math.random() > 0.4 ? 'rgba(224, 242, 254, 0.75)' : 'rgba(56, 189, 248, 0.85)'
      });
    }
  }

  _initSeaweeds() {
    this.seaweeds = [
      { x: this.width * 0.08, y: this.height * 0.88, h: 140, blades: 5, color: '#047857' },
      { x: this.width * 0.12, y: this.height * 0.92, h: 110, blades: 4, color: '#059669' },
      { x: this.width * 0.48, y: this.height * 0.94, h: 125, blades: 5, color: '#065f46' },
      { x: this.width * 0.52, y: this.height * 0.90, h: 95, blades: 4, color: '#10b981' },
      { x: this.width * 0.88, y: this.height * 0.86, h: 150, blades: 6, color: '#047857' },
      { x: this.width * 0.92, y: this.height * 0.92, h: 115, blades: 4, color: '#059669' }
    ];
  }

  _bindControls() {
    if (!this.canvas) return;

    this.onKeyDown = (e) => {
      if (!e || !e.key || !this.isRunning || this.isPaused) return;
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'arrowup') { this.input.keys.up = true; e.preventDefault?.(); }
      if (k === 's' || k === 'arrowdown') { this.input.keys.down = true; e.preventDefault?.(); }
      if (k === 'a' || k === 'arrowleft') { this.input.keys.left = true; e.preventDefault?.(); }
      if (k === 'd' || k === 'arrowright') { this.input.keys.right = true; e.preventDefault?.(); }
    };

    this.onKeyUp = (e) => {
      if (!e || !e.key) return;
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'arrowup') this.input.keys.up = false;
      if (k === 's' || k === 'arrowdown') this.input.keys.down = false;
      if (k === 'a' || k === 'arrowleft') this.input.keys.left = false;
      if (k === 'd' || k === 'arrowright') this.input.keys.right = false;
    };

    this._handlePointerDown = (e) => {
      if (!this.isRunning || this.isPaused) return;
      const rect = this.canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (this.width / rect.width);
      const y = (e.clientY - rect.top) * (this.height / rect.height);

      this.input.pointerDown = true;
      this.input.pointerX = x;
      this.input.pointerY = y;

      // 1. Botón "CONTINUAR MISIÓN" si está visible
      if (this.showContinueButton) {
        const btnW = 240;
        const btnH = 50;
        const btnX = (this.width - btnW) * 0.5;
        const btnY = this.height * 0.84;
        if (x >= btnX && x <= btnX + btnW && y >= btnY && y <= btnY + btnH) {
          if (typeof this.options.onContinueClick === 'function') {
            this.options.onContinueClick();
          }
          return;
        }
      }

      // 2. Comprobar si el toque cae directamente sobre una especie marina o su hábitat
      let touchedSpecies = null;
      for (const sp of this.speciesList) {
        const cx = sp.x + (sp.swimOffsetX || 0);
        const cy = sp.y + (sp.swimOffsetY || 0);
        const dist = Math.hypot(x - cx, y - cy);
        const hitRadius = (sp.radius || 72) * (sp.depth || 1.0);

        if (dist <= hitRadius) {
          touchedSpecies = sp;
          break;
        }
      }

      if (touchedSpecies) {
        // Mover al buzo hacia el animal y aplicar la herramienta de cuidado
        this.player.targetPoint = { x: touchedSpecies.x, y: touchedSpecies.y + 40 };
        this.player.targetHabitat = touchedSpecies.id;
        this.player.isMoving = true;

        if (typeof this.options.onSpeciesTouch === 'function') {
          this.options.onSpeciesTouch(touchedSpecies.id);
        }
        return;
      }

      // 3. Toque en el agua libre: el buzo nada suavemente hacia allí (Tap-to-Swim)
      this.player.targetPoint = { x, y };
      this.player.targetHabitat = null;
      this.player.isMoving = true;
    };

    this._handlePointerUp = () => {
      this.input.pointerDown = false;
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this.onKeyDown);
      window.addEventListener('keyup', this.onKeyUp);
    }
    this.canvas.addEventListener('pointerdown', this._handlePointerDown);
    if (typeof window !== 'undefined') {
      window.addEventListener('pointerup', this._handlePointerUp);
    }
  }

  start() {
    if (this.isDestroyed) return;
    this.isRunning = true;
    this.isPaused = false;
    this.lastTime = (typeof performance !== 'undefined' && typeof performance.now === 'function')
      ? performance.now()
      : Date.now();
    if (!this.animFrameId) {
      this._loop();
    }
  }

  pause() {
    this.isPaused = true;
  }

  resume() {
    if (!this.isRunning || this.isDestroyed) return;
    this.isPaused = false;
    this.lastTime = (typeof performance !== 'undefined' && typeof performance.now === 'function')
      ? performance.now()
      : Date.now();
    if (!this.animFrameId) {
      this._loop();
    }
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
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.onKeyDown);
      window.removeEventListener('keyup', this.onKeyUp);
      window.removeEventListener('pointerup', this._handlePointerUp);
    }
    if (this.canvas && this._handlePointerDown) {
      this.canvas.removeEventListener('pointerdown', this._handlePointerDown);
    }
  }

  _loop() {
    if (!this.isRunning || this.isDestroyed) {
      this.animFrameId = null;
      return;
    }
    const now = (typeof performance !== 'undefined' && typeof performance.now === 'function')
      ? performance.now()
      : Date.now();
    const dt = Math.min((now - (this.lastTime || now)) / 1000, 0.08);
    this.lastTime = now;

    if (!this.isPaused) {
      this.update(dt);
      this.render();
    }

    this.animFrameId = requestAnimationFrame(() => this._loop());
  }

  resize(w, h) {
    this.width = w || 960;
    this.height = h || 540;
    if (this.canvas) {
      this.canvas.width = this.width;
      this.canvas.height = this.height;
    }
    this._initBubbles();
    this._initSeaweeds();
    if (this.speciesList.length > 0) {
      this.setSpeciesData(this.speciesList);
    }
  }

  setSpeciesData(speciesDataArray) {
    if (!Array.isArray(speciesDataArray)) return;

    this.speciesList = speciesDataArray.map((sp, idx) => {
      const zone = AQUARIUM_ZONES.find((z) => z.id === sp.id) || AQUARIUM_ZONES[idx % AQUARIUM_ZONES.length];
      const depth = zone.depthZ || (0.8 + idx * 0.08);

      return {
        id: sp.id,
        name: sp.name,
        emoji: sp.emoji,
        zoneTitle: zone.title,
        zoneEmoji: zone.emoji,
        zoneColor: zone.color,
        floorTone: zone.floorTone,
        baseX: Math.floor(this.width * zone.xRatio),
        baseY: Math.floor(this.height * zone.yRatio),
        x: Math.floor(this.width * zone.xRatio),
        y: Math.floor(this.height * zone.yRatio),
        depth: depth,
        radius: 70,
        swimPhase: Math.random() * Math.PI * 2,
        swimSpeed: 1.1 + Math.random() * 0.7,
        swimAmpX: 16 + Math.random() * 12,
        swimAmpY: 10 + Math.random() * 8,
        isCompleted: false,
        pulseScale: 1.0,
        feedbackEffectTimer: 0,
        isSuccessFeedback: false
      };
    });

    this.speciesMap.clear();
    for (const s of this.speciesList) {
      this.speciesMap.set(s.id, s);
    }
  }

  setGameState({ state, orders, currentStepIndex, selectedTool, alarmActive, welfareScore, showContinueButton }) {
    if (state !== undefined) this.state = state;
    if (orders !== undefined) this.orders = orders;
    if (currentStepIndex !== undefined) this.currentStepIndex = currentStepIndex;
    if (selectedTool !== undefined) this.selectedTool = selectedTool;
    if (alarmActive !== undefined) this.alarmActive = Boolean(alarmActive);
    if (welfareScore !== undefined) this.welfareScore = welfareScore;
    if (showContinueButton !== undefined) this.showContinueButton = Boolean(showContinueButton);
  }

  triggerCareEffect(speciesId, isSuccess) {
    const sp = this.speciesMap.get(speciesId);
    if (sp) {
      sp.feedbackEffectTimer = 1.6;
      sp.isSuccessFeedback = isSuccess;
      if (isSuccess) {
        sp.isCompleted = true;

        // Partículas luminosas de bienestar marino (burbujas, destellos y corazones)
        for (let i = 0; i < 28; i++) {
          this.careParticles.push({
            x: sp.x + (Math.random() - 0.5) * 55,
            y: sp.y + (Math.random() - 0.5) * 45,
            vx: (Math.random() - 0.5) * 85,
            vy: -Math.random() * 65 - 30,
            r: 3 + Math.random() * 8,
            life: 1.1,
            maxLife: 1.1,
            color: Math.random() > 0.4 ? 'rgba(52, 211, 153, 0.95)' : 'rgba(56, 189, 248, 0.95)'
          });
        }
      }
    }
  }

  update(dt) {
    if (!this.isRunning || this.isPaused) return;

    this.waterTime += dt;
    this.sonarSweepAngle = (this.sonarSweepAngle + dt * 2.6) % (Math.PI * 2);

    if (this.alarmActive) {
      this.alarmFlashPhase += dt * 8.0;
    }

    // 1. Cinemática y desplazamiento del Buzo Explorador
    let moveX = 0;
    let moveY = 0;

    if (this.input.keys.up) moveY -= 1;
    if (this.input.keys.down) moveY += 1;
    if (this.input.keys.left) moveX -= 1;
    if (this.input.keys.right) moveX += 1;

    // Desplazamiento hacia destino táctil (Tap-to-Swim)
    if (this.player.targetPoint) {
      const dx = this.player.targetPoint.x - this.player.x;
      const dy = this.player.targetPoint.y - this.player.y;
      const dist = Math.hypot(dx, dy);

      if (dist > 18) {
        moveX = dx / dist;
        moveY = dy / dist;
      } else {
        this.player.targetPoint = null;
      }
    }

    // Normalizar vector diagonal
    const mag = Math.hypot(moveX, moveY);
    if (mag > 0.05) {
      this.player.vx = (moveX / mag) * this.player.speed;
      this.player.vy = (moveY / mag) * this.player.speed;
      this.player.isMoving = true;
      this.player.swimPhase += dt * 7.5;
      this.player.facing = moveX >= 0 ? 1 : -1;
      this.player.rollAngle = (moveY / mag) * 0.22;
    } else {
      this.player.vx *= Math.max(0, 1 - dt * 8);
      this.player.vy *= Math.max(0, 1 - dt * 8);
      this.player.isMoving = false;
      this.player.idlePhase += dt * 2.2;
      this.player.rollAngle *= Math.max(0, 1 - dt * 6);
    }

    this.player.x += this.player.vx * dt;
    this.player.y += this.player.vy * dt;

    // Confinar al buzo dentro de las aguas del santuario
    this.player.x = Math.max(70, Math.min(this.width - 70, this.player.x));
    this.player.y = Math.max(90, Math.min(this.height - 80, this.player.y));

    // Escala de profundidad 2.5D según coordenada Y
    const depthRatio = Math.max(0, Math.min(1, (this.player.y - 90) / (this.height - 170)));
    this.player.depthScale = 0.85 + depthRatio * 0.35;

    // Emisión de burbujas de respiración del regulador de buceo
    this.player.bubbleTimer += dt;
    if (this.player.bubbleTimer > (this.player.isMoving ? 1.2 : 2.0)) {
      this.player.bubbleTimer = 0;
      for (let b = 0; b < 3; b++) {
        this.bubbles.push({
          x: this.player.x + this.player.facing * 14 + (Math.random() - 0.5) * 8,
          y: this.player.y - 12 + (Math.random() - 0.5) * 6,
          r: 2 + Math.random() * 3.5,
          speed: 35 + Math.random() * 30,
          swayAmp: 10 + Math.random() * 15,
          swayFreq: 1.2 + Math.random() * 1.4,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.7
        });
      }
    }

    // 2. Boyancia de burbujas ambientales
    for (const b of this.bubbles) {
      b.y -= b.speed * dt;
      b.x += Math.sin(this.waterTime * b.swayFreq + b.phase) * dt * b.swayAmp;
      if (b.y < -15) {
        b.y = this.height + 20;
        b.x = Math.random() * this.width;
      }
    }

    // 3. Cardúmenes de peces plateados
    for (const f of this.schoolFish) {
      f.x += f.speed * dt;
      f.y += Math.sin(this.waterTime * 1.5 + f.phase) * dt * 14;
      if (f.x > this.width + 40) {
        f.x = -40;
        f.y = 80 + Math.random() * (this.height - 180);
      }
    }

    // 4. Partículas de cuidado
    for (let i = this.careParticles.length - 1; i >= 0; i--) {
      const p = this.careParticles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += dt * 4;
      p.life -= dt;
      if (p.life <= 0) {
        this.careParticles.splice(i, 1);
      }
    }

    // 5. Natación orgánica de las especies en sus hábitats
    for (const sp of this.speciesList) {
      sp.swimPhase += dt * sp.swimSpeed;
      sp.swimOffsetX = Math.sin(sp.swimPhase) * sp.swimAmpX;
      sp.swimOffsetY = Math.cos(sp.swimPhase * 1.3) * sp.swimAmpY;

      if (sp.feedbackEffectTimer > 0) {
        sp.feedbackEffectTimer -= dt;
      }
    }
  }

  render() {
    const ctx = this.ctx;
    if (!ctx) return;

    ctx.save();
    ctx.clearRect(0, 0, this.width, this.height);

    // 1. Agua Marina Profunda del Santuario
    this._renderOceanDepthBackdrop(ctx);

    // 2. Rayos Cáusticos Solares Procedurales
    this._renderCausticSunbeams(ctx);

    // 3. Red de Pasarelas de Cristal y Cúpulas Submarinas
    this._renderAquariumMapInfrastructure(ctx);

    // 4. Bosque de Algas y Flora Marina del Fondo
    this._renderFloraAndSeabed(ctx);

    // 5. Cardúmenes de Peces Plateados en Segundo Plano
    this._renderSchoolOfFish(ctx);

    // 6. Hábitats 2.5D con Plataformas y Arrecifes
    this._renderZonedHabitats(ctx);

    // 7. Especies Marinas Nadando con Spritesheets e Indicadores
    this._renderFaunaInHabitats(ctx);

    // 8. Avatar del Niño Buzo (Explorador Marino en 2.5D)
    this._renderIndieDiverAvatar(ctx);

    // 9. Burbujas Ambientales con Boyancia
    this._renderBubbles(ctx);

    // 10. Partículas de Cuidado / Curación
    this._renderCareParticles(ctx);

    // 11. Destello de Alarma de Emergencia (Updating)
    if (this.alarmActive) {
      this._renderAlarmOverlay(ctx);
    }

    // 12. Overlays de HUD en Espacio de Pantalla
    this._renderScreenHUD(ctx);

    ctx.restore();
  }

  _renderOceanDepthBackdrop(ctx) {
    const oceanGrad = ctx.createLinearGradient(0, 0, 0, this.height);
    if (this.alarmActive) {
      const pulse = Math.sin(this.alarmFlashPhase) * 0.5 + 0.5;
      oceanGrad.addColorStop(0, '#0c4a6e');
      oceanGrad.addColorStop(0.45, '#1e1b4b');
      oceanGrad.addColorStop(1, pulse > 0.5 ? '#581c87' : '#450a0a');
    } else {
      oceanGrad.addColorStop(0, '#0284c7');
      oceanGrad.addColorStop(0.35, '#0369a1');
      oceanGrad.addColorStop(0.70, '#075985');
      oceanGrad.addColorStop(1, '#082f49');
    }
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, 0, this.width, this.height);
  }

  _renderCausticSunbeams(ctx) {
    ctx.save();
    const numRays = 8;
    for (let i = 0; i < numRays; i++) {
      const xOrigin = (this.width / numRays) * (i + 0.5) + Math.sin(this.waterTime * 0.75 + i * 1.3) * 45;
      const rayWidth = 65 + Math.sin(this.waterTime * 0.95 + i) * 25;

      const beamGrad = ctx.createLinearGradient(xOrigin, 0, xOrigin + 75, this.height);
      beamGrad.addColorStop(0, 'rgba(254, 240, 138, 0.26)');
      beamGrad.addColorStop(0.45, 'rgba(56, 189, 248, 0.12)');
      beamGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');

      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(xOrigin - rayWidth * 0.5, 0);
      ctx.lineTo(xOrigin + rayWidth * 0.5, 0);
      ctx.lineTo(xOrigin + rayWidth * 2.2 + 80, this.height);
      ctx.lineTo(xOrigin - rayWidth * 2.2 + 80, this.height);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _renderAquariumMapInfrastructure(ctx) {
    ctx.save();

    // Red de pasarelas de cristal 2.5D que conectan los hábitats
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';

    ctx.beginPath();
    // Eje norte: Tortuga -> Pez Payaso -> Delfín -> Pulpo
    ctx.moveTo(this.width * 0.16, this.height * 0.30);
    ctx.lineTo(this.width * 0.36, this.height * 0.44);
    ctx.lineTo(this.width * 0.62, this.height * 0.26);
    ctx.lineTo(this.width * 0.84, this.height * 0.44);

    // Eje sur y conexiones: Tortuga -> Cangrejo -> Fosa Medusas -> Pulpo
    ctx.moveTo(this.width * 0.16, this.height * 0.30);
    ctx.lineTo(this.width * 0.24, this.height * 0.76);
    ctx.lineTo(this.width * 0.70, this.height * 0.78);
    ctx.lineTo(this.width * 0.84, this.height * 0.44);

    // Conexión central Arrecife -> Fosa Medusas
    ctx.moveTo(this.width * 0.36, this.height * 0.44);
    ctx.lineTo(this.width * 0.70, this.height * 0.78);
    ctx.stroke();

    // Guías de luz LED pulsantes en los túneles
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.8)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 14]);
    ctx.lineDashOffset = -this.waterTime * 24;
    ctx.beginPath();
    ctx.moveTo(this.width * 0.16, this.height * 0.30);
    ctx.lineTo(this.width * 0.36, this.height * 0.44);
    ctx.lineTo(this.width * 0.62, this.height * 0.26);
    ctx.lineTo(this.width * 0.84, this.height * 0.44);
    ctx.moveTo(this.width * 0.24, this.height * 0.76);
    ctx.lineTo(this.width * 0.70, this.height * 0.78);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.restore();
  }

  _renderFloraAndSeabed(ctx) {
    ctx.save();
    // Lecho arenoso con suave inclinación
    const sandGrad = ctx.createLinearGradient(0, this.height * 0.78, 0, this.height);
    sandGrad.addColorStop(0, 'rgba(14, 116, 144, 0)');
    sandGrad.addColorStop(0.5, 'rgba(13, 74, 94, 0.4)');
    sandGrad.addColorStop(1, 'rgba(8, 47, 73, 0.85)');
    ctx.fillStyle = sandGrad;
    ctx.fillRect(0, this.height * 0.78, this.width, this.height * 0.22);

    // Algas marinas ondulantes
    for (const sw of this.seaweeds) {
      for (let b = 0; b < sw.blades; b++) {
        const sway = Math.sin(this.waterTime * 1.8 + sw.x + b) * (18 + b * 4);
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = 4 + (b % 2) * 2;
        ctx.beginPath();
        ctx.moveTo(sw.x + b * 9, sw.y);
        ctx.quadraticCurveTo(
          sw.x + b * 9 + sway * 0.5,
          sw.y - sw.h * 0.5,
          sw.x + b * 9 + sway,
          sw.y - sw.h + (b % 3) * 12
        );
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _renderSchoolOfFish(ctx) {
    ctx.save();
    for (const f of this.schoolFish) {
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.ellipse(f.x, f.y, f.size, f.size * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
      // Aleta trasera
      ctx.beginPath();
      ctx.moveTo(f.x - f.size * 0.8, f.y);
      ctx.lineTo(f.x - f.size * 1.4, f.y - f.size * 0.4);
      ctx.lineTo(f.x - f.size * 1.4, f.y + f.size * 0.4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _renderZonedHabitats(ctx) {
    ctx.save();
    const currentOrder = (this.orders && this.orders[this.currentStepIndex]) ? this.orders[this.currentStepIndex] : null;

    for (const zone of AQUARIUM_ZONES) {
      const cx = this.width * zone.xRatio;
      const cy = this.height * zone.yRatio;
      const rx = 108;
      const ry = 64;
      const isTarget = currentOrder && (currentOrder.speciesId === zone.id || currentOrder.species === zone.id);

      // 1. Cúpula de hábitat 2.5D
      const zoneGrad = ctx.createRadialGradient(cx, cy, rx * 0.1, cx, cy, rx);
      zoneGrad.addColorStop(0, `${zone.color}38`);
      zoneGrad.addColorStop(0.75, `${zone.floorTone}48`);
      zoneGrad.addColorStop(1, `${zone.floorTone}14`);

      ctx.fillStyle = zoneGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Borde del hábitat
      ctx.strokeStyle = isTarget ? '#f59e0b' : `${zone.color}88`;
      ctx.lineWidth = isTarget ? 3.5 : 2.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Anillo de sonar interactivo en el suelo del hábitat objetivo
      if (isTarget) {
        const pulse = Math.sin(this.waterTime * 5) * 0.08 + 1.0;
        ctx.save();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([8, 6]);
        ctx.lineDashOffset = -this.waterTime * 26;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx * 0.88 * pulse, ry * 0.88 * pulse, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Si el hábitat no tiene paciente activo, renderizar residente sereno con alta fidelidad
      const hasActivePatient = this.speciesList.some(s => s.id === zone.id);
      if (!hasActivePatient) {
        ctx.save();
        const idleSwimX = Math.sin(this.waterTime * 1.4 + cx * 0.05) * 8;
        const idleSwimY = Math.cos(this.waterTime * 1.2 + cy * 0.05) * 5;
        ctx.translate(cx + idleSwimX, cy - 8 + idleSwimY);
        ctx.scale(0.72, 0.72);
        ctx.globalAlpha = 0.72;
        this._renderDetailedFauna(ctx, zone.id, false, this.waterTime, zone.emoji);
        ctx.restore();
      }

      // 2. Baliza holográfica con nombre de hábitat
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.strokeStyle = isTarget ? '#facc15' : zone.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(cx - 70, cy + ry - 14, 140, 22, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = "bold 10px 'Plus Jakarta Sans', sans-serif";
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${zone.emoji} ${zone.title}`, cx, cy + ry - 3);
    }

    ctx.restore();
  }

  _renderFaunaInHabitats(ctx) {
    const currentOrder = (this.orders && this.orders[this.currentStepIndex]) ? this.orders[this.currentStepIndex] : null;
    const sorted = [...this.speciesList].sort((a, b) => a.depth - b.depth);

    for (const sp of sorted) {
      const isTarget = currentOrder && (currentOrder.speciesId === sp.id || currentOrder.species === sp.id);
      const x = sp.x + (sp.swimOffsetX || 0);
      const y = sp.y + (sp.swimOffsetY || 0);
      const scale = (sp.depth || 1.0) * (isTarget ? 1.08 : 1.0);

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);

      // Sombra en el suelo del hábitat
      ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.beginPath();
      ctx.ellipse(0, 48, 48, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      // Halo brillante pulsante en el objetivo
      if (isTarget) {
        const pulse = Math.sin(this.waterTime * 5.2) * 0.16 + 0.84;
        ctx.save();
        ctx.scale(pulse, pulse);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3.5;
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 24;
        ctx.beginPath();
        ctx.arc(0, 0, 68, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
        ctx.fill();
        ctx.restore();

        // Puntero 3D didáctico sobre la especie
        ctx.save();
        const arrowY = -82 + Math.sin(this.waterTime * 4.2) * 6;
        ctx.translate(0, arrowY);
        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 16);
        ctx.lineTo(-12, -4);
        ctx.lineTo(-5, -4);
        ctx.lineTo(-5, -18);
        ctx.lineTo(5, -18);
        ctx.lineTo(5, -4);
        ctx.lineTo(12, -4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Renderizar criatura marina con ilustración procedural de alta fidelidad biológica
      this._renderDetailedFauna(ctx, sp.id, isTarget, this.waterTime, sp.emoji);

      // Cartela con nombre de especie
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = isTarget ? '#38bdf8' : '#64748b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-65, 42, 130, 22, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = "bold 11px 'Plus Jakarta Sans', sans-serif";
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sp.name, 0, 53);

      // Prompt diegético interactivo de cuidado
      if (isTarget && currentOrder) {
        ctx.save();
        ctx.translate(0, -56);
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-50, -18, 100, 36, 14);
        ctx.fill();
        ctx.stroke();

        ctx.font = '20px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(currentOrder.toolEmoji || '🌿', -20, 0);

        ctx.fillStyle = '#34d399';
        ctx.font = "bold 11px 'Outfit', sans-serif";
        ctx.fillText('¡CUIDAR!', 18, 0);
        ctx.restore();
      }

      // Feedback visual tras aplicar cuidado
      if (sp.feedbackEffectTimer > 0) {
        const alpha = Math.max(0, sp.feedbackEffectTimer / 1.6);
        ctx.save();
        ctx.translate(0, -74);
        ctx.font = '34px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.fillText(sp.isSuccessFeedback ? '⭐💚⭐' : '💨', 0, 0);
        ctx.restore();
      }

      ctx.restore();
    }
  }

  /**
   * Ilustraciones vectoriales de alta fidelidad biológica en Canvas 2.5D
   */
  _renderDetailedFauna(ctx, speciesId, isTarget, time, fallbackEmoji) {
    ctx.save();
    switch (speciesId) {
      case 'turtle':
        this._renderDetailedHawksbillTurtle(ctx, isTarget, time);
        break;
      case 'clownfish':
        this._renderDetailedClownfish(ctx, isTarget, time);
        break;
      case 'dolphin':
        this._renderDetailedCoastalDolphin(ctx, isTarget, time);
        break;
      case 'octopus':
        this._renderDetailedReefOctopus(ctx, isTarget, time);
        break;
      case 'crab':
        this._renderDetailedHermitCrab(ctx, isTarget, time);
        break;
      case 'jellyfish':
        this._renderDetailedBioluminescentJellyfish(ctx, isTarget, time);
        break;
      default:
        ctx.font = '54px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(fallbackEmoji || '🐠', 0, 0);
    }
    ctx.restore();
  }

  _renderDetailedHawksbillTurtle(ctx, isTarget, time) {
    ctx.save();
    const flap = Math.sin(time * 2.8) * 14;
    const rearFlap = Math.cos(time * 2.8) * 8;
    const bodyTilt = Math.sin(time * 1.4) * 0.05;
    ctx.rotate(bodyTilt);

    // 1. Aletas traseras (Rear flippers)
    ctx.fillStyle = '#78350f';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 1.2;
    // Trasera superior
    ctx.beginPath();
    ctx.ellipse(-26, -14 + rearFlap * 0.5, 12, 6, -0.4, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    // Trasera inferior
    ctx.beginPath();
    ctx.ellipse(-26, 14 - rearFlap * 0.5, 12, 6, 0.4, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // 2. Aleta delantera superior (Dorsal anterior flipper)
    ctx.save();
    ctx.translate(10, -12);
    ctx.rotate((-20 + flap) * Math.PI / 180);
    const flipGrad = ctx.createLinearGradient(0, 0, 16, -28);
    flipGrad.addColorStop(0, '#78350f');
    flipGrad.addColorStop(0.6, '#b45309');
    flipGrad.addColorStop(1, '#f59e0b');
    ctx.fillStyle = flipGrad;
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.quadraticCurveTo(10, -18, 28, -32);
    ctx.quadraticCurveTo(16, -18, 4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // 3. Aleta delantera inferior (Ventral anterior flipper)
    ctx.save();
    ctx.translate(10, 12);
    ctx.rotate((20 - flap) * Math.PI / 180);
    ctx.fillStyle = flipGrad;
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.quadraticCurveTo(10, 18, 28, 32);
    ctx.quadraticCurveTo(16, 18, 4, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 4. Caparazón de carey (Carapace)
    const shellGrad = ctx.createRadialGradient(-4, -4, 4, 0, 0, 36);
    shellGrad.addColorStop(0, '#fef08a');
    shellGrad.addColorStop(0.3, '#d97706');
    shellGrad.addColorStop(0.75, '#78350f');
    shellGrad.addColorStop(1, '#451a03');
    ctx.fillStyle = shellGrad;
    ctx.strokeStyle = '#291002';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Escudos vertebrales y costales (Scutes)
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.45)';
    ctx.lineWidth = 1.4;
    for (let s = -1; s <= 1; s++) {
      ctx.beginPath();
      ctx.ellipse(s * 14, 0, 6, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(-8, -11, 7, 0, Math.PI);
    ctx.arc(8, -11, 7, 0, Math.PI);
    ctx.arc(-8, 11, 7, Math.PI, 0);
    ctx.arc(8, 11, 7, Math.PI, 0);
    ctx.stroke();

    // Borde posterior serrado
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.moveTo(-32, -8);
    ctx.lineTo(-37, -4);
    ctx.lineTo(-33, 0);
    ctx.lineTo(-37, 4);
    ctx.lineTo(-32, 8);
    ctx.closePath();
    ctx.fill();

    // 5. Cabeza y cuello de tortuga carey
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.ellipse(32, 0, 12, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Pico córneo hawksbill curvado
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.moveTo(40, -4);
    ctx.lineTo(46, 0);
    ctx.lineTo(42, 4);
    ctx.closePath();
    ctx.fill();

    // Ojo reptiliano con brillo
    ctx.fillStyle = '#1c1917';
    ctx.beginPath();
    ctx.arc(36, -3, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(36.8, -3.8, 0.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _renderDetailedClownfish(ctx, isTarget, time) {
    ctx.save();
    const wag = Math.sin(time * 7.5) * 4;
    const finFlutter = Math.sin(time * 16) * 0.3;

    // 1. Aleta Caudal (Tail)
    ctx.save();
    ctx.translate(-24, wag);
    const tailGrad = ctx.createLinearGradient(0, 0, -18, 0);
    tailGrad.addColorStop(0, '#ea580c');
    tailGrad.addColorStop(0.7, '#f97316');
    tailGrad.addColorStop(0.9, '#ffffff');
    tailGrad.addColorStop(1, '#020617');
    ctx.fillStyle = tailGrad;
    ctx.beginPath();
    ctx.moveTo(0, -3);
    ctx.quadraticCurveTo(-12, -14, -20, -12);
    ctx.quadraticCurveTo(-14, 0, -20, 12);
    ctx.quadraticCurveTo(-12, 14, 0, 3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();

    // 2. Aleta Dorsal y Anal
    ctx.fillStyle = '#f97316';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 1.2;
    // Dorsal
    ctx.beginPath();
    ctx.moveTo(8, -14);
    ctx.quadraticCurveTo(-6, -24, -18, -8);
    ctx.lineTo(-14, -4);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Anal
    ctx.beginPath();
    ctx.moveTo(4, 13);
    ctx.quadraticCurveTo(-8, 20, -16, 7);
    ctx.lineTo(-12, 4);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // 3. Cuerpo principal (Teardrop)
    const bodyGrad = ctx.createLinearGradient(0, -14, 0, 16);
    bodyGrad.addColorStop(0, '#ea580c');
    bodyGrad.addColorStop(0.5, '#f97316');
    bodyGrad.addColorStop(1, '#c2410c');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(4, 0, 28, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // 4. Tres barras blancas icónicas de pez payaso
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 1.5;

    // Barra 1: Cabeza
    ctx.beginPath();
    ctx.ellipse(18, 0, 3.5, 12, 0.1, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Barra 2: Media
    ctx.beginPath();
    ctx.moveTo(2, -14);
    ctx.lineTo(8, -4);
    ctx.lineTo(4, 14);
    ctx.lineTo(-2, 14);
    ctx.lineTo(2, 0);
    ctx.lineTo(-4, -14);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Barra 3: Pedúnculo caudal
    ctx.beginPath();
    ctx.ellipse(-18, wag * 0.5, 2.5, 8, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // 5. Aleta pectoral translúcida aleteando
    ctx.save();
    ctx.translate(10, 2);
    ctx.rotate(finFlutter);
    ctx.fillStyle = 'rgba(254, 215, 170, 0.85)';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.ellipse(6, 4, 11, 6, 0.5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.restore();

    // 6. Cabeza y ojo brillante
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.arc(24, -3, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(24, -3, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(24.8, -3.8, 0.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _renderDetailedCoastalDolphin(ctx, isTarget, time) {
    ctx.save();
    const flukePitch = Math.sin(time * 3.4) * 8;
    const bodyWave = Math.sin(time * 3.4) * 0.08;
    ctx.rotate(bodyWave);

    // 1. Aleta dorsal falcada
    const dorsalGrad = ctx.createLinearGradient(0, -12, -8, -30);
    dorsalGrad.addColorStop(0, '#0369a1');
    dorsalGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = dorsalGrad;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.quadraticCurveTo(-6, -28, -14, -28);
    ctx.quadraticCurveTo(-8, -18, -16, -8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0c4a6e';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // 2. Cola y aletas caudales (Flukes)
    ctx.save();
    ctx.translate(-38, flukePitch);
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-14, -16, -20, -12);
    ctx.quadraticCurveTo(-12, 0, -20, 12);
    ctx.quadraticCurveTo(-14, 16, 0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#075985';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();

    // 3. Cuerpo aerodinámico con contrasombreado
    const bodyGrad = ctx.createLinearGradient(0, -16, 0, 16);
    bodyGrad.addColorStop(0, '#0f172a');
    bodyGrad.addColorStop(0.35, '#0284c7');
    bodyGrad.addColorStop(0.75, '#38bdf8');
    bodyGrad.addColorStop(1, '#f8fafc');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(42, -2);
    ctx.quadraticCurveTo(24, -18, 0, -16);
    ctx.quadraticCurveTo(-24, -14, -38, flukePitch * 0.5);
    ctx.quadraticCurveTo(-24, 12, 0, 14);
    ctx.quadraticCurveTo(24, 12, 38, 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0369a1';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // 4. Aleta pectoral lateral
    ctx.fillStyle = '#0369a1';
    ctx.beginPath();
    ctx.moveTo(12, 4);
    ctx.quadraticCurveTo(6, 18, -2, 22);
    ctx.quadraticCurveTo(4, 14, 16, 6);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // 5. Rostro amable y ojo de mamífero marino
    ctx.strokeStyle = '#075985';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(42, 0);
    ctx.quadraticCurveTo(34, 4, 28, 2);
    ctx.stroke();

    // Espiráculo
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(14, -14, 2.2, 1, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ojo con mirada expresiva
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(24, -4, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(24.8, -4.8, 1, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _renderDetailedReefOctopus(ctx, isTarget, time) {
    ctx.save();
    const breathe = Math.sin(time * 2.2) * 2;

    // 1. 8 Tentáculos ondulantes articulados en 2.5D
    const numArms = 8;
    for (let i = 0; i < numArms; i++) {
      const armAngle = ((i - (numArms - 1) * 0.5) / numArms) * 1.5;
      const wave = Math.sin(time * 3.2 + i * 0.9) * 10;
      const reach = 38 + Math.cos(time * 2.4 + i) * 6;

      ctx.save();
      ctx.translate(0, 4);
      ctx.rotate(armAngle);

      const armGrad = ctx.createLinearGradient(0, 0, 0, reach);
      armGrad.addColorStop(0, '#dc2626');
      armGrad.addColorStop(0.7, '#ef4444');
      armGrad.addColorStop(1, '#fca5a5');
      ctx.strokeStyle = armGrad;
      ctx.lineWidth = 7 - i * 0.4;
      ctx.lineCap = 'round';

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(wave, reach * 0.5, wave * 0.5, reach);
      ctx.stroke();

      // Ventosas circulares 3D
      ctx.fillStyle = '#fecdd3';
      ctx.strokeStyle = '#881337';
      ctx.lineWidth = 1;
      for (let s = 1; s <= 3; s++) {
        const sy = (reach / 4) * s;
        const sx = wave * (s / 4);
        ctx.beginPath();
        ctx.arc(sx + 3.5, sy, 2.2, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      }

      ctx.restore();
    }

    // 2. Manto globular muscular del pulpo
    const mantleGrad = ctx.createRadialGradient(-4, -14, 4, 0, -10, 26);
    mantleGrad.addColorStop(0, '#fca5a5');
    mantleGrad.addColorStop(0.35, '#dc2626');
    mantleGrad.addColorStop(0.85, '#991b1b');
    mantleGrad.addColorStop(1, '#450a0a');
    ctx.fillStyle = mantleGrad;
    ctx.strokeStyle = '#450a0a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -12, 22 + breathe, 20 + breathe, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Papilas dérmicas
    ctx.fillStyle = 'rgba(254, 205, 211, 0.4)';
    ctx.beginPath();
    ctx.arc(-8, -18, 2.5, 0, Math.PI * 2);
    ctx.arc(6, -20, 2.0, 0, Math.PI * 2);
    ctx.arc(10, -12, 2.5, 0, Math.PI * 2);
    ctx.arc(-10, -8, 2.0, 0, Math.PI * 2);
    ctx.fill();

    // 3. Ojos cefalópodos prominentes con pupila horizontal
    for (const side of [-8, 8]) {
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#450a0a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(side, -2, 4.5, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(side - 3, -3, 6, 2, 1);
      ctx.fill();
    }

    ctx.restore();
  }

  _renderDetailedHermitCrab(ctx, isTarget, time) {
    ctx.save();
    // 1. Caracola protectora en espiral
    ctx.save();
    ctx.translate(-10, -4);
    ctx.rotate(-0.35);
    const shellGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, 24);
    shellGrad.addColorStop(0, '#f5f5f4');
    shellGrad.addColorStop(0.5, '#d6d3d1');
    shellGrad.addColorStop(0.85, '#a8a29e');
    shellGrad.addColorStop(1, '#57534e');
    ctx.fillStyle = shellGrad;
    ctx.strokeStyle = '#44403c';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 16, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    ctx.strokeStyle = 'rgba(120, 113, 108, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(4, 0, 12, 0.4, 2.8);
    ctx.arc(8, 0, 16, 0.4, 2.8);
    ctx.stroke();
    ctx.restore();

    // 2. Patas caminadoras articuladas
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    for (let l = 0; l < 3; l++) {
      const legStep = Math.sin(time * 6 + l * 1.6) * 5;
      const lx = 4 + l * 7;
      ctx.beginPath();
      ctx.moveTo(lx, 6);
      ctx.lineTo(lx + 6, 14 + legStep);
      ctx.lineTo(lx + 10, 22);
      ctx.stroke();
    }

    // 3. Carapacho frontal de cangrejo
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(8, 2, 12, 9, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // 4. Pinzas / Quelípedos frontales
    ctx.save();
    ctx.translate(18, -4);
    const clawGrad = ctx.createLinearGradient(0, 0, 14, 0);
    clawGrad.addColorStop(0, '#dc2626');
    clawGrad.addColorStop(0.7, '#f87171');
    clawGrad.addColorStop(1, '#ffffff');
    ctx.fillStyle = clawGrad;
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(12, -7);
    ctx.lineTo(10, 0);
    ctx.lineTo(14, 4);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(16, 8);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(9, -2);
    ctx.lineTo(8, 3);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();

    // 5. Ojos pedunculados en periscopio
    for (const ey of [-4, 2]) {
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(12, ey);
      ctx.lineTo(18, ey - 2);
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(19, ey - 2, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(19.6, ey - 2.6, 0.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Anténulas sensoriales
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(16, -1);
    ctx.lineTo(26, -6 + Math.sin(time * 8) * 2);
    ctx.moveTo(16, 1);
    ctx.lineTo(26, 6 + Math.cos(time * 8) * 2);
    ctx.stroke();

    ctx.restore();
  }

  _renderDetailedBioluminescentJellyfish(ctx, isTarget, time) {
    ctx.save();
    const bellPulse = Math.sin(time * 2.8) * 0.15;
    const wave = Math.sin(time * 3.2);

    // 1. Brazos orales ondulantes (Oral arms sedosos)
    const armColors = ['rgba(192, 132, 252, 0.65)', 'rgba(232, 121, 249, 0.65)', 'rgba(56, 189, 248, 0.65)'];
    for (let a = -1; a <= 1; a++) {
      ctx.fillStyle = armColors[a + 1];
      ctx.beginPath();
      ctx.moveTo(a * 6, 6);
      ctx.bezierCurveTo(
        a * 14 + wave * 6, 22,
        a * 4 - wave * 8, 38,
        a * 10 + wave * 4, 52
      );
      ctx.bezierCurveTo(
        a * 2 - wave * 6, 38,
        a * 8 + wave * 4, 22,
        a * 6 + 4, 6
      );
      ctx.closePath();
      ctx.fill();
    }

    // 2. Tentáculos marginales finos con fotóforos bioluminiscentes
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 1.0;
    for (let t = -3; t <= 3; t++) {
      const tx = t * 6;
      const twave = Math.sin(time * 3.6 + t * 0.7) * 8;
      ctx.beginPath();
      ctx.moveTo(tx, 4);
      ctx.quadraticCurveTo(tx + twave, 30, tx + twave * 0.5, 60);
      ctx.stroke();

      ctx.fillStyle = '#67e8f9';
      ctx.beginPath();
      ctx.arc(tx + twave * 0.5, 45, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Campana translúcida (Umbrella Bell)
    const bellW = 28 * (1.0 - bellPulse * 0.5);
    const bellH = 22 * (1.0 + bellPulse);

    const bellGrad = ctx.createRadialGradient(0, -6, 2, 0, -2, bellW);
    bellGrad.addColorStop(0, 'rgba(244, 114, 182, 0.75)');
    bellGrad.addColorStop(0.45, 'rgba(168, 85, 247, 0.55)');
    bellGrad.addColorStop(0.85, 'rgba(56, 189, 248, 0.4)');
    bellGrad.addColorStop(1, 'rgba(14, 165, 233, 0.15)');

    ctx.fillStyle = bellGrad;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.8;
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 12;

    ctx.beginPath();
    ctx.moveTo(-bellW, 4);
    ctx.bezierCurveTo(-bellW, -bellH * 1.4, bellW, -bellH * 1.4, bellW, 4);
    ctx.bezierCurveTo(bellW * 0.5, 8, -bellW * 0.5, 8, -bellW, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // 4. Órganos internos: gónadas en trébol de 4 hojas bioluminiscentes
    ctx.fillStyle = 'rgba(244, 63, 94, 0.85)';
    ctx.shadowColor = '#f43f5e';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(-6, -6, 3.5, 0, Math.PI * 2);
    ctx.arc(6, -6, 3.5, 0, Math.PI * 2);
    ctx.arc(-4, -12, 3.0, 0, Math.PI * 2);
    ctx.arc(4, -12, 3.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.restore();
  }

  /**
   * Avatar del Niño Buzo (Explorador Marino en 2.5D con articulación completa)
   */
  _renderIndieDiverAvatar(ctx) {
    const p = this.player;

    ctx.save();
    ctx.translate(p.x, p.y);

    const facing = p.facing || 1;
    const scale = (p.depthScale || 1.0);
    const swimCycle = Math.sin(p.swimPhase);
    const cosCycle = Math.cos(p.swimPhase);
    const idleBob = Math.sin(p.idlePhase) * 4;

    // 1. Sombra marina en el suelo
    ctx.save();
    ctx.fillStyle = 'rgba(8, 47, 73, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 36 * scale, 34 * scale, 12 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Transformación de orientación y escala
    ctx.scale(facing * scale, scale);
    ctx.rotate(p.rollAngle);
    ctx.translate(0, p.isMoving ? 0 : idleBob);

    // 3. Haz de luz cónico de la linterna submarina del casco
    ctx.save();
    const beamGrad = ctx.createRadialGradient(28, -6, 2, 130, -6, 120);
    beamGrad.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
    beamGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.22)');
    beamGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(26, -6);
    ctx.lineTo(160, -42);
    ctx.lineTo(160, 30);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 4. Tanque de oxígeno en la espalda (Twin Tanks)
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-22, -26, 14, 38, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-20, -32, 10, 6); // Válvula / Manifold

    // 5. Piernas con aletas de buceo (Flippers articuladas)
    const legStroke1 = p.isMoving ? swimCycle * 22 : Math.sin(p.idlePhase) * 6;
    const legStroke2 = p.isMoving ? -swimCycle * 22 : -Math.sin(p.idlePhase) * 6;

    // Pierna trasera
    ctx.save();
    ctx.translate(-8, 12);
    ctx.rotate((legStroke2 * Math.PI) / 180);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(-4, 0, 8, 18);
    // Aleta trasera
    ctx.fillStyle = '#06b6d4';
    ctx.beginPath();
    ctx.moveTo(-5, 18);
    ctx.lineTo(6, 18);
    ctx.lineTo(12, 34);
    ctx.lineTo(-10, 34);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Pierna delantera
    ctx.save();
    ctx.translate(4, 12);
    ctx.rotate((legStroke1 * Math.PI) / 180);
    ctx.fillStyle = '#0369a1';
    ctx.fillRect(-4, 0, 8, 18);
    // Aleta delantera
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(-5, 18);
    ctx.lineTo(6, 18);
    ctx.lineTo(14, 34);
    ctx.lineTo(-8, 34);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 6. Torso con traje de neopreno y chaleco de flotabilidad
    const suitGrad = ctx.createLinearGradient(-14, -20, 14, 16);
    suitGrad.addColorStop(0, '#0284c7');
    suitGrad.addColorStop(1, '#075985');
    ctx.fillStyle = suitGrad;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-14, -20, 28, 34, 8);
    ctx.fill();
    ctx.stroke();

    // Franja reflectante de seguridad
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-12, -4, 24, 4);

    // 7. Cabeza con capucha de neopreno y máscara de buceo
    ctx.fillStyle = '#0369a1';
    ctx.beginPath();
    ctx.arc(4, -30, 16, 0, Math.PI * 2);
    ctx.fill();

    // Rostro infantil en el visor
    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    ctx.arc(6, -30, 11, 0, Math.PI * 2);
    ctx.fill();

    // Ojos curiosos
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(9, -32, 2.5, 0, Math.PI * 2);
    ctx.arc(14, -32, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Brillo en los ojos
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(10, -33, 1, 0, Math.PI * 2);
    ctx.arc(15, -33, 1, 0, Math.PI * 2);
    ctx.fill();

    // Sonrisa feliz
    ctx.strokeStyle = '#c2410c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(11, -27, 4, 0.1, Math.PI - 0.1);
    ctx.stroke();

    // Máscara de buceo transparente con marco de silicona
    ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(4, -38, 16, 15, 6);
    ctx.fill();
    ctx.stroke();

    // Regulador / Boquilla de buceo con latiguillo de aire
    ctx.fillStyle = '#334155';
    ctx.fillRect(10, -23, 7, 5);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(10, -21);
    ctx.quadraticCurveTo(-2, -18, -12, -26);
    ctx.stroke();

    // 8. Brazos: uno sosteniendo la linterna submarina o herramienta activa
    ctx.save();
    ctx.translate(6, -10);
    const armWave = p.isMoving ? -cosCycle * 0.4 : Math.sin(p.idlePhase) * 0.15;
    ctx.rotate(armWave);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(-3, 0, 6, 16);

    // Herramienta activa o Linterna de Buceo
    ctx.translate(0, 16);
    if (this.selectedTool) {
      let toolEmoji = '🌿';
      if (this.selectedTool === 'brush') toolEmoji = '🧽';
      else if (this.selectedTool === 'scanner') toolEmoji = '🌡️';
      else if (this.selectedTool === 'medicine') toolEmoji = '💊';
      ctx.font = '16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(toolEmoji, 6, 4);
    } else {
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(0, -2, 10, 6); // Linterna dorada
    }
    ctx.restore();

    ctx.restore();
  }

  _renderBubbles(ctx) {
    ctx.save();
    for (const b of this.bubbles) {
      ctx.fillStyle = `rgba(224, 242, 254, ${b.alpha})`;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  _renderCareParticles(ctx) {
    ctx.save();
    for (const p of this.careParticles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color.replace(/[\d\.]+\)$/, `${alpha})`);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _renderAlarmOverlay(ctx) {
    const pulse = Math.sin(this.alarmFlashPhase) * 0.5 + 0.5;
    ctx.save();
    ctx.fillStyle = `rgba(239, 68, 68, ${pulse * 0.22})`;
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.strokeStyle = `rgba(239, 68, 68, ${pulse * 0.8})`;
    ctx.lineWidth = 10;
    ctx.strokeRect(0, 0, this.width, this.height);
    ctx.restore();
  }

  /**
   * Overlays de pantalla: Sonar Acústico, Bitácora Marina Diegética y Radio Submarina
   */
  _renderScreenHUD(ctx) {
    // 1. Sonar Acústico Holográfico en la esquina superior derecha
    this._renderAcousticSonarHUD(ctx);

    // 2. Bitácora Marina Diegética en la parte superior central (CERO choques DOM)
    this._renderMarineCareTabletHUD(ctx);

    // 3. Guía Submarina Didáctica ("Saber qué hacer")
    this._renderCaptainPedagogicalHUD(ctx);

    // 4. Botón didáctico "CONTINUAR MISIÓN"
    if (this.showContinueButton) {
      this._renderContinueButton(ctx);
    }
  }

  /**
   * Sonar Holográfico Acústico Submarino (Estilo Bad 2 Bad: Apocalypse / Subnautica)
   */
  _renderAcousticSonarHUD(ctx) {
    const cx = this.width - 66;
    const cy = 138;
    const r = 50;
    const sweep = this.sonarSweepAngle || 0;

    ctx.save();
    ctx.translate(cx, cy);

    // 1. Bisel exterior de titanio cepillado con pernos hexagonales
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.stroke();

    // 8 Pernos hexagonales alrededor del bisel
    for (let bolt = 0; bolt < 8; bolt++) {
      const bAngle = (bolt * Math.PI) / 4;
      const bx = Math.cos(bAngle) * (r + 2);
      const by = Math.sin(bAngle) * (r + 2);
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(bx, by, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Fondo de pantalla fosforescente táctica
    const bgGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, r);
    bgGrad.addColorStop(0, 'rgba(2, 44, 34, 0.96)');
    bgGrad.addColorStop(0.75, 'rgba(6, 78, 59, 0.94)');
    bgGrad.addColorStop(1, 'rgba(2, 26, 20, 0.98)');
    ctx.fillStyle = bgGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Anillo exterior brillante cian
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    // 3. Anillos concéntricos de rango de sonar (10m, 20m, 30m)
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2);
    ctx.arc(0, 0, r * 0.65, 0, Math.PI * 2);
    ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
    ctx.stroke();

    // Etiquetas métricas de alcance en anillos
    ctx.font = 'bold 6.5px monospace';
    ctx.fillStyle = 'rgba(52, 211, 153, 0.55)';
    ctx.textAlign = 'left';
    ctx.fillText('10m', 2, -r * 0.35 + 5);
    ctx.fillText('20m', 2, -r * 0.65 + 5);

    // Retícula táctica en cruz con marcas milimétricas
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.2)';
    ctx.beginPath();
    ctx.moveTo(-r + 4, 0); ctx.lineTo(r - 4, 0);
    ctx.moveTo(0, -r + 4); ctx.lineTo(0, r - 4);
    ctx.stroke();

    // 4. Haz de barrido acústico con estela fosforescente exponencial (Decay)
    const sweepFanAngle = 0.65;
    const fanGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
    fanGrad.addColorStop(0, 'rgba(52, 211, 153, 0.45)');
    fanGrad.addColorStop(0.8, 'rgba(16, 185, 129, 0.2)');
    fanGrad.addColorStop(1, 'rgba(5, 150, 105, 0)');
    ctx.fillStyle = fanGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r - 2, sweep - sweepFanAngle, sweep);
    ctx.closePath();
    ctx.fill();

    // Línea de barrido nítida en el frente
    ctx.strokeStyle = '#6ee7b7';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(sweep) * (r - 2), Math.sin(sweep) * (r - 2));
    ctx.stroke();

    // 5. Puntos cardinales del sonar submarino
    ctx.font = 'bold 8.5px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ef4444';
    ctx.fillText('N', 0, -r + 11);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
    ctx.fillText('S', 0, r - 4);
    ctx.fillText('E', r - 7, 3);
    ctx.fillText('W', -r + 8, 3);

    // 6. Blips de los 6 Hábitats Marinos en el sonar
    const maxSonarRange = 680;
    const sonarScale = (r - 8) / maxSonarRange;
    let closestDist = Infinity;
    let closestZoneName = 'Santuario';
    let targetZoneDist = Infinity;
    const currentOrder = (this.orders && this.orders[this.currentStepIndex]) ? this.orders[this.currentStepIndex] : null;

    AQUARIUM_ZONES.forEach((z) => {
      const zx = this.width * z.xRatio;
      const zy = this.height * z.yRatio;
      const dx = zx - this.player.x;
      const dy = zy - this.player.y;
      const dist = Math.hypot(dx, dy);

      if (dist < closestDist) {
        closestDist = dist;
        closestZoneName = z.title;
      }

      const isTarget = currentOrder && (currentOrder.speciesId === z.id || currentOrder.species === z.id);
      if (isTarget) {
        targetZoneDist = dist;
      }

      const angle = Math.atan2(dy, dx);
      const blipDist = Math.min(r - 7, dist * sonarScale);
      const bx = Math.cos(angle) * blipDist;
      const by = Math.sin(angle) * blipDist;

      // Color del blip según estado clínico
      ctx.fillStyle = isTarget ? '#facc15' : (this.alarmActive ? '#ef4444' : z.color);
      ctx.beginPath();
      ctx.arc(bx, by, isTarget ? 4.5 : 3.0, 0, Math.PI * 2);
      ctx.fill();

      if (isTarget) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(bx, by, 7 + (this.waterTime * 12) % 6, 0, Math.PI * 2);
        ctx.stroke();
      }
    });

    // 7. Marcador central del Buzo con cono de visión
    const facingAngle = this.player.facing > 0 ? 0 : Math.PI;
    ctx.fillStyle = 'rgba(52, 211, 153, 0.28)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 18, facingAngle - 0.45, facingAngle + 0.45);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.rotate(facingAngle);
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-4, -4);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore(); // Sonar

    // 8. Placa telemétrica táctica inferior
    ctx.save();
    ctx.translate(cx, cy + r + 11);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.strokeStyle = this.alarmActive ? '#ef4444' : '#10b981';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-58, -8, 116, 17, 6);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 8.5px monospace';
    ctx.fillStyle = this.alarmActive ? '#fca5a5' : '#6ee7b7';
    ctx.textAlign = 'center';
    const meters = Math.round((currentOrder ? targetZoneDist : closestDist) / 24);
    const label = currentOrder ? (currentOrder.speciesName || 'Objetivo') : closestZoneName;
    ctx.fillText(`📡 ${meters}m · ${label.slice(0, 11)}`, 0, 3.5);
    ctx.restore();
  }

  /**
   * Bitácora Marina Diegética / Tablet Impermeable de Cuidados (Top-Center)
   */
  _renderMarineCareTabletHUD(ctx) {
    if (!this.orders || this.orders.length === 0) return;

    const span = this.orders.length;
    const slotW = 74;
    const slotGap = 8;
    const totalW = span * slotW + (span - 1) * slotGap + 28;
    const barH = 46;
    const cx = this.width / 2;
    const cy = Math.max(56, Math.min(68, this.height * 0.12));

    ctx.save();
    ctx.translate(cx - totalW / 2, cy - barH / 2);

    // 1. Chasis robusto de campo (Rugged Field Tablet)
    // Esquinas con bumpers de absorción de impacto
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.roundRect(-3, -3, totalW + 6, barH + 6, 12);
    ctx.fill();

    // Pernos hexagonales en las esquinas del chasis
    ctx.fillStyle = '#64748b';
    for (const [px, py] of [[3, 3], [totalW - 3, 3], [3, barH - 3], [totalW - 3, barH - 3]]) {
      ctx.beginPath();
      ctx.arc(px, py, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Carcasa principal
    const tabletGrad = ctx.createLinearGradient(0, 0, 0, barH);
    if (this.alarmActive) {
      tabletGrad.addColorStop(0, '#7f1d1d');
      tabletGrad.addColorStop(0.5, '#450a0a');
      tabletGrad.addColorStop(1, '#1e1b4b');
    } else {
      tabletGrad.addColorStop(0, '#0f172a');
      tabletGrad.addColorStop(0.5, '#1e293b');
      tabletGrad.addColorStop(1, '#0f172a');
    }

    ctx.fillStyle = tabletGrad;
    ctx.strokeStyle = this.alarmActive ? '#ef4444' : '#0284c7';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(0, 0, totalW, barH, 9);
    ctx.fill();
    ctx.stroke();

    // Barra de estado superior de la tablet (Batería y Sensores)
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('🔋 98% · 📡 OK · PROF -14.2m', 10, -5);

    // Título sobre la placa
    ctx.fillStyle = this.alarmActive ? '#fca5a5' : '#e0f2fe';
    ctx.font = 'bold 9px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    const titleText = this.alarmActive
      ? '🚨 ¡ALERTA! ORDEN REORDENADA'
      : '📋 BITÁCORA · PLAN DE CUIDADOS';
    ctx.fillText(titleText, totalW / 2 + 25, -5);

    // Casillas de las órdenes
    const startX = 14;
    for (let i = 0; i < span; i++) {
      const sx = startX + i * (slotW + slotGap);
      const sy = 5;
      const isCompleted = i < this.currentStepIndex;
      const isCurrent = i === this.currentStepIndex;
      const ord = this.orders[i];

      // Fondo del slot
      ctx.fillStyle = isCompleted ? '#064e3b' : (isCurrent ? '#0c4a6e' : 'rgba(15, 23, 42, 0.75)');
      ctx.strokeStyle = isCompleted ? '#10b981' : (isCurrent ? '#facc15' : '#334155');
      ctx.lineWidth = isCurrent ? 2.5 : 1.6;
      ctx.beginPath();
      ctx.roundRect(sx, sy, slotW, barH - 10, 7);
      ctx.fill();
      ctx.stroke();

      // Halo pulsante en el paso activo
      if (isCurrent) {
        const pulse = Math.sin(this.waterTime * 6) * 0.5 + 0.5;
        ctx.strokeStyle = `rgba(250, 204, 21, ${0.4 + pulse * 0.5})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(sx - 2, sy - 2, slotW + 4, barH - 6, 8);
        ctx.stroke();
      }

      // Contenido del slot: Herramienta ➔ Especie
      ctx.font = '14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ord.toolEmoji || '🌿', sx + 16, sy + (barH - 10) * 0.44);

      ctx.fillStyle = isCompleted ? '#34d399' : '#e2e8f0';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText('➔', sx + 37, sy + (barH - 10) * 0.44);

      ctx.font = '14px sans-serif';
      ctx.fillText(ord.speciesEmoji || '🐢', sx + 57, sy + (barH - 10) * 0.44);

      // Estado inferior: ✔ OK o 1º/2º
      ctx.font = 'bold 8px "Fredoka", sans-serif';
      ctx.fillStyle = isCompleted ? '#34d399' : (isCurrent ? '#fde047' : '#94a3b8');
      ctx.fillText(isCompleted ? '✔ LISTO' : `${i + 1}º Paso`, sx + slotW * 0.5, sy + barH - 16);
    }

    ctx.restore();
  }

  _renderCaptainPedagogicalHUD(ctx) {
    const currentOrder = (this.orders && this.orders[this.currentStepIndex]) ? this.orders[this.currentStepIndex] : null;

    let title = '';
    let detail = '';

    if (this.state === 'PREVIEW' || this.state === 'PREVIEW_ORDERS') {
      title = '👀 MEMORIZA EL PLAN DE CUIDADO';
      detail = 'Observa las especies y las herramientas antes de comenzar la inmersión.';
    } else if (this.alarmActive) {
      title = '🚨 ¡PRIORIDAD CAMBIADA!';
      detail = `Atiende de inmediato a ${currentOrder ? currentOrder.speciesName : 'la especie urgente'}.`;
    } else if (!this.selectedTool && currentOrder) {
      title = `👉 PASO ${this.currentStepIndex + 1}: ELIGE HERRAMIENTA`;
      detail = `Toca ${currentOrder.toolEmoji} ${currentOrder.toolName || 'la herramienta'} en el dock inferior.`;
    } else if (currentOrder && this.selectedTool !== currentOrder.tool && this.selectedTool !== currentOrder.toolId) {
      title = '💡 HERRAMIENTA DISTINTA';
      detail = `Usa ${currentOrder.toolEmoji} ${currentOrder.toolName} para atender a ${currentOrder.speciesName}.`;
    } else if (currentOrder) {
      title = `🎯 ¡HERRAMIENTA LISTA!`;
      detail = `Nada hacia ${currentOrder.speciesEmoji} ${currentOrder.speciesName} o tócala en el arrecife para cuidarla.`;
    } else {
      title = '🌟 ¡SANTUARIO PROTEGIDO!';
      detail = 'Todas las especies han recibido su atención ecológica.';
    }

    const combinedMsg = `${title}: ${detail}`;
    if (this._lastPedagogicalMsg !== combinedMsg) {
      this._lastPedagogicalMsg = combinedMsg;
      if (typeof this.options.onInstructionChange === 'function') {
        this.options.onInstructionChange({ title, detail, alarm: this.alarmActive });
      }
    }
  }

  _renderContinueButton(ctx) {
    const btnW = 240;
    const btnH = 50;
    const btnX = (this.width - btnW) * 0.5;
    const btnY = this.height * 0.84;

    ctx.save();
    ctx.shadowColor = '#10b981';
    ctx.shadowBlur = 24;

    const btnGrad = ctx.createLinearGradient(btnX, btnY, btnX, btnY + btnH);
    btnGrad.addColorStop(0, '#34d399');
    btnGrad.addColorStop(1, '#059669');

    ctx.fillStyle = btnGrad;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(btnX, btnY, btnW, btnH, 25);
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.font = "bold 16px 'Outfit', sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('¡CONTINUAR MISIÓN! ➔', this.width * 0.5, btnY + btnH * 0.5);

    ctx.restore();
  }
}
