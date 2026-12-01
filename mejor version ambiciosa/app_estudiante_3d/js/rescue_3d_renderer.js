/**
 * Neuroaventura 3D: Rescue3DRenderer (Estación 3 — Ruta de Rescate 3D Studio Edition)
 * Inspirado directamente en Desk Racer (MicroKartBuilder, ProceduralTextures, CoasterTrackBuilder
 * y pistas WAV reales).
 * Conserva 100% de la lógica Stop-Signal (SSRT), controles táctiles, 4 modos de cámara y telemetría.
 */

import * as THREE from './vendor/three.module.js';
import {
  createOffscreenWebGLRenderer,
  createSkyDome,
  setupEquatorialLighting,
  createBasaltAsphaltTextures,
  createOceanNormalTexture,
  createStudioMaterial,
  loftOrganicHull,
  transformGeo,
  mergeParts,
  buildOrganicTree3D,
  buildCoconutPalm3D,
  buildCoastalVilla3D,
  buildRockCluster3D,
  buildScallopedFoliagePadGeometry,
  buildEcoRescueKart3D,
  buildSeaTurtle3D,
  buildJaguar3D,
  buildMarineIguana3D,
  buildHowlerMonkey3D,
  buildToucan3D,
  updateAllAnimalShaders,
  animateCreature3D,
  ensureSceneEnvironment,
  getNanoTexture
} from './three_sculptor.js';

class RescueKartAudio {
  constructor() {
    this.initialized = false;
    this.idleAudio = null;
    this.cruiseAudio = null;
    this.driftAudio = null;
    this.disposed = false;
  }

  _ensureInit() {
    if (this.initialized || this.disposed || typeof Audio === 'undefined') return;
    this.initialized = true;
    try {
      this.idleAudio = new Audio('assets/desk_racer/audio/kart_idle_loop.wav');
      this.idleAudio.loop = true;
      this.idleAudio.volume = 0;

      this.cruiseAudio = new Audio('assets/desk_racer/audio/kart_cruise_mid_loop.wav');
      this.cruiseAudio.loop = true;
      this.cruiseAudio.volume = 0;

      this.driftAudio = new Audio('assets/desk_racer/audio/kart_tire_drift_loop.wav');
      this.driftAudio.loop = true;
      this.driftAudio.volume = 0;
    } catch (_) {
      this.idleAudio = null;
      this.cruiseAudio = null;
      this.driftAudio = null;
    }
  }

  update(engine) {
    const soundAllowed = typeof window === 'undefined' || !window.audioEngine || window.audioEngine.soundEnabled !== false;
    if (!soundAllowed || !engine?.isRunning || engine?.isPaused) {
      this.pause();
      return;
    }
    if (!engine.hasStartedAccelerating && !engine.isDriving && (engine.speed || 0) < 1) {
      return;
    }
    this._ensureInit();
    const ratio = Math.max(0, Math.min(1, (engine.speed || 0) / Math.max(1, engine.maxSpeed || 75)));
    if (this.idleAudio) {
      if (this.idleAudio.paused) this.idleAudio.play().catch(() => {});
      this.idleAudio.volume = Math.max(0.02, 0.14 * (1 - ratio * 0.7));
    }
    if (this.cruiseAudio) {
      if (this.cruiseAudio.paused) this.cruiseAudio.play().catch(() => {});
      this.cruiseAudio.volume = 0.22 * ratio;
      this.cruiseAudio.playbackRate = 0.8 + ratio * 0.65;
    }
    if (this.driftAudio) {
      const braking = engine.brakeSmokeTimer > 0 && ratio > 0.1;
      if (braking && this.driftAudio.paused) this.driftAudio.play().catch(() => {});
      this.driftAudio.volume = braking ? 0.22 : 0;
    }
  }

  pause() {
    for (const a of [this.idleAudio, this.cruiseAudio, this.driftAudio]) {
      if (a && !a.paused) {
        try { a.pause(); } catch (_) {}
      }
    }
  }

  dispose() {
    this.disposed = true;
    this.pause();
    this.idleAudio = null;
    this.cruiseAudio = null;
    this.driftAudio = null;
  }
}

const ROAD_SLICES = 34;
const ROAD_LEN = 115;
const ROAD_HALF_W = 4.6;

