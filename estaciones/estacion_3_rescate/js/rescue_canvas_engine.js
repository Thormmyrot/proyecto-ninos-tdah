/**
 * Neuroaventura: RescueCanvasEngine (Estación 3 - Ruta de Rescate)
 * Motor 2.5D / Pseudo-3D en Canvas de alta fidelidad con proyección de carretera en perspectiva curva,
 * ondulación de colinas, decorados laterales con paralaje de múltiples capas,
 * ambulancia ecológica con suspensión reactiva (cabeceo y balanceo), luces de emergencia volumétricas,
 * faros proyectados en asfalto, pórticos de señalización LED 3D, fauna cruzando en perspectiva,
 * humo de frenado y cúpula de escudo electromagnético.
 */

import {
  GameModule,
  SystemClock,
  SystemRNG,
  SystemScheduler
} from './game_module.js';

export class RescueCanvasEngine extends GameModule {
  constructor(canvasElement, options = {}, seams = {}) {
    super(seams);

    this.canvas = canvasElement;
    this.ctx = (canvasElement && typeof canvasElement.getContext === 'function')
      ? canvasElement.getContext('2d')
      : null;
    this.options = options || {};

    this.width = (canvasElement && canvasElement.width) || 960;
    this.height = (canvasElement && canvasElement.height) || 540;

    // Estado de conducción y cinemática
    this.isDriving = false;
    this.speed = 0;              // km/h actual
    this.targetSpeed = 0;        // km/h objetivo
    this.maxSpeed = 75;          // km/h crucero
    this.distanceTraveled = 0;   // Metros virtuales recorridos
    this.laneX = 0;              // Posición lateral de la ambulancia (-1 a 1, 0 = centro)
    this.targetLaneX = 0;

    // Curvatura de la carretera y colinas (pseudo-3D estilo Horizon Chase / OutRun)
    this.curve = 0;              // Factor de curvatura actual
    this.targetCurve = 0;
    this.hillPitch = 0;          // Ondulación vertical
    this.roadSeed = 42;

    // Señal activa (GO / STOP / PREPARING)
    this.signalType = 'PREPARING'; // 'GO', 'STOP', 'PREPARING'
    this.signalText = 'PREPARADO';
    this.obstacle = null;          // Datos del obstáculo de fauna activo

    // Proyección de cámara 2.5D
    this.horizonY = Math.floor(this.height * 0.42);
    this.roadWidthBase = Math.floor(this.width * 0.78);
    this.roadWidthTop = Math.floor(this.width * 0.12);

    // Posición Z del pórtico 3D y obstáculo (0: horizonte lejano, 1: sobre la ambulancia)
    this.gantryZ = -1;
    this.obstacleZ = -1;
    this.obstacleCrossingX = 0; // -1 a 1 trayectoria del animal

    // Cinemática y física del vehículo
    this.suspensionPitch = 0;    // Inclinación por frenado/aceleración
    this.suspensionRoll = 0;     // Balanceo en curvas
    this.engineVibration = 0;
    this.sirenPhase = 0;
    this.headlightPulse = 0;

    // Timers de efectos visuales (desacoplados del cálculo psicométrico)
    this.brakeSmokeTimer = 0;
    this.decelerationTimer = 0;
    this.magneticShieldTimer = 0;
    this.rescueSuccessTimer = 0;

    // Seguimiento de puntero si se habilita explícitamente el modo táctil directo sobre Canvas
    this._activeCanvasPointerId = null;
    this._activeCanvasPointerRole = null;
    this._canvasPointerLock = false;
    this._handlePointerDown = null;
    this._handlePointerUp = null;
    this._handlePointerCancel = null;
    this._handleLostPointerCapture = null;

    // Sistema de partículas
    this.particles = [];
    this.speedLines = [];
    this._initSpeedLines();

    // Elementos del paisaje lateral (postes solares, palmeras, rocas, carteles de fauna)
    this.sceneryItems = [];
    this._initRoadsideScenery();

    // Fondos de paralaje
    this.parallaxX = 0;

    // Por defecto NO se duplica el canal táctil del pedal HTML (#btnRescueGas).
    // Solo se enlaza si options.enableDirectCanvasTouch === true explícitamente.
    if (this.options.enableDirectCanvasTouch === true) {
      this._bindDirectTouchControls();
    }
  }

  _initSpeedLines() {
    this.speedLines = [];
    for (let i = 0; i < 24; i++) {
      this.speedLines.push({
        x: (this.random() - 0.5) * this.width * 1.2,
        y: this.random() * this.height,
        len: 20 + this.random() * 40,
        speed: 1.5 + this.random() * 2.5,
        alpha: 0.1 + this.random() * 0.35
      });
    }
  }

  _initRoadsideScenery() {
    this.sceneryItems = [];
    const types = ['palm_tree', 'solar_pole', 'fauna_sign', 'island_rock', 'flowering_bush'];
    for (let i = 0; i < 22; i++) {
      this.sceneryItems.push({
        z: i / 22, // 0 = horizonte, 1 = cámara
        side: (i % 2 === 0) ? -1 : 1,
        type: types[i % types.length],
        subType: i % 3
      });
    }
  }

