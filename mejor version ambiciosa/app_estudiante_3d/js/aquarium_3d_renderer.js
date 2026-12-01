/**
 * Neuroaventura 3D: Aquarium3DRenderer (Estación 4 — Parque Acuario Marino 3D Studio Edition)
 * Renderiza el Oceanario 3D con terraza de madera, barandillas portuarias, farolas náuticas,
 * palmeras en macetero, 6 estanques de cristal con arrecifes de coral animables (`buildCoralReefCluster3D`)
 * y burbujas ascendentes, especies marinas 3D articuladas, acuarista, visitantes y balizas de alarma.
 * Mantiene alineación 1:1 mediante intersección rayo-plano sobre y=0 con las hitboxes del modelo.
 */

import * as THREE from './vendor/three.module.js';
import {
  createOffscreenWebGLRenderer,
  createSkyDome,
  setupEquatorialLighting,
  createOceanNormalTexture,
  createWoodDeckTexture,
  createStudioMaterial,
  transformGeo,
  rbox,
  rcyl,
  buildCoconutPalm3D,
  buildCoralReefCluster3D,
  buildRockCluster3D,
  buildSeaTurtle3D,
  buildClownfish3D,
  buildDolphin3D,
  buildOctopus3D,
  buildSallyLightfootCrab3D,
  buildJellyfish3D,
  buildExplorerKid3D,
  updateAllAnimalShaders,
  animateCreature3D,
  ensureSceneEnvironment,
  getNanoTexture
} from './three_sculptor.js';

const _ndc = new THREE.Vector3();
const _dir = new THREE.Vector3();

export class Aquarium3DRenderer {
  constructor(width = 960, height = 540) {
    this.width = width;
    this.height = height;
    this.gl = createOffscreenWebGLRenderer(width, height, {
      alpha: false,
      preserveDrawingBuffer: false,
      exposure: 1.07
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
      window.__active3DRenderers.aquarium = this;
    }

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xc7e9fb, 0.0052);
    ensureSceneEnvironment(this.scene, this.renderer, 0.75);

    this.camera = new THREE.PerspectiveCamera(42, Math.max(0.5, width / Math.max(1, height)), 0.5, 420);
    this.camera.position.set(0, 17.5, 22.5);
    this.camera.lookAt(0, 0.2, -1.5);
    this.camera.updateMatrixWorld(true);

    this.habitatGroups = new Map();
    this.visitorMeshes = [];
    this.alarmBeacons = [];
    this.habitatSeedCounter = 0;

    this._buildSanctuary();
  }