export class Rescue3DRenderer {
  constructor(width = 960, height = 540) {
    this.width = width;
    this.height = height;
    this.cameraMode = 'chase'; // 'chase' | 'cockpit' | 'panorama' | 'drone'
    this.kartAudio = new RescueKartAudio();
    this.elapsedSec = 0;

    this.gl = createOffscreenWebGLRenderer(width, height, {
      alpha: false,
      preserveDrawingBuffer: false,
      exposure: 1.08
    });
    if (!this.gl) {
      this.available = false;
      this.canvas = null;
      return;
    }

    this.available = true;
    this.canvas = this.gl.canvas;
    this.renderer = this.gl.renderer;
    if (typeof window !== 'undefined') {
      window.__active3DRenderers = window.__active3DRenderers || {};
      window.__active3DRenderers.rescue = this;
    }

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xc7e9fb, 0.0072);
    ensureSceneEnvironment(this.scene, this.renderer, 0.78);

    this.camera = new THREE.PerspectiveCamera(56, Math.max(0.5, width / Math.max(1, height)), 0.2, 420);

    this._buildEnvironment();
    this._buildDynamicRoad();
    this._buildGantryAndObstacles();
    this._buildSceneryPool();
  }

  _buildEnvironment() {
    this.scene.add(createSkyDome(0x0284c7, 0x38bdf8, 0xe0f2fe, 0xbae6fd));
    setupEquatorialLighting(this.scene, {
      sunPos: [36, 52, -38],
      sunColor: 0xfff3d4,
      sunIntensity: 2.38,
      hemiSky: 0xdbeafe,
      hemiGround: 0x1e293b,
      hemiIntensity: 1.12
    });

    // Terreno verde isleño con textura Nano PBR y océano animado a la derecha
    const grassTex = getNanoTexture('lawnGrass', 44, 30);
    const terrain = new THREE.Mesh(
      new THREE.PlaneGeometry(360, 240),
      new THREE.MeshStandardMaterial({
        map: grassTex || null,
        color: grassTex ? 0x65a30d : 0x15803d,
        roughness: 0.92
      })
    );
    terrain.rotation.x = -Math.PI / 2;
    terrain.position.set(0, -0.18, -50);
    this.scene.add(terrain);

    this.oceanNormalMap = createOceanNormalTexture();
    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(190, 240),
      new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        roughness: 0.18,
        metalness: 0.25,
        normalMap: this.oceanNormalMap || null,
        normalScale: new THREE.Vector2(0.55, 0.55)
      })
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(112, -0.12, -50);
    this.scene.add(ocean);

    // Cordillera costeña esculpida + nubes en el horizonte (sin conos vacíos)
    const studioMat = createStudioMaterial({ roughness: 0.85, rimStrength: 0.16 });
    for (let i = -3; i <= 2; i++) {
      const mGeo = loftOrganicHull(
        [
          { t: -1, rx: 32 + (Math.abs(i) % 2) * 8, rPlus: 18, rMinus: 18, scallopLobes: 6, scallopAmp: 0.14, scallopPhase: i },
          { t: 9, rx: 19, rPlus: 11, rMinus: 11, scallopLobes: 5, scallopAmp: 0.12 },
          { t: 18 + (Math.abs(i) % 3) * 4, rx: 6, rPlus: 4, rMinus: 4 },
          { t: 21 + (Math.abs(i) % 3) * 4, rx: 1.2, rPlus: 1.0, rMinus: 1.0 }
        ],
        16,
        (_p, _n, u, _t, out) => {
          out.setHex(u > 0.35 ? 0x0f766e : 0x334155);
        },
        { axis: 'y', subdivideAxial: 1 }
      );
      const hill = new THREE.Mesh(mGeo, studioMat);
      hill.position.set(i * 44 - 16, -0.5, -132);
      this.scene.add(hill);
    }

    const cloudMat = createStudioMaterial({ roughness: 0.94, rimStrength: 0.15, sssColor: 0xffffff, sssStrength: 0.14 });
    for (let c = -2; c <= 2; c++) {
      const cloudGeo = mergeParts([
        buildScallopedFoliagePadGeometry(12.5, 3.8, 4.8, 0xf8fafc, 8, c),
        transformGeo(buildScallopedFoliagePadGeometry(8.2, 3.4, 3.8, 0xffffff, 7, c + 1.1), { pos: [5.5, 1.8, -0.4] }),
        transformGeo(buildScallopedFoliagePadGeometry(7.2, 3.0, 3.4, 0xf1f5f9, 7, c + 2.3), { pos: [-5.6, 1.3, 0.3] }),
        transformGeo(buildScallopedFoliagePadGeometry(5.2, 2.5, 3.0, 0xffffff, 6, c + 3.0), { pos: [0.4, 2.5, 0.1] })
      ]);
      const cloud = new THREE.Mesh(cloudGeo, cloudMat);
      cloud.position.set(c * 38, 25 + (Math.abs(c) % 2) * 5, -148);
      this.scene.add(cloud);
    }

    // Ambulancia Ecológica Kart 3D (Desk Racer inspired)
    this.kart = buildEcoRescueKart3D();
    this.kart.rotation.y = Math.PI; // Mira hacia -Z (adelante en carretera)
    this.scene.add(this.kart);

    // Partículas 3D de humo de freno / chispas doradas
    this.smokePool = [];
    const sGeo = new THREE.SphereGeometry(0.22, 8, 6);
    for (let i = 0; i < 16; i++) {
      const sm = new THREE.Mesh(
        sGeo,
        new THREE.MeshBasicMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.72 })
      );
      sm.visible = false;
      this.scene.add(sm);
      this.smokePool.push({ mesh: sm, life: 0, vx: 0, vy: 0, vz: 0 });
    }
  }

  _buildDynamicRoad() {
    const asphalt = createBasaltAsphaltTextures();
    this.asphaltMap = asphalt?.map || null;
    this.asphaltNorm = asphalt?.normalMap || null;

    const roadGeo = new THREE.PlaneGeometry(ROAD_HALF_W * 2, ROAD_LEN, 4, ROAD_SLICES);
    roadGeo.rotateX(-Math.PI / 2);
    this.roadBasePos = new Float32Array(roadGeo.attributes.position.array);
    const roadMat = new THREE.MeshStandardMaterial({
      map: this.asphaltMap,
      normalMap: this.asphaltNorm,
      normalScale: new THREE.Vector2(0.65, 0.65),
      color: this.asphaltMap ? 0xffffff : 0x334155,
      roughness: 0.82,
      metalness: 0.08
    });
    this.roadMesh = new THREE.Mesh(roadGeo, roadMat);
    this.roadMesh.position.set(0, 0, -ROAD_LEN * 0.44);
    this.scene.add(this.roadMesh);

    const mkEdgeGeo = (w) => {
      const g = new THREE.PlaneGeometry(w, ROAD_LEN, 1, ROAD_SLICES);
      g.rotateX(-Math.PI / 2);
      return g;
    };
    this.curbLeftGeo = mkEdgeGeo(0.58);
    this.curbRightGeo = mkEdgeGeo(0.58);
    this.curbBaseLeft = new Float32Array(this.curbLeftGeo.attributes.position.array);
    this.curbBaseRight = new Float32Array(this.curbRightGeo.attributes.position.array);

    const curbTex = this._makeFiaCurbTexture();
    this.curbTex = curbTex;
    const curbMat = new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.68 });

    this.curbLeftMesh = new THREE.Mesh(this.curbLeftGeo, curbMat);
    this.curbLeftMesh.position.set(0, 0.02, -ROAD_LEN * 0.44);
    this.scene.add(this.curbLeftMesh);

    this.curbRightMesh = new THREE.Mesh(this.curbRightGeo, curbMat);
    this.curbRightMesh.position.set(0, 0.02, -ROAD_LEN * 0.44);
    this.scene.add(this.curbRightMesh);

    this.dashMeshes = [];
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    for (let i = 0; i < 14; i++) {
      const dm = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 3.2), dashMat);
      dm.rotation.x = -Math.PI / 2;
      dm.position.y = 0.03;
      this.scene.add(dm);
      this.dashMeshes.push(dm);
    }
  }

  _makeFiaCurbTexture() {
    if (typeof document === 'undefined') return null;
    const cv = document.createElement('canvas');
    cv.width = 64;
    cv.height = 128;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 64, 64, 64);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 28);
    return tex;
  }

  _buildGantryAndObstacles() {
    // Pórtico metálico de señalización con celosía y aros luminosos (Desk Racer style)
    this.gantryGroup = new THREE.Group();
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.32, metalness: 0.82 });
    const darkPanelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45 });

    for (const sx of [-ROAD_HALF_W - 0.65, ROAD_HALF_W + 0.65]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 5.4, 0.42), steelMat);
      leg.position.set(sx, 2.7, 0);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.45, 0.85), darkPanelMat);
      foot.position.set(sx, 0.22, 0);
      this.gantryGroup.add(leg, foot);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_W * 2 + 1.9, 1.05, 0.68), darkPanelMat);
    bridge.position.set(0, 5.15, 0);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_W * 2 + 2.1, 0.18, 0.78), steelMat);
    topBar.position.set(0, 5.72, 0);
    this.gantryGroup.add(bridge, topBar);

    this.goLampMat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 0.2 });
    this.stopLampMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.2 });

    const goLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.38, 16), this.goLampMat);
    goLamp.rotation.x = Math.PI / 2;
    goLamp.position.set(1.3, 5.15, 0.36);
    const stopLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.38, 16), this.stopLampMat);
    stopLamp.rotation.x = Math.PI / 2;
    stopLamp.position.set(-1.3, 5.15, 0.36);
    this.gantryGroup.add(goLamp, stopLamp);

    this.gantryGroup.visible = false;
    this.scene.add(this.gantryGroup);

    // Obstáculos de fauna 3D esculpida cruzando la carretera con proporciones reales por especie
    this.obstacleModels = {
      turtle: buildSeaTurtle3D(),
      jaguar: buildJaguar3D(),
      iguana: buildMarineIguana3D(),
      monkey: buildHowlerMonkey3D(),
      toucan: buildToucan3D()
    };
    const obsScales = { jaguar: 1.28, monkey: 0.98, turtle: 0.88, iguana: 0.88, toucan: 0.78 };
    this.obstacleContainer = new THREE.Group();
    for (const [k, m] of Object.entries(this.obstacleModels)) {
      m.visible = false;
      m.scale.setScalar(obsScales[k] || 1.0);
      this.obstacleContainer.add(m);
    }
    this.obstacleContainer.visible = false;
    this.scene.add(this.obstacleContainer);
  }

  _buildSceneryPool() {
    this.sceneryPool = [];
    const villaPalettes = [
      { wallHex: 0xfef3c7, roofHex: 0xe11d48, shutterHex: 0x0284c7 },
      { wallHex: 0xf8fafc, roofHex: 0x059669, shutterHex: 0xf59e0b },
      { wallHex: 0xffedd5, roofHex: 0x2563eb, shutterHex: 0x10b981 }
    ];

    for (let i = 0; i < 28; i++) {
      let g;
      const mod = i % 4;
      if (mod === 0) {
        g = buildCoconutPalm3D(5.4, i);
      } else if (mod === 1) {
        const pal = villaPalettes[i % villaPalettes.length];
        g = buildCoastalVilla3D({ width: 3.0, height: 1.9, depth: 2.3, ...pal });
      } else if (mod === 2) {
        g = buildOrganicTree3D(5.8, i % 2 === 0 ? 0x16a34a : 0x22c55e, i);
      } else {
        g = buildRockCluster3D(1.3, 0x475569, i);
      }
      this.scene.add(g);
      this.sceneryPool.push(g);
    }
  }

  setCameraMode(mode = 'chase') {
    this.cameraMode = mode;
  }

  _evalRoadCurveX(zLocal, curve) {
    const d = Math.max(0, -zLocal) / ROAD_LEN;
    return curve * d * d * 24.0;
  }

  _deformRoadGeometry(curve, distTraveled) {
    if (this.asphaltMap) this.asphaltMap.offset.y = -(distTraveled * 0.045) % 1;
    if (this.asphaltNorm) this.asphaltNorm.offset.y = -(distTraveled * 0.045) % 1;
    if (this.curbTex) this.curbTex.offset.y = -(distTraveled * 0.06) % 1;

    const rPos = this.roadMesh.geometry.attributes.position;
    const cLPos = this.curbLeftMesh.geometry.attributes.position;
    const cRPos = this.curbRightMesh.geometry.attributes.position;

    for (let i = 0; i < rPos.count; i++) {
      const bx = this.roadBasePos[i * 3];
      const bz = this.roadBasePos[i * 3 + 2];
      const worldZ = bz - ROAD_LEN * 0.44;
      rPos.setX(i, bx + this._evalRoadCurveX(worldZ, curve));
    }
    rPos.needsUpdate = true;

    for (let i = 0; i < cLPos.count; i++) {
      const bxL = this.curbBaseLeft[i * 3];
      const bzL = this.curbBaseLeft[i * 3 + 2];
      const worldZL = bzL - ROAD_LEN * 0.44;
      cLPos.setX(i, bxL - ROAD_HALF_W - 0.25 + this._evalRoadCurveX(worldZL, curve));

      const bxR = this.curbBaseRight[i * 3];
      const bzR = this.curbBaseRight[i * 3 + 2];
      const worldZR = bzR - ROAD_LEN * 0.44;
      cRPos.setX(i, bxR + ROAD_HALF_W + 0.25 + this._evalRoadCurveX(worldZR, curve));
    }
    cLPos.needsUpdate = true;
    cRPos.needsUpdate = true;

    const spacing = 8.0;
    const scrollOffset = (distTraveled * 0.25) % spacing;
    for (let i = 0; i < this.dashMeshes.length; i++) {
      const dm = this.dashMeshes[i];
      const z = 4.0 - i * spacing + scrollOffset;
      dm.position.z = z;
      dm.position.x = this._evalRoadCurveX(z, curve);
      dm.rotation.z = -curve * (Math.max(0, -z) / ROAD_LEN) * 0.35;
    }
  }

  resize(w, h, dpr) {
    if (!this.available || !this.gl) return;
    this.width = Math.max(2, w || 960);
    this.height = Math.max(2, h || 540);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.gl.resize(this.width, this.height, dpr);
  }

  renderFromEngine(engine) {
    if (!this.available || !engine) return false;
    if (this.width !== engine.width || this.height !== engine.height) {
      this.resize(engine.width, engine.height);
    }

    this.elapsedSec += 0.016;
    updateAllAnimalShaders(this.elapsedSec);
    const t = engine.sirenPhase || this.elapsedSec;
    const curve = engine.curve || 0;
    const dist = engine.distanceTraveled || 0;
    const speedRatio = Math.max(0, Math.min(1.2, (engine.speed || 0) / Math.max(1, engine.maxSpeed || 75)));

    if (this.oceanNormalMap) {
      this.oceanNormalMap.offset.x = (this.elapsedSec * 0.025) % 1;
      this.oceanNormalMap.offset.y = (this.elapsedSec * 0.035) % 1;
    }

    this.kartAudio.update(engine);
    this._deformRoadGeometry(curve, dist);

    // 1. Kart Ambulancia Ecológica 3D + Plumas Shader Mach-Diamond
    const kartX = (engine.laneX || 0) * 3.2;
    this.kart.position.set(kartX, 0.04, 0);
    const kp = this.kart.userData.parts;
    if (kp) {
      kp.chassisGroup.rotation.x = THREE.MathUtils.degToRad(-(engine.suspensionPitch || 0) * 0.8);
      kp.chassisGroup.rotation.z = THREE.MathUtils.degToRad((engine.suspensionRoll || 0) * 0.9);
      const steerRad = -(engine.activeSteerDir || 0) * 0.38 - (engine.steerAngle || 0) * 0.18;
      for (const piv of kp.frontSteerPivots) piv.rotation.y = steerRad;
      const wheelSpin = dist * 0.35;
      for (const wm of kp.wheelSpinMeshes) wm.rotation.x = -wheelSpin;
      kp.driverHead.rotation.z = -(engine.activeSteerDir || 0) * 0.24;
      kp.steeringWheel.rotation.z = steerRad * 1.4;

      const flashA = Math.sin(t * 2.4) > 0;
      kp.sirenRedMat.emissiveIntensity = flashA ? 3.2 : 0.35;
      kp.sirenBlueMat.emissiveIntensity = flashA ? 0.35 : 3.2;

      const braking = engine.brakeSmokeTimer > 0 || engine.signalType === 'STOP';
      if (kp.tailGlowMat) {
        kp.tailGlowMat.opacity = braking ? 0.92 : 0.35;
      }

      const showFlames = engine.isDriving && speedRatio > 0.12;
      for (const u of (kp.exhaustUniforms || [])) {
        u.uTime.value = this.elapsedSec;
        u.uIntensity.value = showFlames ? (0.7 + speedRatio * 0.6) : 0;
      }
      for (const fl of kp.flameCones) {
        fl.visible = showFlames;
        if (showFlames) {
          fl.scale.set(1, 1, 0.65 + speedRatio * 0.6);
        }
      }
    }

    // 2. Decorado lateral en Z (palmeras, villas costeras, árboles orgánicos y rocas)
    const items = engine.sceneryItems || [];
    for (let i = 0; i < this.sceneryPool.length; i++) {
      const sm = this.sceneryPool[i];
      const item = items[i];
      if (!item) {
        sm.visible = false;
        continue;
      }
      sm.visible = true;
      const zWorld = -95 + item.z * 99;
      const roadCX = this._evalRoadCurveX(zWorld, curve);
      sm.position.set(roadCX + item.side * (ROAD_HALF_W + 3.4 + (i % 3) * 1.3), 0, zWorld);
      if (i % 4 === 1) {
        sm.rotation.y = item.side >= 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
      }
    }

    // 3. Pórtico de Semáforo 3D
    if (engine.gantryZ >= 0 && !engine.navigationActive) {
      this.gantryGroup.visible = true;
      const gz = -92 + engine.gantryZ * 94;
      this.gantryGroup.position.set(this._evalRoadCurveX(gz, curve), 0, gz);
      const isStop = engine.signalType === 'STOP';
      const isGo = engine.signalType === 'GO';
      this.stopLampMat.emissiveIntensity = isStop ? 4.2 : 0.15;
      this.goLampMat.emissiveIntensity = isGo ? 4.2 : 0.15;
    } else {
      this.gantryGroup.visible = false;
    }

    // 4. Fauna cruzando la calzada animada
    if (engine.obstacleZ >= 0 && engine.obstacle && !engine.navigationActive) {
      this.obstacleContainer.visible = true;
      const oz = -88 + engine.obstacleZ * 88;
      const cx = this._evalRoadCurveX(oz, curve) + (engine.obstacleCrossingX || 0) * 4.2;
      this.obstacleContainer.position.set(cx, 0, oz);
      this.obstacleContainer.rotation.y = (engine.obstacleCrossingX || 0) >= 0 ? -Math.PI * 0.5 : Math.PI * 0.5;

      const obsKey = String(engine.obstacle || '').toLowerCase();
      let chosen = 'turtle';
      if (obsKey.includes('jaguar')) chosen = 'jaguar';
      else if (obsKey.includes('iguana')) chosen = 'iguana';
      else if (obsKey.includes('mono') || obsKey.includes('monkey')) chosen = 'monkey';
      else if (obsKey.includes('tuc') || obsKey.includes('toucan') || obsKey.includes('ave')) chosen = 'toucan';

      this.obstacleContainer.position.y = chosen === 'toucan' ? (1.55 + Math.sin(this.elapsedSec * 5.2) * 0.22) : 0;

      for (const [k, m] of Object.entries(this.obstacleModels)) {
        m.visible = k === chosen;
        if (m.visible) {
          animateCreature3D(m, chosen, this.elapsedSec, {
            isMoving: true,
            isFlying: chosen === 'toucan',
            speed: 1.35
          });
        }
      }
    } else {
      this.obstacleContainer.visible = false;
    }

    // 5. Partículas 3D de humo al frenar
    if (engine.brakeSmokeTimer > 0 && speedRatio > 0.08) {
      const slot = this.smokePool.find(s => s.life <= 0);
      if (slot) {
        slot.life = 0.45;
        slot.mesh.visible = true;
        slot.mesh.position.set(kartX + (Math.random() - 0.5) * 1.4, 0.25, 1.3);
        slot.vx = (Math.random() - 0.5) * 2.2;
        slot.vy = 1.6 + Math.random();
        slot.vz = 3.5;
      }
    }
    for (const s of this.smokePool) {
      if (s.life > 0) {
        s.life -= 0.016;
        s.mesh.position.x += s.vx * 0.016;
        s.mesh.position.y += s.vy * 0.016;
        s.mesh.position.z += s.vz * 0.016;
        s.mesh.scale.setScalar(1 + (0.45 - s.life) * 2.5);
        s.mesh.material.opacity = Math.max(0, s.life * 1.3);
        if (s.life <= 0) s.mesh.visible = false;
      }
    }

    // 6. Cámaras Desk Racer (Chase / Cockpit / Panorama / Drone)
    if (this.cameraMode === 'cockpit') {
      this.camera.position.set(kartX, 1.48, -0.35);
      this.camera.lookAt(kartX + curve * 4, 1.25, -24);
    } else if (this.cameraMode === 'panorama') {
      this.camera.position.set(kartX * 0.4 - 6.5, 7.2, 8.5);
      this.camera.lookAt(kartX + curve * 4, 0.9, -18);
    } else if (this.cameraMode === 'drone') {
      this.camera.position.set(kartX * 0.5, 12.8, 7.5);
      this.camera.lookAt(kartX + curve * 3, 0.4, -20);
    } else {
      this.camera.position.set(kartX * 0.72, 2.75, 5.4);
      this.camera.lookAt(kartX * 0.85 + curve * 2.8, 1.05, -18);
    }

    this.renderer.render(this.scene, this.camera);
    return true;
  }

  dispose() {
    this.kartAudio.dispose();
    if (this.gl) this.gl.dispose();
  }
}
