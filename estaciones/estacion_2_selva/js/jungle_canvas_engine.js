/**
 * Neuroaventura: JungleCanvasEngine (Estación 2 - Selva de los Animales)
 * Motor 2.5D / Pseudo-3D en Canvas con proyección en perspectiva, cámara de
 * seguimiento suave (lerp), avatar de niño explorador con controles directos
 * (Joystick táctil virtual, teclado WASD/flechas y toque/click en sendero),
 * ciclo de caminata articulado, partículas atmosféricas y balizas de sonido espacial.
 */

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

    // Mundo en coordenadas 2.5D (X: longitud del sendero del Bosque Seco Tropical, Y: elevación/profundidad)
    this.worldWidth = 3600;
    this.worldHeight = 1600;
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

    // Cámara con interpolación suave (Lerp + Look-ahead sutil)
    this.camera = {
      x: 240,
      y: 430,
      targetX: 240,
      targetY: 430,
      lerpSpeed: 0.085,
      zoom: 1.0,
      targetZoom: 1.0
    };

    // Spritesheet del explorador para renderizado 2.5D
    this.spriteSheet = null;
    this.spriteLoaded = false;
    if (typeof Image !== 'undefined') {
      this.spriteSheet = new Image();
      this.spriteSheet.onload = () => {
        this.spriteLoaded = true;
      };
      this.spriteSheet.src = 'assets/jungle-expedition-sprites.png';
    }

    // Avatar del Niño Guardián Juvenil con soporte de profundidad 2.5D y físicas elásticas (Spring)
    this.player = {
      x: 220,
      y: 430,
      vx: 0,
      vy: 0,
      speed: 205, // px/s (ligero y ágil al estilo A Short Hike)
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

    // Vegetación y rocas escénicas con profundidad 2.5D
    this.scenicFlora = [
      { x: 130, y: 435, type: 'fern', scale: 1.1 },
      { x: 290, y: 535, type: 'rock', scale: 0.95 },
      { x: 540, y: 430, type: 'bromeliad', scale: 1.0 },
      { x: 670, y: 545, type: 'fern', scale: 1.25 },
      { x: 890, y: 440, type: 'rock', scale: 1.1 },
      { x: 1110, y: 535, type: 'fern', scale: 1.15 },
      { x: 1420, y: 445, type: 'bromeliad', scale: 1.05 },
      { x: 1560, y: 550, type: 'rock', scale: 1.2 },
      { x: 1830, y: 430, type: 'fern', scale: 1.2 },
      { x: 1980, y: 540, type: 'bromeliad', scale: 1.1 }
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
      { x: 420, y: 370, r: 26 },
      { x: 740, y: 410, r: 25 },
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

    // Balizas acústicas de fauna auténtica distribuidas por los senderos transitables
    this.soundBeacons = [
      {
        id: 'beacon_1',
        x: 680,
        y: 340,
        triggered: false,
        soundRings: [],
        animal: null,
        defaultAnimal: {
          id: 'toucan',
          name: 'Tucán Toco',
          emoji: '🦜',
          scientific: 'Ramphastos toco',
          realPhoto: 'assets/real_toucan_photo.svg',
          fact: 'Su enorme pico colorido es liviano como una esponja y le sirve para alcanzar frutas exóticas y refrescar su cuerpo en la selva.'
        },
        label: 'Copa del Gran Ceibo',
        proximityRadius: 185,
        discoveryRadius: 135,
        proximityCooldown: 4.0,
        lastVocalizeTime: -10,
        isPlayerNear: false,
        discovered: false,
        inspectAnimationTimer: 0,
        trackType: 'bird'
      },
      {
        id: 'beacon_2',
        x: 1280,
        y: 510,
        triggered: false,
        soundRings: [],
        animal: null,
        defaultAnimal: {
          id: 'monkey',
          name: 'Mono Aullador Rojo',
          emoji: '🐒',
          scientific: 'Alouatta seniculus',
          realPhoto: 'assets/real_howler_photo.svg',
          fact: 'Tiene un hueso hioides especial en su cuello que actúa como megáfono natural, haciendo que sus aullidos retumben a kilómetros.'
        },
        label: 'Bambuzal y Lianas',
        proximityRadius: 185,
        discoveryRadius: 135,
        proximityCooldown: 4.0,
        lastVocalizeTime: -10,
        isPlayerNear: false,
        discovered: false,
        inspectAnimationTimer: 0,
        trackType: 'paw'
      },
      {
        id: 'beacon_3',
        x: 1480,
        y: 310,
        triggered: false,
        soundRings: [],
        animal: null,
        defaultAnimal: {
          id: 'macaw',
          name: 'Guacamayo Rojo',
          emoji: '🦜',
          scientific: 'Ara macao',
          realPhoto: 'assets/real_macaw_photo.svg',
          fact: 'Sus plumas brillantes rojas, amarillas y azules decoran las copas más altas y vuela en parejas fieles de por vida.'
        },
        label: 'Mirador del Dosel Selvático',
        proximityRadius: 185,
        discoveryRadius: 135,
        proximityCooldown: 4.0,
        lastVocalizeTime: -10,
        isPlayerNear: false,
        discovered: false,
        inspectAnimationTimer: 0,
        trackType: 'bird'
      },
      {
        id: 'beacon_4',
        x: 2150,
        y: 780,
        triggered: false,
        soundRings: [],
        animal: null,
        defaultAnimal: {
          id: 'frog',
          name: 'Rana Calzonuda de Ojos Rojos',
          emoji: '🐸',
          scientific: 'Agalychnis callidryas',
          realPhoto: 'assets/real_dart_frog_photo.svg',
          fact: 'Duerme bajo grandes hojas húmedas y abre sus enormes ojos rojos para sorprender a los depredadores cuando llueve.'
        },
        label: 'Orilla del Humedal Tropical',
        proximityRadius: 185,
        discoveryRadius: 135,
        proximityCooldown: 4.0,
        lastVocalizeTime: -10,
        isPlayerNear: false,
        discovered: false,
        inspectAnimationTimer: 0,
        trackType: 'frog'
      },
      {
        id: 'beacon_5',
        x: 2980,
        y: 680,
        triggered: false,
        soundRings: [],
        animal: null,
        defaultAnimal: {
          id: 'jaguar',
          name: 'Jaguar del Bosque Tropical',
          emoji: '🐆',
          scientific: 'Panthera onca',
          realPhoto: 'assets/real_jaguar_photo.svg',
          fact: 'El felino más fuerte y majestuoso de América. Es un nadador excelente que patrulla con pisadas silenciosas entre los templos antiguos.'
        },
        label: 'Altar de Ruinas Antiguas',
        proximityRadius: 185,
        discoveryRadius: 135,
        proximityCooldown: 4.0,
        lastVocalizeTime: -10,
        isPlayerNear: false,
        discovered: false,
        inspectAnimationTimer: 0,
        trackType: 'feline'
      }
    ];

    // Grupos de encuentros activos de 3 animales en el Nivel 1
    this.activeEncounters = [];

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

    // Partículas (polvo de pasos, luciérnagas, polen dorado)
    this.particles = [];
    this.fireflies = [];
    this.leaves = [];
    this._initAmbientParticles();

    // Eventos y listeners
    this._bindControls();
    this.resize(this.canvas.clientWidth || 960, this.canvas.clientHeight || 540);
  }

  _initAmbientParticles() {
    // Luciérnagas y polen flotante
    for (let i = 0; i < 35; i++) {
      this.fireflies.push({
        x: Math.random() * this.worldWidth,
        y: 120 + Math.random() * 450,
        radius: 1.5 + Math.random() * 2.5,
        alpha: 0.3 + Math.random() * 0.7,
        phase: Math.random() * Math.PI * 2,
        speedX: -10 + Math.random() * 20,
        speedY: -8 + Math.random() * 16,
        color: Math.random() > 0.4 ? 'rgba(254, 240, 138, ' : 'rgba(167, 243, 208, '
      });
    }

    // Hojas y motas de algodón de ceibo cayendo con la brisa
    for (let i = 0; i < 24; i++) {
      this.leaves.push({
        x: Math.random() * this.worldWidth,
        y: Math.random() * 560,
        vx: 15 + Math.random() * 25,
        vy: 18 + Math.random() * 28,
        angle: Math.random() * Math.PI * 2,
        vAngle: -1.2 + Math.random() * 2.4,
        size: 5 + Math.random() * 6,
        color: i % 3 === 0 ? '#facc15' : (Math.random() > 0.5 ? '#15803d' : '#84cc16')
      });
    }

    // Polen dorado y esporas flotantes del bosque seco tropical con profundidad Parallax
    for (let i = 0; i < 48; i++) {
      this.pollenSpores.push({
        x: Math.random() * this.worldWidth,
        y: 110 + Math.random() * 980,
        radius: 1.2 + Math.random() * 2.8,
        alpha: 0.25 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
        parallax: 0.82 + Math.random() * 0.36,
        driftSpeed: 8 + Math.random() * 16,
        tint: i % 4 === 0 ? 'rgba(167, 243, 208, ' : 'rgba(254, 240, 138, '
      });
    }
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

    this.onCanvasClick = (e) => {
      if (this.isPaused || !this.isRunning) return;
      if (this.joystickActive && (Math.abs(this.input.moveX) > 0.05 || Math.abs(this.input.moveY) > 0.05)) return;

      const rect = this.canvas.getBoundingClientRect();
      const clickScreenX = (e.clientX - rect.left) * (this.width / rect.width);
      const clickScreenY = (e.clientY - rect.top) * (this.height / rect.height);

      // Convertir coordenada de pantalla a coordenada de mundo
      const worldX = clickScreenX + (this.camera.x - this.width / 2);
      const worldY = clickScreenY + (this.camera.y - this.height / 2);

      // 1. Comprobar si tocó directamente sobre una baliza o su tótem de animal (radio de toque generoso para dedos infantiles)
      let clickedBeacon = null;
      for (const b of this.soundBeacons) {
        const bdx = worldX - b.x;
        const bdy = worldY - (b.y - 45); // Centrado en la fauna
        if (Math.hypot(bdx, bdy) < 95) {
          clickedBeacon = b;
          break;
        }
      }

      if (clickedBeacon) {
        const pDist = Math.hypot(this.player.x - clickedBeacon.x, this.player.y - clickedBeacon.y);
        if (pDist <= (clickedBeacon.discoveryRadius || 135) + 35) {
          // Ya está en el radio de observación: examinar directamente
          this._inspectBeacon(clickedBeacon);
          this.player.targetPoint = null;
          this.targetBeaconToInspect = null;
          return;
        } else {
          // Desplazar al explorador hacia el animal y examinar automáticamente al llegar
          this.targetBeaconToInspect = clickedBeacon;
          this.player.targetPoint = { x: clickedBeacon.x, y: clickedBeacon.y + 45 };
          return;
        }
      }

      this.targetBeaconToInspect = null;

      // 2. Movimiento libre en 360° en todo el mapa de la selva (X: 120..3480, Y: 190..1150)
      const clampedX = Math.max(120, Math.min(this.worldWidth - 120, worldX));
      const clampedY = Math.max(190, Math.min(1150, worldY));
      this.player.targetPoint = { x: clampedX, y: clampedY };
    };

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('keydown', this.onKeyDown);
      window.addEventListener('keyup', this.onKeyUp);
    }
    if (this.canvas && typeof this.canvas.addEventListener === 'function') {
      this.canvas.addEventListener('pointerdown', this.onCanvasClick);
      this.canvas.addEventListener('touchstart', (e) => {
        if (e.touches && e.touches[0]) {
          const t = e.touches[0];
          this.onCanvasClick({
            clientX: t.clientX,
            clientY: t.clientY,
            target: e.target
          });
        }
      }, { passive: true });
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
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    if (this.canvas) {
      this.canvas.removeEventListener('pointerdown', this.onCanvasClick);
    }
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

  isObstacleAt(x, y, radius = 12) {
    // 1. Límites estrictos del mundo explorable
    if (x - radius < 80 || x + radius > 3520 || y - radius < 140 || y + radius > 1350) {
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
      // El puente permite cruzar exclusivamente sobre su superficie transitable
      const onBridgeDeck = (x >= 1255 && x <= 1515 && y >= 195 && y <= 245);
      if (onBridgeDeck) {
        return false;
      }
      // Barandillas laterales del puente
      if (x >= 1240 && x <= 1530 && (x < 1255 || x > 1515) && y >= 190 && y <= 250) {
        return true;
      }
      // Agua profunda del río fuera del puente (infranqueable)
      if (Math.abs(y - ry) <= 52 + radius) {
        return true;
      }
    }

    // 4. Laguna profunda de los Humedales (Sector Sur)
    const ldx = x - 2150;
    const ldy = y - 1050;
    if ((ldx * ldx) / (380 * 380) + (ldy * ldy) / (170 * 170) <= 1.0) {
      return true;
    }

    // 5. Troncos de árboles sólidos
    if (this.collisionTrees) {
      for (let i = 0; i < this.collisionTrees.length; i++) {
        const t = this.collisionTrees[i];
        if (Math.hypot(x - t.x, y - t.y) < t.r + radius) {
          return true;
        }
      }
    }

    // 6. Rocas y peñascos sólidos
    if (this.collisionBoulders) {
      for (let i = 0; i < this.collisionBoulders.length; i++) {
        const b = this.collisionBoulders[i];
        if (Math.hypot(x - b.x, y - b.y) < b.r + radius) {
          return true;
        }
      }
    }

    return false;
  }

  update(dt) {
    // 1. Movimiento del jugador con inercia física y aceleración suave
    let moveX = this.input.moveX;
    let moveY = this.input.moveY;

    // Si tiene un destino por click/tap
    if (this.player.targetPoint) {
      const dx = this.player.targetPoint.x - this.player.x;
      const dy = this.player.targetPoint.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 8) {
        moveX = dx / dist;
        moveY = dy / dist;
      } else {
        this.player.targetPoint = null;
        moveX = 0;
        moveY = 0;
      }
    }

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
      this.player.walkPhase += dt * (8.5 + currentSpeed / 20);

      // Inclinación corporal dinámica según inercia de zancada
      const targetLean = (this.player.vx / this.player.speed) * 0.12;
      this.player.leanAngle += (targetLean - this.player.leanAngle) * Math.min(1, dt * 9);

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

    // Confinar al mundo transitable delimitado por densa vegetación perimetral
    this.player.x = Math.max(80, Math.min(this.worldWidth - 80, this.player.x));
    this.player.y = Math.max(140, Math.min(1350, this.player.y));

    // Si tiene un destino automático hacia un animal para examinar:
    if (this.targetBeaconToInspect) {
      const distToBeacon = Math.hypot(this.player.x - this.targetBeaconToInspect.x, this.player.y - this.targetBeaconToInspect.y);
      if (distToBeacon <= 135) {
        this._inspectBeacon(this.targetBeaconToInspect);
        this.targetBeaconToInspect = null;
        this.player.targetPoint = null;
      }
    }

    // Cálculo dinámico de escala según la profundidad en perspectiva 2.5D:
    // 0.88 en el río/dosel norte lejano hasta 1.30 en el humedal/ruinas sur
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

    // Giro continuo del radar táctico holográfico (estilo Bad2Bad)
    this.radarSweepAngle = (this.radarSweepAngle || 0) + dt * 2.8;
    if (this.feedbackEffectTimer > 0) this.feedbackEffectTimer -= dt;

    // 3. Actualizar balizas, ondas de sonido y acústica espacial interactiva
    const px = this.player.x;
    const py = this.player.y;
    const now = this.elapsedTime || 0;

    this.soundBeacons.forEach((b, idx) => {
      // Temporizador de animación de examen interactivo y canto
      if (b.inspectAnimationTimer > 0) {
        b.inspectAnimationTimer -= dt;
      }
      if (b.singingTimer > 0) {
        b.singingTimer = Math.max(0, b.singingTimer - dt);
      }
      if (b.celebrationTimer > 0) {
        b.celebrationTimer = Math.max(0, b.celebrationTimer - dt);
      }

      // Respiración orgánica y resorte elástico (Squash & Stretch) de cada animal
      b.breathPhase = (b.breathPhase || 0) + dt * 3.1;
      const bTargetX = 1.0 + Math.sin(b.breathPhase) * 0.032;
      const bTargetY = 1.0 - Math.sin(b.breathPhase) * 0.032;
      b.springVelX = (b.springVelX || 0) + (bTargetX - (b.springScaleX || 1)) * 150 * dt;
      b.springVelY = (b.springVelY || 0) + (bTargetY - (b.springScaleY || 1)) * 150 * dt;
      b.springVelX *= Math.max(0, 1 - 11 * dt);
      b.springVelY *= Math.max(0, 1 - 11 * dt);
      b.springScaleX = (b.springScaleX || 1) + b.springVelX * dt;
      b.springScaleY = (b.springScaleY || 1) + b.springVelY * dt;

      // Ondas acústicas expansivas
      for (let i = b.soundRings.length - 1; i >= 0; i--) {
        const ring = b.soundRings[i];
        ring.radius += dt * 90;
        ring.alpha -= dt * 0.45;
        if (ring.alpha <= 0) {
          b.soundRings.splice(i, 1);
        }
      }

      // Proximidad acústica con el niño explorador
      const dx = b.x - px;
      const dy = (b.y - py) * 1.25;
      const dist = Math.hypot(dx, dy);
      const isNear = dist < (b.proximityRadius || 185);

      // Vocalización interactiva solo cuando el niño entra en su radio o tras enfriamiento
      if (isNear && (!b.isPlayerNear || (now - (b.lastVocalizeTime || 0) > (b.proximityCooldown || 4.0)))) {
        if (this.player.state === 'exploring' || this.player.state === 'listening') {
          this._triggerPositionalBeaconVocalization(b, dx, dy, dist);
        }
      }
      b.isPlayerNear = isNear;

      // Intervención del tutorial cuando el niño se acerca al animal
      if (!this.recallMode && dist < (b.discoveryRadius || 135) && !b.discovered) {
        if (this.options && typeof this.options.onBeaconDiscovery === 'function') {
          b.discovered = true;
          this.options.onBeaconDiscovery(b, idx);
        }
      }
    });

    // Actualización periódica suave del paisaje sonoro espacial (río y dosel)
    this.spatialAudioTimer = (this.spatialAudioTimer || 0) + dt;
    if (this.spatialAudioTimer >= 0.08) {
      this.spatialAudioTimer = 0;
      this._updateEnvironmentalSpatialAudio(px, py);
    }

    // 3.5. Comprobar encuentros activos de grupos de 3 animales en Nivel 1
    if (this.options.onEncounterTrigger && this.activeEncounters && this.activeEncounters.length > 0) {
      for (let i = 0; i < this.activeEncounters.length; i++) {
        const enc = this.activeEncounters[i];
        if (!enc.triggered && !enc.completed) {
          const dist = Math.hypot(px - enc.x, py - enc.y);
          if (dist <= 140) {
            enc.triggered = true;
            this.options.onEncounterTrigger(enc);
            break;
          }
        }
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

    // Hojas reactivas al campo de viento orgánico
    const windBoost = this.windField ? (0.8 + this.windField.gustIntensity * 1.4) : 1.0;
    this.leaves.forEach(l => {
      l.x += (l.vx * windBoost + Math.sin(this.elapsedTime * 2 + l.y * 0.02) * 14) * dt;
      l.y += l.vy * dt;
      l.angle += l.vAngle * dt;
      if (l.y > 720) {
        l.y = -20;
        l.x = Math.random() * this.worldWidth;
      }
      if (l.x > this.worldWidth) l.x = 0;
    });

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
    const animal = beacon.animal || beacon.defaultAnimal;
    if (!animal) return;

    beacon.inspectAnimationTimer = 1.4;
    beacon.lastVocalizeTime = this.elapsedTime || 0;

    // Disparar destellos de inspección y notas musicales
    for (let i = 0; i < 14; i++) {
      this.particles.push({
        x: beacon.x + (Math.random() - 0.5) * 45,
        y: beacon.y - 50 + (Math.random() - 0.5) * 35,
        vx: (Math.random() - 0.5) * 70,
        vy: -35 - Math.random() * 55,
        radius: 3 + Math.random() * 2.5,
        alpha: 1.0,
        color: Math.random() > 0.5 ? 'rgba(254, 240, 138, ' : 'rgba(56, 189, 248, '
      });
    }

    beacon.soundRings.push({ radius: 12, alpha: 1.0 });
    beacon.soundRings.push({ radius: 34, alpha: 0.85 });

    const AudioEngineInstance = (typeof window !== 'undefined' && window.audioEngine) ||
      (typeof globalThis !== 'undefined' && globalThis.audioEngine);
    if (AudioEngineInstance) {
      if (typeof AudioEngineInstance.playSequenceStep === 'function') {
        AudioEngineInstance.playSequenceStep();
      }
      if (typeof AudioEngineInstance.playAnimalSound === 'function') {
        AudioEngineInstance.playAnimalSound(animal.id);
      }
    }

    if (this.options && typeof this.options.onAnimalInspect === 'function') {
      this.options.onAnimalInspect(animal.id, beacon);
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
    this.camera.x = 240;
    this.camera.y = 430;
    this.camera.targetX = 240;
    this.camera.targetY = 430;
    this.soundBeacons.forEach(b => {
      b.triggered = false;
      b.soundRings = [];
      b.animal = null;
      b.lastVocalizeTime = -10;
      b.isPlayerNear = false;
      b.inspectAnimationTimer = 0;
    });
  }

  // =========================================================================
  // PIPELINE DE RENDERIZADO 2.5D CON PROFUNDIDAD Y ORDENAMIENTO Z
  // =========================================================================
  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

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

    // Indicador táctil de destino en el sendero (Tap-to-Move)
    if (this.player.targetPoint) {
      this._renderTapTargetMarker(ctx, this.player.targetPoint);
    }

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

      // Franja de polvo de arcilla tenue
      ctx.beginPath(); pathFn();
      ctx.lineWidth = Math.max(1.8, widthInner * 0.14);
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.16)';
      ctx.stroke();
      ctx.restore();
    };

    // A. Sendero Principal (Tutorial y Nivel 1)
    // Conecta Cabaña (120, 430) -> Baliza 1 (480, 390) -> Baliza 2 (1040, 410) -> Baliza 3 (1640, 390) -> Baliza 4 (2240, 410) -> Baliza 5 (2840, 400) -> Mirador (3300, 430)
    drawTrailPath(() => {
      ctx.moveTo(120, 430);
      ctx.bezierCurveTo(340, 400, 480, 410, 780, 420);
      ctx.bezierCurveTo(1040, 430, 1380, 390, 1680, 410);
      ctx.bezierCurveTo(1980, 430, 2260, 395, 2560, 415);
      ctx.bezierCurveTo(2840, 435, 3080, 410, 3320, 430);
    }, 114, 92, 60);

    // B. Sendero Norte (Río Amazonas y Dosel Alto - Nivel 2)
    // Se bifurca desde x: 880, y: 415 hacia el norte cruzando el puente sobre el río
    drawTrailPath(() => {
      ctx.moveTo(880, 415);
      ctx.bezierCurveTo(920, 320, 1100, 230, 1245, 220);
      // Tras el puente (1520, 220) continúa hacia el claro de dosel
      ctx.moveTo(1520, 220);
      ctx.bezierCurveTo(1740, 210, 2050, 240, 2350, 215);
    }, 84, 68, 44);

    // C. Sendero Sur (Ruinas Antiguas y Humedal - Nivel 3)
    // Se bifurca desde x: 1450, y: 410 hacia el sur bordeando la laguna
    drawTrailPath(() => {
      ctx.moveTo(1450, 410);
      ctx.bezierCurveTo(1520, 580, 1680, 840, 1850, 960);
      ctx.bezierCurveTo(2100, 1180, 2520, 1180, 2780, 960);
      ctx.bezierCurveTo(2940, 820, 3080, 560, 3180, 430);
    }, 90, 72, 46);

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
    this.soundBeacons.forEach((beacon, idx) => {
      ctx.save();
      ctx.translate(beacon.x, beacon.y);

      // 1. Huellas y rastros en el suelo que conducen a cada hábitat
      this._renderBeaconGroundTracks(ctx, beacon, time);

      // 2. Sombra orgánica en el suelo de la selva
      ctx.fillStyle = 'rgba(12, 38, 22, 0.35)';
      ctx.beginPath();
      ctx.ellipse(0, 14, 34, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      // 3. Tótem de piedra tallada y madera envejecida con musgo
      ctx.fillStyle = '#451a03';
      ctx.fillRect(-7, -38, 14, 48);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-5, -36, 10, 44);

      // Franja de musgo verde
      ctx.fillStyle = '#65a30d';
      ctx.beginPath();
      ctx.ellipse(0, -10, 8, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // 4. Linterna solar marina / Baliza de expedición
      const isLit = beacon.triggered;
      const glowGrad = ctx.createRadialGradient(0, -42, 2, 0, -42, 30);
      glowGrad.addColorStop(0, isLit ? 'rgba(52, 211, 153, 0.95)' : 'rgba(245, 158, 11, 0.85)');
      glowGrad.addColorStop(0.5, isLit ? 'rgba(16, 185, 129, 0.35)' : 'rgba(217, 119, 6, 0.25)');
      glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(0, -42, 30, 0, Math.PI * 2);
      ctx.fill();

      // Cristal de la linterna
      ctx.fillStyle = isLit ? '#10b981' : '#f59e0b';
      ctx.beginPath();
      ctx.arc(0, -42, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Número de baliza
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(idx + 1), 0, -38);

      // 5. Ondas acústicas expansivas
      beacon.soundRings.forEach(ring => {
        ctx.strokeStyle = `rgba(52, 211, 153, ${ring.alpha})`;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(0, -42, ring.radius, ring.radius * 0.65, 0, 0, Math.PI * 2);
        ctx.stroke();
      });

      // 6. Animal selvático visible en su hábitat con animación de inspección
      const activeAnimal = beacon.animal || beacon.defaultAnimal;
      if (activeAnimal) {
        this._renderAnimalOnBeacon(ctx, { ...beacon, animal: activeAnimal }, time);
      }

      // 7. Prompt interactivo flotante en el mundo cuando el explorador está cerca
      const pDist = Math.hypot(this.player.x - beacon.x, this.player.y - beacon.y);
      if (pDist < 165) {
        this._renderInspectionPrompt(ctx, beacon, pDist, time);
      }

      ctx.restore();
    });
  }

  /**
   * Renderiza huellas naturales en el suelo según el tipo de fauna
   */
  _renderBeaconGroundTracks(ctx, beacon, time) {
    const type = beacon.trackType || 'paw';
    ctx.save();
    if (type === 'bird') {
      // Huellas de garras de tres dedos de tucán/guacamayo
      ctx.strokeStyle = 'rgba(69, 26, 3, 0.55)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) {
        const tx = -28 + i * 26;
        const ty = 20 + (i % 2 === 0 ? 4 : -4);
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx, ty - 7);
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx - 4, ty - 6);
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx + 4, ty - 6);
        ctx.stroke();
      }
    } else if (type === 'paw' || type === 'feline') {
      // Huellas de almohadilla y dedos de felino/mono
      const isFeline = type === 'feline';
      ctx.fillStyle = isFeline ? 'rgba(69, 26, 3, 0.65)' : 'rgba(59, 28, 6, 0.5)';
      const scale = isFeline ? 1.3 : 0.9;
      for (let i = 0; i < 3; i++) {
        const tx = -30 + i * 28;
        const ty = 22 + (i % 2 === 0 ? 5 : -3);
        ctx.beginPath();
        ctx.ellipse(tx, ty, 5 * scale, 4 * scale, 0, 0, Math.PI * 2);
        ctx.fill();
        // 4 dedos
        for (let t = -1.5; t <= 1.5; t += 1) {
          ctx.beginPath();
          ctx.arc(tx + t * 3.5 * scale, ty - 6 * scale, 1.8 * scale, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (type === 'frog') {
      // Huellas palmeadas pequeñas de rana dardo
      ctx.fillStyle = 'rgba(21, 128, 61, 0.55)';
      for (let i = 0; i < 3; i++) {
        const tx = -26 + i * 24;
        const ty = 22 + (i % 2 === 0 ? 4 : -3);
        ctx.beginPath();
        ctx.ellipse(tx, ty, 3.5, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        for (let t = -1; t <= 1; t += 1) {
          ctx.beginPath();
          ctx.arc(tx + t * 3.2, ty - 4.5, 1.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (type === 'water') {
      // Salpicaduras y ondas de arena húmeda
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 3; i++) {
        const tx = -24 + i * 24;
        const ty = 20;
        ctx.beginPath();
        ctx.ellipse(tx, ty, 7, 3, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /**
   * Prompt interactivo estilo Bad2Bad Apocalypse cuando el explorador se aproxima
   */
  _renderInspectionPrompt(ctx, beacon, dist, time) {
    const pulse = Math.sin(time * 5) * 0.08 + 1.0;
    const isVeryNear = dist < 135;
    ctx.save();

    // 1. Anillo giratorio en el suelo alrededor de la baliza
    ctx.save();
    ctx.strokeStyle = isVeryNear ? '#facc15' : 'rgba(56, 189, 248, 0.7)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([7, 6]);
    ctx.lineDashOffset = -time * 24;
    ctx.beginPath();
    ctx.ellipse(0, 8, 48, 20, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 2. Botón flotante de interacción sobre el animal
    ctx.translate(0, -78);
    ctx.scale(pulse, pulse);

    // Fondo del botón flotante de interacción
    const badgeGrad = ctx.createLinearGradient(-60, 0, 60, 0);
    if (this.recallMode) {
      badgeGrad.addColorStop(0, '#065f46');
      badgeGrad.addColorStop(0.5, '#047857');
      badgeGrad.addColorStop(1, '#059669');
    } else {
      badgeGrad.addColorStop(0, '#1e293b');
      badgeGrad.addColorStop(0.5, '#0f172a');
      badgeGrad.addColorStop(1, '#1e293b');
    }
    ctx.fillStyle = badgeGrad;
    ctx.strokeStyle = isVeryNear ? '#fde047' : '#34d399';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-66, -14, 132, 28, 8);
    ctx.fill();
    ctx.stroke();

    // Texto del prompt
    ctx.font = 'bold 10.5px "Fredoka", sans-serif';
    ctx.fillStyle = isVeryNear ? '#fef08a' : '#ecfdf5';
    ctx.textAlign = 'center';
    const actionLabel = this.recallMode
      ? `🔍 REGISTRAR (${beacon.animal?.name || 'ANIMAL'})`
      : `🐾 EXAMINAR FAUNA`;
    ctx.fillText(actionLabel, 0, 4);

    // Flecha indicadora apuntando hacia abajo
    ctx.fillStyle = isVeryNear ? '#fde047' : '#34d399';
    ctx.beginPath();
    ctx.moveTo(-6, 14);
    ctx.lineTo(6, 14);
    ctx.lineTo(0, 20);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  /**
   * Renderizado artístico y dinámico de los animales de la selva en estilo indie
   */
  _renderAnimalOnBeacon(ctx, beacon, time) {
    const animalId = beacon.animal.id || 'toucan';
    const isInspecting = beacon.inspectAnimationTimer > 0;
    const isSinging = (beacon.singingTimer || 0) > 0;
    const isCelebrating = (beacon.celebrationTimer || 0) > 0;
    const inspectBob = isInspecting
      ? Math.sin(beacon.inspectAnimationTimer * Math.PI * 4) * 12
      : (isCelebrating ? Math.abs(Math.sin(beacon.celebrationTimer * Math.PI * 4)) * 14 : 0);

    ctx.save();
    ctx.translate(0, -56 - inspectBob);
    ctx.scale(beacon.springScaleX || 1.0, beacon.springScaleY || 1.0);

    // Aura bioacústica dorada/esmeralda cuando el animal está cantando
    if (isSinging) {
      ctx.save();
      const singPulse = Math.sin(time * 12) * 0.15 + 0.85;
      const auraGrad = ctx.createRadialGradient(0, -8, 4, 0, -8, 42 * singPulse);
      auraGrad.addColorStop(0, 'rgba(254, 240, 138, 0.65)');
      auraGrad.addColorStop(0.55, 'rgba(52, 211, 153, 0.30)');
      auraGrad.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(0, -8, 42 * singPulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Halo dorado si está siendo examinado activamente
    if (isInspecting) {
      ctx.save();
      ctx.fillStyle = 'rgba(254, 240, 138, 0.45)';
      ctx.beginPath();
      ctx.arc(0, -10, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Despacho según especie (Fauna 100% amazónica)
    if (animalId === 'toucan') {
      this._renderJungleToucan(ctx, time);
    } else if (animalId === 'monkey' || animalId === 'howler') {
      this._renderJungleMonkey(ctx, time);
    } else if (animalId === 'jaguar') {
      this._renderJungleJaguar(ctx, time);
    } else if (animalId === 'macaw' || animalId === 'dolphin') {
      this._renderJungleMacaw(ctx, time);
    } else if (animalId === 'frog' || animalId === 'dart_frog' || animalId === 'booby') {
      this._renderJungleFrog(ctx, time);
    }

    // Cartel pergamino con nombre y notas musicales
    ctx.save();
    ctx.translate(0, -68);

    // Placa de madera artesanal
    ctx.fillStyle = beacon.discovered ? '#ecfdf5' : '#fffdf7';
    ctx.strokeStyle = beacon.discovered ? '#059669' : '#78350f';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-58, -18, 116, 32, 10);
    ctx.fill();
    ctx.stroke();

    // Remaches de latón
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(-50, -2, 2.5, 0, Math.PI * 2);
    ctx.arc(50, -2, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Texto del animal con emoji
    ctx.font = '14px serif';
    ctx.textAlign = 'left';
    ctx.fillText(beacon.animal.emoji || '🎵', -44, 4);

    ctx.font = 'bold 11px "Fredoka", sans-serif';
    ctx.fillStyle = beacon.discovered ? '#047857' : '#065f46';
    ctx.fillText(beacon.animal.name || 'Canto', -22, 3);

    // Animación de notas musicales o check verde de descubierto
    if (beacon.discovered) {
      ctx.font = 'bold 12px sans-serif';
      ctx.fillStyle = '#059669';
      ctx.fillText('✔', 36, 4);
    } else {
      const noteY = Math.sin(time * 4) * 6;
      ctx.font = '13px sans-serif';
      ctx.fillStyle = '#eab308';
      ctx.fillText('🎵', 36, 4 + noteY);
    }
    ctx.restore();
    ctx.restore();
  }

  // 1. TUCÁN PICO IRIS (Ramphastos sulfuratus) - Ilustración Indie Dinámica
  _renderJungleToucan(ctx, time) {
    const bob = Math.sin(time * 5) * 3;
    const beakOpen = Math.abs(Math.sin(time * 6)) * 0.16;

    // Rama tropical de soporte con flores
    ctx.fillStyle = '#592c0c';
    ctx.beginPath();
    ctx.roundRect(-30, 10, 60, 8, 4);
    ctx.fill();

    // Hojas y flor de orquídea
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.ellipse(-26, 14, 8, 4, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.arc(28, 12, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(0, bob);

    // Cola negra con envés rojo vivo
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(-12, 6);
    ctx.lineTo(-28, 26);
    ctx.lineTo(-18, 28);
    ctx.lineTo(-6, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(-14, 12, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Cuerpo compacto negro azabache
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(-4, 0, 18, 15, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Pecho babero amarillo dorado brillante
    const chestGrad = ctx.createLinearGradient(-4, -12, 12, 6);
    chestGrad.addColorStop(0, '#fef08a');
    chestGrad.addColorStop(0.7, '#facc15');
    chestGrad.addColorStop(1, '#ea580c');
    ctx.fillStyle = chestGrad;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.quadraticCurveTo(16, -6, 14, 6);
    ctx.quadraticCurveTo(4, 10, -2, 4);
    ctx.closePath();
    ctx.fill();
    // Borde rojo tenue en la base del babero
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Cabeza y ojo con anillo turquesa
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(6, -14, 11, 0, Math.PI * 2);
    ctx.fill();

    // Anillo ocular azul turquesa
    ctx.fillStyle = '#06b6d4';
    ctx.beginPath();
    ctx.arc(7, -15, 4.8, 0, Math.PI * 2);
    ctx.fill();
    // Ojo y brillo
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.arc(7, -15, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(8, -16, 1, 0, Math.PI * 2);
    ctx.fill();

    // Pico arqueado icónico multicolor (Verde lima, amarillo, naranja, punta celeste)
    ctx.save();
    ctx.translate(14, -14);
    ctx.rotate(-beakOpen);

    const beakGrad = ctx.createLinearGradient(0, -8, 36, 10);
    beakGrad.addColorStop(0, '#84cc16'); // Verde lima
    beakGrad.addColorStop(0.35, '#fde047'); // Amarillo sol
    beakGrad.addColorStop(0.7, '#f97316'); // Naranja
    beakGrad.addColorStop(1, '#0284c7'); // Punta azul
    ctx.fillStyle = beakGrad;

    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.bezierCurveTo(18, -14, 34, -4, 38, 4);
    ctx.bezierCurveTo(24, 6, 8, 4, 0, 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#365314';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Mancha roja característica en el culmen
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.ellipse(26, -2, 6, 2.5, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  // 2. MONO CAPUCHINO (Cebus capucinus) - Ilustración Indie Dinámica
  _renderJungleMonkey(ctx, time) {
    const swing = Math.sin(time * 3) * 0.18;
    const armWave = Math.sin(time * 5) * 0.25;

    // Liana colgante
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -50);
    ctx.quadraticCurveTo(Math.sin(time * 2) * 8, -20, 0, 0);
    ctx.stroke();

    ctx.save();
    ctx.rotate(swing);

    // Cola prensil rizada animada
    const tailCurl = Math.sin(time * 4) * 0.2;
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, 10);
    ctx.bezierCurveTo(-26, 16, -34, -4 + tailCurl * 10, -22, -14);
    ctx.stroke();

    // Cuerpo castaño cálido
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.ellipse(0, 4, 16, 20, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Pecho y hombros de crema marfil
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.ellipse(3, -2, 11, 13, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Brazo derecho agarrando la liana
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(6, -6);
    ctx.quadraticCurveTo(12, -22, 2, -32);
    ctx.stroke();

    // Brazo izquierdo saludando
    ctx.save();
    ctx.translate(-8, -4);
    ctx.rotate(armWave);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-14, -12, -22, -8);
    ctx.stroke();
    // Mano alegre
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(-22, -8, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Cabeza con gorro capuchino oscuro y rostro sonriente
    ctx.fillStyle = '#451a03'; // Casquete negro/café
    ctx.beginPath();
    ctx.arc(2, -18, 12, 0, Math.PI * 2);
    ctx.fill();

    // Máscara facial melocotón
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.ellipse(4, -17, 8.5, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Orejas redondeadas
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(-6, -18, 3.8, 0, Math.PI * 2);
    ctx.arc(11, -18, 3.8, 0, Math.PI * 2);
    ctx.fill();

    // Ojos curiosos y sonrisa
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(2, -19, 1.8, 0, Math.PI * 2);
    ctx.arc(7, -19, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(5, -14, 3.2, 0.2, Math.PI - 0.2);
    ctx.stroke();

    ctx.restore();
  }

  // 3. DELFÍN COSTEIRO (Inia / Sotalia / Tursiops) - Ilustración Indie Dinámica
  _renderJungleDolphin(ctx, time) {
    const leap = Math.sin(time * 3.8);
    const yOffset = -leap * 18;
    const angle = leap * 0.35;

    // Estanque / remanso con ondas de agua
    ctx.fillStyle = 'rgba(2, 132, 199, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 16, 36, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 16, 26 + Math.abs(leap) * 6, 7, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Gotas de agua y espuma
    ctx.fillStyle = '#e0f2fe';
    for (let i = 0; i < 4; i++) {
      const dropX = -20 + i * 14 + Math.sin(time * 8 + i) * 6;
      const dropY = 10 - Math.abs(Math.sin(time * 6 + i)) * 14;
      ctx.beginPath();
      ctx.arc(dropX, dropY, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(0, yOffset);
    ctx.rotate(-angle);

    // Cuerpo torpedo estilizado en arco
    const dolphinGrad = ctx.createLinearGradient(0, -18, 0, 14);
    dolphinGrad.addColorStop(0, '#0284c7');
    dolphinGrad.addColorStop(0.5, '#38bdf8');
    dolphinGrad.addColorStop(1, '#f8fafc');
    ctx.fillStyle = dolphinGrad;

    ctx.beginPath();
    ctx.moveTo(28, 2);
    ctx.bezierCurveTo(20, -14, 2, -18, -14, -12);
    ctx.bezierCurveTo(-26, -6, -34, 4, -38, 8);
    ctx.lineTo(-38, 12);
    ctx.bezierCurveTo(-24, 14, -6, 12, 10, 8);
    ctx.closePath();
    ctx.fill();

    // Aleta dorsal falciforme
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.moveTo(-4, -16);
    ctx.quadraticCurveTo(0, -28, 8, -26);
    ctx.quadraticCurveTo(4, -20, 6, -15);
    ctx.closePath();
    ctx.fill();

    // Aleta pectoral
    ctx.fillStyle = '#0369a1';
    ctx.beginPath();
    ctx.moveTo(8, 2);
    ctx.quadraticCurveTo(6, 14, 0, 16);
    ctx.quadraticCurveTo(3, 8, 8, 2);
    ctx.closePath();
    ctx.fill();

    // Aleta caudal doble
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.moveTo(-38, 10);
    ctx.lineTo(-46, 3);
    ctx.lineTo(-43, 10);
    ctx.lineTo(-46, 17);
    ctx.closePath();
    ctx.fill();

    // Rostro simpático y ojo vivaz
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(16, -4, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(17, -5, 0.8, 0, Math.PI * 2);
    ctx.fill();

    // Línea de sonrisa de delfín
    ctx.strokeStyle = '#0369a1';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(28, 2);
    ctx.quadraticCurveTo(22, 4, 16, 1);
    ctx.stroke();

    ctx.restore();
  }

  // 4. JAGUAR COSTERO (Panthera onca) - Ilustración Indie Dinámica
  _renderJungleJaguar(ctx, time) {
    const breath = Math.sin(time * 3.5) * 1.5;
    const tailSwish = Math.sin(time * 3.8) * 8;

    // Roca de descanso con musgo
    ctx.fillStyle = '#57534e';
    ctx.beginPath();
    ctx.roundRect(-34, 4, 68, 16, 8);
    ctx.fill();
    ctx.fillStyle = '#84cc16';
    ctx.beginPath();
    ctx.ellipse(0, 6, 24, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(0, breath);

    // Cola elegante con rosetas
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-20, 2);
    ctx.bezierCurveTo(-34, 4, -42, -10 + tailSwish, -32, -18);
    ctx.stroke();
    // Punta de cola negra
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-36, -14);
    ctx.lineTo(-32, -18);
    ctx.stroke();

    // Cuerpo musculoso dorado tostado
    const bodyGrad = ctx.createLinearGradient(-18, -14, 18, 10);
    bodyGrad.addColorStop(0, '#f59e0b');
    bodyGrad.addColorStop(0.6, '#d97706');
    bodyGrad.addColorStop(1, '#b45309');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(-2, -1, 24, 14, -0.05, 0, Math.PI * 2);
    ctx.fill();

    // Rosetas y motas características del jaguar
    ctx.fillStyle = '#451a03';
    [-14, -6, 2, 10].forEach(rx => {
      ctx.beginPath();
      ctx.arc(rx, -4, 2.4, 0, Math.PI * 2);
      ctx.arc(rx - 2, 2, 1.8, 0, Math.PI * 2);
      ctx.fill();
    });

    // Patas delanteras firmes
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.roundRect(8, -2, 8, 14, 4);
    ctx.roundRect(17, -2, 8, 14, 4);
    ctx.fill();

    // Cabeza felina noble
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(16, -14, 11, 0, Math.PI * 2);
    ctx.fill();

    // Orejas redondeadas con reverso negro
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(10, -22, 3.8, 0, Math.PI * 2);
    ctx.arc(20, -22, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(10, -22, 2, 0, Math.PI * 2);
    ctx.arc(20, -22, 2, 0, Math.PI * 2);
    ctx.fill();

    // Hocico crema y nariz rosada
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.ellipse(22, -12, 5, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(24, -14, 2, 0, Math.PI * 2);
    ctx.fill();

    // Ojos dorados penetrantes
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(16, -16, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(16, -16, 1, 2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bigotes finos
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(24, -12);
    ctx.lineTo(34, -14);
    ctx.moveTo(24, -11);
    ctx.lineTo(33, -10);
    ctx.stroke();

    ctx.restore();
  }

  // 5. PIQUERO DE PATAS AZULES (Sula nebouxii) - Ilustración Indie Dinámica
  _renderJungleBooby(ctx, time) {
    // Famosa danza de cortejo de Galápagos: levanta un pie azul, luego el otro
    const dance = Math.sin(time * 5);
    const leftFootLift = Math.max(0, dance) * 8;
    const rightFootLift = Math.max(0, -dance) * 8;
    const headTilt = Math.sin(time * 4) * 0.22;
    const wingFlap = Math.abs(Math.sin(time * 6)) * 4;

    // Rama o suelo del sendero
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.roundRect(-26, 12, 52, 7, 3);
    ctx.fill();

    // 1. Patas turquesas palmeadas icónicas animadas
    ctx.fillStyle = '#06b6d4'; // Azul turquesa brillante
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 1.5;

    // Pata izquierda
    ctx.save();
    ctx.translate(-10, 12 - leftFootLift);
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(-8, 2);
    ctx.lineTo(0, 4);
    ctx.lineTo(8, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Pata derecha
    ctx.save();
    ctx.translate(10, 12 - rightFootLift);
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(-8, 2);
    ctx.lineTo(0, 4);
    ctx.lineTo(8, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 2. Cuerpo blanco perlado con alas café chocolate
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, -2, 15, 17, 0, 0, Math.PI * 2);
    ctx.fill();

    // Alas plegadas aleteando
    ctx.fillStyle = '#592c0c';
    ctx.beginPath();
    ctx.ellipse(-12, -2, 5 + wingFlap * 0.4, 14, 0.2, 0, Math.PI * 2);
    ctx.ellipse(12, -2, 5 + wingFlap * 0.4, 14, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // 3. Cabeza y cuello estriado con inclinación cómica
    ctx.save();
    ctx.translate(0, -16);
    ctx.rotate(headTilt);

    // Cuello jaspeado
    ctx.fillStyle = '#d7ba89';
    ctx.beginPath();
    ctx.ellipse(0, 2, 7, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cabeza blanca con plumas estriadas
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(0, -8, 10, 0, Math.PI * 2);
    ctx.fill();

    // Ojos amarillos con mirada frontal curiosa
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(-4, -9, 3.2, 0, Math.PI * 2);
    ctx.arc(4, -9, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-4, -9, 1.5, 0, Math.PI * 2);
    ctx.arc(4, -9, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Pico cónico azul grisáceo característico
    const beakGrad = ctx.createLinearGradient(0, -8, 0, 16);
    beakGrad.addColorStop(0, '#38bdf8');
    beakGrad.addColorStop(1, '#0284c7');
    ctx.fillStyle = beakGrad;
    ctx.beginPath();
    ctx.moveTo(-3, -5);
    ctx.lineTo(0, 14);
    ctx.lineTo(3, -5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0369a1';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.restore();
  }

  // 6. GUACAMAYO ROJO (Ara macao) - Ilustración Indie Dinámica
  _renderJungleMacaw(ctx, time) {
    const bob = Math.sin(time * 5) * 2.5;
    const wingFlutter = Math.sin(time * 7) * 0.12;

    // Liana gruesa colgante
    ctx.strokeStyle = '#5c381e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-35, 12);
    ctx.quadraticCurveTo(0, 18, 35, 12);
    ctx.stroke();

    ctx.save();
    ctx.translate(0, bob);

    // Larga cola escarlata y azul
    ctx.fillStyle = '#1e40af';
    ctx.beginPath();
    ctx.moveTo(-6, 8);
    ctx.lineTo(-14, 38);
    ctx.lineTo(-6, 40);
    ctx.lineTo(2, 10);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(-8, 6);
    ctx.lineTo(-18, 44);
    ctx.lineTo(-10, 46);
    ctx.lineTo(0, 8);
    ctx.fill();

    // Cuerpo rojo escarlata brillante
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.ellipse(-2, 0, 16, 18, -0.15, 0, Math.PI * 2);
    ctx.fill();

    // Ala tricolor (Rojo, Amarillo, Azul Cobalto)
    ctx.save();
    ctx.translate(-4, -4);
    ctx.rotate(wingFlutter);
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.ellipse(0, 0, 11, 8, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.ellipse(2, 6, 9, 6, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.ellipse(4, 12, 8, 5, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Cabeza roja escarlata
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(6, -14, 11, 0, Math.PI * 2);
    ctx.fill();

    // Parche facial blanco
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(8, -14, 6.5, 6, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Ojo vivaz y pupila
    ctx.fillStyle = '#ca8a04';
    ctx.beginPath();
    ctx.arc(8, -15, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(8, -15, 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(8.5, -15.5, 0.7, 0, Math.PI * 2);
    ctx.fill();

    // Pico curvado potente (Mandíbula superior marfil, inferior negra)
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.moveTo(12, -18);
    ctx.quadraticCurveTo(24, -14, 20, -4);
    ctx.quadraticCurveTo(15, -9, 12, -10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(14, -8, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // 7. RANA DARDO VENENOSA (Ranitomeya / Dendrobates) - Ilustración Indie Dinámica
  _renderJungleFrog(ctx, time) {
    const throatPulse = Math.sin(time * 8) * 2;
    const eyeBlink = Math.abs(Math.sin(time * 2)) > 0.96 ? 0.2 : 1;

    // Gran hoja tropical verde húmeda de soporte
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.ellipse(0, 10, 32, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-28, 10);
    ctx.lineTo(28, 10);
    ctx.stroke();

    ctx.save();
    ctx.translate(0, -2);

    // Patas traseras azul eléctrico con motas
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.ellipse(-16, 6, 10, 5, -0.4, 0, Math.PI * 2);
    ctx.ellipse(16, 6, 10, 5, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(-24, 8, 2.5, 0, Math.PI * 2);
    ctx.arc(24, 8, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Cuerpo negro con rayas dorsales amarillo neón
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.ellipse(0, 2, 13, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Franjas amarillas brillantes (aposematismo)
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.ellipse(-5, 1, 2.5, 9, -0.15, 0, Math.PI * 2);
    ctx.ellipse(5, 1, 2.5, 9, 0.15, 0, Math.PI * 2);
    ctx.ellipse(0, 2, 1.8, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Saco bucal / garganta que pulsa al croar
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.arc(0, -5, 5 + throatPulse * 0.8, 0, Math.PI * 2);
    ctx.fill();

    // Cabeza de rana
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(0, -7, 8, 0, Math.PI * 2);
    ctx.fill();

    // Ojos saltones negros y ámbar
    ctx.fillStyle = '#ca8a04';
    ctx.beginPath();
    ctx.arc(-6, -11, 3.5, 0, Math.PI * 2);
    ctx.arc(6, -11, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.ellipse(-6, -11, 2, 2 * eyeBlink, 0, 0, Math.PI * 2);
    ctx.ellipse(6, -11, 2, 2 * eyeBlink, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-6.5, -11.5, 0.8, 0, Math.PI * 2);
    ctx.arc(5.5, -11.5, 0.8, 0, Math.PI * 2);
    ctx.fill();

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

  _renderZOrderedWorld(ctx) {
    const renderItems = [];

    // Cabaña del Guía Guardaparque en el arranque del sendero
    renderItems.push({ z: 410, kind: 'cabin', data: { x: 140, y: 410 } });

    // Árboles escénicos a lo largo del sendero
    const trees = [
      { x: 120, y: 350, scale: 0.85, type: 'kapok' },
      { x: 420, y: 370, scale: 1.1, type: 'palm' },
      { x: 740, y: 410, scale: 1.05, type: 'bamboo' },
      { x: 1040, y: 380, scale: 1.25, type: 'kapok' },
      { x: 1360, y: 420, scale: 1.15, type: 'palm' },
      { x: 1680, y: 375, scale: 1.3, type: 'bamboo' },
      { x: 2020, y: 415, scale: 1.2, type: 'kapok' },
      { x: 2340, y: 385, scale: 1.25, type: 'palm' },
      { x: 2680, y: 420, scale: 1.15, type: 'bamboo' },
      { x: 3000, y: 390, scale: 1.3, type: 'kapok' },
      // Árboles en primer plano (Z mayor que el jugador en ciertos tramos)
      { x: 620, y: 580, scale: 1.4, type: 'palm' },
      { x: 1220, y: 590, scale: 1.45, type: 'kapok' },
      { x: 1780, y: 585, scale: 1.35, type: 'palm' },
      { x: 2420, y: 590, scale: 1.4, type: 'kapok' },
      { x: 2950, y: 580, scale: 1.35, type: 'palm' },
      // Sector Norte / Río y Dosel Alto
      { x: 650, y: 190, scale: 0.9, type: 'kapok' },
      { x: 1100, y: 180, scale: 1.0, type: 'palm' },
      { x: 1650, y: 190, scale: 1.05, type: 'bamboo' },
      { x: 2150, y: 185, scale: 1.15, type: 'kapok' },
      { x: 2750, y: 195, scale: 1.0, type: 'palm' },
      // Sector Sur / Humedal y Ruinas
      { x: 850, y: 850, scale: 1.25, type: 'palm' },
      { x: 1450, y: 920, scale: 1.35, type: 'kapok' },
      { x: 2050, y: 880, scale: 1.3, type: 'bamboo' },
      { x: 2650, y: 960, scale: 1.4, type: 'kapok' },
      { x: 3200, y: 890, scale: 1.3, type: 'palm' }
    ];
    trees.forEach(t => renderItems.push({ z: t.y, kind: 'tree', data: t }));

    // Flora escénica (helechos, rocas musgosas, bromelias)
    if (this.scenicFlora) {
      this.scenicFlora.forEach(f => renderItems.push({ z: f.y, kind: 'flora', data: f }));
    }

    // Grupos de encuentros de 3 animales en Nivel 1
    if (this.activeEncounters && this.activeEncounters.length > 0) {
      this.activeEncounters.forEach(enc => {
        if (!enc.completed) {
          renderItems.push({ z: enc.y, kind: 'encounter', data: enc });
        }
      });
    }

    // Avatar del explorador
    renderItems.push({ z: this.player.y, kind: 'player', data: this.player });

    // Ordenar de menor Y a mayor Y (Z-sort)
    renderItems.sort((a, b) => a.z - b.z);

    renderItems.forEach(item => {
      if (item.kind === 'cabin') {
        this._renderCabinExterior(ctx, item.data.x, item.data.y);
      } else if (item.kind === 'tree') {
        this._renderTree(ctx, item.data);
      } else if (item.kind === 'flora') {
        this._renderScenicFlora(ctx, item.data);
      } else if (item.kind === 'encounter') {
        this._renderEncounterGroup(ctx, item.data);
      } else if (item.kind === 'player') {
        this._renderPlayerAvatar(ctx, item.data);
      }
    });
  }

  setEncounters(encounters) {
    this.activeEncounters = encounters || [];
  }

  _renderAnimalSpecies(ctx, animalId, time) {
    if (animalId === 'toucan') {
      this._renderJungleToucan(ctx, time);
    } else if (animalId === 'monkey' || animalId === 'howler') {
      this._renderJungleMonkey(ctx, time);
    } else if (animalId === 'jaguar') {
      this._renderJungleJaguar(ctx, time);
    } else if (animalId === 'macaw' || animalId === 'booby') {
      this._renderJungleMacaw(ctx, time);
    } else if (animalId === 'frog' || animalId === 'dolphin' || animalId === 'dart_frog') {
      this._renderJungleFrog(ctx, time);
    }
  }

  _renderEncounterGroup(ctx, enc) {
    const time = this.elapsedTime || performance.now() / 1000;
    ctx.save();
    ctx.translate(enc.x, enc.y);

    // Sombra suave en el suelo del grupo
    ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 10, 84, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Resplandor cálido animado en zona de activación
    const dist = Math.hypot(this.player.x - enc.x, this.player.y - enc.y);
    if (dist < 180) {
      const pulse = Math.sin(time * 4) * 0.08 + 0.95;
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.75)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.ellipse(0, 10, 88 * pulse, 26 * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Renderizar los 3 animales en armonía visual
    const positions = [
      { dx: -40, dy: 4, scale: 0.92 },
      { dx: 0, dy: -12, scale: 1.0 },
      { dx: 40, dy: 4, scale: 0.92 }
    ];

    enc.animals.forEach((animalId, i) => {
      const pos = positions[i] || { dx: 0, dy: 0, scale: 1 };
      ctx.save();
      ctx.translate(pos.dx, pos.dy);
      ctx.scale(pos.scale, pos.scale);
      this._renderAnimalSpecies(ctx, animalId, time + i * 0.45);
      ctx.restore();
    });

    // Insignia identificadora de desafío
    ctx.fillStyle = 'rgba(6, 78, 59, 0.9)';
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-48, -86, 96, 22, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 10px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🎵 DESAFÍO AUDITIVO', 0, -72);

    ctx.restore();
  }

  _renderScenicFlora(ctx, item) {
    const time = this.elapsedTime || performance.now() / 1000;
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.scale(item.scale, item.scale);

    if (item.type === 'fern') {
      // Helecho gigante con frondas oscilantes
      const sway = this._getWindSwayAt(item.x, item.y, 0.095);
      ctx.fillStyle = 'rgba(12, 38, 22, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 4, 30, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      const fronds = [-0.9, -0.5, -0.2, 0.2, 0.5, 0.9];
      fronds.forEach((ang, i) => {
        ctx.save();
        ctx.rotate(ang + sway * (i % 2 === 0 ? 1 : -1));
        const fernGrad = ctx.createLinearGradient(0, 0, 0, -38);
        fernGrad.addColorStop(0, '#14532d');
        fernGrad.addColorStop(0.5, '#16a34a');
        fernGrad.addColorStop(1, '#4ade80');
        ctx.fillStyle = fernGrad;

        // Fronda en punta con foliolos
        ctx.beginPath();
        ctx.moveTo(-2, 0);
        ctx.lineTo(-7, -18);
        ctx.lineTo(-4, -22);
        ctx.lineTo(-6, -32);
        ctx.lineTo(0, -42);
        ctx.lineTo(6, -32);
        ctx.lineTo(4, -22);
        ctx.lineTo(7, -18);
        ctx.lineTo(2, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });
    } else if (item.type === 'rock') {
      // Roca fluvial redondeada con musgo y sombras
      ctx.fillStyle = 'rgba(12, 38, 22, 0.35)';
      ctx.beginPath();
      ctx.ellipse(0, 5, 26, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cuerpo rocoso
      const rockGrad = ctx.createLinearGradient(-18, -14, 18, 8);
      rockGrad.addColorStop(0, '#78716c');
      rockGrad.addColorStop(0.6, '#57534e');
      rockGrad.addColorStop(1, '#292524');
      ctx.fillStyle = rockGrad;
      ctx.beginPath();
      ctx.ellipse(0, -4, 22, 13, -0.05, 0, Math.PI * 2);
      ctx.fill();

      // Parche de musgo esmeralda en el lomo superior
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.ellipse(-3, -11, 14, 6, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#84cc16';
      ctx.beginPath();
      ctx.ellipse(-4, -13, 8, 3, -0.1, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.type === 'bromeliad') {
      // Bromelia tropical de suelo con flor carmesí
      ctx.fillStyle = 'rgba(12, 38, 22, 0.25)';
      ctx.beginPath();
      ctx.ellipse(0, 3, 22, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#166534';
      for (let a = -1.1; a <= 1.1; a += 0.44) {
        ctx.save();
        ctx.rotate(a);
        ctx.beginPath();
        ctx.ellipse(0, -14, 3.5, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.ellipse(0, -12, 4, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(0, -18, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _renderTree(ctx, tree) {
    const time = this.elapsedTime || performance.now() / 1000;
    ctx.save();
    ctx.translate(tree.x, tree.y);
    ctx.scale(tree.scale, tree.scale);

    // 1. Sombra amplia y difusa en el suelo
    ctx.fillStyle = 'rgba(12, 38, 22, 0.32)';
    ctx.beginPath();
    ctx.ellipse(0, 6, 68, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Raíces tabulares del ceibo (buttress roots) que se anclan al suelo
    const rootGrad = ctx.createLinearGradient(-40, -30, 40, 10);
    rootGrad.addColorStop(0, '#542a0c');
    rootGrad.addColorStop(0.5, '#3b1c06');
    rootGrad.addColorStop(1, '#291404');
    ctx.fillStyle = rootGrad;

    ctx.beginPath();
    ctx.moveTo(-16, -40);
    ctx.quadraticCurveTo(-38, -10, -52, 10);
    ctx.lineTo(-24, 10);
    ctx.quadraticCurveTo(-14, -10, -6, -40);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(16, -40);
    ctx.quadraticCurveTo(38, -10, 54, 10);
    ctx.lineTo(26, 10);
    ctx.quadraticCurveTo(14, -10, 6, -40);
    ctx.closePath();
    ctx.fill();

    // Musgo en la base de las raíces
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.ellipse(-32, 6, 12, 5, -0.2, 0, Math.PI * 2);
    ctx.ellipse(34, 6, 14, 5, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // 3. Tronco principal con corteza rugosa y gradiente
    const trunkGrad = ctx.createLinearGradient(-22, -190, 22, 0);
    trunkGrad.addColorStop(0, '#78350f');
    trunkGrad.addColorStop(0.35, '#542a0c');
    trunkGrad.addColorStop(0.75, '#3b1c06');
    trunkGrad.addColorStop(1, '#261203');
    ctx.fillStyle = trunkGrad;

    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.quadraticCurveTo(-12, -95, -15, -195);
    ctx.lineTo(15, -195);
    ctx.quadraticCurveTo(12, -95, 18, 0);
    ctx.closePath();
    ctx.fill();

    // Fisuras y textura de corteza
    ctx.strokeStyle = '#291404';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-4, -180);
    ctx.quadraticCurveTo(-7, -100, -5, -20);
    ctx.moveTo(6, -170);
    ctx.quadraticCurveTo(4, -90, 7, -25);
    ctx.stroke();

    // Manchas de líquenes y musgo en el tronco
    ctx.fillStyle = '#65a30d';
    ctx.beginPath();
    ctx.ellipse(-8, -120, 6, 14, 0.1, 0, Math.PI * 2);
    ctx.ellipse(7, -65, 5, 10, -0.15, 0, Math.PI * 2);
    ctx.fill();

    // Lianas colgantes oscilantes con la brisa
    const lianaSway = this._getWindSwayAt(tree.x, tree.y, 9.5);
    ctx.strokeStyle = '#3f6212';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-14, -180);
    ctx.quadraticCurveTo(-22 + lianaSway, -90, -18 + lianaSway * 1.3, -20);
    ctx.stroke();

    // Hojitas en la liana
    ctx.fillStyle = '#4ade80';
    for (let ly = -140; ly <= -40; ly += 35) {
      const lx = -18 + lianaSway * ((ly + 180) / 160);
      ctx.beginPath();
      ctx.ellipse(lx - 4, ly, 5, 3, -0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Epífita / Bromelia silvestre en la horqueta
    ctx.save();
    ctx.translate(10, -150);
    ctx.fillStyle = '#15803d';
    for (let bAngle = -0.8; bAngle <= 0.8; bAngle += 0.4) {
      ctx.save();
      ctx.rotate(bAngle);
      ctx.beginPath();
      ctx.ellipse(0, -10, 3, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Flor central roja/naranja
    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.ellipse(0, -12, 2.5, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4. Copa de hojas en capas reactivas al viento
    const windSway = this._getWindSwayAt(tree.x, tree.y - 180, 7.5);

    if (tree.type === 'palm') {
      ctx.save();
      ctx.translate(windSway * 0.4, -195);
      // Frondas de palmera tropical en arco
      const palmLeaves = [
        { angle: -2.3, length: 75, w: 20 },
        { angle: -1.7, length: 82, w: 22 },
        { angle: -1.0, length: 85, w: 23 },
        { angle: -0.4, length: 78, w: 20 },
        { angle: 0.3, length: 76, w: 21 },
        { angle: 0.9, length: 84, w: 22 },
        { angle: 1.6, length: 80, w: 20 }
      ];
      palmLeaves.forEach((pl, i) => {
        ctx.save();
        ctx.rotate(pl.angle + (windSway * 0.02 * (i % 2 === 0 ? 1 : -1)));
        const grad = ctx.createLinearGradient(0, 0, pl.length, 0);
        grad.addColorStop(0, '#166534');
        grad.addColorStop(0.6, '#15803d');
        grad.addColorStop(1, '#84cc16');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(pl.length * 0.5, -pl.w * 0.6, pl.length, 0);
        ctx.quadraticCurveTo(pl.length * 0.5, pl.w * 0.6, 0, 0);
        ctx.fill();
        ctx.restore();
      });
      // Centro de cocos/dátiles
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.arc(-4, 2, 6, 0, Math.PI * 2);
      ctx.arc(4, 2, 6, 0, Math.PI * 2);
      ctx.arc(0, 8, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      // Copa del ceibo / árbol de dosel en capas volumétricas
      ctx.save();
      ctx.translate(windSway * 0.5, -195);
      const layers = [
        { y: -30, r: 66, c: '#0f3922' },
        { y: -20, r: 60, c: '#14532d' },
        { y: -10, r: 54, c: '#166534' },
        { y: 5, r: 48, c: '#15803d' },
        { y: 18, r: 40, c: '#22c55e' }
      ];
      layers.forEach((l, idx) => {
        ctx.fillStyle = l.c;
        const subOffset = Math.sin(time * 2.2 + idx) * 3;
        ctx.beginPath();
        ctx.arc(-22 + subOffset, l.y, l.r * 0.82, 0, Math.PI * 2);
        ctx.arc(22 - subOffset, l.y - 4, l.r * 0.85, 0, Math.PI * 2);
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

    // Icono de estado acústico si está escuchando
    if (p.state === 'listening') {
      ctx.save();
      ctx.translate(0, -100);
      // Pulso de ondas acústicas alrededor de la cabeza
      const pulse = (time * 3) % 1;
      ctx.strokeStyle = `rgba(52, 211, 153, ${1 - pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 16 + pulse * 14, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#f59e0b';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('👂', 0, 6);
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
    // 3. MOCHILA TÉCNICA DE EXPEDICIÓN (Espalda / 2.5D)
    // =========================================================================
    ctx.save();
    ctx.translate(-13, -56);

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

    // Pañuelo / Badana de expedición terracota al cuello
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(-3, 1);
    ctx.lineTo(5, 1);
    ctx.lineTo(2, 6);
    ctx.closePath();
    ctx.fill();
    // Nudo del pañuelo
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.arc(1, 2, 2, 0, Math.PI * 2);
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

    // Sonrisa amistosa
    ctx.strokeStyle = '#9a3412';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(4.5, -7.5, 3.2, 0.1, Math.PI * 0.75);
    ctx.stroke();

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
    // 8. SOMBRERO SAFARI DE EXPEDICIÓN (Ala ancha con cinta verde y hebilla)
    // =========================================================================
    ctx.save();
    ctx.translate(1, -19);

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
    // Luciérnagas resplandecientes
    this.fireflies.forEach(f => {
      ctx.fillStyle = `${f.color}${f.alpha})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
      ctx.fill();
    });

    // Partículas de polvo de pasos
    this.particles.forEach(p => {
      ctx.fillStyle = `${p.color}${p.alpha})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    });

    // Polen dorado y esporas flotantes con bokeh suave
    if (this.pollenSpores) {
      const time = this.elapsedTime || 0;
      this.pollenSpores.forEach(sp => {
        const pulseAlpha = sp.alpha * (0.7 + 0.3 * Math.sin(time * 2.5 + sp.phase));
        const px = sp.x + (this.camera.x * (1 - sp.parallax));
        ctx.fillStyle = `${sp.tint}${pulseAlpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(px, sp.y, sp.radius, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Hojas meciéndose
    this.leaves.forEach(l => {
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.rotate(l.angle);
      ctx.fillStyle = l.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, l.size, l.size * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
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

    // Rayos de sol crepusculares (God Rays) filtrándose por los claros del dosel del Bosque Seco Tropical
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    for (let i = 0; i < 6; i++) {
      const beamOffset = Math.sin(time * 0.75 + i * 1.25) * 18;
      const beamPulse = 0.85 + 0.15 * Math.sin(time * 1.6 + i * 0.9);
      const rx = camX - 460 + i * 195 + beamOffset;
      const rayGrad = ctx.createLinearGradient(rx, 0, rx + 175, 740);
      rayGrad.addColorStop(0, `rgba(254, 240, 138, ${(0.26 * beamPulse).toFixed(3)})`);
      rayGrad.addColorStop(0.38, `rgba(253, 224, 71, ${(0.13 * beamPulse).toFixed(3)})`);
      rayGrad.addColorStop(0.75, `rgba(167, 243, 208, ${(0.05 * beamPulse).toFixed(3)})`);
      rayGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');

      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx + 72, 0);
      ctx.lineTo(rx + 225, 740);
      ctx.lineTo(rx + 82, 740);
      ctx.closePath();
      ctx.fill();
    }

    // Niebla matinal suave a ras de suelo en el horizonte
    const fogGrad = ctx.createLinearGradient(0, 360, 0, 440);
    fogGrad.addColorStop(0, 'rgba(209, 250, 229, 0.14)');
    fogGrad.addColorStop(0.5, 'rgba(254, 243, 199, 0.07)');
    fogGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = fogGrad;
    ctx.fillRect(camX - this.width, 360, this.width * 2, 80);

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

    // Indicador diegético de paso de escucha
    if (this.auditoryFocus.totalSteps > 0) {
      const pillW = 240;
      const pillH = 34;
      ctx.fillStyle = `rgba(6, 78, 59, ${0.9 * intensity})`;
      ctx.strokeStyle = `rgba(250, 204, 21, ${(0.6 + pulse * 0.35) * intensity})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(cx - pillW / 2, 76, pillW, pillH, 17);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = `rgba(254, 243, 199, ${intensity})`;
      ctx.font = 'bold 12.5px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      const stepNum = Math.min(this.auditoryFocus.activeStepIndex + 1, this.auditoryFocus.totalSteps);
      const label = stepNum > 0
        ? `📻 ESCUCHANDO CANTO ${stepNum} DE ${this.auditoryFocus.totalSteps}...`
        : '🌿 RETENIENDO SECUENCIA EN MEMORIA...';
      ctx.fillText(label, cx, 97);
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

    // Blips de los 5 Hábitats de animales en el radar
    const maxRadarRange = 780; // px en el mundo equivalen al borde del radar
    const radarScale = (r - 8) / maxRadarRange;
    let closestDist = Infinity;
    let closestAnimalName = 'Selva';

    this.soundBeacons.forEach((b) => {
      const bdx = b.x - this.player.x;
      const bdy = b.y - this.player.y;
      const worldDist = Math.hypot(bdx, bdy);
      if (worldDist < closestDist) {
        closestDist = worldDist;
        closestAnimalName = b.animal?.name || b.defaultAnimal?.name;
      }

      const angle = Math.atan2(bdy, bdx);
      const blipDist = Math.min(r - 7, worldDist * radarScale);
      const blipX = Math.cos(angle) * blipDist;
      const blipY = Math.sin(angle) * blipDist;

      // Ondas expansivas en el radar si la baliza está vocalizando
      if (b.soundRings && b.soundRings.length > 0) {
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(blipX, blipY, 7 + (time * 15) % 6, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Punto del blip
      ctx.fillStyle = b.discovered ? '#10b981' : (b.triggered ? '#f59e0b' : '#38bdf8');
      ctx.beginPath();
      ctx.arc(blipX, blipY, 3.2, 0, Math.PI * 2);
      ctx.fill();
    });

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
    ctx.fillText(`📡 ${meters}m · ${closestAnimalName.slice(0, 8)}`, 0, 3.5);
    ctx.restore();
  }

  /**
   * Diario de Campo / Secuencia de memoria auditiva diegética en el Canvas (CERO TARJETAS)
   */
  _renderFieldJournalHUD(ctx) {
    const time = this.elapsedTime || performance.now() / 1000;

    if (this.recallMode && this.presentedSequence && this.presentedSequence.length > 0) {
      const span = this.presentedSequence.length;
      const slotW = 54;
      const slotGap = 10;
      const totalW = span * slotW + (span - 1) * slotGap + 36;
      const barH = 50;
      const cx = this.width / 2;
      const cy = Math.max(54, Math.min(66, this.height * 0.12));

      ctx.save();
      ctx.translate(cx - totalW / 2, cy - barH / 2);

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
          // Animal sellado con medalla dorada
          let emoji = '🐾';
          if (animalId === 'toucan') emoji = '🦜';
          else if (animalId === 'monkey') emoji = '🐒';
          else if (animalId === 'dolphin') emoji = '🐬';
          else if (animalId === 'jaguar') emoji = '🐆';
          else if (animalId === 'booby' || animalId === 'frog') emoji = '🐸';

          ctx.font = '17px serif';
          ctx.textAlign = 'center';
          ctx.fillText(emoji, sx + slotW / 2, sy + 24);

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