  /**
   * Canal táctil secundario opcional (desactivado por defecto para evitar doble captura con #btnRescueGas).
   * Si se activa explícitamente, rastrea pointerId y rol de entrada (no posición de salida) y distingue
   * pointerup de pointercancel/lostpointercapture.
   */
  _bindDirectTouchControls() {
    if (!this.canvas || typeof this.canvas.addEventListener !== 'function') return;
    this._unbindDirectTouchControls();

    this._handlePointerDown = (e) => {
      if (!this.isRunning || this.isPaused || this.isDestroyed) return;
      if (this._activeCanvasPointerId !== null) return;

      const rect = typeof this.canvas.getBoundingClientRect === 'function'
        ? this.canvas.getBoundingClientRect()
        : { left: 0, width: this.width || 960 };
      const width = rect.width > 0 ? rect.width : (this.width || 960);
      const x = (e.clientX - rect.left) / width;

      this._activeCanvasPointerId = e.pointerId ?? 1;
      this._activeCanvasPointerRole = x > 0.48 ? 'GAS' : 'BRAKE';
      this._canvasPointerLock = false;

      if (typeof this.canvas.setPointerCapture === 'function' && e.pointerId != null) {
        try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
      }

      if (this._activeCanvasPointerRole === 'GAS') {
        if (typeof this.options.onGasPress === 'function') {
          this.options.onGasPress();
        }
      } else if (typeof this.options.onBrakePress === 'function') {
        this.options.onBrakePress();
      }
    };

    this._handlePointerUp = (e) => {
      const pid = e.pointerId ?? 1;
      if (this._activeCanvasPointerId === null || pid !== this._activeCanvasPointerId) return;
      if (this._canvasPointerLock) return;
      this._canvasPointerLock = true;

      const role = this._activeCanvasPointerRole;
      this._activeCanvasPointerId = null;
      this._activeCanvasPointerRole = null;

      if (typeof this.canvas.releasePointerCapture === 'function' && e.pointerId != null) {
        try { this.canvas.releasePointerCapture(e.pointerId); } catch (_) {}
      }

      if (role === 'GAS' && !this.isPaused && this.isRunning && !this.isDestroyed) {
        if (typeof this.options.onGasRelease === 'function') {
          this.options.onGasRelease();
        }
      }
      this._canvasPointerLock = false;
    };

    this._handlePointerCancel = (e) => {
      const pid = e.pointerId ?? 1;
      if (this._activeCanvasPointerId === null || pid !== this._activeCanvasPointerId) return;
      if (this._canvasPointerLock) return;
      this._canvasPointerLock = true;

      const role = this._activeCanvasPointerRole;
      this._activeCanvasPointerId = null;
      this._activeCanvasPointerRole = null;

      if (role === 'GAS' && typeof this.options.onGasCancel === 'function') {
        this.options.onGasCancel('CANVAS_POINTER_CANCEL');
      }
      this._canvasPointerLock = false;
    };

    this._handleLostPointerCapture = (e) => {
      const pid = e.pointerId ?? 1;
      if (this._activeCanvasPointerId === null || pid !== this._activeCanvasPointerId) return;
      if (this._canvasPointerLock) return;
      this._canvasPointerLock = true;

      const role = this._activeCanvasPointerRole;
      this._activeCanvasPointerId = null;
      this._activeCanvasPointerRole = null;

      if (role === 'GAS' && typeof this.options.onGasCancel === 'function') {
        this.options.onGasCancel('CANVAS_LOST_POINTER_CAPTURE');
      }
      this._canvasPointerLock = false;
    };

    this.canvas.addEventListener('pointerdown', this._handlePointerDown);
    this.canvas.addEventListener('pointerup', this._handlePointerUp);
    this.canvas.addEventListener('pointercancel', this._handlePointerCancel);
    this.canvas.addEventListener('lostpointercapture', this._handleLostPointerCapture);
  }

  _unbindDirectTouchControls() {
    if (!this.canvas || typeof this.canvas.removeEventListener !== 'function') return;
    if (this._handlePointerDown) {
      this.canvas.removeEventListener('pointerdown', this._handlePointerDown);
      this._handlePointerDown = null;
    }
    if (this._handlePointerUp) {
      this.canvas.removeEventListener('pointerup', this._handlePointerUp);
      this._handlePointerUp = null;
    }
    if (this._handlePointerCancel) {
      this.canvas.removeEventListener('pointercancel', this._handlePointerCancel);
      this._handlePointerCancel = null;
    }
    if (this._handleLostPointerCapture) {
      this.canvas.removeEventListener('lostpointercapture', this._handleLostPointerCapture);
      this._handleLostPointerCapture = null;
    }
    this._activeCanvasPointerId = null;
    this._activeCanvasPointerRole = null;
    this._canvasPointerLock = false;
  }

