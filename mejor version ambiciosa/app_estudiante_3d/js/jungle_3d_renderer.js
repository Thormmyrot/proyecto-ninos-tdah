/**
 * Neuroaventura 3D: Jungle3DRenderer (Estación 2 — Selva de los Animales 3D Studio Edition)
 * Mundo 3D de Bosque Seco y Selva Tropical inspirado en Sparrow Sim y Pelican Campus Quest:
 * - Cabaña 3D detallada del Guardaparque (con pórtico, farol cálido, chimenea y jardineras)
 * - Corredor cercado con vigas rústicas y Puerta Física articulada con baliza luminosa (x=820)
 * - 5 Letreros Educativos 3D con atril de madera, marco e indicadores luminosos orbitales
 * - Arboleda botánica 3D (`buildOrganicTree3D`, `buildCoconutPalm3D`, bambú anillado),
 *   helechos y flores tropicales esculpidas, rocas volcánicas, charcos reflectantes y luciérnagas doradas
 * - Avatar 3D esculpido del Explorador + 5 especies de fauna 3D articuladas con ondas sonoras
 */

import * as THREE from './vendor/three.module.js';
import {
  createOffscreenWebGLRenderer,
  createSkyDome,
  setupEquatorialLighting,
  createSandTerrainTexture,
  createStudioMaterial,
  transformGeo,
  mergeParts,
  rbox,
  rcyl,
  taperedTube,
  buildOrganicTree3D,
  buildCoconutPalm3D,
  buildRockCluster3D,
  buildScallopedFoliagePadGeometry,
  buildCoastalVilla3D,
  buildExplorerKid3D,
  buildToucan3D,
  buildHowlerMonkey3D,
  buildMacaw3D,
  buildPoisonFrog3D,
  buildJaguar3D,
  updateAllAnimalShaders,
  animateCreature3D,
  ensureSceneEnvironment,
  getNanoTexture,
  loadLocalGLTFModel,
  instantiateMorphBirdGLB
} from './three_sculptor.js';

const WORLD_SCALE = 0.04; // 100 world px = 4.0m 3D

export class Jungle3DRenderer {
  constructor(width = 960, height = 540) {
    this.width = width;
    this.height = height;
    this.gl = createOffscreenWebGLRenderer(width, height, {
      alpha: false,
      preserveDrawingBuffer: false,
      exposure: 1.06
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
      window.__active3DRenderers.jungle = this;
    }

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xbae6fd, 0.0068);
    ensureSceneEnvironment(this.scene, this.renderer, 0.68);

    this.camera = new THREE.PerspectiveCamera(44, Math.max(0.5, width / Math.max(1, height)), 0.5, 450);

    this.staticBuilt = false;
    this.signMeshes = new Map();
    this.encounterGroups = new Map();
    this.soundRingPool = [];
    this.fireflies = [];
    this.canopyBirds = [];
    this.gateLeaves = null;

    this._buildStaticBase();
  }

