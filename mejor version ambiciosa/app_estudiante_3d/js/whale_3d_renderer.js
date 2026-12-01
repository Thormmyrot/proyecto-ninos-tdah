/**
 * Neuroaventura 3D: Whale3DRenderer (Estación 1 — Mirador de Ballenas 3D Studio Edition)
 * Renderiza el océano de la Isla de la Plata, archipiélagos volcánicos esculpidos en el horizonte,
 * nubes cúmulo, proa detallada de la embarcación de expedición (con barandilla de acero,
 * bitácora marina, cabo enrollado y estela en V), ballenas jorobadas con pliegues y aletas
 * festoneadas, salpicaduras 3D y fauna marina en WebGL Three.js,
 * proyectando cada actor 1:1 en las coordenadas clínicas (x, y, z) del motor
 * para preservar al 100% hitboxes, Polaroids, QA seam y telemetría CPT Go/No-Go.
 */

import * as THREE from './vendor/three.module.js';
import {
  createOffscreenWebGLRenderer,
  createSkyDome,
  setupEquatorialLighting,
  createOceanNormalTexture,
  createWoodDeckTexture,
  createStudioMaterial,
  loftOrganicHull,
  transformGeo,
  mergeParts,
  rbox,
  rcyl,
  tube,
  buildScallopedFoliagePadGeometry,
  buildHumpbackWhale3D,
  buildDolphin3D,
  buildSeaTurtle3D,
  buildBlueFootedBooby3D,
  buildMarineIguana3D,
  buildSallyLightfootCrab3D,
  buildOctopus3D,
  buildFlyingFish3D,
  updateAllAnimalShaders,
  animateCreature3D,
  ensureSceneEnvironment
} from './three_sculptor.js';

const _ndcVec = new THREE.Vector3();
const _rayDir = new THREE.Vector3();

export class Whale3DRenderer {
  constructor(width = 960, height = 540, options = {}) {
    this.width = width;
    this.height = height;
    this.cameraPreset = options.cameraPreset || 'proa';
    this.gl = createOffscreenWebGLRenderer(width, height, {
      channel: 'main',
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
      window.__active3DRenderers.whale = this;
    }

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xc7e9fd, 0.0034);
    ensureSceneEnvironment(this.scene, this.renderer, 0.72);

    this.camera = new THREE.PerspectiveCamera(46, Math.max(0.5, width / Math.max(1, height)), 0.2, 500);
    this.camera.position.set(0, 4.6, 12);
    this.camera.lookAt(0, 1.4, -30);
    this.camera.updateMatrixWorld(true);

    this._buildEnvironment();
    this._buildActorPools();
    this.setCameraPreset(this.cameraPreset);
  }

  _buildEnvironment() {
    // 1. Cielo ecuatorial luminoso + Sol + Nubes cúmulo esculpidas + Rayos suaves
    this.skyDome = createSkyDome(0x0369a1, 0x38bdf8, 0xe0f2fe, 0x7dd3fc);
    this.scene.add(this.skyDome);

    setupEquatorialLighting(this.scene, {
      sunPos: [20, 34, -48],
      sunColor: 0xfff4d4,
      sunIntensity: 2.4,
      hemiSky: 0xe0f2fe,
      hemiGround: 0x0c4a6e,
      hemiIntensity: 1.18
    });

    const sunOrb = new THREE.Mesh(
      new THREE.SphereGeometry(4.0, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xfef9c3 })
    );
    sunOrb.position.set(22, 26, -142);
    this.scene.add(sunOrb);