  /**
   * Sincroniza el estado de marcha con la ambulancia 2.5D y activa desaceleración visual
   * cada vez que se detiene el comando de aceleración.
   */
  setDrivingState({ isDriving, speed }) {
    const wasDriving = this.isDriving;
    this.isDriving = Boolean(isDriving);
    this.targetSpeed = this.isDriving ? (speed || 65) : 0;

    if (!this.isDriving && (wasDriving || this.speed > 5)) {
      this.decelerationTimer = Math.max(this.decelerationTimer, 0.45);
    }
  }

  /**
   * Actualiza la señal vial y el obstáculo en el horizonte.
   * Al entrar en PREPARING retira inmediatamente cualquier STOP u obstáculo previo.
   */
  setSignalState({ signalType, obstacle, text }) {
    this.signalType = signalType || 'PREPARING';
    this.signalText = text || '';

    if (this.signalType === 'GO' || this.signalType === 'STOP') {
      this.obstacle = obstacle || null;
      this.gantryZ = 0.04;
      if (this.obstacle) {
        this.obstacleZ = 0.08;
        this.obstacleCrossingX = 0.85; // Empieza desde la berma derecha
      } else {
        this.obstacleZ = -1;
        this.obstacleCrossingX = 0;
      }
    } else {
      // Estado PREPARING o limpieza de ronda: retirar STOP y obstáculo visual previo
      this.obstacle = null;
      this.gantryZ = -1;
      this.obstacleZ = -1;
      this.obstacleCrossingX = 0;
    }
  }

  triggerBrakeEffect() {
    this.isDriving = false;
    this.targetSpeed = 0;
    this.brakeSmokeTimer = 0.55;
    this.decelerationTimer = 0.65;
  }

  triggerShieldEffect() {
    this.isDriving = false;
    this.targetSpeed = 0;
    this.decelerationTimer = 0.55;
    this.magneticShieldTimer = 1.8;
  }

  triggerSuccessEffect() {
    this.rescueSuccessTimer = 1.4;
  }

  start() {
    if (this.isDestroyed) return;
    super.start();
    this.lastTime = this.now();
    if (!this.animFrameId) {
      this._loop();
    }
  }

  pause() {
    super.pause();
    this._activeCanvasPointerId = null;
    this._activeCanvasPointerRole = null;
  }

  resume() {
    if (!this.isRunning || this.isDestroyed) return;
    super.resume();
    this.lastTime = this.now();
    if (!this.animFrameId) {
      this._loop();
    }
  }

  stop() {
    super.stop();
    if (this.animFrameId != null) {
      this.scheduler.cancelFrame(this.animFrameId);
      this.animFrameId = null;
    }
    this.isDriving = false;
    this.targetSpeed = 0;
    this._activeCanvasPointerId = null;
    this._activeCanvasPointerRole = null;
  }

  destroy() {
    this.stop();
    this._unbindDirectTouchControls();
    this.particles = [];
    super.destroy();
  }

  _loop() {
    if (!this.isRunning || this.isDestroyed) {
      this.animFrameId = null;
      return;
    }
    const now = this.now();
    const dt = Math.min(Math.max(0, (now - (this.lastTime || now)) / 1000), 0.08);
    this.lastTime = now;

    if (!this.isPaused) {
      this.update(dt);
      this.render();
    }

    this.animFrameId = this.scheduler.requestFrame(() => this._loop());
  }

  resize(w, h) {
    this.width = w || 960;
    this.height = h || 540;
    if (this.canvas) {
      this.canvas.width = this.width;
      this.canvas.height = this.height;
    }
    this.horizonY = Math.floor(this.height * 0.42);
    this.roadWidthBase = Math.floor(this.width * 0.78);
    this.roadWidthTop = Math.floor(this.width * 0.12);
  }

