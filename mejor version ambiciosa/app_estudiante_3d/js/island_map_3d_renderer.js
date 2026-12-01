/**
 * Neuroaventura 3D: IslandMap3DRenderer (Studio AA Diorama)
 * Escenarios 3D interactivos de alta fidelidad para:
 *  - Portada (#screen-splash): Diorama vivo de la Isla de la Plata con acantilados volcánicos esculpidos,
 *    arrecife turquesa, árboles botánicos, faro costero, 4 hitos de estación, ballenas jorobadas y piqueros en vuelo.
 *  - Narrativa (#screen-narrative): Capitán Pelícano 3D articulado sobre noray portuario con cabo enrollado y muelle.
 *  - Mapa Cartográfico (#screen-map): Vista aérea 3D de la isla con sus 4 biomas y balizas orbitales.
 */

import * as THREE from './vendor/three.module.js';
import {
  createSkyDome,
  setupEquatorialLighting,
  createOceanNormalTexture,
  createWoodDeckTexture,
  createSandTerrainTexture,
  createStudioMaterial,
  loftOrganicHull,
  transformGeo,
  mergeParts,
  rbox,
  rcyl,
  tube,
  buildOrganicTree3D,
  buildCoconutPalm3D,
  buildRockCluster3D,
  buildCoastalVilla3D,
  buildCaptainPelican3D,
  attachCaptainPelicanGLBUpgrade,
  buildHumpbackWhale3D,
  buildBlueFootedBooby3D,
  buildEcoRescueKart3D,
  updateAllAnimalShaders,
  animateCreature3D,
  ensureSceneEnvironment,
  preloadLocal3DModels,
  instantiateMorphBirdGLB
} from './three_sculptor.js';

function tryCreateCanvasRenderer(canvas, opts = {}) {
  if (!canvas || typeof document === 'undefined') return null;
  try {
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: Boolean(opts.alpha),
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    return renderer;
  } catch (_) {
    return null;
  }
}

class IslandBackdrop3D {
  constructor() {
    this.activeScreen = 'screen-splash';
    this.available = false;
    this.pelicanGreetTimer = 0;

    this.splashCtx = null;
    this.narrativeCtx = null;
    this.mapCtx = null;
    this.rafId = null;
    this.startMs = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  }

  init() {
    if (typeof document === 'undefined') return false;
    // Solo inicializar de entrada la portada para un arranque rápido; narrativa y mapa se crean bajo demanda
    const activeId = document.querySelector('.app-screen.active')?.id || 'screen-splash';
    if (activeId === 'screen-map') {
      this._initSplashOrMapCanvas('screen-map', 'map-3d-canvas', true);
    } else if (activeId === 'screen-narrative') {
      this._initNarrativePelicanCanvas();
    } else {
      this._initSplashOrMapCanvas('screen-splash', 'splash-3d-canvas', false);
    }

    this.available = Boolean(this.splashCtx || this.narrativeCtx || this.mapCtx);
    if (this.available) {
      const active = document.querySelector('.app-screen.active');
      this.syncScreen(active ? active.id : 'screen-splash');
    }
    return this.available;
  }

  _buildIslandScene(isMapMode = false) {
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0xc7e9fb, 0.0052);
    scene.add(createSkyDome(0x0284c7, 0x38bdf8, 0xe0f2fe, 0x7dd3fc));
    setupEquatorialLighting(scene, {
      sunPos: [28, 42, 24],
      sunColor: 0xfff3d4,
      sunIntensity: 2.35,
      hemiSky: 0xe0f2fe,
      hemiGround: 0x0f766e,
      hemiIntensity: 1.18
    });