    // Corona atmosférica suave (reemplaza los conos rígidos artificiales)
    const haloInner = new THREE.Mesh(
      new THREE.SphereGeometry(7.6, 18, 14),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.22, depthWrite: false })
    );
    haloInner.position.copy(sunOrb.position);
    const haloOuter = new THREE.Mesh(
      new THREE.SphereGeometry(14.0, 18, 14),
      new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.08, depthWrite: false })
    );
    haloOuter.position.copy(sunOrb.position);
    this.scene.add(haloInner, haloOuter);

    // Nubes cúmulo volumétricas suaves en el horizonte
    const cloudMat = createStudioMaterial({ roughness: 0.94, rimStrength: 0.14, sssColor: 0xffffff, sssStrength: 0.14 });
    this.clouds = [];
    for (let c = 0; c < 6; c++) {
      const cloudGeo = mergeParts([
        buildScallopedFoliagePadGeometry(11.0, 3.6, 4.2, 0xf8fafc, 8, c),
        transformGeo(buildScallopedFoliagePadGeometry(7.2, 3.2, 3.5, 0xffffff, 7, c + 1.2), { pos: [4.8, 1.8, -0.4] }),
        transformGeo(buildScallopedFoliagePadGeometry(6.4, 2.8, 3.2, 0xf1f5f9, 7, c + 2.4), { pos: [-5.2, 1.2, 0.4] }),
        transformGeo(buildScallopedFoliagePadGeometry(4.8, 2.4, 2.8, 0xffffff, 6, c + 3.1), { pos: [0.6, 2.4, 0.2] })
      ]);
      const cloud = new THREE.Mesh(cloudGeo, cloudMat);
      cloud.position.set(-95 + c * 38, 19 + (c % 2) * 4.5, -138 - (c % 3) * 12);
      cloud.userData.baseX = cloud.position.x;
      this.scene.add(cloud);
      this.clouds.push(cloud);
    }

    // 2. Archipiélago Esculpido de la Isla de la Plata en el horizonte (sin conos planos)
    const studioMat = createStudioMaterial({ roughness: 0.85, rimStrength: 0.16 });
    const buildHorizonIsland = (x, z, w, h, seed) => {
      const geo = mergeParts([
        // Playa arenosa en la base
        transformGeo(
          loftOrganicHull(
            [
              { t: -0.6, rx: w * 1.15, rPlus: w * 0.48, rMinus: w * 0.48, scallopLobes: 6, scallopAmp: 0.08 },
              { t: 0.9, rx: w * 1.02, rPlus: w * 0.42, rMinus: w * 0.42, scallopLobes: 6, scallopAmp: 0.06 }
            ],
            18,
            0xfde68a,
            { axis: 'y', subdivideAxial: 1 }
          ),
          { pos: [0, 0, 0] }
        ),
        // Acantilado rocoso y cumbre selvática esculpida
        loftOrganicHull(
          [
            { t: 0.7, rx: w * 0.96, rPlus: w * 0.38, rMinus: w * 0.38, scallopLobes: 7, scallopAmp: 0.12, scallopPhase: seed },
            { t: h * 0.48, rx: w * 0.68, rPlus: w * 0.28, rMinus: w * 0.28, scallopLobes: 6, scallopAmp: 0.12 },
            { t: h * 0.88, rx: w * 0.30, rPlus: w * 0.15, rMinus: w * 0.15, xCenter: Math.sin(seed) * w * 0.15 },
            { t: h, rx: w * 0.08, rPlus: w * 0.05, rMinus: w * 0.05, xCenter: Math.sin(seed) * w * 0.15 }
          ],
          18,
          (_p, _n, u, _t, out) => {
            out.setHex(u > 0.36 ? 0x15803d : 0x334155);
          },
          { axis: 'y', subdivideAxial: 1 }
        )
      ]);
      const mesh = new THREE.Mesh(geo, studioMat);
      mesh.position.set(x, -0.6, z);
      this.scene.add(mesh);
    };
    buildHorizonIsland(-64, -112, 26, 13, 0.5);
    buildHorizonIsland(-40, -118, 17, 8.5, 1.7);
    buildHorizonIsland(60, -110, 24, 11.5, 2.9);
    buildHorizonIsland(84, -116, 15, 7.2, 4.1);

    // 3. Superficie Oceánica 3D animada con textura normal (malla optimizada 36x24)
    const oceanGeo = new THREE.PlaneGeometry(300, 190, 36, 24);
    oceanGeo.rotateX(-Math.PI / 2);
    this.oceanBaseY = new Float32Array(oceanGeo.attributes.position.count);
    const pos = oceanGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      this.oceanBaseY[i] = pos.getY(i);
    }

    const normalMap = createOceanNormalTexture();
    this.oceanNormalMap = normalMap;
    this.oceanMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.16,
      metalness: 0.24,
      normalMap: normalMap || null,
      normalScale: new THREE.Vector2(0.62, 0.62)
    });
    this.oceanMesh = new THREE.Mesh(oceanGeo, this.oceanMat);
    this.oceanMesh.position.set(0, 0.0, -55);
    this.scene.add(this.oceanMesh);

    const deepFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(420, 320),
      new THREE.MeshBasicMaterial({ color: 0x075985 })
    );
    deepFloor.rotation.x = -Math.PI / 2;
    deepFloor.position.set(0, -1.2, -60);
    this.scene.add(deepFloor);

    // 4. Proa Detallada 3D de la Embarcación de Expedición en primer plano
    this.boatGroup = new THREE.Group();
    const woodTex = createWoodDeckTexture();
    const deckMat = new THREE.MeshStandardMaterial({
      map: woodTex || null,
      color: woodTex ? 0xffffff : 0x9a6636,
      roughness: 0.68
    });
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.3 });
    const trimWoodMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.55 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.9 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.24, metalness: 0.85 });

    // Cubierta en proa curva de teca
    const deckShape = new THREE.Shape();
    deckShape.moveTo(0, 3.8);
    deckShape.quadraticCurveTo(-2.1, 1.4, -3.5, -2.6);
    deckShape.lineTo(3.5, -2.6);
    deckShape.quadraticCurveTo(2.1, 1.4, 0, 3.8);
    const deckGeo = new THREE.ExtrudeGeometry(deckShape, { depth: 0.24, bevelEnabled: false });
    deckGeo.rotateX(-Math.PI / 2);
    const deckMesh = new THREE.Mesh(deckGeo, deckMat);
    this.boatGroup.add(deckMesh);

    // Borda de caoba, barandilla doble de acero inoxidable y candelero
    for (const s of [-1, 1]) {
      const gunwale = new THREE.Mesh(rbox(0.30, 0.38, 7.2, 0.05, 0x0f172a, 1), hullMat);
      gunwale.position.set(s * 1.76, 0.18, 0.55);
      gunwale.rotation.y = s * -0.49;
      this.boatGroup.add(gunwale);

      const capRail = new THREE.Mesh(rbox(0.24, 0.08, 7.1, 0.02, 0x7c2d12, 1), trimWoodMat);
      capRail.position.set(s * 1.76, 0.39, 0.55);
      capRail.rotation.y = s * -0.49;
      this.boatGroup.add(capRail);

      for (const railY of [0.56, 0.78]) {
        const railTube = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 7.0, 8), railMat);
        railTube.rotation.x = Math.PI / 2;
        railTube.rotation.z = s * 0.49;
        railTube.position.set(s * 1.74, railY, 0.55);
        this.boatGroup.add(railTube);
      }

      for (let p = 0; p < 5; p++) {
        const t = p / 4;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.48, 8), railMat);
        post.position.set(s * (0.24 + t * 2.88), 0.56, -3.1 + t * 5.8);
        this.boatGroup.add(post);
      }
    }

    // Bitácora marina dorada con brújula + cornamusa + cabo adujado en cubierta
    const binnacle = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.54, 12), trimWoodMat);
    binnacle.position.set(0, 0.38, -2.55);
    this.boatGroup.add(binnacle);
    const compassDome = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), brassMat);
    compassDome.position.set(0, 0.66, -2.55);
    this.boatGroup.add(compassDome);

    const bowRope = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.055, 8, 18),
      createStudioMaterial({ roughness: 0.85 })
    );
    bowRope.rotation.x = Math.PI / 2;
    bowRope.position.set(-0.68, 0.26, -1.65);
    this.boatGroup.add(bowRope);

    // Estela de espuma blanca en proa
    const wakeMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    for (const s of [-1, 1]) {
      const wakeRibbon = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 4.8), wakeMat);
      wakeRibbon.rotation.x = -Math.PI / 2;
      wakeRibbon.rotation.z = s * 0.48;
      wakeRibbon.position.set(s * 1.35, -0.05, -2.4);
      this.boatGroup.add(wakeRibbon);
    }

    this.scene.add(this.boatGroup);

    // Pools de anillos de espuma, columnas de soplido y corona de gotas de salpicadura 3D
    this.ringPool = [];
    const ringGeo = new THREE.RingGeometry(0.65, 1.0, 24);
    ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 14; i++) {
      const rMesh = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
        color: 0xe0f2fe, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false
      }));
      rMesh.visible = false;
      this.scene.add(rMesh);
      this.ringPool.push(rMesh);
    }

    this.spoutPool = [];
    const spoutGeo = new THREE.ConeGeometry(0.58, 3.8, 12, 1, true);
    spoutGeo.translate(0, 1.9, 0);
    for (let i = 0; i < 6; i++) {
      const sMesh = new THREE.Mesh(spoutGeo, new THREE.MeshBasicMaterial({
        color: 0xf0f9ff, transparent: true, opacity: 0.58, side: THREE.DoubleSide, depthWrite: false
      }));
      sMesh.visible = false;
      this.scene.add(sMesh);
      this.spoutPool.push(sMesh);
    }

    // Corona de gotas 3D en cada salto de ballena
    this.splashPool = [];
    const dropGeo = new THREE.SphereGeometry(0.14, 7, 6);
    const dropMat = new THREE.MeshBasicMaterial({ color: 0xf0f9ff, transparent: true, opacity: 0.72 });
    for (let i = 0; i < 6; i++) {
      const crown = new THREE.Group();
      for (let d = 0; d < 10; d++) {
        const a = (d / 10) * Math.PI * 2;
        const drop = new THREE.Mesh(dropGeo, dropMat);
        drop.position.set(Math.cos(a) * 0.9, 0.35 + (d % 3) * 0.25, Math.sin(a) * 0.9);
        crown.add(drop);
      }
      crown.visible = false;
      this.scene.add(crown);
      this.splashPool.push(crown);
    }
  }

  _buildActorPools() {
    this.whalePool = Array.from({ length: 5 }, () => {
      const w = buildHumpbackWhale3D();
      w.visible = false;
      this.scene.add(w);
      return w;
    });

    const mkPool = (builder, count) => Array.from({ length: count }, () => {
      const m = builder();
      m.visible = false;
      this.scene.add(m);
      return m;
    });

    this.distractorPools = {
      booby: mkPool(buildBlueFootedBooby3D, 14),
      seagull: mkPool(buildBlueFootedBooby3D, 6),
      turtle: mkPool(buildSeaTurtle3D, 8),
      iguana: mkPool(buildMarineIguana3D, 8),
      crab: mkPool(buildSallyLightfootCrab3D, 8),
      dolphin: mkPool(buildDolphin3D, 8),
      octopus: mkPool(buildOctopus3D, 6)
    };

    this.fishPool = mkPool(buildFlyingFish3D, 8);
    this.distantBirdPool = mkPool(buildBlueFootedBooby3D, 6);
  }

  setCameraPreset(preset = 'proa') {
    this.cameraPreset = preset;
    if (preset === 'mirador') {
      this.camera.position.set(0, 7.6, 14.5);
      this.camera.lookAt(0, -0.15, -34);
      this.boatGroup.position.set(0, 3.30, 9.6);
    } else if (preset === 'cine') {
      this.camera.position.set(1.6, 6.2, 13.5);
      this.camera.lookAt(0, -0.05, -34);
      this.boatGroup.position.set(0.45, 3.25, 8.9);
    } else {
      this.camera.position.set(0, 6.0, 13.5);
      this.camera.lookAt(0, 0.0, -34);
      this.boatGroup.position.set(0, 3.45, 8.8);
    }
    this.camera.updateMatrixWorld(true);
  }

  resize(w, h, dpr) {
    if (!this.available || !this.gl) return;
    this.width = Math.max(2, w || 960);
    this.height = Math.max(2, h || 540);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.gl.resize(this.width, this.height, dpr);
  }

  _projectActorToWorld(canvasX, canvasY, zDepth = 0.75) {
    const ndcX = (canvasX / Math.max(1, this.width)) * 2 - 1;
    const ndcY = 1 - (canvasY / Math.max(1, this.height)) * 2;
    _ndcVec.set(ndcX, ndcY, 0.5).unproject(this.camera);
    _rayDir.copy(_ndcVec).sub(this.camera.position).normalize();

    const clampedZ = Math.max(0.35, Math.min(1.3, Number(zDepth) || 0.75));
    const worldDist = 48 - (clampedZ - 0.35) * 24;
    const pos = new THREE.Vector3().copy(this.camera.position).addScaledVector(_rayDir, worldDist);
    const halfScreenHWorld = worldDist * Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
    const pxToWorld = (2 * halfScreenHWorld) / Math.max(1, this.height);
    return { pos, pxToWorld, worldDist };
  }

  _projectWaterSurface(canvasX, canvasY, zDepth = 0.75, waterPlaneY = 0.0) {
    const ndcX = (canvasX / Math.max(1, this.width)) * 2 - 1;
    const ndcY = 1 - (canvasY / Math.max(1, this.height)) * 2;
    _ndcVec.set(ndcX, ndcY, 0.5).unproject(this.camera);
    _rayDir.copy(_ndcVec).sub(this.camera.position).normalize();

    const clampedZ = Math.max(0.35, Math.min(1.3, Number(zDepth) || 0.75));
    const fallbackDist = 66 - (clampedZ - 0.35) * 28;
    let worldDist = fallbackDist;
    if (_rayDir.y < -0.025) {
      const tWater = (waterPlaneY - this.camera.position.y) / _rayDir.y;
      worldDist = Math.max(16, Math.min(108, tWater));
    }
    const pos = new THREE.Vector3().copy(this.camera.position).addScaledVector(_rayDir, worldDist);
    pos.y = waterPlaneY;
    const halfScreenHWorld = worldDist * Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
    const pxToWorld = (2 * halfScreenHWorld) / Math.max(1, this.height);
    return { pos, pxToWorld, worldDist };
  }

  _updateOceanAndBoat(engine) {
    const t = engine.gameTime || 0;
    const waveSpeed = engine.levelConfig?.waveSpeed || 1.0;

    if (this.oceanNormalMap) {
      this.oceanNormalMap.offset.x = (t * 0.032 * waveSpeed) % 1;
      this.oceanNormalMap.offset.y = (t * 0.048 * waveSpeed) % 1;
    }

    const pos = this.oceanMesh.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const wave =
        Math.sin(vx * 0.14 + t * 1.85 * waveSpeed) * 0.24 +
        Math.cos(vz * 0.18 + t * 2.25 * waveSpeed) * 0.20;
      pos.setY(i, this.oceanBaseY[i] + wave);
    }
    pos.needsUpdate = true;

    this.boatGroup.rotation.z = Math.sin(t * 1.3 * waveSpeed) * 0.022;
    this.boatGroup.rotation.x = Math.cos(t * 1.1 * waveSpeed) * 0.014;

    for (let i = 0; i < (this.clouds?.length || 0); i++) {
      const cl = this.clouds[i];
      cl.position.x = ((cl.userData.baseX + t * 1.1 + 115) % 230) - 115;
    }
  }

  renderFromEngine(engine) {
    if (!this.available || !engine) return false;

    if (this.width !== engine.width || this.height !== engine.height) {
      this.resize(engine.width, engine.height, engine.dpr);
    }

    this._updateOceanAndBoat(engine);

    const t = engine.gameTime || 0;
    updateAllAnimalShaders(t);

    for (const m of this.whalePool) m.visible = false;
    for (const list of Object.values(this.distractorPools)) {
      for (const m of list) m.visible = false;
    }
    for (const m of this.fishPool) m.visible = false;
    for (const m of this.distantBirdPool) m.visible = false;
    for (const r of this.ringPool) r.visible = false;
    for (const s of this.spoutPool) s.visible = false;
    for (const sp of this.splashPool) sp.visible = false;

    let ringIdx = 0;
    let spoutIdx = 0;
    let splashIdx = 0;

    // 1. Renderizar Ballenas Jorobadas 3D proyectadas 1:1 en sus coordenadas clínicas
    const activeWhales = engine.qaVisualWhale
      ? [engine.qaVisualWhale]
      : (engine.whales || []);

    let whaleIdx = 0;
    for (const w of activeWhales) {
      const waterYScreen = w.waterY || w.y;
      if (w.isPreBreach) {
        if (ringIdx < this.ringPool.length) {
          const { pos, pxToWorld } = this._projectWaterSurface(w.startX, waterYScreen, w.z, 0.04);
          const ring = this.ringPool[ringIdx++];
          const pulse = (t * 2.2) % 1;
          ring.visible = true;
          ring.position.copy(pos);
          ring.scale.setScalar(pxToWorld * 46 * w.z * (0.5 + pulse));
          ring.material.opacity = 0.80 * (1 - pulse);
        }
        continue;
      }

      if (whaleIdx >= this.whalePool.length) break;
      const mesh = this.whalePool[whaleIdx++];
      mesh.visible = true;

      const drawX = w.x + (w.visualOffsetX || 0);
      const pProg = Math.max(0, Math.min(1.35, w.progress ?? 0.5));
      // Anclamos la línea de agua del cetáceo directamente en la superficie oceánica Y=0
      const { pos: waterPos, pxToWorld } = this._projectWaterSurface(drawX, waterYScreen, w.z, 0.0);

      // Escala natural majestuosa de ballena jorobada (~14 m) respecto al barco y fauna
      const worldLen = pxToWorld * 255 * (w.scale || 1);
      const unitScale = worldLen / 5.4;
      mesh.scale.setScalar(unitScale);

      // Cinemática marina realista: el cuerpo rompe el agua (Y=0) y nunca flota volando plano en el cielo
      const baseYaw = w.facing >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      let pitch = 0;
      let roll = w.bodyRoll || 0;
      let bodyYOffset = -0.14 * unitScale;

      if (w.behavior === 'breach') {
        // Salto balístico diagonal de ballena jorobada: emerge inclinada (~42°), gira y reingresa de cabeza
        const arc = pProg <= 1.0 ? Math.sin(pProg * Math.PI) : 0;
        bodyYOffset = (-0.52 + arc * 1.65) * unitScale;
        pitch = pProg <= 1.0 ? (-0.72 + pProg * 1.44) : 0.72;
        roll += arc * 0.55 * (w.facing || 1);
      } else if (w.behavior === 'fluke_dive') {
        // Arqueo suave seguido de picada vertical exhibiendo la aleta caudal fuera del agua
        if (pProg < 0.45) {
          const ap = pProg / 0.45;
          bodyYOffset = (-0.28 + Math.sin(ap * Math.PI * 0.8) * 0.24) * unitScale;
          pitch = -0.22 + ap * 0.45;
        } else {
          const dp = Math.min(1, (pProg - 0.45) / 0.55);
          bodyYOffset = (-0.12 - dp * 0.85) * unitScale;
          pitch = 0.45 + dp * 0.58;
        }
      } else if (w.behavior === 'pectoral_slap') {
        bodyYOffset = (-0.18 + Math.sin(t * 2.4) * 0.06) * unitScale;
        pitch = 0.04;
        roll = 0.62 * (w.facing || 1);
      } else {
        // 'spout_logging': lomo, dorsal y espiráculo aflorando en superficie, vientre sumergido en Y<0
        const surge = pProg <= 1.0 ? Math.sin(pProg * Math.PI) : -0.8 * Math.min(1, (pProg - 1.0) / 0.35);
        bodyYOffset = (-0.34 + surge * 0.28) * unitScale;
        pitch = pProg <= 1.0 ? (-0.12 + pProg * 0.22) : 0.32;
      }

      if (pProg > 1.0) {
        const subP = Math.min(1, (pProg - 1.0) / 0.35);
        bodyYOffset -= subP * 1.35 * unitScale;
      }

      mesh.position.set(waterPos.x, waterPos.y + bodyYOffset, waterPos.z);
      mesh.rotation.set(0, baseYaw, 0);
      mesh.rotateX(pitch);
      mesh.rotateZ(roll);

      animateCreature3D(mesh, 'whale', t, {
        tailKick: w.tailKick,
        isBreaching: w.behavior === 'breach',
        isPectoralSlap: w.behavior === 'pectoral_slap',
        speed: w.behavior === 'pectoral_slap' ? 1.5 : 1.0,
        phaseOffset: whaleIdx * 0.7
      });

      // Anillo de espuma en línea de agua + corona de salpicadura en saltos
      if (ringIdx < this.ringPool.length && pProg <= 1.05) {
        const wRing = this.ringPool[ringIdx++];
        wRing.visible = true;
        wRing.position.set(waterPos.x, 0.04, waterPos.z);
        wRing.scale.setScalar(unitScale * (1.8 + Math.sin(t * 3.0) * 0.22));
        wRing.material.opacity = 0.52;
      }

      if (splashIdx < this.splashPool.length && pProg > 0.05 && pProg < 0.92 && (w.behavior === 'breach' || w.behavior === 'fluke_dive' || w.behavior === 'pectoral_slap')) {
        const cr = this.splashPool[splashIdx++];
        const sBurst = Math.sin(Math.min(1, pProg) * Math.PI);
        cr.visible = true;
        cr.position.set(waterPos.x, 0.02, waterPos.z);
        cr.scale.set(unitScale * (0.95 + sBurst * 0.85), unitScale * (0.45 + sBurst * 1.05), unitScale * (0.95 + sBurst * 0.85));
        cr.rotation.y = t * 2.5 + splashIdx;
      }

      // Columna de soplido desde espiráculos sobre la superficie
      if ((w.behavior === 'spout_logging' || w.behavior === 'breach') && pProg > 0.20 && pProg < 0.75 && spoutIdx < this.spoutPool.length) {
        const sp = this.spoutPool[spoutIdx++];
        const sProg = (pProg - 0.20) / 0.55;
        sp.visible = true;
        sp.position.set(waterPos.x + (w.facing || 1) * unitScale * 1.25, Math.max(0.05, waterPos.y + bodyYOffset + unitScale * 0.45), waterPos.z);
        sp.scale.set(unitScale * (0.48 + sProg * 0.55), unitScale * Math.sin(sProg * Math.PI) * 1.35, unitScale * (0.48 + sProg * 0.55));
        sp.material.opacity = 0.54 * Math.sin(sProg * Math.PI);
      }
    }

    // 2. Renderizar Distractores No-Go 3D con escalas naturales coherentes y anclaje oceánico
    const poolCounters = {};
    for (const d of (engine.distractors || [])) {
      const pool = this.distractorPools[d.type];
      if (!pool) continue;
      const idx = poolCounters[d.type] || 0;
      if (idx >= pool.length) continue;
      poolCounters[d.type] = idx + 1;

      const mesh = pool[idx];
      mesh.visible = true;

      const isBird = d.type === 'booby' || d.type === 'seagull';
      const isWaterSwimmer = d.type === 'turtle' || d.type === 'iguana' || d.type === 'dolphin' || d.type === 'octopus';
      const proj = isWaterSwimmer
        ? this._projectWaterSurface(d.x, d.y, d.z || 0.75, 0.0)
        : this._projectActorToWorld(d.x, d.y, d.z || 0.75);

      let targetPxSize = 62 * (d.scale || 1);
      if (isBird) targetPxSize = 56 * (d.scale || 1);
      else if (d.type === 'crab') targetPxSize = 42 * (d.scale || 1);
      else if (d.type === 'dolphin') targetPxSize = 104 * (d.scale || 1);
      else if (d.type === 'turtle') targetPxSize = 66 * (d.scale || 1);
      else if (d.type === 'iguana') targetPxSize = 64 * (d.scale || 1);
      else if (d.type === 'octopus') targetPxSize = 60 * (d.scale || 1);

      const s = (proj.pxToWorld * targetPxSize) / 2.2;
      mesh.scale.setScalar(s);

      let yLift = 0;
      if (d.type === 'dolphin') {
        const dArc = Math.sin(Math.min(1, d.progress ?? 0.5) * Math.PI);
        yLift = (-0.28 + dArc * 0.75) * s;
      } else if (d.type === 'turtle' || d.type === 'iguana') {
        yLift = -0.06 * s;
      } else if (d.type === 'octopus') {
        yLift = -0.10 * s;
      }
      mesh.position.set(proj.pos.x, proj.pos.y + yLift, proj.pos.z);

      const dir = (d.facing !== undefined ? d.facing : (d.vx >= 0 ? 1 : -1));
      const yaw = dir >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      mesh.rotation.set(0, yaw, 0);
      if (d.angle) mesh.rotateX(-d.angle * 0.5);

      animateCreature3D(mesh, d.type, t, {
        isFlying: isBird && !d.isGliding,
        isMoving: true,
        flipperPhase: d.flipperPhase,
        phaseOffset: idx * 0.9
      });
    }

    // 3. Peces Voladores 3D & Bandada lejana en horizonte
    let fishIdx = 0;
    for (const f of (engine.flyingFishes || [])) {
      if (fishIdx >= this.fishPool.length) break;
      const fm = this.fishPool[fishIdx++];
      fm.visible = true;
      const { pos, pxToWorld } = this._projectWaterSurface(f.x, f.y, 0.85, 0.25);
      fm.position.copy(pos);
      fm.scale.setScalar((pxToWorld * 38 * (f.scale || 0.6)) / 1.0);
      fm.rotation.set(0, Math.PI * 0.5, 0);
      animateCreature3D(fm, 'flyingfish', t, { phaseOffset: fishIdx * 0.6 });
    }

    let dbIdx = 0;
    for (const db of (engine.distantBirds || [])) {
      if (dbIdx >= this.distantBirdPool.length) break;
      const bm = this.distantBirdPool[dbIdx++];
      bm.visible = true;
      const { pos, pxToWorld } = this._projectActorToWorld(db.x, db.y, 0.38);
      bm.position.copy(pos);
      bm.scale.setScalar((pxToWorld * 24 * (db.scale || 0.35)) / 1.2);
      bm.rotation.set(0, Math.PI * 0.5, 0);
      animateCreature3D(bm, 'booby', t, { isFlying: true, phaseOffset: db.phase || dbIdx });
    }

    this.renderer.render(this.scene, this.camera);
    return true;
  }

  dispose() {
    if (this.gl) this.gl.dispose();
  }
}

if (typeof globalThis !== 'undefined') {
  globalThis.Whale3DRenderer = Whale3DRenderer;
}
if (typeof window !== 'undefined') {
  window.Whale3DRenderer = Whale3DRenderer;
}