  _buildSanctuary() {
    this.scene.add(createSkyDome(0x0369a1, 0x38bdf8, 0xe0f2fe, 0xbae6fd));
    setupEquatorialLighting(this.scene, {
      sunPos: [22, 44, 18],
      sunColor: 0xfff5d6,
      sunIntensity: 2.32,
      hemiSky: 0xe0f2fe,
      hemiGround: 0x0f766e,
      hemiIntensity: 1.18
    });

    // Océano Pacífico animado + peñascos costeros lejanos
    const oceanNorm = createOceanNormalTexture();
    this.oceanNorm = oceanNorm;
    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 130),
      new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        roughness: 0.16,
        metalness: 0.26,
        normalMap: oceanNorm || null,
        normalScale: new THREE.Vector2(0.55, 0.55)
      })
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(0, -0.45, -48);
    this.scene.add(ocean);

    for (const [rx, rz, sc] of [[-18, -26, 2.2], [20, -28, 2.5]]) {
      const rock = buildRockCluster3D(sc, 0x334155, Math.abs(rx));
      rock.position.set(rx, -0.35, rz);
      this.scene.add(rock);

      const foam = new THREE.Mesh(
        new THREE.RingGeometry(sc * 0.85, sc * 1.18, 22),
        new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.48, side: THREE.DoubleSide, depthWrite: false })
      );
      foam.rotation.x = -Math.PI / 2;
      foam.position.set(rx, -0.40, rz);
      this.scene.add(foam);
    }

    // Terraza de madera marina con textura Nano PBR / teca naval
    const nanoPlanks = getNanoTexture('bridgePlanks', 12, 7);
    const woodTex = nanoPlanks || createWoodDeckTexture();
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(46, 0.5, 25),
      new THREE.MeshStandardMaterial({
        map: woodTex || null,
        color: woodTex ? 0xe5d6c3 : 0x64748b,
        roughness: 0.72
      })
    );
    deck.position.set(0, -0.25, 1.5);
    this.scene.add(deck);

    // Barandilla portuaria + postes náuticos
    const railMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.78 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.85 });
    for (const railY of [0.68, 1.15]) {
      const backRail = new THREE.Mesh(new THREE.BoxGeometry(44, 0.10, 0.12), railMat);
      backRail.position.set(0, railY, -9.8);
      this.scene.add(backRail);
    }
    for (let x = -20; x <= 20; x += 4) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 1.25, 8), railMat);
      post.position.set(x, 0.62, -9.8);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), brassMat);
      cap.position.set(x, 1.26, -9.8);
      this.scene.add(post, cap);
    }

    // Palmeras costeras en macetero decorando las esquinas de la terraza
    const potMat = createStudioMaterial({ roughness: 0.75 });
    for (const [px, pz, sIdx] of [[-19.5, -8.5, 1], [19.5, -8.5, 2]]) {
      const pot = new THREE.Mesh(rcyl(0.85, 0.65, 0.85, 0xb45309, 12), potMat);
      pot.position.set(px, 0.42, pz);
      this.scene.add(pot);
      const palm = buildCoconutPalm3D(4.6, sIdx);
      palm.position.set(px, 0.75, pz);
      this.scene.add(palm);
    }

    // Balizas de megafonía / Alarma de prioridad
    for (const bx of [-10, 10]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 4.2, 10), railMat);
      pole.position.set(bx, 2.1, -9.2);
      this.scene.add(pole);

      const beaconMat = new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: 0xf43f5e,
        emissiveIntensity: 0.15
      });
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), beaconMat);
      beacon.position.set(bx, 4.35, -9.2);
      this.scene.add(beacon);
      this.alarmBeacons.push(beaconMat);
    }

    // Avatar 3D esculpido del Acuarista (uniforme azul/turquesa)
    this.trainerMesh = buildExplorerKid3D(0x38bdf8, 0x0284c7);
    this.trainerMesh.scale.setScalar(1.25);
    this.scene.add(this.trainerMesh);

    // Pool de visitantes 3D
    const visitorColors = [0xf43f5e, 0xeab308, 0x8b5cf6];
    for (let i = 0; i < 3; i++) {
      const vm = buildExplorerKid3D(0xf8fafc, visitorColors[i % visitorColors.length]);
      vm.scale.setScalar(1.06);
      this.scene.add(vm);
      this.visitorMeshes.push(vm);
    }
  }

  _projectScreenToPlane(screenX, screenY, planeY = 0) {
    const ndcX = (screenX / Math.max(1, this.width)) * 2 - 1;
    const ndcY = 1 - (screenY / Math.max(1, this.height)) * 2;
    _ndc.set(ndcX, ndcY, 0.5).unproject(this.camera);
    _dir.copy(_ndc).sub(this.camera.position).normalize();
    const denom = Math.abs(_dir.y) > 0.02 ? _dir.y : -0.02;
    const t = (planeY - this.camera.position.y) / denom;
    return new THREE.Vector3().copy(this.camera.position).addScaledVector(_dir, Math.max(2, Math.min(85, t)));
  }

  _buildCreatureForHabitat(id) {
    if (id === 'turtle') return buildSeaTurtle3D();
    if (id === 'clownfish') return buildClownfish3D();
    if (id === 'dolphin') return buildDolphin3D();
    if (id === 'octopus') return buildOctopus3D();
    if (id === 'crab') return buildSallyLightfootCrab3D();
    if (id === 'jellyfish') return buildJellyfish3D();
    return buildClownfish3D();
  }

  _ensureHabitatGroup(hab) {
    if (this.habitatGroups.has(hab.id)) return this.habitatGroups.get(hab.id);

    const seed = ++this.habitatSeedCounter;
    const g = new THREE.Group();
    const baseMat = createStudioMaterial({ roughness: 0.62, rimStrength: 0.16 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.85 });

    // Zócalo moldeado + pilares de latón en las 4 esquinas del estanque + lecho marino arenoso
    const pedestalParts = [
      transformGeo(rbox(3.9, 0.68, 2.8, 0.10, new THREE.Color(hab.deckColor || '#0284c7').getHex(), 1), { pos: [0, 0.34, 0] }),
      transformGeo(rbox(3.55, 0.14, 2.45, 0.04, 0xfde68a, 1), { pos: [0, 0.72, 0] })
    ];
    for (const px of [-1.84, 1.84]) {
      for (const pz of [-1.28, 1.28]) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.48, 8), brassMat);
        pillar.position.set(px, 1.32, pz);
        g.add(pillar);
      }
    }
    g.add(new THREE.Mesh(pedestalParts[0], baseMat), new THREE.Mesh(pedestalParts[1], baseMat));

    // Cristal acrílico brillante
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.20,
      roughness: 0.06,
      metalness: 0.08,
      clearcoat: 1.0,
      depthWrite: false
    });
    const glassBox = new THREE.Mesh(new THREE.BoxGeometry(3.68, 1.42, 2.58), glassMat);
    glassBox.position.y = 1.38;
    glassBox.renderOrder = 3;
    g.add(glassBox);

    // Volumen de agua interior animado
    const waterMat = new THREE.MeshStandardMaterial({
      color: hab.waterColor || 0x06b6d4,
      transparent: true,
      opacity: 0.34,
      roughness: 0.14,
      metalness: 0.12,
      depthWrite: false
    });
    const waterBox = new THREE.Mesh(new THREE.BoxGeometry(3.50, 1.20, 2.40), waterMat);
    waterBox.position.y = 1.26;
    waterBox.renderOrder = 2;
    g.add(waterBox);

    // Arrecife Coralino Esculpido (corales cerebro, staghorn y algas kelp animables)
    const reefL = buildCoralReefCluster3D(seed);
    reefL.position.set(-1.05, 0.78, -0.58);
    reefL.scale.setScalar(0.88);
    const reefR = buildCoralReefCluster3D(seed + 1);
    reefR.position.set(1.05, 0.78, 0.45);
    reefR.scale.setScalar(0.76);
    g.add(reefL, reefR);

    // Columnas de burbujas oxigenadoras dentro del tanque
    const bubbleGeo = new THREE.SphereGeometry(0.055, 6, 5);
    const bubbleMat = new THREE.MeshBasicMaterial({ color: 0xf0f9ff, transparent: true, opacity: 0.75 });
    const bubbles = [];
    for (let b = 0; b < 5; b++) {
      const bm = new THREE.Mesh(bubbleGeo, bubbleMat);
      bm.position.set(-1.1 + (b % 3) * 0.9, 0.9 + b * 0.18, (b % 2 === 0 ? -0.3 : 0.25));
      bm.userData.baseX = bm.position.x;
      bm.userData.phase = b * 1.2 + seed;
      bm.renderOrder = 1;
      g.add(bm);
      bubbles.push(bm);
    }

    // Halo táctil en la base
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide
    });
    const haloRing = new THREE.Mesh(new THREE.RingGeometry(2.1, 2.45, 28), haloMat);
    haloRing.rotation.x = -Math.PI / 2;
    haloRing.position.y = 0.04;
    g.add(haloRing);

    // Criatura marina 3D articulada dentro del estanque con proporciones biológicas reales
    let creature;
    let cScale = 0.88;
    if (hab.id === 'clownfish') {
      creature = new THREE.Group();
      const leadFish = buildClownfish3D();
      const mateA = buildClownfish3D();
      mateA.scale.setScalar(0.76);
      mateA.position.set(-0.42, 0.14, -0.35);
      const mateB = buildClownfish3D();
      mateB.scale.setScalar(0.66);
      mateB.position.set(0.36, -0.10, -0.48);
      creature.add(leadFish, mateA, mateB);
      creature.userData.school = [leadFish, mateA, mateB];
      cScale = 0.86;
    } else {
      creature = this._buildCreatureForHabitat(hab.id);
      const aquaScales = { dolphin: 0.94, turtle: 0.88, octopus: 0.78, jellyfish: 0.74, crab: 0.64 };
      cScale = aquaScales[hab.id] || 0.85;
    }
    creature.position.set(0, hab.id === 'crab' ? 0.80 : 1.32, 0);
    creature.scale.setScalar(cScale);
    creature.renderOrder = 1;
    creature.traverse((obj) => {
      if (obj.isMesh) obj.renderOrder = 1;
    });
    g.add(creature);

    // Aro de acción / escaneo 3D
    const fxRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide
    });
    const fxRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.08, 8, 22), fxRingMat);
    fxRing.position.set(0, 2.1, 0);
    fxRing.visible = false;
    g.add(fxRing);

    g.userData = {
      waterMat,
      glassMat,
      haloMat,
      haloRing,
      creature,
      cScale,
      fxRing,
      fxRingMat,
      reefs: [reefL, reefR],
      bubbles
    };
    this.scene.add(g);
    this.habitatGroups.set(hab.id, g);
    return g;
  }

  resize(w, h, dpr) {
    if (!this.available || !this.gl) return;
    this.width = Math.max(2, w || 960);
    this.height = Math.max(2, h || 540);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.gl.resize(this.width, this.height, dpr);
  }

  renderFromEngine(engine, habitats = []) {
    if (!this.available || !engine) return false;
    if (this.width !== engine.width || this.height !== engine.height) {
      this.resize(engine.width, engine.height);
    }

    const t = engine.time || 0;
    updateAllAnimalShaders(t);
    if (this.oceanNorm) {
      this.oceanNorm.offset.x = (t * 0.025) % 1;
      this.oceanNorm.offset.y = (t * 0.015) % 1;
    }

    const activeSpecies = engine.gameState?.activeSpecies || [];
    for (const hab of habitats) {
      const g = this._ensureHabitatGroup(hab);
      const sx = hab.xRatio * engine.width;
      const sy = hab.yRatio * engine.height;
      const worldPos = this._projectScreenToPlane(sx, sy, 0);

      const anim = engine.habitatAnim?.get(hab.id);
      const enclosure = engine.enclosureStates?.[hab.id] || null;
      const isSelected = engine.selectedHabitat === hab.id;
      const hasNeed = Boolean(enclosure && enclosure.activeNeed);
      const isActive = enclosure ? enclosure.activeInPhase : (activeSpecies.length === 0 || activeSpecies.includes(hab.id));

      const shake = anim ? Math.sin(t * 30) * (anim.mistakeShake || 0) * 0.25 : 0;
      g.position.set(worldPos.x + shake, 0, worldPos.z);

      const pop = 1 + (anim ? (anim.successPop || 0) * 0.14 : 0);
      g.scale.setScalar(isActive ? pop : pop * 0.88);

      const ud = g.userData;
      const dirty = Boolean(enclosure?.visualCondition?.isDirty);
      ud.waterMat.color.setHex(dirty ? 0x4d7c0f : new THREE.Color(hab.waterColor || '#06b6d4').getHex());
      ud.waterMat.opacity = isActive ? 0.34 : 0.22;

      // Algas kelp ondulando + burbujas ascendentes dentro del acuario
      for (const rf of ud.reefs) {
        for (let k = 0; k < (rf.userData.kelpBlades?.length || 0); k++) {
          rf.userData.kelpBlades[k].rotation.z = Math.sin(t * 2.2 + k) * 0.16;
        }
      }
      for (const bm of ud.bubbles) {
        const cy = (t * 0.75 + bm.userData.phase) % 1;
        bm.position.y = 0.85 + cy * 1.05;
        bm.position.x = bm.userData.baseX + Math.sin(t * 4 + bm.userData.phase) * 0.06;
      }

      if (isSelected || hasNeed) {
        ud.haloMat.color.setHex(isSelected ? 0x38bdf8 : 0xfde047);
        ud.haloMat.opacity = 0.72 + Math.sin(t * 5) * 0.2;
      } else {
        ud.haloMat.opacity = 0;
      }

      // Natación elíptica suave 3D y biomecánica articulada dentro del estanque
      const c = ud.creature;
      const cPhase = anim ? anim.creaturePhase : t;
      const orb = cPhase * (hab.id === 'jellyfish' ? 0.55 : (hab.id === 'crab' ? 0.75 : 0.95));
      const rx = hab.id === 'jellyfish' ? 0.52 : 0.72;
      const rz = hab.id === 'crab' ? 0.42 : 0.34;
      const nx = Math.sin(orb) * rx;
      const nz = Math.cos(orb) * rz;
      const dx = Math.cos(orb) * rx;
      const dz = -Math.sin(orb) * rz;
      c.position.x = nx;
      c.position.z = nz;
      c.position.y = (hab.id === 'crab' ? 0.80 : 1.32) + Math.cos(cPhase * 1.4) * (hab.id === 'crab' ? 0.0 : 0.14);
      c.rotation.y = Math.atan2(dx, dz);
      c.rotation.z = -Math.cos(orb) * 0.10;
      if (c.userData.school) {
        c.userData.school.forEach((fish, fi) => {
          animateCreature3D(fish, 'clownfish', cPhase, { isMoving: true, speed: 1.0 + fi * 0.15, phaseOffset: fi * 1.1 });
        });
      } else {
        animateCreature3D(c, hab.id, cPhase, { isMoving: true, speed: 1.0 });
      }

      if (anim && anim.toolEffect) {
        const ef = anim.toolEffect;
        const p = Math.min(1, ef.elapsed / Math.max(0.1, ef.duration));
        ud.fxRing.visible = true;
        ud.fxRingMat.opacity = Math.sin(p * Math.PI);
        if (ef.toolId === 'net') {
          c.position.y = 1.45 + Math.sin(p * Math.PI) * 1.35;
          c.rotation.z = p * Math.PI * 2;
          ud.fxRingMat.color.setHex(0xf59e0b);
        } else if (ef.toolId === 'brush') {
          ud.fxRingMat.color.setHex(0xa7f3d0);
          ud.fxRing.rotation.x = Math.PI / 2;
          ud.fxRing.position.y = 1.65;
        } else if (ef.toolId === 'scan') {
          ud.fxRingMat.color.setHex(0x38bdf8);
          ud.fxRing.rotation.x = Math.PI / 2;
          ud.fxRing.position.y = 0.8 + Math.sin(p * Math.PI * 2) * 0.75;
        } else {
          ud.fxRingMat.color.setHex(0xfde047);
          ud.fxRing.rotation.x = 0;
          ud.fxRing.position.y = 2.0 - p * 0.6;
        }
      } else {
        c.rotation.z = 0;
        ud.fxRing.visible = false;
      }
    }

    // 2. Avatar 3D del Acuarista
    if (engine.trainer && this.trainerMesh) {
      const tPos = this._projectScreenToPlane(engine.trainer.x, engine.trainer.y, 0);
      this.trainerMesh.position.set(tPos.x, 0, tPos.z);
      this.trainerMesh.rotation.y = (engine.trainer.facing >= 0) ? Math.PI * 0.45 : -Math.PI * 0.45;
      const parts = this.trainerMesh.userData.parts;
      if (parts) {
        const swing = engine.trainer.isWalking ? Math.sin(engine.trainer.walkCycle || t * 10) * 0.55 : 0;
        parts.legLeft.rotation.x = swing;
        parts.legRight.rotation.x = -swing;
        parts.armLeft.rotation.x = -swing * 0.8;
        parts.armRight.rotation.x = engine.trainer.currentAction ? -1.1 : swing * 0.8;
        parts.headPivot.rotation.y = Math.sin(t * 1.5) * 0.14;
      }
    }

    // 3. Visitantes 3D
    const visitors = engine.visitors || [];
    for (let i = 0; i < this.visitorMeshes.length; i++) {
      const vm = this.visitorMeshes[i];
      const v = visitors[i];
      if (!v) {
        vm.visible = false;
        continue;
      }
      vm.visible = true;
      const vPos = this._projectScreenToPlane(v.x, v.y, 0);
      vm.position.set(vPos.x, 0, vPos.z);
      vm.rotation.y = (v.targetX >= v.x) ? Math.PI * 0.4 : -Math.PI * 0.4;
      const vp = vm.userData.parts;
      if (vp) {
        const wSwing = Math.sin(t * 6 + i * 2) * 0.35;
        vp.legLeft.rotation.x = wSwing;
        vp.legRight.rotation.x = -wSwing;
      }
    }

    // 4. Alarma de megafonía
    const alarmGlow = (engine.alarmIntensity || 0) > 0.05 ? (0.8 + (engine.alarmFlash || 0) * 2.5) : 0.15;
    for (const bm of this.alarmBeacons) {
      bm.emissiveIntensity = alarmGlow;
    }

    this.renderer.render(this.scene, this.camera);
    return true;
  }

  dispose() {
    if (this.gl) this.gl.dispose();
  }
}