  _buildStaticBase() {
    this.scene.add(createSkyDome(0x0284c7, 0x38bdf8, 0xd1fae5, 0xa7f3d0));
    setupEquatorialLighting(this.scene, {
      sunPos: [42, 68, 36],
      sunColor: 0xfff5d6,
      sunIntensity: 2.25,
      hemiSky: 0xd1fae5,
      hemiGround: 0x3f6212,
      hemiIntensity: 1.18
    });

    // Suelo herboso de selva con textura Nano PBR + senderos orgánicos
    const grassTex = getNanoTexture('lawnGrass', 38, 26);
    const groundGeo = new THREE.PlaneGeometry(340, 220);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      map: grassTex || null,
      color: grassTex ? 0x65a30d : 0x365314,
      roughness: 0.92
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.set(110, -0.04, 42);
    this.scene.add(ground);

    const mulchTex = getNanoTexture('mulchSoil', 24, 2);
    const sandTex = createSandTerrainTexture();
    const activeTrailTex = mulchTex || sandTex;
    const trailMat = new THREE.MeshStandardMaterial({
      map: activeTrailTex || null,
      color: activeTrailTex ? 0xe5c396 : 0xb48454,
      roughness: 0.92
    });
    const mainTrail = new THREE.Mesh(new THREE.PlaneGeometry(240, 6.2), trailMat);
    mainTrail.rotation.x = -Math.PI / 2;
    mainTrail.position.set(110, 0.01, 430 * WORLD_SCALE);
    this.scene.add(mainTrail);

    const northLoop = new THREE.Mesh(new THREE.PlaneGeometry(98, 4.6), trailMat);
    northLoop.rotation.x = -Math.PI / 2;
    northLoop.position.set(78, 0.01, 220 * WORLD_SCALE);
    this.scene.add(northLoop);

    const southLoop = new THREE.Mesh(new THREE.PlaneGeometry(114, 5.0), trailMat);
    southLoop.rotation.x = -Math.PI / 2;
    southLoop.position.set(96, 0.01, 900 * WORLD_SCALE);
    this.scene.add(southLoop);

    // Colinas verdes suaves en el horizonte selvático
    const hillMat = createStudioMaterial({ roughness: 0.88, rimStrength: 0.14 });
    for (let i = 0; i < 6; i++) {
      const hill = new THREE.Mesh(
        buildScallopedFoliagePadGeometry(28, 12, 16, i % 2 === 0 ? 0x15803d : 0x166534, 6, i),
        hillMat
      );
      hill.position.set(20 + i * 44, -1.5, -28 - (i % 2) * 8);
      this.scene.add(hill);
    }

    // Cabaña del Guía Guardaparque 3D detallada en la entrada
    this._buildCabin3D(115 * WORLD_SCALE, 295 * WORLD_SCALE);

    // Avatar 3D esculpido del Niño Explorador
    this.playerMesh = buildExplorerKid3D(0x0ea5e9, 0x059669);
    this.playerMesh.scale.setScalar(1.38);
    this.scene.add(this.playerMesh);

    // Marcador táctil de destino Tap-to-Move en el suelo 3D
    this.tapRing = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.72, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.88 })
    );
    this.tapRing.rotation.x = -Math.PI / 2;
    this.tapRing.position.y = 0.05;
    this.tapRing.visible = false;
    this.scene.add(this.tapRing);

    // Pool de ondas sonoras 3D (para animales cantando)
    const rGeo = new THREE.RingGeometry(0.8, 1.05, 24);
    rGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 8; i++) {
      const rm = new THREE.Mesh(
        rGeo,
        new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
      );
      rm.visible = false;
      this.scene.add(rm);
      this.soundRingPool.push(rm);
    }

    // Motas doradas / luciérnagas ambientales de selva
    const fMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.78 });
    const fGeo = new THREE.SphereGeometry(0.08, 6, 5);
    for (let i = 0; i < 28; i++) {
      const fm = new THREE.Mesh(fGeo, fMat);
      fm.position.set(12 + (i * 7.8), 1.4 + (i % 4) * 0.6, 6 + ((i * 11) % 34));
      fm.userData.baseY = fm.position.y;
      fm.userData.phase = i * 0.9;
      this.scene.add(fm);
      this.fireflies.push(fm);
    }

    // Guacamayos 3D sobrevolando el dosel selvático (Frame 0 procedural + mejora con Parrot.glb)
    for (let b = 0; b < 2; b++) {
      const m = buildMacaw3D();
      m.scale.setScalar(0.66);
      m.userData.phase = b * 3.1;
      m.userData.species = 'macaw';
      m.userData.orbitX = 16 + b * 24;
      m.userData.orbitZ = 15 + b * 4;
      this.scene.add(m);
      this.canopyBirds.push(m);
    }
    loadLocalGLTFModel('assets/models/Parrot.glb').then((gltf) => {
      if (!gltf) return;
      for (let i = 0; i < this.canopyBirds.length; i++) {
        const glbMacaw = instantiateMorphBirdGLB('parrot', 0.0125);
        if (glbMacaw) {
          const old = this.canopyBirds[i];
          glbMacaw.userData.phase = old.userData.phase;
          glbMacaw.userData.orbitX = old.userData.orbitX;
          glbMacaw.userData.orbitZ = old.userData.orbitZ;
          glbMacaw.userData.species = 'parrot_glb';
          this.scene.remove(old);
          this.scene.add(glbMacaw);
          this.canopyBirds[i] = glbMacaw;
        }
      }
    }).catch(() => {});
  }

  _buildCabin3D(wx, wz) {
    const cabin = new THREE.Group();
    const villa = buildCoastalVilla3D({
      width: 5.2,
      height: 2.8,
      depth: 3.8,
      wallHex: 0xd99b5e,
      roofHex: 0x166534,
      shutterHex: 0xfbbf24
    });
    cabin.add(villa);

    // Pórtico de madera con postes y farol cálido
    const porchMat = createStudioMaterial({ roughness: 0.78 });
    const porch = new THREE.Mesh(rbox(5.6, 0.28, 1.4, 0.05, 0x92400e, 1), porchMat);
    porch.position.set(0, 0.14, 2.5);
    cabin.add(porch);

    const lantern = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.8 })
    );
    lantern.position.set(1.2, 2.25, 2.18);
    cabin.add(lantern);

    cabin.position.set(wx, 0, wz);
    this.scene.add(cabin);
  }

  _ensureWorldFromEngine(engine) {
    if (this.staticBuilt) return;
    this.staticBuilt = true;

    const woodMat = createStudioMaterial({ roughness: 0.8 });
    const foliagePalette = [0x15803d, 0x16a34a, 0x22c55e, 0x4d7c0f];

    // 1. Cercas rústicas del corredor de descubrimiento (x: 185..820, y: 352..508)
    if (engine.corridor) {
      const { xMin, xMax, yMin, yMax } = engine.corridor;
      for (const yEdge of [yMin, yMax]) {
        const len = (xMax - xMin) * WORLD_SCALE;
        for (const railH of [0.58, 0.92]) {
          const rail = new THREE.Mesh(rbox(len, 0.12, 0.11, 0.02, 0x78350f, 1), woodMat);
          rail.position.set(((xMin + xMax) * 0.5) * WORLD_SCALE, railH, yEdge * WORLD_SCALE);
          this.scene.add(rail);
        }
        for (let px = xMin; px <= xMax; px += 65) {
          const post = new THREE.Mesh(rcyl(0.10, 0.13, 1.25, 0x6b4423, 8), woodMat);
          post.position.set(px * WORLD_SCALE, 0.62, yEdge * WORLD_SCALE);
          this.scene.add(post);
        }
      }
    }

    // 2. Puerta Física de Salida articulada (x: 820)
    if (engine.gate) {
      const gx = engine.gate.x * WORLD_SCALE;
      const gz = engine.gate.y * WORLD_SCALE;
      const pTop = engine.gate.passageYMin * WORLD_SCALE;
      const pBot = engine.gate.passageYMax * WORLD_SCALE;

      const archTop = new THREE.Mesh(rbox(0.48, 0.42, (pBot - pTop) + 1.0, 0.06, 0x78350f, 1), woodMat);
      archTop.position.set(gx, 3.3, gz);
      this.scene.add(archTop);

      for (const pz of [pTop, pBot]) {
        const pillar = new THREE.Mesh(rcyl(0.22, 0.28, 3.3, 0x6b4423, 10), woodMat);
        pillar.position.set(gx, 1.65, pz);
        this.scene.add(pillar);
      }

      const leafW = (pBot - pTop) * 0.48;
      const topLeafPivot = new THREE.Group();
      topLeafPivot.position.set(gx, 1.05, pTop);
      const tLeaf = new THREE.Mesh(rbox(0.18, 1.65, leafW, 0.04, 0xd97706, 1), woodMat);
      tLeaf.position.z = leafW * 0.5;
      topLeafPivot.add(tLeaf);
      this.scene.add(topLeafPivot);

      const botLeafPivot = new THREE.Group();
      botLeafPivot.position.set(gx, 1.05, pBot);
      const bLeaf = new THREE.Mesh(rbox(0.18, 1.65, leafW, 0.04, 0xd97706, 1), woodMat);
      bLeaf.position.z = -leafW * 0.5;
      botLeafPivot.add(bLeaf);
      this.scene.add(botLeafPivot);

      const gateLamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.30, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.6 })
      );
      gateLamp.position.set(gx, 3.65, gz);
      this.scene.add(gateLamp);

      this.gateLeaves = { topLeafPivot, botLeafPivot, gateLamp };
    }

    // 3. 5 Letreros Educativos 3D en atril dentro del corredor
    for (const s of (engine.fieldSigns || [])) {
      const signGroup = new THREE.Group();
      const postParts = mergeParts([
        transformGeo(rcyl(0.10, 0.14, 1.7, 0x6b4423, 8), { pos: [0, 0.85, 0] }),
        transformGeo(rbox(0.24, 1.15, 1.56, 0.04, 0x78350f, 1), { rot: [0, Math.PI * 0.35, 0], pos: [0, 1.85, 0] }),
        transformGeo(rbox(0.28, 0.94, 1.34, 0.03, 0xfef3c7, 1), { rot: [0, Math.PI * 0.35, 0], pos: [0, 1.85, 0] })
      ]);
      signGroup.add(new THREE.Mesh(postParts, woodMat));

      const statusOrb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.24, 0),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 1.5 })
      );
      statusOrb.position.y = 2.82;
      signGroup.add(statusOrb);

      const animalModel = this._buildAnimalById(s.animalId);
      if (animalModel) {
        const signScale = this._scaleForAnimal(s.animalId, false);
        animalModel.scale.setScalar(signScale);
        animalModel.position.set(0.75, 0.05, 0.45);
        signGroup.add(animalModel);
      }

      signGroup.position.set(s.x * WORLD_SCALE, 0, s.y * WORLD_SCALE);
      this.scene.add(signGroup);
      this.signMeshes.set(s.id, { group: signGroup, statusOrb, animalModel, animalId: s.animalId });
    }

    // 4. Charcos reflectantes
    for (const p of (engine.puddles || [])) {
      const puddle = new THREE.Mesh(
        new THREE.CircleGeometry(p.rx * WORLD_SCALE * 0.9, 20),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.08, metalness: 0.55, transparent: true, opacity: 0.80 })
      );
      puddle.rotation.x = -Math.PI / 2;
      puddle.scale.set(1, p.ry / Math.max(1, p.rx), 1);
      puddle.position.set(p.x * WORLD_SCALE, 0.025, p.y * WORLD_SCALE);
      this.scene.add(puddle);
    }

    // 5. Árboles Botánicos Esculpidos (Palmeras cocoteras, Bambú con follaje y Ceibos con raíces y copas)
    const floraMat = createStudioMaterial({ roughness: 0.68, rimStrength: 0.24, sssColor: 0xbef264, sssStrength: 0.12 });
    const worldTrees = engine.worldTrees || [];
    for (let i = 0; i < worldTrees.length; i++) {
      const tr = worldTrees[i];
      const sc = tr.scale || 1.0;
      let tree;
      if (tr.type === 'palm') {
        tree = buildCoconutPalm3D(6.6 * sc, i);
      } else if (tr.type === 'bamboo') {
        tree = new THREE.Group();
        const bParts = [];
        for (let b = 0; b < 4; b++) {
          const bx = (b - 1.5) * 0.28 * sc;
          const bz = (b % 2 === 0 ? -0.18 : 0.22) * sc;
          const bH = (6.0 + (b % 2) * 0.9) * sc;
          const lean = (b - 1.5) * 0.16 * sc;
          bParts.push(
            taperedTube([[bx, 0, bz], [bx + lean * 0.4, bH * 0.52, bz], [bx + lean, bH, bz]], 0.11 * sc, 0.055 * sc, 0x65a30d, 6, 7),
            transformGeo(buildScallopedFoliagePadGeometry(0.95 * sc, 0.48 * sc, 0.90 * sc, 0x16a34a, 7, b), { pos: [bx + lean, bH * 0.92, bz] }),
            transformGeo(buildScallopedFoliagePadGeometry(0.72 * sc, 0.38 * sc, 0.72 * sc, 0x22c55e, 6, b + 0.8), { pos: [bx + lean * 0.85, bH * 1.04, bz] })
          );
        }
        tree.add(new THREE.Mesh(mergeParts(bParts), floraMat));
      } else {
        tree = buildOrganicTree3D(7.6 * sc, foliagePalette[i % foliagePalette.length], i);
      }
      if (tr.y > 465) {
        // Desplazamos árboles altos al borde norte para mantener despejada la vista de cámara al corredor
        const treeZ = Math.max(1.1, (tr.y - 360) * WORLD_SCALE);
        tree.position.set(tr.x * WORLD_SCALE, 0, treeZ);
        this.scene.add(tree);

        const fgShrub = new THREE.Mesh(
          buildScallopedFoliagePadGeometry(0.75 * sc, 0.42 * sc, 0.75 * sc, 0x16a34a, 8, i),
          floraMat
        );
        fgShrub.position.set(tr.x * WORLD_SCALE, 0.18, (tr.y + 35) * WORLD_SCALE);
        this.scene.add(fgShrub);
      } else {
        tree.position.set(tr.x * WORLD_SCALE, 0, tr.y * WORLD_SCALE);
        this.scene.add(tree);
      }
    }

    // 6. Rocas volcánicas y helechos/flores esculpidas (sin conos genéricos)
    const scenicFlora = engine.scenicFlora || [];
    for (let i = 0; i < scenicFlora.length; i++) {
      const fl = scenicFlora[i];
      const sc = fl.scale || 1.0;
      if (fl.type === 'rock') {
        const rock = buildRockCluster3D(0.9 * sc, 0x475569, i);
        rock.position.set(fl.x * WORLD_SCALE, 0, fl.y * WORLD_SCALE);
        this.scene.add(rock);
      } else {
        const blossomHex = fl.type === 'orchid' ? 0xe879f9 : (fl.type === 'heliconia' ? 0xf43f5e : (fl.type === 'bromeliad' ? 0xf59e0b : 0x34d399));
        const bushGeo = mergeParts([
          transformGeo(buildScallopedFoliagePadGeometry(0.68 * sc, 0.34 * sc, 0.68 * sc, 0x15803d, 8, i), { pos: [0, 0.22 * sc, 0] }),
          transformGeo(buildScallopedFoliagePadGeometry(0.30 * sc, 0.28 * sc, 0.30 * sc, blossomHex, 6, i + 0.5), { pos: [0, 0.48 * sc, 0] })
        ]);
        const bush = new THREE.Mesh(bushGeo, floraMat);
        bush.position.set(fl.x * WORLD_SCALE, 0, fl.y * WORLD_SCALE);
        this.scene.add(bush);
      }
    }
  }

  _scaleForAnimal(id, isEncounter = true) {
    const base = {
      jaguar: 1.24,
      monkey: 0.92,
      macaw: 0.78,
      toucan: 0.74,
      frog: 0.60
    }[id] || 0.85;
    return isEncounter ? base : base * 0.82;
  }

  _buildAnimalById(id) {
    if (id === 'toucan') return buildToucan3D();
    if (id === 'monkey') return buildHowlerMonkey3D();
    if (id === 'macaw') return buildMacaw3D();
    if (id === 'frog') return buildPoisonFrog3D();
    if (id === 'jaguar') return buildJaguar3D();
    return buildToucan3D();
  }

  _syncEncounters(engine, t) {
    const activeIds = new Set();
    const encounters = engine.activeEncounters || [];

    for (const enc of encounters) {
      const key = enc.id || `${enc.x}_${enc.y}`;
      activeIds.add(key);

      let group = this.encounterGroups.get(key);
      if (!group) {
        group = new THREE.Group();
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(1.65, 1.98, 28),
          new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.04;
        group.add(ring);

        const animalNodes = [];
        const speciesList = enc.animals || [];
        speciesList.forEach((spId, idx) => {
          const ang = (idx / Math.max(1, speciesList.length)) * Math.PI * 2 - Math.PI * 0.5;
          const m = this._buildAnimalById(spId);
          const baseScale = this._scaleForAnimal(spId, true);
          m.scale.setScalar(baseScale);
          m.position.set(Math.cos(ang) * 1.15, 0.1, Math.sin(ang) * 0.95);
          m.userData.speciesId = spId;
          m.userData.baseScale = baseScale;
          group.add(m);
          animalNodes.push(m);
        });

        group.userData.ring = ring;
        group.userData.animalNodes = animalNodes;
        this.scene.add(group);
        this.encounterGroups.set(key, group);
      }

      group.visible = !enc.completed;
      group.position.set(enc.x * WORLD_SCALE, 0, enc.y * WORLD_SCALE);

      const isThisEncounterListening = engine.activeListeningEncounterId === enc.id;
      for (const node of (group.userData.animalNodes || [])) {
        const isSinging = (isThisEncounterListening || !engine.activeListeningEncounterId) &&
          engine.activeListeningAnimalId === node.userData.speciesId;
        const baseScale = node.userData.baseScale || 1.0;
        if (isSinging) {
          node.position.y = 0.28 + Math.abs(Math.sin(t * 9)) * 0.35;
          node.scale.setScalar(baseScale * 1.18);
        } else {
          node.position.y = 0.08 + Math.sin(t * 2.2) * 0.03;
          node.scale.setScalar(baseScale);
        }
        animateCreature3D(node, node.userData.speciesId, t, {
          isSinging,
          isMoving: !isSinging,
          isFlying: isSinging && (node.userData.speciesId === 'toucan' || node.userData.speciesId === 'macaw'),
          phaseOffset: node.position.x * 0.8
        });
      }
    }

    for (const [k, g] of this.encounterGroups.entries()) {
      if (!activeIds.has(k)) g.visible = false;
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

    this._ensureWorldFromEngine(engine);

    const t = engine.elapsedTime || 0;
    updateAllAnimalShaders(t);

    // Animar luciérnagas y guacamayos sobrevolando el dosel selvático
    for (const fm of this.fireflies) {
      fm.position.y = fm.userData.baseY + Math.sin(t * 2.1 + fm.userData.phase) * 0.35;
    }
    for (const cb of this.canopyBirds) {
      const a = t * 0.42 + cb.userData.phase;
      cb.position.set(
        cb.userData.orbitX + Math.cos(a) * 9.5,
        5.4 + Math.sin(t * 1.4 + cb.userData.phase) * 0.45,
        cb.userData.orbitZ + Math.sin(a) * 5.2
      );
      cb.rotation.y = -a;
      cb.rotation.z = 0.22;
      animateCreature3D(cb, cb.userData.species, t, { isFlying: true, phaseOffset: cb.userData.phase });
    }

    // 1. Cámara siguiendo suavemente al explorador
    const camX = (engine.camera?.x ?? 240) * WORLD_SCALE;
    const camZ = (engine.camera?.y ?? 430) * WORLD_SCALE;
    const zoom = engine.camera?.zoom || 1.0;
    this.camera.position.set(camX, 11.2 / zoom, camZ + 14.5 / zoom);
    this.camera.lookAt(camX, 0.85, camZ - 0.8);

    // 2. Avatar 3D esculpido del Niño Explorador
    const p = engine.player;
    if (p && this.playerMesh) {
      this.playerMesh.position.set(p.x * WORLD_SCALE, (p.jumpOffset || 0) * 0.03, p.y * WORLD_SCALE);
      const targetYaw = p.facing >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      this.playerMesh.rotation.y = targetYaw;
      this.playerMesh.scale.set(
        1.38 * (p.springScaleX || 1),
        1.38 * (p.springScaleY || 1),
        1.38 * (p.springScaleX || 1)
      );

      const parts = this.playerMesh.userData.parts;
      if (parts) {
        const swing = p.isMoving ? Math.sin(p.walkPhase || t * 10) * 0.58 : 0;
        parts.legLeft.rotation.x = swing;
        parts.legRight.rotation.x = -swing;
        parts.armLeft.rotation.x = -swing * 0.82;
        parts.armRight.rotation.x = swing * 0.82;
        parts.headPivot.rotation.y = p.isMoving ? Math.sin(t * 2.4) * 0.12 : Math.sin(t * 1.4) * 0.18;
      }

      if (p.targetPoint) {
        this.tapRing.visible = true;
        this.tapRing.position.set(p.targetPoint.x * WORLD_SCALE, 0.05, p.targetPoint.y * WORLD_SCALE);
        this.tapRing.scale.setScalar(0.85 + Math.sin(t * 7) * 0.2);
      } else {
        this.tapRing.visible = false;
      }
    }

    // 3. Puerta 3D
    if (this.gateLeaves && engine.gate) {
      const openAngle = (engine.gate.openProgress || 0) * (Math.PI * 0.48);
      this.gateLeaves.topLeafPivot.rotation.y = -openAngle;
      this.gateLeaves.botLeafPivot.rotation.y = openAngle;
      this.gateLeaves.gateLamp.material.color.setHex(engine.gate.isOpen ? 0x10b981 : 0xef4444);
      this.gateLeaves.gateLamp.material.emissive.setHex(engine.gate.isOpen ? 0x10b981 : 0xef4444);
    }

    // 4. Letreros 3D y fauna acompañante animada
    for (const s of (engine.fieldSigns || [])) {
      const entry = this.signMeshes.get(s.id);
      if (!entry) continue;
      if (s.completed) {
        entry.statusOrb.material.color.setHex(0x10b981);
        entry.statusOrb.material.emissive.setHex(0x059669);
      } else if (s.isPlayerNear) {
        entry.statusOrb.material.color.setHex(0x38bdf8);
        entry.statusOrb.material.emissive.setHex(0x0284c7);
      } else {
        entry.statusOrb.material.color.setHex(0xfacc15);
        entry.statusOrb.material.emissive.setHex(0xf59e0b);
      }
      entry.statusOrb.position.y = 2.82 + Math.sin(t * 3.5 + s.x) * 0.12;
      entry.statusOrb.rotation.y = t * 1.8;
      if (entry.animalModel) {
        animateCreature3D(entry.animalModel, entry.animalId || s.animalId, t, {
          isSinging: Boolean(s.isPlayerNear && !s.completed),
          isMoving: false,
          phaseOffset: s.x * 0.12
        });
      }
    }

    // 5. Encuentros 3D y ondas sonoras
    this._syncEncounters(engine, t);

    let ringIdx = 0;
    if (engine.activeListeningAnimalId) {
      for (const g of this.encounterGroups.values()) {
        if (!g.visible) continue;
        for (const node of (g.userData.animalNodes || [])) {
          if (node.userData.speciesId === engine.activeListeningAnimalId && ringIdx < this.soundRingPool.length) {
            const rMesh = this.soundRingPool[ringIdx++];
            const phase = (t * 2.4) % 1;
            rMesh.visible = true;
            rMesh.position.set(g.position.x + node.position.x, 0.12, g.position.z + node.position.z);
            rMesh.scale.setScalar(0.5 + phase * 1.8);
            rMesh.material.opacity = 0.85 * (1 - phase);
          }
        }
      }
    }
    while (ringIdx < this.soundRingPool.length) {
      this.soundRingPool[ringIdx++].visible = false;
    }

    this.renderer.render(this.scene, this.camera);
    return true;
  }

  dispose() {
    if (this.gl) this.gl.dispose();
  }
}