  update(dt) {
    if (!this.isRunning || this.isPaused) return;

    // Aceleración / desaceleración suave (desacoplada del resultado del ensayo)
    const accelRate = this.isDriving ? 3.8 : 7.5;
    this.speed += (this.targetSpeed - this.speed) * Math.min(1, dt * accelRate);
    if (!this.isDriving && this.speed < 0.5) {
      this.speed = 0;
    }

    this.distanceTraveled += this.speed * dt * 4.8;

    // Paralaje horizontal basado en curvas de la carretera
    this.targetCurve = Math.sin(this.distanceTraveled * 0.012) * 0.45;
    this.curve += (this.targetCurve - this.curve) * Math.min(1, dt * 2.0);
    this.parallaxX += this.curve * (this.speed / 60) * dt * 120;

    // Dinámica de suspensión del vehículo (cabeceo al frenar/desacelerar)
    const isDecelerating = this.brakeSmokeTimer > 0 || (this.decelerationTimer > 0 && !this.isDriving);
    const targetPitch = this.brakeSmokeTimer > 0
      ? 5.5
      : (isDecelerating ? 3.2 : (this.isDriving ? -2.0 : 0));
    this.suspensionPitch += (targetPitch - this.suspensionPitch) * Math.min(1, dt * 8.0);
    this.suspensionRoll = -this.curve * 6.0;

    this.sirenPhase += dt * 9.0;
    this.headlightPulse += dt * 5.0;
    this.engineVibration = this.isDriving ? Math.sin(this.distanceTraveled * 0.8) * 1.8 : 0;

    // Desplazamiento del decorado lateral
    const scenerySpeed = (this.speed / 60) * dt * 0.95;
    for (const item of this.sceneryItems) {
      item.z += scenerySpeed;
      if (item.z > 1.0) {
        item.z -= 1.0;
        item.side = (this.random() > 0.5) ? 1 : -1;
      }
    }

    // Progreso del pórtico 3D
    if (this.gantryZ >= 0) {
      this.gantryZ += (this.speed / 60) * dt * 0.68 + (dt * 0.12);
      if (this.gantryZ > 1.18) {
        this.gantryZ = -1;
      }
    }

    // Progreso y animación de cruce de fauna
    if (this.obstacleZ >= 0) {
      this.obstacleZ += (this.speed / 60) * dt * 0.62 + (dt * 0.10);
      // El animalito cruza de derecha a izquierda por la calzada
      this.obstacleCrossingX -= dt * 0.42;
      if (this.obstacleZ > 1.12) {
        this.obstacleZ = -1;
      }
    }

    // Timers de efectos
    if (this.brakeSmokeTimer > 0) this.brakeSmokeTimer = Math.max(0, this.brakeSmokeTimer - dt);
    if (this.decelerationTimer > 0) this.decelerationTimer = Math.max(0, this.decelerationTimer - dt);
    if (this.magneticShieldTimer > 0) this.magneticShieldTimer = Math.max(0, this.magneticShieldTimer - dt);
    if (this.rescueSuccessTimer > 0) this.rescueSuccessTimer = Math.max(0, this.rescueSuccessTimer - dt);

    // Partículas de humo/frenado
    if ((this.brakeSmokeTimer > 0 || (this.decelerationTimer > 0 && this.speed > 8)) && this.random() < 0.75) {
      this.particles.push({
        x: this.width * 0.5 + (this.random() > 0.5 ? -72 : 72) + (this.random() - 0.5) * 16,
        y: this.height * 0.88,
        vx: (this.random() - 0.5) * 55,
        vy: -this.random() * 40 - 15,
        r: 10 + this.random() * 14,
        life: 0.5,
        maxLife: 0.5,
        color: 'rgba(241, 245, 249, 0.75)'
      });
    }

    // Chispas de eco-aceleración cuando conduce a alta velocidad
    if (this.isDriving && this.speed > 40 && this.random() < 0.35) {
      this.particles.push({
        x: this.width * 0.5 + (this.random() - 0.5) * 60,
        y: this.height * 0.89,
        vx: (this.random() - 0.5) * 30,
        vy: this.random() * 20 + 10,
        r: 3 + this.random() * 4,
        life: 0.3,
        maxLife: 0.3,
        color: 'rgba(56, 189, 248, 0.8)'
      });
    }

    // Actualizar partículas
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += dt * 15;
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  render() {
    const ctx = this.ctx;
    if (!ctx) return;

    ctx.save();
    ctx.clearRect(0, 0, this.width, this.height);

    // 1. Cielo con nubes en movimiento y sol de la Isla
    this._renderSkyAndSun(ctx);

    // 2. Colinas lejanas y océano Pacífico en paralaje
    this._renderDistantLandscape(ctx);

    // 3. Suelo lateral (márgenes y bermas de vegetación)
    this._renderTerrainSides(ctx);

    // 4. Calzada en Perspectiva Curva 2.5D con bordes dentados y asfalto
    this._renderCurvedRoad(ctx);

    // 5. Decorado lateral escalado en Z (palmeras, postes, rocas)
    this._renderScenery(ctx);

    // 6. Pórtico de Señalización Inteligente 3D
    if (this.gantryZ >= 0) {
      this._renderSignalGantry3D(ctx, this.gantryZ);
    }

    // 7. Fauna cruzando la calzada
    if (this.obstacleZ >= 0 && this.obstacle) {
      this._renderFauna3D(ctx, this.obstacleZ, this.obstacleCrossingX, this.obstacle);
    }

    // 8. Ambulancia Ecológica Articulada 2.5D
    this._renderAmbulance3D(ctx);

    // 9. Partículas de humo, chispas y líneas de velocidad
    this._renderParticlesAndSpeed(ctx);

    // 10. Escudo Magnético Protector
    if (this.magneticShieldTimer > 0) {
      this._renderMagneticDome(ctx);
    }

    // 11. Banner de Éxito / Felicitación
    if (this.rescueSuccessTimer > 0) {
      this._renderSuccessBanner(ctx);
    }

    ctx.restore();
  }

  _renderSkyAndSun(ctx) {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, this.horizonY);
    skyGrad.addColorStop(0, '#0284c7');
    skyGrad.addColorStop(0.5, '#38bdf8');
    skyGrad.addColorStop(1, '#bae6fd');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, this.width, this.horizonY);