    const normTex = createOceanNormalTexture();
    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 200),
      new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        roughness: 0.16,
        metalness: 0.25,
        normalMap: normTex || null,
        normalScale: new THREE.Vector2(0.55, 0.55)
      })
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.y = -0.35;
    scene.add(ocean);

    const islandGroup = new THREE.Group();
    const studioMat = createStudioMaterial({ roughness: 0.72, rimStrength: 0.2, sssColor: 0xd9f99d, sssStrength: 0.08 });

    // Anillo de arrecife turquesa poco profundo alrededor de la isla
    const reefShelf = new THREE.Mesh(
      new THREE.RingGeometry(8.5, 13.8, 36),
      new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.36,
        roughness: 0.2,
        side: THREE.DoubleSide
      })
    );
    reefShelf.rotation.x = -Math.PI / 2;
    reefShelf.scale.set(1.38, 0.96, 1);
    reefShelf.position.y = -0.26;
    islandGroup.add(reefShelf);

    // Base de playa arenosa orgánica festoneada (bahías naturales) + plataforma verde
    const sandTex = createSandTerrainTexture();
    const islandGeo = mergeParts([
      transformGeo(
        loftOrganicHull(
          [
            { t: -0.34, rx: 12.2, rPlus: 8.6, rMinus: 8.8, scallopLobes: 6, scallopAmp: 0.07 },
            { t: 0.06, rx: 11.4, rPlus: 8.0, rMinus: 8.2, scallopLobes: 6, scallopAmp: 0.06 },
            { t: 0.36, rx: 9.8, rPlus: 6.9, rMinus: 7.0, scallopLobes: 6, scallopAmp: 0.05 }
          ],
          28,
          (p, _n, u, _t, out) => {
            out.setHex(u > 0.72 && Math.hypot(p.x * 0.75, p.z) < 6.4 ? 0x65a30d : 0xfde68a);
          },
          { axis: 'y', subdivideAxial: 1 }
        ),
        { pos: [0, 0, 0] }
      ),
      // Macizo montañoso oeste esculpido
      transformGeo(
        loftOrganicHull(
          [
            { t: 0.2, rx: 5.4, rPlus: 4.5, rMinus: 4.5, scallopLobes: 7, scallopAmp: 0.10 },
            { t: 1.5, rx: 4.1, rPlus: 3.4, rMinus: 3.5, scallopLobes: 6, scallopAmp: 0.12 },
            { t: 3.1, rx: 2.3, rPlus: 1.9, rMinus: 2.0, scallopLobes: 5, scallopAmp: 0.08 },
            { t: 4.2, rx: 0.65, rPlus: 0.55, rMinus: 0.55 }
          ],
          22,
          (p, _n, u, _t, out) => {
            out.setHex(u > 0.75 ? 0x22c55e : (u > 0.35 ? 0x16a34a : 0x475569));
          },
          { axis: 'y', subdivideAxial: 1 }
        ),
        { pos: [-2.2, 0.1, -0.4] }
      ),
      // Colina este esculpida
      transformGeo(
        loftOrganicHull(
          [
            { t: 0.2, rx: 4.0, rPlus: 3.4, rMinus: 3.4, scallopLobes: 6, scallopAmp: 0.09 },
            { t: 1.4, rx: 2.9, rPlus: 2.4, rMinus: 2.4, scallopLobes: 5, scallopAmp: 0.1 },
            { t: 2.7, rx: 1.2, rPlus: 1.0, rMinus: 1.0 },
            { t: 3.2, rx: 0.25, rPlus: 0.25, rMinus: 0.25 }
          ],
          18,
          (_p, _n, u, _t, out) => {
            out.setHex(u > 0.3 ? 0x15803d : 0x334155);
          },
          { axis: 'y', subdivideAxial: 1 }
        ),
        { pos: [3.2, 0.1, 0.5] }
      )
    ]);
    islandGroup.add(new THREE.Mesh(islandGeo, studioMat));
    if (sandTex) {
      // Aro húmedo de orilla
      const wetShore = new THREE.Mesh(
        new THREE.RingGeometry(8.2, 9.0, 32),
        new THREE.MeshStandardMaterial({ map: sandTex, color: 0xfde68a, roughness: 0.85, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
      );
      wetShore.rotation.x = -Math.PI / 2;
      wetShore.scale.set(1.36, 0.94, 1);
      wetShore.position.y = -0.18;
      islandGroup.add(wetShore);
    }

    // Arboleda botánica y palmeras de la isla
    const treePlacements = [
      { x: 1.6, y: 1.4, z: -0.9, sc: 0.38, palm: false },
      { x: 2.8, y: 1.9, z: 0.9, sc: 0.34, palm: false },
      { x: 4.1, y: 1.1, z: -1.4, sc: 0.36, palm: false },
      { x: 5.4, y: 0.4, z: 1.8, sc: 0.32, palm: true },
      { x: 6.4, y: 0.3, z: 3.0, sc: 0.30, palm: true },
      { x: -1.2, y: 2.5, z: -1.8, sc: 0.36, palm: false },
      { x: -3.2, y: 2.4, z: 1.4, sc: 0.38, palm: false },
      { x: -5.4, y: 1.2, z: -0.8, sc: 0.34, palm: false },
      { x: -6.8, y: 0.35, z: 1.6, sc: 0.30, palm: true },
      { x: 0.6, y: 0.45, z: 4.4, sc: 0.32, palm: true },
      { x: -2.0, y: 0.45, z: 4.6, sc: 0.28, palm: true },
      { x: 2.2, y: 0.45, z: -4.2, sc: 0.30, palm: true }
    ];
    treePlacements.forEach((tp, idx) => {
      const m = tp.palm
        ? buildCoconutPalm3D(5.2, idx)
        : buildOrganicTree3D(5.8, idx % 2 === 0 ? 0x16a34a : 0x22c55e, idx);
      m.scale.setScalar(tp.sc);
      m.position.set(tp.x, tp.y, tp.z);
      islandGroup.add(m);
    });

    // Peñascos volcánicos en los cabos costeros
    for (const [rx, rz, sc] of [[8.8, -1.6, 0.9], [-8.6, -2.2, 1.0], [7.2, 4.2, 0.75], [-7.4, 4.0, 0.8]]) {
      const rock = buildRockCluster3D(sc, 0x334155, Math.abs(rx * 3));
      rock.position.set(rx, -0.2, rz);
      islandGroup.add(rock);
    }

    // HITO ESTACIÓN 1 (NE): Faro Costero a rayas rojas/blancas + muelle de avistamiento
    const lighthouse = new THREE.Group();
    const lhMat = createStudioMaterial({ roughness: 0.5 });
    lighthouse.add(
      new THREE.Mesh(
        mergeParts([
          transformGeo(rcyl(0.48, 0.56, 0.5, 0x475569, 12), { pos: [0, 0.25, 0] }),
          transformGeo(rcyl(0.32, 0.44, 0.9, 0xf8fafc, 12), { pos: [0, 0.95, 0] }),
          transformGeo(rcyl(0.28, 0.32, 0.55, 0xef4444, 12), { pos: [0, 1.65, 0] }),
          transformGeo(rcyl(0.36, 0.36, 0.12, 0x1e293b, 12), { pos: [0, 1.98, 0] }),
          transformGeo(rcyl(0.24, 0.24, 0.32, 0xfef08a, 10), { pos: [0, 2.18, 0] }),
          transformGeo(rcyl(0.02, 0.30, 0.26, 0xef4444, 12), { pos: [0, 2.46, 0] })
        ]),
        lhMat
      )
    );
    lighthouse.position.set(6.5, 0.35, -2.6);
    islandGroup.add(lighthouse);

    // HITO ESTACIÓN 2 (SE): Cabaña de Guardaparques en el Bosque
    const rangerHut = buildCoastalVilla3D({ width: 2.2, height: 1.3, depth: 1.8, wallHex: 0xfde68a, roofHex: 0x059669, shutterHex: 0xb45309 });
    rangerHut.scale.setScalar(0.68);
    rangerHut.position.set(4.8, 0.38, 2.8);
    rangerHut.rotation.y = -0.5;
    islandGroup.add(rangerHut);

    // HITO ESTACIÓN 3 (NO): Tramo de Ruta + Mini Eco-Kart 3D en el cañón
    const miniRoad = new THREE.Mesh(
      rbox(3.4, 0.12, 1.0, 0.03, 0x334155, 1),
      studioMat
    );
    miniRoad.position.set(-4.6, 1.25, -2.2);
    miniRoad.rotation.y = 0.42;
    islandGroup.add(miniRoad);
    const miniKart = buildEcoRescueKart3D();
    miniKart.scale.setScalar(0.42);
    miniKart.position.set(-4.6, 1.32, -2.2);
    miniKart.rotation.y = 0.42 + Math.PI * 0.5;
    islandGroup.add(miniKart);

    // HITO ESTACIÓN 4 (SO): Domo Oceanario de Cristal en la laguna turquesa
    const aquaDome = new THREE.Group();
    const domeBase = new THREE.Mesh(rcyl(1.1, 1.25, 0.36, 0x0284c7, 16), studioMat);
    domeBase.position.y = 0.18;
    const domeGlass = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.55, roughness: 0.08, clearcoat: 1 })
    );
    domeGlass.position.y = 0.34;
    aquaDome.add(domeBase, domeGlass);
    aquaDome.position.set(-6.0, 0.25, 2.8);
    islandGroup.add(aquaDome);

    // 4 faros/balizas cristalinas orbitales sobre los 4 biomas
    const beacons = [];
    const beaconCoords = [
      { x: 6.5, y: 3.1, z: -2.6, col: 0x38bdf8 },
      { x: 4.8, y: 2.2, z: 2.8, col: 0x10b981 },
      { x: -4.6, y: 2.4, z: -2.2, col: 0xf43f5e },
      { x: -6.0, y: 2.0, z: 2.8, col: 0x06b6d4 }
    ];
    for (const bc of beaconCoords) {
      const holder = new THREE.Group();
      const bMat = new THREE.MeshStandardMaterial({ color: bc.col, emissive: bc.col, emissiveIntensity: 1.7, roughness: 0.2 });
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), bMat);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.46, 0.04, 8, 20),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 })
      );
      ring.rotation.x = Math.PI * 0.42;
      holder.add(crystal, ring);
      holder.position.set(bc.x, bc.y, bc.z);
      islandGroup.add(holder);
      beacons.push(holder);
    }

    // Pareja de Ballenas Jorobadas 3D en aguas profundas a escala costera real respecto a la isla
    const whale = buildHumpbackWhale3D();
    whale.scale.setScalar(0.46);
    scene.add(whale);

    const calf = buildHumpbackWhale3D();
    calf.scale.setScalar(0.28);
    scene.add(calf);

    // Bandada de Piqueros Patas Azules 3D sobrevolando a escala natural
    const skyBirds = Array.from({ length: 4 }, (_, i) => {
      const b = buildBlueFootedBooby3D();
      b.scale.setScalar(0.30);
      b.userData.orbitR = 9.2 + i * 2.1;
      b.userData.phase = i * 1.55;
      scene.add(b);
      return b;
    });

    scene.add(islandGroup);

    const camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.2, 400);
    if (isMapMode) {
      camera.position.set(0, 14.5, 22.8);
      camera.lookAt(0, 0.6, 0);
    } else {
      camera.position.set(0, 7.8, 19.6);
      camera.lookAt(0, 1.15, 0);
    }

    return { scene, camera, islandGroup, whale, calf, skyBirds, beacons, normTex };
  }

  _initSplashOrMapCanvas(screenId, canvasId, isMapMode) {
    const screenEl = document.getElementById(screenId);
    if (!screenEl) return;

    let canvas = document.getElementById(canvasId);
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = canvasId;
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:0;';

      if (isMapMode) {
        const backdrop = document.getElementById('mapScenicBackdrop');
        if (backdrop) {
          backdrop.style.position = 'absolute';
          backdrop.appendChild(canvas);
        } else {
          screenEl.insertBefore(canvas, screenEl.firstChild);
        }
      } else {
        screenEl.insertBefore(canvas, screenEl.firstChild);
      }
    }

    const renderer = tryCreateCanvasRenderer(canvas, { alpha: false });
    if (!renderer) return;

    const world = this._buildIslandScene(isMapMode);
    ensureSceneEnvironment(world.scene, renderer, 0.72);
    // Diferir la decodificación de modelos GLB secundarios para no congelar portada/Empezar
    setTimeout(() => {
      if (isMapMode && !this.mapCtx) return;
      if (!isMapMode && !this.splashCtx) return;
      preloadLocal3DModels().then(() => {
        if (!world.skyBirds) return;
        for (const [idx, glbKey] of [['0', 'flamingo'], ['1', 'stork']]) {
          const inst = instantiateMorphBirdGLB(glbKey, 0.0085);
          if (inst) {
            inst.userData.orbitR = 11.5 + Number(idx) * 2.5;
            inst.userData.phase = 0.8 + Number(idx) * 2.7;
            inst.userData.glbSpecies = glbKey;
            world.scene.add(inst);
            world.skyBirds.push(inst);
          }
        }
      }).catch(() => {});
    }, 750);

    const ctx = { canvas, renderer, ...world };
    if (isMapMode) {
      this.mapCtx = ctx;
      const svgMap = document.getElementById('islandMapImg');
      if (svgMap) svgMap.style.opacity = '0.24';
    } else {
      this.splashCtx = ctx;
      Array.from(screenEl.children).forEach((ch) => {
        if (ch !== canvas && ch.style) {
          if (!ch.style.position) ch.style.position = 'relative';
          if (!ch.style.zIndex) ch.style.zIndex = '2';
        }
      });
    }
  }

  _initNarrativePelicanCanvas() {
    const stage = document.getElementById('captainPelicanStage');
    if (!stage) return;

    let canvas = document.getElementById('pelican-3d-canvas');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'pelican-3d-canvas';
      canvas.style.cssText = 'width:100%;height:100%;display:block;pointer-events:none;';
      stage.appendChild(canvas);
    }

    const renderer = tryCreateCanvasRenderer(canvas, { alpha: true });
    if (!renderer) return;

    const scene = new THREE.Scene();
    setupEquatorialLighting(scene, {
      renderer,
      sunPos: [10, 18, 16],
      sunColor: 0xfff5d6,
      sunIntensity: 2.45,
      hemiSky: 0xe0f2fe,
      hemiGround: 0x92400e,
      hemiIntensity: 1.25
    });

    // Noray / Bolardo portuario detallado de madera + soga marinera en espiral + tabla del muelle
    const woodTex = createWoodDeckTexture();
    const postMat = new THREE.MeshStandardMaterial({ map: woodTex || null, color: 0xb47b44, roughness: 0.78 });
    const dockGroup = new THREE.Group();
    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 1.5, 16), postMat);
    bollard.position.y = -0.75;
    dockGroup.add(bollard);

    const bollardCap = new THREE.Mesh(
      rbox(1.06, 0.14, 1.06, 0.04, 0x78350f, 1),
      createStudioMaterial({ roughness: 0.7 })
    );
    bollardCap.position.y = 0.02;
    dockGroup.add(bollardCap);

    // Soga náutica enrollada alrededor del bolardo
    const ropePts = [];
    for (let i = 0; i <= 26; i++) {
      const a = i * 0.72;
      ropePts.push([Math.cos(a) * 0.53, -0.45 + (i / 26) * 0.36, Math.sin(a) * 0.53]);
    }
    const ropeMesh = new THREE.Mesh(
      tube(ropePts, 0.055, 0xe7d2ad, 28, 7, false),
      createStudioMaterial({ roughness: 0.85 })
    );
    dockGroup.add(ropeMesh);
    scene.add(dockGroup);

    const pelican = buildCaptainPelican3D();
    pelican.scale.setScalar(1.34);
    pelican.position.y = 0.08;
    pelican.rotation.y = -0.62;
    scene.add(pelican);
    attachCaptainPelicanGLBUpgrade(pelican).catch(() => {});

    const camera = new THREE.PerspectiveCamera(38, 1, 0.2, 50);
    camera.position.set(0.36, 1.58, 5.25);
    camera.lookAt(0, 1.15, 0);

    const fallbackImg = stage.querySelector('img');
    if (fallbackImg) fallbackImg.style.display = 'none';

    stage.addEventListener('click', () => this.triggerPelicanWave());
    document.getElementById('btnSpeakPelican')?.addEventListener('click', () => this.triggerPelicanWave());

    this.narrativeCtx = { canvas, renderer, scene, camera, pelican };
  }

  triggerPelicanWave() {
    this.pelicanGreetTimer = 2.8;
  }

  syncScreen(screenId) {
    this.activeScreen = screenId || 'screen-splash';
    if (this.activeScreen === 'screen-splash' && !this.splashCtx) {
      this._initSplashOrMapCanvas('screen-splash', 'splash-3d-canvas', false);
    } else if (this.activeScreen === 'screen-narrative' && !this.narrativeCtx) {
      this._initNarrativePelicanCanvas();
    } else if (this.activeScreen === 'screen-map' && !this.mapCtx) {
      this._initSplashOrMapCanvas('screen-map', 'map-3d-canvas', true);
    }
    const needsLoop = (
      (this.activeScreen === 'screen-splash' && this.splashCtx) ||
      (this.activeScreen === 'screen-narrative' && this.narrativeCtx) ||
      (this.activeScreen === 'screen-map' && this.mapCtx)
    );

    if (needsLoop && !this.rafId) {
      this._renderLoop();
    } else if (!needsLoop && this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _resizeRendererToCanvas(ctx) {
    const rect = ctx.canvas.getBoundingClientRect();
    const w = Math.max(200, Math.round(rect.width || ctx.canvas.clientWidth || 640));
    const h = Math.max(150, Math.round(rect.height || ctx.canvas.clientHeight || 360));
    if (ctx.canvas.width !== w || ctx.canvas.height !== h) {
      ctx.camera.aspect = w / h;
      ctx.camera.updateProjectionMatrix();
      ctx.renderer.setSize(w, h, false);
    }
  }

  _renderLoop() {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const t = (now - this.startMs) / 1000;

    if (this.activeScreen === 'screen-splash' && this.splashCtx) {
      this._renderIslandCtx(this.splashCtx, t, false);
    } else if (this.activeScreen === 'screen-map' && this.mapCtx) {
      this._renderIslandCtx(this.mapCtx, t, true);
    } else if (this.activeScreen === 'screen-narrative' && this.narrativeCtx) {
      this._renderNarrativeCtx(this.narrativeCtx, t);
    } else {
      this.rafId = null;
      return;
    }

    this.rafId = requestAnimationFrame(() => this._renderLoop());
  }

  _renderIslandCtx(ctx, t, isMap) {
    this._resizeRendererToCanvas(ctx);
    updateAllAnimalShaders(t);
    if (ctx.normTex) {
      ctx.normTex.offset.x = (t * 0.022) % 1;
      ctx.normTex.offset.y = (t * 0.016) % 1;
    }
    ctx.islandGroup.rotation.y = isMap ? Math.sin(t * 0.16) * 0.10 : t * 0.12;

    // Madre ballena y ballenato emergiendo con arqueo realista sin volar sobre el agua
    const animateWhale = (wMesh, orbitOffset, rX, rZ, jumpFreq, amp) => {
      const a = t * 0.36 + orbitOffset;
      const wavePhase = Math.sin(t * jumpFreq + orbitOffset);
      const yPos = -0.32 + Math.max(0, wavePhase) * amp;
      wMesh.position.set(Math.cos(a) * rX, yPos, Math.sin(a) * rZ);
      wMesh.rotation.y = -a;
      wMesh.rotation.x = -Math.cos(t * jumpFreq + orbitOffset) * 0.28;
      animateCreature3D(wMesh, 'whale', t, {
        phaseOffset: orbitOffset,
        isBreaching: wavePhase > 0.4
      });
    };
    animateWhale(ctx.whale, 0.25, 16.4, 11.8, 1.25, 0.62);
    animateWhale(ctx.calf, 1.45, 17.8, 12.8, 1.25, 0.42);

    // Piqueros patas azules y aves marinas en vuelo circular
    for (const bird of (ctx.skyBirds || [])) {
      const a = t * 0.68 + bird.userData.phase;
      const r = bird.userData.orbitR;
      bird.position.set(Math.cos(a) * r, 4.8 + Math.sin(t * 1.4 + bird.userData.phase) * 0.45, Math.sin(a) * r * 0.75);
      bird.rotation.y = -a;
      bird.rotation.z = 0.22;
      animateCreature3D(bird, bird.userData.glbSpecies || 'booby', t, {
        isFlying: true,
        phaseOffset: bird.userData.phase
      });
    }

    ctx.beacons.forEach((b, idx) => {
      b.rotation.y = t * 1.8 + idx;
      b.children[0].position.y = Math.sin(t * 2.8 + idx) * 0.12;
    });

    ctx.renderer.render(ctx.scene, ctx.camera);
  }

  _renderNarrativeCtx(ctx, t) {
    this._resizeRendererToCanvas(ctx);
    updateAllAnimalShaders(t);
    if (this.pelicanGreetTimer > 0) {
      this.pelicanGreetTimer = Math.max(0, this.pelicanGreetTimer - 0.016);
    }
    const greeting = this.pelicanGreetTimer > 0;
    const p = ctx.pelican;
    animateCreature3D(p, 'pelican', t, { isGreeting: greeting });
    p.position.y = 0.08 + Math.sin(t * 2.0) * 0.035;
    ctx.renderer.render(ctx.scene, ctx.camera);
  }
}

export const islandMap3D = new IslandBackdrop3D();

export function initIslandMap3D() {
  const ok = islandMap3D.init();
  if (typeof window !== 'undefined') {
    window.islandMap3D = islandMap3D;
  }
  return ok;
}
