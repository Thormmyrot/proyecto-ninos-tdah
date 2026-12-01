/**
 * Neuroaventura: RescueCanvasEngine (Estación 3 - Ruta de Rescate)
 * Motor 2.5D / Pseudo-3D en Canvas de alta fidelidad con proyección de carretera en perspectiva,
 * segmentos de ruta (rectas, curvas suaves, curvas cerradas, giros de 90° e intersecciones),
 * decorados laterales con paralaje, ambulancia ecológica con suspensión reactiva
 * (cabeceo y balanceo), luces de emergencia, pórticos de señalización LED 3D y cruce de fauna.
 *
 * Intervención 02:
 * - Eliminada por completo la entrada táctil directa sobre el Canvas (los botones DOM son la única fuente).
 * - Eliminada cualquier componente temporal independiente de la velocidad en gantryZ y obstacleZ:
 *   el pórtico/semáforo y el avance relativo en Z dependen exclusivamente del avance real del vehículo.
 * - RNG visual propio (SeededVisualRNG) aislado del RNG experimental SST.
 */

import {
  GameModule
} from './game_module.js';
import { Rescue3DRenderer } from './rescue_3d_renderer.js';

const MAX_PARTICLES = 24;

class SeededVisualRNG {
  constructor(seed = 1337) {
    this.state = (Number(seed) >>> 0) || 1337;
  }
  random() {
    let t = (this.state += 0x6D2B79F5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
}

export class RescueCanvasEngine extends GameModule {
  constructor(canvasElement, options = {}, seams = {}) {
    super(seams);

    this.canvas = canvasElement;
    this.ctx = (canvasElement && typeof canvasElement.getContext === 'function')
      ? canvasElement.getContext('2d')
      : null;
    this.options = options || {};
    this.visualRng = new SeededVisualRNG(this.options.visualSeed ?? 1337);

    this.width = (canvasElement && canvasElement.width) || 960;
    this.height = (canvasElement && canvasElement.height) || 540;

    // Estado de conducción y cinemática física del vehículo
    this.isDriving = false;
    this.speed = 0;              // km/h actual
    this.targetSpeed = 0;        // km/h objetivo
    this.maxSpeed = 75;          // km/h crucero
    this.distanceTraveled = 0;   // Metros virtuales recorridos
    this.laneX = 0;              // Posición lateral de la ambulancia (-1 a 1, 0 = centro)
    this.targetLaneX = 0;

    // Geometría de carretera y segmento de ruta actual
    this.curve = 0;              // Factor de curvatura actual renderizado
    this.targetCurve = 0;
    this.routeSegmentType = 'STRAIGHT';
    this.routeCorrectDirection = null;
    this.routeSequence = [];
    this.routeSegmentIndex = 0;
    this.missionRemainingSec = null;
    this.hasStartedAccelerating = false;
    this.navigationActive = false;
    this.navigationPrompt = '';
    this.detourTimer = 0;
    this.turnTransitionTimer = 0;
    this.turnTransitionDir = 0;

    // Dinámica de dirección fluida estilo Mario Kart
    this.steerAngle = 0;
    this.targetSteerAngle = 0;
    this.activeSteerDir = 0;
    this.isTurnRequiredNow = false;
    this.segmentProgressRatio = 0;
    this.manualSteerBoost = 0;
    this.manualSteerTimer = 0;
    this.horizonTilt = 0;
    this.driftSparkPhase = 0;

    // Señal experimental activa (independiente del control físico del vehículo)
    this.signalType = 'PREPARING'; // 'GO', 'STOP', 'PREPARING'
    this.signalText = 'PREPARADO';
    this.obstacle = null;          // Datos del obstáculo de fauna activo

    // Proyección de cámara 2.5D (perspectiva amplia para mejor visibilidad del camino)
    this.horizonY = Math.floor(this.height * 0.36);
    this.roadWidthBase = Math.floor(this.width * 0.86);
    this.roadWidthTop = Math.floor(this.width * 0.14);

    // Posición Z del pórtico 3D y obstáculo (0: horizonte lejano, 1: sobre la ambulancia)
    this.gantryZ = -1;
    this.obstacleZ = -1;
    this.obstacleCrossingX = 0;

    // Cinemática y física del vehículo
    this.suspensionPitch = 0;    // Inclinación por frenado/aceleración
    this.suspensionRoll = 0;     // Balanceo en curvas/giros
    this.engineVibration = 0;
    this.sirenPhase = 0;
    this.headlightPulse = 0;

    // Timers de efectos visuales (desacoplados del cálculo psicométrico)
    this.brakeSmokeTimer = 0;
    this.decelerationTimer = 0;
    this.rescueSuccessTimer = 0;

    // Sistema de partículas acotado (sin asignaciones excesivas por frame)
    this.particles = [];
    this.speedLines = [];
    this._initSpeedLines();

    // Elementos del paisaje lateral (postes solares, palmeras, rocas, carteles de fauna)
    this.sceneryItems = [];
    this._sceneryRenderBuffer = [];
    this._initRoadsideScenery();

    // Fondos de paralaje
    this.parallaxX = 0;
  }

  _vRand() {
    return this.visualRng.random();
  }

  _initSpeedLines() {
    this.speedLines = [];
    for (let i = 0; i < 20; i++) {
      this.speedLines.push({
        x: (this._vRand() - 0.5) * this.width * 1.2,
        y: this._vRand() * this.height,
        len: 20 + this._vRand() * 40,
        speed: 1.5 + this._vRand() * 2.5,
        alpha: 0.1 + this._vRand() * 0.35
      });
    }
  }

  _initRoadsideScenery() {
    this.sceneryItems = [];
    const types = [
      'eco_cabin',
      'palm_tree',
      'island_house',
      'solar_pole',
      'flowering_bush',
      'ranger_hut',
      'fauna_sign',
      'palm_tree',
      'medical_post',
      'island_rock',
      'eco_cabin',
      'flowering_bush'
    ];
    const totalItems = 28;
    for (let i = 0; i < totalItems; i++) {
      this.sceneryItems.push({
        z: i / totalItems, // 0 = horizonte, 1 = cámara
        side: (i % 2 === 0) ? -1 : 1,
        type: types[i % types.length],
        subType: i % 3
      });
    }
    this._sceneryRenderBuffer = [...this.sceneryItems];
  }

  /**
   * Sincroniza el estado físico de conducción de la ambulancia.
   * Cuando Eco-Gas se libera, inicia desaceleración progresiva hasta detenerse.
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
   * Actualiza la señal experimental vial y el obstáculo en el horizonte.
   * El estado cromático (GO = verde, STOP = rojo, PREPARING = apagado) es independiente
   * de los controles físicos del vehículo.
   */
  setSignalState({ signalType, obstacle, text }) {
    this.signalType = signalType || 'PREPARING';
    this.signalText = text || '';

    if (this.signalType === 'GO' || this.signalType === 'STOP') {
      this.obstacle = obstacle || null;
      if (this.gantryZ < 0) {
        this.gantryZ = 0.22;
      }
      if (this.obstacle) {
        if (this.obstacleZ < 0) {
          this.obstacleZ = 0.26;
          this.obstacleCrossingX = 0.55;
        }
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

  /**
   * Configura la geometría del tramo actual de carretera.
   */
  setRouteSegment(segment = null) {
    if (!segment) {
      this.routeSegmentType = 'STRAIGHT';
      this.targetCurve = 0;
      this.routeCorrectDirection = null;
      return;
    }
    this.routeSegmentType = segment.type || 'STRAIGHT';
    this.targetCurve = typeof segment.targetCurve === 'number' ? segment.targetCurve : 0;
    this.routeCorrectDirection = segment.correctDirection || null;
    if (typeof segment.index === 'number') {
      this.routeSegmentIndex = segment.index;
    }
  }

  /**
   * Sincroniza la secuencia de ruta para el mini-mapa GPS y el temporizador de emergencia.
   */
  setRouteContext({ routeSequence, routeSegmentIndex, missionRemainingSec, hasStartedAccelerating, segmentProgressRatio } = {}) {
    if (Array.isArray(routeSequence)) {
      this.routeSequence = routeSequence;
    }
    if (typeof routeSegmentIndex === 'number') {
      this.routeSegmentIndex = routeSegmentIndex;
    }
    if (missionRemainingSec !== undefined) {
      this.missionRemainingSec = missionRemainingSec;
    }
    if (hasStartedAccelerating !== undefined) {
      this.hasStartedAccelerating = Boolean(hasStartedAccelerating);
    }
    if (typeof segmentProgressRatio === 'number') {
      this.segmentProgressRatio = Math.max(0, Math.min(1, segmentProgressRatio));
    }
  }

  /**
   * Dirección continua tipo Mario Kart: cuando el jugador presiona IZQUIERDA o DERECHA
   * simultáneamente con AVANZAR, el vehículo se desplaza lateralmente y traza la curva.
   */
  setSteerInput(direction, isTurnRequiredNow = false) {
    const normalized = String(direction || '').toUpperCase();
    if (normalized === 'LEFT') {
      this.activeSteerDir = -1;
    } else if (normalized === 'RIGHT') {
      this.activeSteerDir = 1;
    } else {
      this.activeSteerDir = 0;
    }
    this.isTurnRequiredNow = Boolean(isTurnRequiredNow);
  }

  /**
   * Impulso de dirección lateral fluido estilo Mario Kart al tomar curvas o girar.
   */
  triggerCurveSteer(direction) {
    const dirSign = (direction === 'RIGHT' || direction === 1) ? 1 : -1;
    this.manualSteerBoost = dirSign;
    this.manualSteerTimer = 0.42;
    this.isTurnRequiredNow = false;
    this.targetLaneX = Math.max(-0.55, Math.min(0.55, this.targetLaneX + dirSign * 0.22));
  }

  /**
   * Activa o desactiva la visualización de decisión de ruta (intersección / giro 90°).
   */
  setNavigationState({ isActive, segment, correctDirection, promptText } = {}) {
    this.navigationActive = Boolean(isActive);
    if (segment) {
      this.setRouteSegment(segment);
    }
    if (correctDirection) {
      this.routeCorrectDirection = correctDirection;
    }
    this.navigationPrompt = promptText || '';
    if (this.navigationActive) {
      // Durante NAVIGATION no hay pórtico de Stop-Signal activo
      this.gantryZ = -1;
      this.obstacleZ = -1;
      this.obstacle = null;
    }
  }

  /**
   * Reproduce la animación visual de giro o corrección suave de desvío.
   */
  triggerTurnAnimation(direction, isCorrect = true) {
    const dirSign = String(direction || '').toUpperCase() === 'RIGHT' ? 1 : -1;
    this.turnTransitionDir = dirSign;
    this.turnTransitionTimer = 0.55;
    this.targetLaneX = 0;
    if (!isCorrect) {
      this.detourTimer = 0.65;
      this.laneX = dirSign * 0.28;
    } else {
      this.laneX = dirSign * 0.14;
    }
  }

  triggerBrakeEffect() {
    this.isDriving = false;
    this.targetSpeed = 0;
    this.brakeSmokeTimer = 0.55;
    this.decelerationTimer = 0.65;
  }

  triggerSuccessEffect() {
    this.rescueSuccessTimer = 1.1;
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
    if (this.rescue3D?.kartAudio) this.rescue3D.kartAudio.pause();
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
    if (this.rescue3D?.kartAudio) this.rescue3D.kartAudio.pause();
  }

  destroy() {
    this.stop();
    this.particles = [];
    if (this.rescue3D && typeof this.rescue3D.dispose === 'function') {
      this.rescue3D.dispose();
    }
    this.rescue3D = null;
    super.destroy();
  }

  _ensureRescue3D() {
    if (this.rescue3D !== undefined) return this.rescue3D;
    try {
      const r3d = new Rescue3DRenderer(this.width, this.height);
      if (r3d && r3d.available && this.cameraMode) {
        r3d.setCameraMode(this.cameraMode);
      }
      this.rescue3D = (r3d && r3d.available) ? r3d : null;
    } catch (_) {
      this.rescue3D = null;
    }
    return this.rescue3D;
  }

  setCameraMode(mode) {
    this.cameraMode = mode || 'chase';
    const r3d = this._ensureRescue3D();
    if (r3d && typeof r3d.setCameraMode === 'function') {
      r3d.setCameraMode(this.cameraMode);
    }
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
    this.horizonY = Math.floor(this.height * 0.36);
    this.roadWidthBase = Math.floor(this.width * 0.86);
    this.roadWidthTop = Math.floor(this.width * 0.14);
  }

  update(dt) {
    if (!this.isRunning || this.isPaused) return;

    // 1. Aceleración / desaceleración física según estado de Eco-Gas
    const effectiveTargetSpeed = (this.isDriving && this.isTurnRequiredNow && this.activeSteerDir === 0)
      ? Math.min(this.targetSpeed, 26)
      : this.targetSpeed;
    const accelRate = this.isDriving ? 4.2 : 8.5;
    this.speed += (effectiveTargetSpeed - this.speed) * Math.min(1, dt * accelRate);
    if (!this.isDriving && this.speed < 0.6) {
      this.speed = 0;
    }

    // El avance longitudinal de carretera y señales ocurre únicamente con velocidad activa de conducción
    const effectiveSpeed = this.isDriving ? this.speed : this.speed * 0.35;
    this.distanceTraveled += effectiveSpeed * dt * 4.8;

    // 2. Curvatura determinada por el segmento de ruta activo y dirección simultánea (AVANZAR + IZQ/DER)
    this.curve += (this.targetCurve - this.curve) * Math.min(1, dt * 3.1);
    if (this.isDriving && this.activeSteerDir !== 0) {
      this.targetLaneX = Math.max(-0.52, Math.min(0.52, this.activeSteerDir * 0.44));
    } else if (this.manualSteerTimer > 0) {
      this.manualSteerTimer = Math.max(0, this.manualSteerTimer - dt);
      if (this.manualSteerTimer === 0) {
        this.targetLaneX = 0;
      }
    } else if (this.isDriving && Math.abs(this.curve) > 0.2) {
      // Deriva centrifuga suave hacia el exterior si no corrige con dirección manual
      this.targetLaneX = Math.max(-0.32, Math.min(0.32, -this.curve * 0.22));
    } else {
      this.targetLaneX = 0;
    }
    this.laneX += (this.targetLaneX - this.laneX) * Math.min(1, dt * 6.0);
    this.parallaxX += this.curve * (effectiveSpeed / 60) * dt * 135;

    // 3. Dinámica de suspensión y derrape controlado (cabeceo, balanceo en curvas e inclinación de horizonte)
    const isDecelerating = this.brakeSmokeTimer > 0 || (this.decelerationTimer > 0 && !this.isDriving);
    const targetPitch = this.brakeSmokeTimer > 0
      ? 5.5
      : (isDecelerating ? 3.2 : (this.isDriving ? -2.2 : 0));
    this.suspensionPitch += (targetPitch - this.suspensionPitch) * Math.min(1, dt * 8.0);
    const turnRoll = this.turnTransitionTimer > 0 ? this.turnTransitionDir * 6.2 : 0;
    const activeSteerRoll = (this.isDriving && this.activeSteerDir !== 0) ? this.activeSteerDir * 6.2 : 0;
    const manualRoll = this.manualSteerTimer > 0 ? this.manualSteerBoost * 4.5 : activeSteerRoll;
    const targetRoll = (-this.curve * 5.8) + turnRoll + manualRoll;
    this.suspensionRoll += (targetRoll - this.suspensionRoll) * Math.min(1, dt * 9.0);
    this.horizonTilt += ((this.curve * 2.4 - (turnRoll + activeSteerRoll) * 0.35) - this.horizonTilt) * Math.min(1, dt * 5.0);
    this.driftSparkPhase += dt * 14.0;

    this.sirenPhase += dt * 9.0;
    this.headlightPulse += dt * 5.0;
    this.engineVibration = (this.isDriving && this.speed > 2)
      ? Math.sin(this.distanceTraveled * 0.8) * 1.8
      : 0;

    // 4. Desplazamiento del decorado lateral proporcional a la velocidad real
    const scenerySpeed = (effectiveSpeed / 60) * dt * 0.95;
    if (scenerySpeed > 0) {
      for (const item of this.sceneryItems) {
        item.z += scenerySpeed;
        if (item.z > 1.0) {
          item.z -= 1.0;
          item.side = (this._vRand() > 0.5) ? 1 : -1;
        }
      }
    }

    // 5. Progreso del pórtico 3D y obstáculo: depende EXCLUSIVAMENTE de la velocidad de conducción activa.
    // Sin términos + dt * constante: si Eco-Gas no está presionado o el vehículo frena/se detiene, no avanza solo.
    if (this.isDriving && this.speed > 0) {
      const forwardRate = (this.speed / 60) * dt;
      if (this.gantryZ >= 0) {
        this.gantryZ += forwardRate * 0.72;
        if (this.gantryZ > 1.18) {
          this.gantryZ = -1;
        }
      }
      if (this.obstacleZ >= 0) {
        this.obstacleZ += forwardRate * 0.66;
        this.obstacleCrossingX -= forwardRate * 0.42;
        if (this.obstacleZ > 1.12) {
          this.obstacleZ = -1;
        }
      }
    }

    // 6. Timers de efectos visuales breves
    if (this.brakeSmokeTimer > 0) this.brakeSmokeTimer = Math.max(0, this.brakeSmokeTimer - dt);
    if (this.decelerationTimer > 0) this.decelerationTimer = Math.max(0, this.decelerationTimer - dt);
    if (this.rescueSuccessTimer > 0) this.rescueSuccessTimer = Math.max(0, this.rescueSuccessTimer - dt);
    if (this.detourTimer > 0) this.detourTimer = Math.max(0, this.detourTimer - dt);
    if (this.turnTransitionTimer > 0) this.turnTransitionTimer = Math.max(0, this.turnTransitionTimer - dt);

    // 7. Partículas acotadas de frenado y aceleración
    if (
      this.particles.length < MAX_PARTICLES &&
      (this.brakeSmokeTimer > 0 || (this.decelerationTimer > 0 && this.speed > 8)) &&
      this._vRand() < 0.65
    ) {
      this.particles.push({
        x: this.width * 0.5 + (this._vRand() > 0.5 ? -72 : 72) + (this._vRand() - 0.5) * 16,
        y: this.height * 0.88,
        vx: (this._vRand() - 0.5) * 55,
        vy: -this._vRand() * 40 - 15,
        r: 10 + this._vRand() * 14,
        life: 0.45,
        maxLife: 0.45,
        color: 'rgba(241, 245, 249, 0.75)'
      });
    }

    if (
      this.particles.length < MAX_PARTICLES &&
      this.isDriving &&
      this.speed > 40 &&
      this._vRand() < 0.3
    ) {
      this.particles.push({
        x: this.width * 0.5 + (this._vRand() - 0.5) * 60,
        y: this.height * 0.89,
        vx: (this._vRand() - 0.5) * 30,
        vy: this._vRand() * 20 + 10,
        r: 3 + this._vRand() * 4,
        life: 0.28,
        maxLife: 0.28,
        color: 'rgba(56, 189, 248, 0.8)'
      });
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += dt * 14;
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

    const r3d = this._ensureRescue3D();
    if (r3d && r3d.available && r3d.renderFromEngine(this)) {
      ctx.drawImage(r3d.canvas, 0, 0, this.width, this.height);
      this._renderTopCenterSignals(ctx);
      this._renderParticlesAndSpeed(ctx);
      this._renderCornerMiniMap(ctx);
      ctx.restore();
      return;
    }

    // 1. Cielo con nubes suaves y sol de la Isla
    this._renderSkyAndSun(ctx);

    // 2. Colinas lejanas y océano Pacífico en paralaje
    this._renderDistantLandscape(ctx);

    // 3. Suelo lateral (márgenes y bermas de vegetación)
    this._renderTerrainSides(ctx);

    // 4. Calzada en Perspectiva 2.5D (rectas, curvas cerradas, giros 90° e intersecciones)
    this._renderCurvedRoad(ctx);

    // 5. Decorado lateral escalado en Z
    this._renderScenery(ctx);

    // 6. Señales unificadas en el centro superior (Alto/Verde y flecha de dirección sin tapar HUD)
    this._renderTopCenterSignals(ctx);

    // 7. Pórtico de Señalización Inteligente 3D (GO / STOP)
    if (this.gantryZ >= 0 && !this.navigationActive) {
      this._renderSignalGantry3D(ctx, this.gantryZ);
    }

    // 8. Fauna cruzando la calzada
    if (this.obstacleZ >= 0 && this.obstacle && !this.navigationActive) {
      this._renderFauna3D(ctx, this.obstacleZ, this.obstacleCrossingX, this.obstacle);
    }

    // 9. Ambulancia Ecológica Articulada 2.5D
    this._renderAmbulance3D(ctx);

    // 10. Partículas de humo, chispas y líneas de velocidad
    this._renderParticlesAndSpeed(ctx);

    // 11. Mini-Mapa GPS en esquina con calles, curvas y giros de 90°
    this._renderCornerMiniMap(ctx);

    ctx.restore();
  }

  _renderSkyAndSun(ctx) {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, this.horizonY);
    skyGrad.addColorStop(0, '#0284c7');
    skyGrad.addColorStop(0.5, '#38bdf8');
    skyGrad.addColorStop(1, '#bae6fd');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, this.width, this.horizonY);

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

    ctx.fillStyle = '#0369a1';
    ctx.fillRect(0, this.horizonY - 14, this.width, 14);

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

  _getCurveOffsetAtDepth(z) {
    const depthFactor = (1 - z) * (1 - z);
    let offset = this.curve * depthFactor * 135;

    // En giros de 90°, acentuar el quiebre geométrico en el tramo superior
    if (this.routeSegmentType === 'TURN_90_LEFT' && z < 0.48) {
      offset -= (0.48 - z) * 340;
    } else if (this.routeSegmentType === 'TURN_90_RIGHT' && z < 0.48) {
      offset += (0.48 - z) * 340;
    }
    return offset;
  }

  _renderCurvedRoad(ctx) {
    const topY = this.horizonY;
    const baseY = this.height;
    const segments = 36;
    const stripeCycle = (this.distanceTraveled % 48) / 48;
    const isJunction = this.routeSegmentType === 'JUNCTION_LEFT_RIGHT' || this.navigationActive;

    for (let i = 0; i < segments; i++) {
      const z0 = i / segments;
      const z1 = (i + 1) / segments;

      const y0 = topY + (baseY - topY) * (z0 * z0);
      const y1 = topY + (baseY - topY) * (z1 * z1);

      const curveOffset0 = this._getCurveOffsetAtDepth(z0);
      const curveOffset1 = this._getCurveOffsetAtDepth(z1);

      const cx0 = this.width * 0.5 + curveOffset0;
      const cx1 = this.width * 0.5 + curveOffset1;

      const w0 = this.roadWidthTop + (this.roadWidthBase - this.roadWidthTop) * z0;
      const w1 = this.roadWidthTop + (this.roadWidthBase - this.roadWidthTop) * z1;

      const isStripeAlt = Math.floor((z0 * segments + stripeCycle * segments)) % 2 === 0;

      // Si es intersección bifurcada (JUNCTION_LEFT_RIGHT), renderizar los dos ramales en la zona superior
      if (isJunction && z0 < 0.45) {
        const split0 = (0.45 - z0) * this.width * 0.48;
        const split1 = Math.max(0, (0.45 - z1) * this.width * 0.48);
        const branchW0 = w0 * 0.85;
        const branchW1 = w1 * 0.85;

        for (const branchSign of [-1, 1]) {
          const bcx0 = this.width * 0.5 + branchSign * split0;
          const bcx1 = this.width * 0.5 + branchSign * split1;
          ctx.fillStyle = isStripeAlt ? '#1e293b' : '#0f172a';
          ctx.beginPath();
          ctx.moveTo(bcx0 - branchW0 * 0.5, y0);
          ctx.lineTo(bcx0 + branchW0 * 0.5, y0);
          ctx.lineTo(bcx1 + branchW1 * 0.5, y1);
          ctx.lineTo(bcx1 - branchW1 * 0.5, y1);
          ctx.closePath();
          ctx.fill();
        }
      }

      // 1. Arcén exterior
      ctx.fillStyle = isStripeAlt ? '#dc2626' : '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(cx0 - w0 * 0.56, y0);
      ctx.lineTo(cx0 - w0 * 0.50, y0);
      ctx.lineTo(cx1 - w1 * 0.50, y1);
      ctx.lineTo(cx1 - w1 * 0.56, y1);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cx0 + w0 * 0.50, y0);
      ctx.lineTo(cx0 + w0 * 0.56, y0);
      ctx.lineTo(cx1 + w1 * 0.56, y1);
      ctx.lineTo(cx1 + w1 * 0.50, y1);
      ctx.fill();

      // 2. Calzada principal de asfalto
      ctx.fillStyle = isStripeAlt ? '#1e293b' : '#0f172a';
      ctx.beginPath();
      ctx.moveTo(cx0 - w0 * 0.50, y0);
      ctx.lineTo(cx0 + w0 * 0.50, y0);
      ctx.lineTo(cx1 + w1 * 0.50, y1);
      ctx.lineTo(cx1 - w1 * 0.50, y1);
      ctx.closePath();
      ctx.fill();

      // 3. Líneas divisorias discontinuas centrales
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

  /**
   * Señal visual simple, grande y de alto contraste para intersecciones / giros de 90°.
   * Presenta una única decisión a la vez sin competir con el semáforo SST.
   */
  _renderTopCenterSignals(ctx) {
    const showTurn = Boolean(this.navigationActive || this.isTurnRequiredNow);
    const showStop = this.signalType === 'STOP';
    const showGo = this.signalType === 'GO';
    if (!showTurn && !showStop && !showGo) return;

    const cy = Math.max(82, this.horizonY * 0.48);
    const centerX = this.width * 0.5;
    const hasBoth = showTurn && (showStop || showGo);

    if (showStop || showGo) {
      const sx = hasBoth ? centerX - 42 : centerX;
      const w = showStop ? 88 : 44;
      const h = 42;
      ctx.save();
      ctx.translate(sx, cy);
      ctx.fillStyle = showStop ? 'rgba(153, 27, 27, 0.94)' : 'rgba(6, 78, 59, 0.88)';
      ctx.strokeStyle = showStop ? '#fda4af' : '#4ade80';
      ctx.lineWidth = showStop ? 3 : 2;
      ctx.beginPath();
      ctx.roundRect(-w * 0.5, -h * 0.5, w, h, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = showStop
        ? "bold 17px 'Outfit', system-ui, sans-serif"
        : "bold 20px 'Outfit', system-ui, sans-serif";
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (showStop) {
        const obsEmoji = this.obstacle && this.obstacle.emoji ? ` ${this.obstacle.emoji}` : '';
        ctx.fillText(`🛑 ALTO${obsEmoji}`, 0, 1);
      } else {
        ctx.fillText('🟢', 0, 1);
      }
      ctx.restore();
    }

    if (showTurn) {
      const tx = hasBoth ? centerX + 46 : centerX;
      this._renderNavigationSign3D(ctx, tx, cy);
    }
  }

  _renderNavigationSign3D(ctx, cx = this.width * 0.5, cy = Math.max(82, this.horizonY * 0.48)) {
    const isRight = this.routeCorrectDirection === 'RIGHT';
    const cardW = 54;
    const cardH = 42;

    ctx.save();
    ctx.translate(cx, cy);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-cardW * 0.5, -cardH * 0.5, cardW, cardH, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fbbf24';
    ctx.font = "bold 24px 'Outfit', system-ui, sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isRight ? '➡️' : '⬅️', 0, 1);

    ctx.restore();
  }

  _renderScenery(ctx) {
    const topY = this.horizonY;
    const baseY = this.height;

    this._sceneryRenderBuffer.sort((a, b) => a.z - b.z);

    for (const item of this._sceneryRenderBuffer) {
      const z = item.z;
      if (z < 0.06 || z > 0.98) continue;

      const y = topY + (baseY - topY) * (z * z);
      const curveOffset = this._getCurveOffsetAtDepth(z);
      const currentRoadW = this.roadWidthTop + (this.roadWidthBase - this.roadWidthTop) * z;
      const x = this.width * 0.5 + curveOffset + item.side * (currentRoadW * 0.52 + 45 * z + 35);
      const scale = Math.max(0.18, z * 1.35);

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);

      if (item.type === 'palm_tree') {
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.moveTo(-5, 0);
        ctx.quadraticCurveTo(-12, -40, -4, -80);
        ctx.lineTo(4, -80);
        ctx.quadraticCurveTo(-4, -40, 5, 0);
        ctx.fill();

        ctx.fillStyle = '#15803d';
        for (let a = -2.4; a <= 2.4; a += 0.8) {
          ctx.beginPath();
          ctx.ellipse(-4 + Math.cos(a) * 22, -80 + Math.sin(a) * 14, 26, 12, a, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (item.type === 'solar_pole') {
        ctx.fillStyle = '#64748b';
        ctx.fillRect(-3, -95, 6, 95);

        ctx.fillStyle = '#0284c7';
        ctx.fillRect(-18, -102, 36, 8);

        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(0, -90, 6, 0, Math.PI * 2);
        ctx.fill();
      } else if (item.type === 'fauna_sign') {
        ctx.fillStyle = '#475569';
        ctx.fillRect(-2, -65, 4, 65);

        ctx.save();
        ctx.translate(0, -65);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3;
        ctx.fillRect(-18, -18, 36, 36);
        ctx.strokeRect(-18, -18, 36, 36);
        ctx.restore();

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 16px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🐢', 0, -65);
      } else if (item.type === 'eco_cabin') {
        // Sombra de base de cabaña
        ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.beginPath();
        ctx.ellipse(0, 4, 48, 12, 0, 0, Math.PI * 2);
        ctx.fill();

        // Pilotes y terraza de madera
        ctx.fillStyle = '#78350f';
        ctx.fillRect(-38, -10, 76, 10);
        ctx.fillStyle = '#92400e';
        ctx.fillRect(-34, -52, 68, 42);

        // Textura de tablones horizontales
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-34, -38);
        ctx.lineTo(34, -38);
        ctx.moveTo(-34, -24);
        ctx.lineTo(34, -24);
        ctx.stroke();

        // Techo a dos aguas estilo cabaña ecológica
        ctx.fillStyle = item.subType === 0 ? '#b45309' : '#15803d';
        ctx.beginPath();
        ctx.moveTo(-44, -50);
        ctx.lineTo(0, -82);
        ctx.lineTo(44, -50);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Puerta y ventana iluminada cálida
        ctx.fillStyle = '#451a03';
        ctx.fillRect(-8, -36, 16, 26);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(-26, -40, 12, 12);
        ctx.fillRect(14, -40, 12, 12);
        ctx.strokeStyle = '#78350f';
        ctx.strokeRect(-26, -40, 12, 12);
        ctx.strokeRect(14, -40, 12, 12);
      } else if (item.type === 'island_house') {
        // Sombra de casa isleña
        ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.beginPath();
        ctx.ellipse(0, 4, 52, 13, 0, 0, Math.PI * 2);
        ctx.fill();

        // Fachada costera (crema o turquesa suave)
        ctx.fillStyle = item.subType === 1 ? '#cffafe' : '#fef3c7';
        ctx.fillRect(-40, -56, 80, 56);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-40, -56, 80, 56);

        // Tejado de teja coral/terracota
        ctx.fillStyle = '#ea580c';
        ctx.beginPath();
        ctx.moveTo(-46, -56);
        ctx.lineTo(-30, -80);
        ctx.lineTo(30, -80);
        ctx.lineTo(46, -56);
        ctx.closePath();
        ctx.fill();

        // Panel solar en el techo
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(-16, -74, 32, 12);
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 1;
        ctx.strokeRect(-16, -74, 32, 12);

        // Puerta y ventanas con contraventanas
        ctx.fillStyle = '#0f766e';
        ctx.fillRect(-9, -34, 18, 34);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(-31, -44, 14, 16);
        ctx.fillRect(17, -44, 14, 16);
      } else if (item.type === 'ranger_hut' || item.type === 'medical_post') {
        const isMedical = item.type === 'medical_post';
        ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.beginPath();
        ctx.ellipse(0, 4, 46, 12, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = isMedical ? '#f8fafc' : '#dcfce7';
        ctx.fillRect(-36, -54, 72, 54);
        ctx.fillStyle = isMedical ? '#0284c7' : '#047857';
        ctx.fillRect(-36, -22, 72, 8);

        ctx.fillStyle = isMedical ? '#0369a1' : '#065f46';
        ctx.beginPath();
        ctx.moveTo(-42, -54);
        ctx.lineTo(0, -78);
        ctx.lineTo(42, -54);
        ctx.closePath();
        ctx.fill();

        // Emblema (cruz de auxilio o insignia de guardaparques)
        ctx.fillStyle = isMedical ? '#ef4444' : '#10b981';
        ctx.fillRect(-4, -46, 8, 18);
        ctx.fillRect(-9, -41, 18, 8);
      } else if (item.type === 'flowering_bush') {
        ctx.fillStyle = '#15803d';
        ctx.beginPath();
        ctx.arc(-10, -10, 14, 0, Math.PI * 2);
        ctx.arc(10, -12, 16, 0, Math.PI * 2);
        ctx.arc(0, -20, 15, 0, Math.PI * 2);
        ctx.fill();

        // Flores tropicales
        ctx.fillStyle = item.subType === 0 ? '#f43f5e' : '#fbbf24';
        ctx.beginPath();
        ctx.arc(-8, -16, 4, 0, Math.PI * 2);
        ctx.arc(8, -18, 4.5, 0, Math.PI * 2);
        ctx.arc(0, -26, 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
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
    const curveOffset = this._getCurveOffsetAtDepth(z);
    const cx = this.width * 0.5 + curveOffset;
    const currentRoadW = this.roadWidthTop + (this.roadWidthBase - this.roadWidthTop) * z;
    const scale = Math.max(0.2, z * 1.4);

    const gantryW = currentRoadW * 1.35;
    const gantryH = 135 * scale;
    const isStop = this.signalType === 'STOP';
    const isGo = this.signalType === 'GO';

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
    ctx.strokeStyle = isStop ? '#f43f5e' : (isGo ? '#10b981' : '#475569');
    ctx.lineWidth = 3 * scale;
    ctx.beginPath();
    ctx.roundRect(-boxW * 0.5, -gantryH + 16 * scale, boxW, boxH, 10 * scale);
    ctx.fill();
    ctx.stroke();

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
    if (isGo) {
      ctx.fillStyle = '#10b981';
      ctx.shadowColor = '#10b981';
      ctx.shadowBlur = 32 * scale;
    } else {
      ctx.fillStyle = '#022c22';
      ctx.shadowBlur = 0;
    }
    ctx.fill();
    ctx.shadowBlur = 0;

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

    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.floor(14 * scale)}px 'Outfit', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      isStop ? '🛑 ¡ALTO! SUELTA ECO-GAS' : (isGo ? '⚡ MANTÉN ECO-GAS' : '🚦 PREPARADO'),
      0,
      -gantryH - 10 * scale
    );

    ctx.restore();
  }

  _renderFauna3D(ctx, z, crossingProgress, obstacle) {
    const topY = this.horizonY;
    const baseY = this.height;

    const y = topY + (baseY - topY) * (z * z);
    const curveOffset = this._getCurveOffsetAtDepth(z);
    const currentRoadW = this.roadWidthTop + (this.roadWidthBase - this.roadWidthTop) * z;
    const scale = Math.max(0.25, z * 1.5);

    const x = this.width * 0.5 + curveOffset + (crossingProgress * currentRoadW * 0.45);

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.4)';
    ctx.beginPath();
    ctx.ellipse(0, 10, 32, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.ellipse(0, 0, 48, 22, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = '64px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(obstacle.emoji || '🐢', 0, 12);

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
    const cx = this.width * 0.5 + this.laneX * (this.roadWidthBase * 0.25);
    const baseY = this.height * 0.87 + this.suspensionPitch + this.engineVibration;
    const w = 136;
    const h = 96;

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

    // 3. Ruedas traseras
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-w * 0.5 + 4, -6, 28, 22);
    ctx.fillRect(w * 0.5 - 32, -6, 28, 22);

    // 4. Carrocería principal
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

    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.beginPath();
    ctx.moveTo(-w * 0.35, -h * 0.94);
    ctx.lineTo(-w * 0.20, -h * 0.94);
    ctx.lineTo(-w * 0.35, -h * 0.62);
    ctx.lineTo(-w * 0.40, -h * 0.62);
    ctx.closePath();
    ctx.fill();

    // 7. Luces traseras LED (se iluminan al frenar o desacelerar)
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

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-38, -h - 10, 76, 10);

    ctx.fillStyle = sirenLeftOn ? '#38bdf8' : '#0369a1';
    if (sirenLeftOn) {
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 26;
    }
    ctx.beginPath();
    ctx.arc(-20, -h - 12, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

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
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color.replace(/[\d\.]+\)$/, `${alpha})`);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Líneas de velocidad solo activas mientras Eco-Gas mantiene velocidad alta
    if (this.isDriving && this.speed > 35) {
      const speedAlpha = (this.speed / this.maxSpeed) * 0.42;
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
          line.x = (this._vRand() - 0.5) * this.width * 1.2;
        }
      }
    }

    // Chispas de derrape fluido estilo Mario Kart al tomar curvas en velocidad
    if (
      this.isDriving &&
      this.speed > 25 &&
      (Math.abs(this.curve) > 0.35 || this.turnTransitionTimer > 0 || this.manualSteerTimer > 0 || this.activeSteerDir !== 0)
    ) {
      const cx = this.width * 0.5 + this.laneX * (this.roadWidthBase * 0.25);
      const baseY = this.height * 0.87;
      const sparkColor = (Math.abs(this.curve) > 0.75 || (this.activeSteerDir !== 0 && Math.abs(this.curve) > 0.3))
        ? '#fbbf24'
        : '#38bdf8';
      ctx.save();
      ctx.strokeStyle = sparkColor;
      ctx.lineWidth = 2.5;
      for (const tireSide of [-62, 62]) {
        for (let s = 0; s < 3; s++) {
          const ang = (this.driftSparkPhase + s * 1.1) % (Math.PI * 2);
          const len = 8 + (s * 4);
          const sx = cx + tireSide;
          const sy = baseY + 4;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + Math.cos(ang) * len, sy - Math.abs(Math.sin(ang)) * len * 0.7);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  /**
   * Construye los nodos 2D conectados de todo el trayecto para el radar GPS tipo Mario Kart.
   */
  _buildCircuitMiniMapNodes(mapW, mapH) {
    const seq = (Array.isArray(this.routeSequence) && this.routeSequence.length > 0)
      ? this.routeSequence
      : [
          { type: 'STRAIGHT', correctDirection: null },
          { type: 'CURVE_RIGHT', correctDirection: 'RIGHT' },
          { type: 'TURN_90_LEFT', correctDirection: 'LEFT' },
          { type: 'STRAIGHT', correctDirection: null },
          { type: 'CURVE_LEFT', correctDirection: 'LEFT' },
          { type: 'TURN_90_RIGHT', correctDirection: 'RIGHT' }
        ];

    const rawPts = [{ x: 0, y: 0 }];
    let heading = -Math.PI * 0.5; // Hacia arriba inicialmente
    const stepLen = 18;

    for (let i = 0; i < seq.length; i++) {
      const seg = seq[i] || {};
      const t = seg.type || 'STRAIGHT';
      const dir = seg.correctDirection;
      if (t === 'TURN_90_LEFT' || (t === 'JUNCTION_LEFT_RIGHT' && dir === 'LEFT')) {
        heading -= Math.PI * 0.42;
      } else if (t === 'TURN_90_RIGHT' || (t === 'JUNCTION_LEFT_RIGHT' && dir === 'RIGHT')) {
        heading += Math.PI * 0.42;
      } else if (t === 'SHARP_LEFT') {
        heading -= Math.PI * 0.30;
      } else if (t === 'SHARP_RIGHT') {
        heading += Math.PI * 0.30;
      } else if (t === 'CURVE_LEFT') {
        heading -= Math.PI * 0.18;
      } else if (t === 'CURVE_RIGHT') {
        heading += Math.PI * 0.18;
      }
      // Mantener orientación general ascendente/diagonal para lectura clara en el radar
      heading = Math.max(-Math.PI * 0.88, Math.min(-Math.PI * 0.12, heading));
      const prev = rawPts[rawPts.length - 1];
      rawPts.push({
        x: prev.x + Math.cos(heading) * stepLen,
        y: prev.y + Math.sin(heading) * stepLen
      });
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of rawPts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }

    const padX = 24;
    const padTop = 28;
    const padBottom = 26;
    const availW = Math.max(40, mapW - padX * 2);
    const availH = Math.max(40, mapH - padTop - padBottom);
    const spanX = Math.max(12, maxX - minX);
    const spanY = Math.max(12, maxY - minY);
    const scale = Math.min(availW / spanX, availH / spanY);

    return rawPts.map((p) => ({
      x: padX + (availW - spanX * scale) * 0.5 + (p.x - minX) * scale,
      y: padTop + (availH - spanY * scale) * 0.5 + (p.y - minY) * scale
    }));
  }

  /**
   * Renderiza en la esquina superior derecha el mapa GPS de circuito continuo (estilo Mario Kart)
   * donde se ve todo el trayecto conectado, las curvas/giros de 90°, cabañas aledañas y el avance fluido.
   */
  _renderCornerMiniMap(ctx) {
    const mapW = 152;
    const mapH = 154;
    const mapX = Math.max(12, this.width - mapW - 14);
    const mapY = 98;

    ctx.save();
    ctx.translate(mapX, mapY);

    // Fondo del radar vial
    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    const isTurnAlert = this.navigationActive ||
      this.isTurnRequiredNow ||
      this.routeSegmentType === 'TURN_90_LEFT' ||
      this.routeSegmentType === 'TURN_90_RIGHT' ||
      this.routeSegmentType === 'JUNCTION_LEFT_RIGHT';
    const isStopSignal = this.signalType === 'STOP';
    ctx.strokeStyle = isStopSignal ? '#f43f5e' : (isTurnAlert ? '#fbbf24' : '#38bdf8');
    ctx.lineWidth = (isTurnAlert || isStopSignal) ? 2.5 : 1.8;
    ctx.beginPath();
    ctx.roundRect(0, 0, mapW, mapH, 14);
    ctx.fill();
    ctx.stroke();

    // Encabezado compacto del mini-mapa
    ctx.fillStyle = '#94a3b8';
    ctx.font = "bold 10px 'Outfit', system-ui, sans-serif";
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('🗺️ CIRCUITO GPS', 10, 14);

    // Construir polilínea continua de todo el trayecto
    const pts = this._buildCircuitMiniMapNodes(mapW, mapH);
    const totalSegs = Math.max(1, pts.length - 1);
    const segIdx = Math.max(0, Math.min(totalSegs - 1, this.routeSegmentIndex || 0));
    const localProgress = this.segmentProgressRatio > 0
      ? this.segmentProgressRatio
      : (this.isDriving ? ((this.distanceTraveled % 90) / 90) : 0.15);

    // 1. Trazado completo de asfalto del circuito
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.stroke();

    // 2. Tramo ya recorrido en verde esmeralda brillante
    const pCurr = pts[segIdx];
    const pNext = pts[Math.min(pts.length - 1, segIdx + 1)];
    const ambX = pCurr.x + (pNext.x - pCurr.x) * localProgress;
    const ambY = pCurr.y + (pNext.y - pCurr.y) * localProgress;

    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i <= segIdx; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.lineTo(ambX, ambY);
    ctx.stroke();

    // 3. Línea central discontinua del tramo por recorrer
    ctx.strokeStyle = isTurnAlert ? '#fbbf24' : '#38bdf8';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(ambX, ambY);
    for (let i = segIdx + 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // 4. Pequeños bloques de cabañas/casas a los costados del circuito
    for (let i = 1; i < pts.length - 1; i += 2) {
      ctx.fillStyle = (i % 4 === 1) ? '#f59e0b' : '#10b981';
      const offsetSide = (i % 4 === 1) ? -11 : 7;
      ctx.fillRect(pts[i].x + offsetSide, pts[i].y - 3, 5, 5);
    }

    // 5. Meta final (Hospital / Base de Rescate)
    const endPt = pts[pts.length - 1];
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(endPt.x, endPt.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 6. Posición en tiempo real de la ambulancia sobre el circuito continuo
    ctx.fillStyle = isStopSignal ? '#ef4444' : '#f43f5e';
    ctx.beginPath();
    ctx.arc(ambX, ambY, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // 7. Etiqueta inferior de próximo giro / semáforo
    let turnBadge = '⬆️ RUTA CONTINUA';
    const segType = this.routeSegmentType || 'STRAIGHT';
    const dir = this.routeCorrectDirection;
    if (isStopSignal) {
      turnBadge = '🚦 ROJO: FRENA Y ESPERA';
    } else if (segType === 'TURN_90_LEFT' || (segType === 'JUNCTION_LEFT_RIGHT' && dir === 'LEFT')) {
      turnBadge = '⬅️ GIRO 90° (AVANZAR+◀)';
    } else if (segType === 'TURN_90_RIGHT' || (segType === 'JUNCTION_LEFT_RIGHT' && dir === 'RIGHT')) {
      turnBadge = '➡️ GIRO 90° (AVANZAR+▶)';
    } else if (segType === 'CURVE_LEFT' || segType === 'SHARP_LEFT' || this.targetCurve < -0.25) {
      turnBadge = '↖️ CURVA IZQ (AVANZAR+◀)';
    } else if (segType === 'CURVE_RIGHT' || segType === 'SHARP_RIGHT' || this.targetCurve > 0.25) {
      turnBadge = '↗️ CURVA DER (AVANZAR+▶)';
    }

    ctx.fillStyle = isStopSignal ? '#fda4af' : (isTurnAlert ? '#fde047' : '#e2e8f0');
    ctx.font = "bold 9.5px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.textAlign = 'center';
    ctx.fillText(turnBadge, mapW * 0.5, mapH - 11);

    ctx.restore();
  }
}