    // Sol radiante con halo
    const sunX = (this.width * 0.75 - (this.parallaxX * 0.05)) % (this.width + 120);
    const sunY = this.horizonY * 0.35;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 95);
    sunGlow.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
    sunGlow.addColorStop(0.35, 'rgba(253, 224, 71, 0.4)');
    sunGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 95, 0, Math.PI * 2);
    ctx.fill();

    // Nubes suaves en el horizonte
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    const cloudShift = (this.distanceTraveled * 0.08) % (this.width + 200);
    this._drawCloud(ctx, this.width * 0.2 - cloudShift * 0.3, this.horizonY * 0.28, 65);
    this._drawCloud(ctx, this.width * 0.6 - cloudShift * 0.2, this.horizonY * 0.20, 80);
    this._drawCloud(ctx, this.width * 0.88 - cloudShift * 0.25, this.horizonY * 0.32, 55);
  }

  _drawCloud(ctx, x, y, scale) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, scale * 0.35, 0, Math.PI * 2);
    ctx.arc(x + scale * 0.28, y - scale * 0.1, scale * 0.45, 0, Math.PI * 2);
    ctx.arc(x + scale * 0.62, y, scale * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _renderDistantLandscape(ctx) {
    const pX = (this.parallaxX * 0.25) % this.width;

    // Océano Pacífico lejano en el horizonte
    ctx.fillStyle = '#0369a1';
    ctx.fillRect(0, this.horizonY - 14, this.width, 14);

    // Siluetas de colinas lejanas de la Isla de la Plata (Paralaje capa 1)
    ctx.fillStyle = '#0f766e';
    ctx.beginPath();
    ctx.moveTo(0, this.horizonY);
    for (let x = 0; x <= this.width; x += 40) {
      const h = Math.sin((x + pX) * 0.007) * 32 + Math.cos((x + pX) * 0.015) * 16;
      ctx.lineTo(x, this.horizonY - 18 - Math.max(0, h));
    }
    ctx.lineTo(this.width, this.horizonY);
    ctx.closePath();
    ctx.fill();

    // Colinas cercanas de bosque seco y acantilados (Paralaje capa 2)
    ctx.fillStyle = '#115e59';
    ctx.beginPath();
    ctx.moveTo(0, this.horizonY);
    for (let x = 0; x <= this.width; x += 30) {
      const h = Math.sin((x + pX * 1.5) * 0.012) * 20 + Math.sin((x + pX) * 0.02) * 10;
      ctx.lineTo(x, this.horizonY - 8 - Math.max(0, h));
    }
    ctx.lineTo(this.width, this.horizonY);
    ctx.closePath();
    ctx.fill();
  }

  _renderTerrainSides(ctx) {
    const groundGrad = ctx.createLinearGradient(0, this.horizonY, 0, this.height);
    groundGrad.addColorStop(0, '#047857');
    groundGrad.addColorStop(0.4, '#065f46');
    groundGrad.addColorStop(1, '#064e3b');
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, this.horizonY, this.width, this.height - this.horizonY);
  }

  _renderCurvedRoad(ctx) {
    const topY = this.horizonY;
    const baseY = this.height;
    const segments = 36;
    const stripeCycle = (this.distanceTraveled % 48) / 48; // 0 a 1

    // Renderizar franjas transversales en perspectiva inversa (desde el horizonte hacia el capó)
    for (let i = 0; i < segments; i++) {
      const z0 = i / segments;
      const z1 = (i + 1) / segments;

      const y0 = topY + (baseY - topY) * (z0 * z0);
      const y1 = topY + (baseY - topY) * (z1 * z1);

      // Curvatura horizontal con la profundidad
      const curveOffset0 = this.curve * (1 - z0) * (1 - z0) * 110;
      const curveOffset1 = this.curve * (1 - z1) * (1 - z1) * 110;

      const cx0 = this.width * 0.5 + curveOffset0;
      const cx1 = this.width * 0.5 + curveOffset1;

      const w0 = this.roadWidthTop + (this.roadWidthBase - this.roadWidthTop) * z0;
      const w1 = this.roadWidthTop + (this.roadWidthBase - this.roadWidthTop) * z1;

      // Color alternado de los arcenes (bordes dentados rojo/blanco estilo arcade)
      const isStripeAlt = Math.floor((z0 * segments + stripeCycle * segments)) % 2 === 0;

      // 1. Arcén exterior de gravilla y bordillo
      ctx.fillStyle = isStripeAlt ? '#dc2626' : '#f8fafc';
      ctx.beginPath();
      // Borde izquierdo
      ctx.moveTo(cx0 - w0 * 0.56, y0);
      ctx.lineTo(cx0 - w0 * 0.50, y0);
      ctx.lineTo(cx1 - w1 * 0.50, y1);
      ctx.lineTo(cx1 - w1 * 0.56, y1);
      ctx.fill();

      // Borde derecho
      ctx.beginPath();
      ctx.moveTo(cx0 + w0 * 0.50, y0);
      ctx.lineTo(cx0 + w0 * 0.56, y0);
      ctx.lineTo(cx1 + w1 * 0.56, y1);
      ctx.lineTo(cx1 + w1 * 0.50, y1);
      ctx.fill();

      // 2. Calzada principal de asfalto
      const asphaltTone = isStripeAlt ? '#1e293b' : '#0f172a';
      ctx.fillStyle = asphaltTone;
      ctx.beginPath();
      ctx.moveTo(cx0 - w0 * 0.50, y0);
      ctx.lineTo(cx0 + w0 * 0.50, y0);
      ctx.lineTo(cx1 + w1 * 0.50, y1);
      ctx.lineTo(cx1 - w1 * 0.50, y1);
      ctx.closePath();
      ctx.fill();

      // 3. Líneas divisorias discontinuas centrales (amarillas brillantes)
      if (isStripeAlt && z0 > 0.08 && z1 < 0.98) {
        const laneLineW0 = Math.max(2, w0 * 0.024);
        const laneLineW1 = Math.max(3, w1 * 0.024);
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.moveTo(cx0 - laneLineW0 * 0.5, y0);
        ctx.lineTo(cx0 + laneLineW0 * 0.5, y0);
        ctx.lineTo(cx1 + laneLineW1 * 0.5, y1);
        ctx.lineTo(cx1 - laneLineW1 * 0.5, y1);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  _renderScenery(ctx) {
    const topY = this.horizonY;
    const baseY = this.height;

    // Ordenar por Z para respetar el pintor de atrás hacia adelante
    const sorted = [...this.sceneryItems].sort((a, b) => a.z - b.z);

    for (const item of sorted) {
      const z = item.z;
      if (z < 0.06 || z > 0.98) continue;

      const y = topY + (baseY - topY) * (z * z);
      const curveOffset = this.curve * (1 - z) * (1 - z) * 110;
      const currentRoadW = this.roadWidthTop + (this.roadWidthBase - this.roadWidthTop) * z;
      const x = this.width * 0.5 + curveOffset + item.side * (currentRoadW * 0.52 + 45 * z + 35);
      const scale = Math.max(0.18, z * 1.35);

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);

      if (item.type === 'palm_tree') {
        // Tronco de palmera tropical
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.moveTo(-5, 0);
        ctx.quadraticCurveTo(-12, -40, -4, -80);
        ctx.lineTo(4, -80);
        ctx.quadraticCurveTo(-4, -40, 5, 0);
        ctx.fill();

        // Copa de palmera con hojas frondosas
        ctx.fillStyle = '#15803d';
        for (let a = -2.4; a <= 2.4; a += 0.8) {
          ctx.beginPath();
          ctx.ellipse(-4 + Math.cos(a) * 22, -80 + Math.sin(a) * 14, 26, 12, a, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (item.type === 'solar_pole') {
        // Poste de iluminación solar y baliza de velocidad
        ctx.fillStyle = '#64748b';
        ctx.fillRect(-3, -95, 6, 95);

        // Panel solar en el extremo
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(-18, -102, 36, 8);

        // Luminaria LED ecológica
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(0, -90, 6, 0, Math.PI * 2);
        ctx.fill();
      } else if (item.type === 'fauna_sign') {
        // Cartel vial de precaución: ¡Cruce de Fauna!
        ctx.fillStyle = '#475569';
        ctx.fillRect(-2, -65, 4, 65);

        // Rombo amarillo de advertencia
        ctx.save();
        ctx.translate(0, -65);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3;
        ctx.fillRect(-18, -18, 36, 36);
        ctx.strokeRect(-18, -18, 36, 36);
        ctx.restore();

        // Pictograma de tortuga / fauna
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 16px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🐢', 0, -65);
      } else {
        // Roca volcánica costera
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.ellipse(0, 0, 22, 12, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  _renderSignalGantry3D(ctx, z) {
    const topY = this.horizonY;
    const baseY = this.height;

    const y = topY + (baseY - topY) * (z * z);
    const curveOffset = this.curve * (1 - z) * (1 - z) * 110;
    const cx = this.width * 0.5 + curveOffset;
    const currentRoadW = this.roadWidthTop + (this.roadWidthBase - this.roadWidthTop) * z;
    const scale = Math.max(0.2, z * 1.4);

    const gantryW = currentRoadW * 1.35;
    const gantryH = 135 * scale;
    const isStop = this.signalType === 'STOP';

    ctx.save();
    ctx.translate(cx, y);

    // Pilares metálicos
    ctx.fillStyle = '#475569';
    ctx.fillRect(-gantryW * 0.5 - 7 * scale, -gantryH, 14 * scale, gantryH);
    ctx.fillRect(gantryW * 0.5 - 7 * scale, -gantryH, 14 * scale, gantryH);

    // Viga reticulada horizontal
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-gantryW * 0.5 - 12 * scale, -gantryH, gantryW + 24 * scale, 22 * scale);

    // Caja central LED inteligente
    const boxW = 160 * scale;
    const boxH = 68 * scale;
    ctx.fillStyle = '#020617';
    ctx.strokeStyle = isStop ? '#f43f5e' : '#10b981';
    ctx.lineWidth = 3 * scale;
    ctx.beginPath();
    ctx.roundRect(-boxW * 0.5, -gantryH + 16 * scale, boxW, boxH, 10 * scale);
    ctx.fill();
    ctx.stroke();

    // Focos LED de señalización
    const lightR = 18 * scale;

    // Foco STOP (Rojo)
    ctx.beginPath();
    ctx.arc(-36 * scale, -gantryH + 50 * scale, lightR, 0, Math.PI * 2);
    if (isStop) {
      ctx.fillStyle = '#f43f5e';
      ctx.shadowColor = '#f43f5e';
      ctx.shadowBlur = 32 * scale;
    } else {
      ctx.fillStyle = '#4c0519';
      ctx.shadowBlur = 0;
    }
    ctx.fill();

    // Foco GO (Verde)
    ctx.beginPath();
    ctx.arc(36 * scale, -gantryH + 50 * scale, lightR, 0, Math.PI * 2);
    if (!isStop && this.signalType === 'GO') {
      ctx.fillStyle = '#10b981';
      ctx.shadowColor = '#10b981';
      ctx.shadowBlur = 32 * scale;
    } else {
      ctx.fillStyle = '#022c22';
      ctx.shadowBlur = 0;
    }
    ctx.fill();
    ctx.shadowBlur = 0;

    // Cono de luz volumétrica proyectado sobre la carretera si es STOP
    if (isStop) {
      const coneGrad = ctx.createLinearGradient(0, -gantryH + 50 * scale, 0, 0);
      coneGrad.addColorStop(0, 'rgba(244, 63, 94, 0.35)');
      coneGrad.addColorStop(1, 'rgba(244, 63, 94, 0)');
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(-45 * scale, -gantryH + 50 * scale);
      ctx.lineTo(45 * scale, -gantryH + 50 * scale);
      ctx.lineTo(gantryW * 0.45, 0);
      ctx.lineTo(-gantryW * 0.45, 0);
      ctx.closePath();
      ctx.fill();
    }

    // Cartel textual didáctico en el pórtico coherente con el gesto Touch-and-Hold
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.floor(14 * scale)}px 'Outfit', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isStop ? '🛑 ¡ALTO! SUELTA ECO-GAS' : '⚡ MANTÉN ECO-GAS', 0, -gantryH - 10 * scale);

    ctx.restore();
  }

  _renderFauna3D(ctx, z, crossingProgress, obstacle) {
    const topY = this.horizonY;
    const baseY = this.height;

    const y = topY + (baseY - topY) * (z * z);
    const curveOffset = this.curve * (1 - z) * (1 - z) * 110;
    const currentRoadW = this.roadWidthTop + (this.roadWidthBase - this.roadWidthTop) * z;
    const scale = Math.max(0.25, z * 1.5);

    // Posición transversal por el cruce
    const x = this.width * 0.5 + curveOffset + (crossingProgress * currentRoadW * 0.45);

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Sombra del animalito en el asfalto
    ctx.fillStyle = 'rgba(15, 23, 42, 0.4)';
    ctx.beginPath();
    ctx.ellipse(0, 10, 32, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Halo de advertencia preventiva (zona segura de fauna)
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.ellipse(0, 0, 48, 22, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Icono ilustrado del animal de la Isla de la Plata
    ctx.font = '64px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(obstacle.emoji || '🐢', 0, 12);

    // Etiqueta flotante con nombre de la especie
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-75, -78, 150, 24, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = "bold 12px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`🐾 ${obstacle.name || 'Fauna Protegida'}`, 0, -66);

    ctx.restore();
  }

  _renderAmbulance3D(ctx) {
    const cx = this.width * 0.5;
    const baseY = this.height * 0.85 + this.suspensionPitch + this.engineVibration;
    const w = 168;
    const h = 118;

    ctx.save();
    ctx.translate(cx, baseY);
    ctx.rotate((this.suspensionRoll * Math.PI) / 180);

    // 1. Proyección de faros delanteros sobre el asfalto
    if (this.isDriving || this.speed > 5) {
      const beamGrad = ctx.createLinearGradient(0, 20, 0, 140);
      beamGrad.addColorStop(0, 'rgba(254, 240, 138, 0.45)');
      beamGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(-w * 0.42, 10);
      ctx.lineTo(-w * 0.85, 140);
      ctx.lineTo(w * 0.85, 140);
      ctx.lineTo(w * 0.42, 10);
      ctx.closePath();
      ctx.fill();
    }

    // 2. Sombra de la carrocería en el asfalto
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.beginPath();
    ctx.ellipse(0, 14, w * 0.56, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3. Ruedas traseras con llantas deportivas
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-w * 0.5 + 4, -6, 28, 22);
    ctx.fillRect(w * 0.5 - 32, -6, 28, 22);

    // 4. Carrocería principal (Aerodinámica blanca perlada con biseles)
    const bodyGrad = ctx.createLinearGradient(0, -h, 0, 0);
    bodyGrad.addColorStop(0, '#ffffff');
    bodyGrad.addColorStop(0.75, '#f8fafc');
    bodyGrad.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(-w * 0.5, -h, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // 5. Franja verde reflectante de rescate ecológico
    ctx.fillStyle = '#10b981';
    ctx.fillRect(-w * 0.5, -h * 0.52, w, 22);

    // Emblema médico de rescate
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-5, -h * 0.52 + 3, 10, 16);
    ctx.fillRect(-10, -h * 0.52 + 6, 20, 10);

    // 6. Ventana trasera panorámica tintada
    const winGrad = ctx.createLinearGradient(0, -h * 0.94, 0, -h * 0.62);
    winGrad.addColorStop(0, '#0369a1');
    winGrad.addColorStop(1, '#0284c7');
    ctx.fillStyle = winGrad;
    ctx.beginPath();
    ctx.roundRect(-w * 0.40, -h * 0.94, w * 0.80, 40, 8);
    ctx.fill();

    // Reflejo diagonal en el cristal
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.beginPath();
    ctx.moveTo(-w * 0.35, -h * 0.94);
    ctx.lineTo(-w * 0.20, -h * 0.94);
    ctx.lineTo(-w * 0.35, -h * 0.62);
    ctx.lineTo(-w * 0.40, -h * 0.62);
    ctx.closePath();
    ctx.fill();

    // 7. Luces traseras LED (se iluminan al frenar o desacelerar tras resolver ensayo)
    const isBraking = this.brakeSmokeTimer > 0 || (this.decelerationTimer > 0 && !this.isDriving);
    ctx.fillStyle = isBraking ? '#ef4444' : '#b91c1c';
    if (isBraking) {
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 24;
    }
    ctx.fillRect(-w * 0.46, -20, 20, 14);
    ctx.fillRect(w * 0.46 - 20, -20, 20, 14);
    ctx.shadowBlur = 0;

    // 8. Barra de Sirena de Emergencia en el Techo
    const sirenLeftOn = Math.sin(this.sirenPhase) > 0;
    const sirenRightOn = !sirenLeftOn;

    // Soporte aerodinámico del techo
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-38, -h - 10, 76, 10);

    // Baliza Azul (Lado Izquierdo)
    ctx.fillStyle = sirenLeftOn ? '#38bdf8' : '#0369a1';
    if (sirenLeftOn) {
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 26;
    }
    ctx.beginPath();
    ctx.arc(-20, -h - 12, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Baliza Esmeralda / Ámbar (Lado Derecho)
    ctx.fillStyle = sirenRightOn ? '#34d399' : '#047857';
    if (sirenRightOn) {
      ctx.shadowColor = '#34d399';
      ctx.shadowBlur = 26;
    }
    ctx.beginPath();
    ctx.arc(20, -h - 12, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Matrícula identificativa del parque nacional
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.fillRect(-24, -14, 48, 14);
    ctx.strokeRect(-24, -14, 48, 14);
    ctx.fillStyle = '#0f172a';
    ctx.font = "bold 9px 'JetBrains Mono', monospace";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ISLA-03', 0, -7);

    ctx.restore();
  }

  _renderParticlesAndSpeed(ctx) {
    // Partículas de humo/frenado
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color.replace(/[\d\.]+\)$/, `${alpha})`);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Líneas de velocidad periféricas si avanza rápido
    if (this.isDriving && this.speed > 35) {
      const speedAlpha = (this.speed / this.maxSpeed) * 0.45;
      ctx.strokeStyle = `rgba(255, 255, 255, ${speedAlpha})`;
      ctx.lineWidth = 2;
      for (const line of this.speedLines) {
        ctx.beginPath();
        ctx.moveTo(line.x, line.y);
        ctx.lineTo(line.x, line.y + line.len);
        ctx.stroke();

        line.y += line.speed * (this.speed * 0.15);
        if (line.y > this.height) {
          line.y = this.horizonY;
          line.x = (this.random() - 0.5) * this.width * 1.2;
        }
      }
    }
  }

  _renderMagneticDome(ctx) {
    const cx = this.width * 0.5;
    const cy = this.height * 0.83;
    const radius = 155;

    ctx.save();
    const domeGrad = ctx.createRadialGradient(cx, cy, radius * 0.15, cx, cy, radius);
    domeGrad.addColorStop(0, 'rgba(56, 189, 248, 0.08)');
    domeGrad.addColorStop(0.65, 'rgba(56, 189, 248, 0.32)');
    domeGrad.addColorStop(1, 'rgba(14, 165, 233, 0.82)');

    ctx.fillStyle = domeGrad;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3.5;
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 32;

    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Patrón de hexágonos del escudo de energía
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 1.5;
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 3) {
      const hx = cx + Math.cos(a) * (radius * 0.65);
      const hy = cy + Math.sin(a) * (radius * 0.65);
      ctx.strokeRect(hx - 14, hy - 14, 28, 28);
    }

    ctx.restore();
  }

  _renderSuccessBanner(ctx) {
    const cx = this.width * 0.5;
    const cy = this.height * 0.28;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(cx - 195, cy - 32, 390, 64, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#34d399';
    ctx.font = "bold 21px 'Outfit', system-ui, sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🌟 ¡MISIÓN DE RESCATE CUMPLIDA! 🌟', cx, cy);

    ctx.restore();
  }
}