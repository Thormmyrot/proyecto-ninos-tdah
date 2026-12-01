/**
 * Neuroaventura 3D — Studio Geometry Kernel, Shaders, Procedural PBR & Articulated Rigs
 * Inspirado y potenciado directamente desde las 3 arquitecturas de referencia:
 *  - Sparrow Sim (`Sculptor.ts`, `SparrowMesh.ts`, `NPCManager.ts`, `TownhouseBuilder.ts`):
 *    Mallas orgánicas Hermite C1 (`loftOrganicHull`), lóbulos foliares (`buildScallopedFoliagePadGeometry`),
 *    árboles botánicos con raíces y ramas bifurcadas (`buildOrganicTree3D`), anatomía aviar multicapa,
 *    exploradores articulados y arquitectura costera detallada.
 *  - Desk Racer (`MicroKartBuilder.js`, `ProceduralTextures.js`):
 *    Eco-Kart de rescate con chasis aerodinámico, motor cromado, piloto con visor iridiscente,
 *    escapes con shader de pluma supersónica Mach-diamond y halos de freno ópticos.
 *  - Pelican Campus Quest (`pelican_rig.js`, `v5_aaa_environment.js`):
 *    Shader hook de borde atmosférico y subsuperficie gular (`createStudioMaterial`) y texturas deterministas.
 *
 * 100% autocontenido y offline usando ./vendor/three.module.js y ./vendor/BufferGeometryUtils.js.
 */

import * as THREE from './vendor/three.module.js';
import { mergeGeometries, mergeVertices } from './vendor/BufferGeometryUtils.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import * as SkeletonUtils from './vendor/SkeletonUtils.js';
import { NANO_TEXTURES } from './nano_textures.js';

const _tmpColor = new THREE.Color();
const _baseColor = new THREE.Color();
const _aoTint = new THREE.Color(0x3a4663);
const _topTint = new THREE.Color(0xfff9eb);
const _tmpPos = new THREE.Vector3();
const _tmpNorm = new THREE.Vector3();

// ============================================================================
// TEXTURAS NANO PBR Y CARGADOR LOCAL DE MODELOS .GLB (100% OFFLINE)
// ============================================================================

const _nanoTexCache = new Map();
export function getNanoTexture(threeOrKey, keyOrRx, rxOrRy, maybeRy) {
  let key;
  let repX = 1;
  let repY = 1;
  if (typeof threeOrKey === 'string') {
    key = threeOrKey;
    repX = Number.isFinite(keyOrRx) ? keyOrRx : 1;
    repY = Number.isFinite(rxOrRy) ? rxOrRy : repX;
  } else {
    key = keyOrRx;
    repX = Number.isFinite(rxOrRy) ? rxOrRy : 1;
    repY = Number.isFinite(maybeRy) ? maybeRy : repX;
  }

  const dataUri = NANO_TEXTURES?.[key];
  if (!dataUri || typeof document === 'undefined' || typeof Image === 'undefined') return null;

  const cacheKey = `${key}_${repX}_${repY}`;
  if (_nanoTexCache.has(cacheKey)) return _nanoTexCache.get(cacheKey);

  const img = new Image();
  const tex = new THREE.Texture(img);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  img.onload = () => {
    tex.needsUpdate = true;
  };
  img.src = dataUri;
  if (img.complete) tex.needsUpdate = true;

  _nanoTexCache.set(cacheKey, tex);
  return tex;
}

const _glbCache = new Map();
const _glbPromises = new Map();
let _gltfLoader = null;

function _canLoadRelativeGLB() {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return false;
  const href = String(window.location?.href || '');
  return href.startsWith('http://') || href.startsWith('https://') || href.startsWith('capacitor://');
}

export function loadLocalGLTFModel(relPath) {
  if (_glbCache.has(relPath)) return Promise.resolve(_glbCache.get(relPath));
  if (_glbPromises.has(relPath)) return _glbPromises.get(relPath);
  if (!_canLoadRelativeGLB()) return Promise.resolve(null);

  if (!_gltfLoader) _gltfLoader = new GLTFLoader();
  const p = new Promise((resolve) => {
    try {
      _gltfLoader.load(
        relPath,
        (gltf) => {
          _glbCache.set(relPath, gltf);
          resolve(gltf);
        },
        undefined,
        () => resolve(null)
      );
    } catch (_) {
      resolve(null);
    }
  });
  _glbPromises.set(relPath, p);
  return p;
}

const LOCAL_GLB_PATHS = {
  pelican: 'assets/models/pelican_hero_v3.glb',
  parrot: 'assets/models/Parrot.glb',
  flamingo: 'assets/models/Flamingo.glb',
  stork: 'assets/models/Stork.glb'
};

export function preloadLocal3DModels() {
  if (!_canLoadRelativeGLB()) return Promise.resolve([]);
  return Promise.all(Object.values(LOCAL_GLB_PATHS).map((p) => loadLocalGLTFModel(p)));
}

export function getCachedGLTF(key) {
  return _glbCache.get(LOCAL_GLB_PATHS[key] || key) || null;
}

/**
 * Instancia un modelo animado de ave GLB (Parrot.glb, Flamingo.glb o Stork.glb)
 * normalizado a ~1.9m de envergadura con AnimationMixer listo.
 */
export function instantiateMorphBirdGLB(key = 'parrot', targetScale = 0.022) {
  const gltf = getCachedGLTF(key);
  if (!gltf || !gltf.scene) return null;
  const cloned = SkeletonUtils.clone(gltf.scene);
  cloned.traverse((obj) => {
    if (obj.isMesh && obj.material) {
      obj.material = obj.material.clone();
      obj.material.roughness = 0.55;
      obj.material.metalness = 0.04;
      obj.castShadow = true;
      obj.frustumCulled = false;
    }
  });
  const wrapper = new THREE.Group();
  cloned.scale.setScalar(targetScale);
  wrapper.add(cloned);

  let mixer = null;
  let action = null;
  if (gltf.animations && gltf.animations.length > 0) {
    mixer = new THREE.AnimationMixer(cloned);
    action = mixer.clipAction(gltf.animations[0]);
    action.play();
  }
  wrapper.userData.glbMixer = mixer;
  wrapper.userData.glbAction = action;
  wrapper.userData.lastMixerTime = null;
  return wrapper;
}

// ============================================================================
// CONTEXTO WEBGL COMPARTIDO OFFSCREEN POR CANAL (CERO THRASHING DE FBO)
// ============================================================================

const _offscreenGLPool = new Map();

export function createOffscreenWebGLRenderer(width = 960, height = 540, options = {}) {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return null;
  }
  try {
    const channel = options.channel || 'main';
    const reqDpr = Math.min(
      options.dpr || (typeof window !== 'undefined' ? window.devicePixelRatio : 1) || 1,
      options.maxDpr || 1.35
    );
    const reqW = Math.max(2, width || 960);
    const reqH = Math.max(2, height || 540);

    let shared = _offscreenGLPool.get(channel);
    if (!shared) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(2, Math.round(reqW * reqDpr));
      canvas.height = Math.max(2, Math.round(reqH * reqDpr));

      const glOpts = {
        canvas,
        antialias: options.antialias !== false,
        alpha: Boolean(options.alpha),
        preserveDrawingBuffer: Boolean(options.preserveDrawingBuffer),
        powerPreference: 'high-performance'
      };
      const renderer = new THREE.WebGLRenderer(glOpts);
      renderer.setPixelRatio(reqDpr);
      renderer.setSize(reqW, reqH, false);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = options.exposure ?? 1.06;
      renderer.shadowMap.enabled = options.shadows === true;
      if (renderer.shadowMap.enabled) {
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      }
      shared = { renderer, canvas, w: reqW, h: reqH, dpr: reqDpr };
      _offscreenGLPool.set(channel, shared);
    } else {
      const { renderer } = shared;
      renderer.toneMappingExposure = options.exposure ?? 1.06;
      if (shared.w !== reqW || shared.h !== reqH || shared.dpr !== reqDpr) {
        renderer.setPixelRatio(reqDpr);
        renderer.setSize(reqW, reqH, false);
        shared.w = reqW;
        shared.h = reqH;
        shared.dpr = reqDpr;
      }
    }

    return {
      renderer: shared.renderer,
      canvas: shared.canvas,
      dpr: reqDpr,
      resize(w, h, nextDpr) {
        const useDpr = Math.min(nextDpr || shared.dpr || reqDpr, options.maxDpr || 1.65);
        const nw = Math.max(2, w || 960);
        const nh = Math.max(2, h || 540);
        if (shared.w !== nw || shared.h !== nh || shared.dpr !== useDpr) {
          shared.renderer.setPixelRatio(useDpr);
          shared.renderer.setSize(nw, nh, false);
          shared.w = nw;
          shared.h = nh;
          shared.dpr = useDpr;
        }
      },
      dispose() {
        // El contexto WebGL por canal permanece vivo para reutilización sin latencia.
      }
    };
  } catch (_) {
    return null;
  }
}

// ============================================================================
// NUCLEO DE ESCULPIDO GEOMÉTRICO (SPARROW SIM SCULPTOR PORTED)
// ============================================================================

function signedPow(val, exp) {
  if (exp === 1 || val === 0) return val;
  return Math.sign(val) * Math.pow(Math.abs(val), exp);
}

function evalNonUniformHermite(stations, getter, i, f) {
  const n = stations.length;
  const v1 = getter(stations[i]);
  const v2 = getter(stations[i + 1]);
  const dt = stations[i + 1].t - stations[i].t;
  if (Math.abs(dt) < 1e-6) {
    return v1 + (v2 - v1) * f;
  }

  const slopeAt = (idx) => {
    if (idx <= 0) {
      const d = stations[1].t - stations[0].t;
      return Math.abs(d) > 1e-6 ? (getter(stations[1]) - getter(stations[0])) / d : 0;
    }
    if (idx >= n - 1) {
      const d = stations[n - 1].t - stations[n - 2].t;
      return Math.abs(d) > 1e-6 ? (getter(stations[n - 1]) - getter(stations[n - 2])) / d : 0;
    }
    const dt0 = stations[idx].t - stations[idx - 1].t;
    const dt1 = stations[idx + 1].t - stations[idx].t;
    if (Math.abs(dt0) < 1e-6 || Math.abs(dt1) < 1e-6 || Math.abs(dt0 + dt1) < 1e-6) {
      return 0;
    }
    const d0 = (getter(stations[idx]) - getter(stations[idx - 1])) / dt0;
    const d1 = (getter(stations[idx + 1]) - getter(stations[idx])) / dt1;
    return (d0 * dt1 + d1 * dt0) / (dt0 + dt1);
  };

  const m1 = slopeAt(i) * dt;
  const m2 = slopeAt(i + 1) * dt;
  const f2 = f * f;
  const f3 = f2 * f;
  return (
    (2 * f3 - 3 * f2 + 1) * v1 +
    (f3 - 2 * f2 + f) * m1 +
    (-2 * f3 + 3 * f2) * v2 +
    (f3 - f2) * m2
  );
}

function subdivideLoftStations(stations, subdiv = 1) {
  if (subdiv <= 1 || stations.length < 2) return stations;
  const n = stations.length;
  const out = [];
  for (let i = 0; i < n - 1; i++) {
    const s1 = stations[i];
    const s2 = stations[i + 1];
    for (let k = 0; k < subdiv; k++) {
      if (k === 0) {
        out.push(s1);
        continue;
      }
      const f = k / subdiv;
      out.push({
        t: s1.t + (s2.t - s1.t) * f,
        rx: Math.max(0.0005, evalNonUniformHermite(stations, (s) => s.rx, i, f)),
        rPlus: Math.max(0.0005, evalNonUniformHermite(stations, (s) => s.rPlus, i, f)),
        rMinus: Math.max(0.0005, evalNonUniformHermite(stations, (s) => s.rMinus, i, f)),
        xCenter: evalNonUniformHermite(stations, (s) => s.xCenter ?? 0, i, f),
        offsetCenter: evalNonUniformHermite(stations, (s) => s.offsetCenter ?? 0, i, f),
        powerPlus: Math.max(0.35, evalNonUniformHermite(stations, (s) => s.powerPlus ?? 1, i, f)),
        powerMinus: Math.max(0.35, evalNonUniformHermite(stations, (s) => s.powerMinus ?? 1, i, f)),
        scallopLobes: s1.scallopLobes ?? s2.scallopLobes ?? 0,
        scallopAmp: (s1.scallopAmp ?? 0) * (1 - f) + (s2.scallopAmp ?? 0) * f,
        scallopPhase: (s1.scallopPhase ?? 0) * (1 - f) + (s2.scallopPhase ?? 0) * f
      });
    }
  }
  out.push(stations[n - 1]);
  return out;
}

function computeYBounds(posArr, count) {
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < count; i++) {
    const y = posArr[i * 3 + 1];
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  if (!Number.isFinite(minY)) return { minY: 0, ySpan: 1 };
  return { minY, ySpan: Math.max(0.001, maxY - minY) };
}

function stripExtraAttrsToIndexed(source) {
  if (!source.getAttribute('normal')) {
    source.computeVertexNormals();
  }
  let geom;
  if (source.index) {
    geom = new THREE.BufferGeometry();
    geom.setAttribute('position', source.getAttribute('position').clone());
    geom.setAttribute('normal', source.getAttribute('normal').clone());
    geom.setIndex(source.index.clone());
  } else {
    const stripped = new THREE.BufferGeometry();
    stripped.setAttribute('position', source.getAttribute('position'));
    stripped.setAttribute('normal', source.getAttribute('normal'));
    geom = mergeVertices(stripped, 1e-4);
  }
  return geom;
}

function paintIndexedInPlace(geom, colorHexOrFn, opts = {}) {
  const pos = geom.getAttribute('position');
  const norm = geom.getAttribute('normal');
  if (!pos) return geom;

  const count = pos.count;
  const { minY, ySpan } = computeYBounds(pos.array, count);
  const bottomAO = opts.bottomAO ?? 0.16;
  const topLift = opts.topLift ?? 0.08;
  const hueJitter = opts.hueJitter ?? 0;

  let colors = geom.getAttribute('color')?.array;
  if (!colors || colors.length !== count * 3) {
    colors = new Float32Array(count * 3);
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }

  for (let i = 0; i < count; i++) {
    _tmpPos.fromBufferAttribute(pos, i);
    if (norm) _tmpNorm.fromBufferAttribute(norm, i);
    else _tmpNorm.set(0, 1, 0);

    if (typeof colorHexOrFn === 'function') {
      const res = colorHexOrFn(_tmpPos, _tmpNorm, _baseColor);
      if (typeof res === 'number') _baseColor.setHex(res);
      else if (res && res !== _baseColor) _baseColor.copy(res);
    } else {
      _baseColor.setHex(colorHexOrFn);
      if (hueJitter) {
        _baseColor.offsetHSL(hueJitter * 0.25, hueJitter * 0.3, hueJitter * 0.45);
      }
    }

    const tY = Math.max(0, Math.min(1, (_tmpPos.y - minY) / ySpan));
    _tmpColor.copy(_baseColor);
    if (bottomAO > 0) {
      const ao = Math.min(0.32, (1 - Math.min(1, tY * 1.55)) * bottomAO + Math.max(0, -_tmpNorm.y) * (bottomAO * 0.36));
      _tmpColor.lerp(_aoTint, ao);
    }
    if (topLift > 0) {
      const lift = Math.min(0.24, Math.max(0, tY - 0.45) * 1.8 * topLift);
      _tmpColor.lerp(_topTint, lift);
    }
    colors[i * 3] = _tmpColor.r;
    colors[i * 3 + 1] = _tmpColor.g;
    colors[i * 3 + 2] = _tmpColor.b;
  }

  if (typeof colorHexOrFn === 'number') {
    geom.userData.paintMeta = { colorHex: colorHexOrFn, bottomAO, topLift, hueJitter };
  }
  geom.getAttribute('color').needsUpdate = true;
  return geom;
}

export function paintGeometry(source, colorHexOrFn, opts = {}) {
  const geom = stripExtraAttrsToIndexed(source);
  if (source !== geom) {
    // No destruimos source automáticamente salvo que sea temporal en constructores
  }
  return paintIndexedInPlace(geom, colorHexOrFn, opts);
}

/**
 * Esculpe una malla orgánica C1 Hermite con secciones superelípticas, festoneado radial y tapas cerradas.
 */
export function loftOrganicHull(rawStations, radialSegs = 22, colorFn = 0xffffff, opts = {}) {
  const axis = opts.axis ?? 'z';
  const closeEnd = opts.closeEnd !== false;
  const subdiv = opts.subdivideAxial ?? 2;
  const stations = subdivideLoftStations(rawStations, subdiv);
  const rings = stations.length;
  const cols = radialSegs;
  const vertCount = rings * cols;

  const positions = new Float32Array(vertCount * 3);
  const stationUs = new Float32Array(vertCount);
  const stationThetas = new Float32Array(vertCount);

  for (let r = 0; r < rings; r++) {
    const st = stations[r];
    const u = rings > 1 ? r / (rings - 1) : 0.5;
    const xc = st.xCenter ?? 0;
    const oc = st.offsetCenter ?? 0;
    const pp = st.powerPlus ?? 1.0;
    const pm = st.powerMinus ?? 1.0;
    const lobes = st.scallopLobes ?? 0;
    const amp = st.scallopAmp ?? 0;
    const phase = st.scallopPhase ?? 0;

    for (let c = 0; c < cols; c++) {
      const theta = (c / cols) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const scallop = lobes > 0 ? 1.0 + amp * Math.sin(lobes * theta + phase) : 1.0;
      const isPlus = sinT >= 0;
      const exp = isPlus ? pp : pm;
      const radOrtho = isPlus ? st.rPlus : st.rMinus;

      const lx = xc + signedPow(cosT, exp) * st.rx * scallop;
      const lo = oc + signedPow(sinT, exp) * radOrtho * scallop;

      const idx = r * cols + c;
      if (axis === 'y') {
        positions[idx * 3] = lx;
        positions[idx * 3 + 1] = st.t;
        positions[idx * 3 + 2] = lo;
      } else {
        positions[idx * 3] = lx;
        positions[idx * 3 + 1] = lo;
        positions[idx * 3 + 2] = st.t;
      }
      stationUs[idx] = u;
      stationThetas[idx] = theta;
    }
  }

  const s0 = stations[0];
  const sN = stations[rings - 1];
  const windZPos = (axis === 'z') === (sN.t >= s0.t);
  const indices = [];

  for (let r = 0; r < rings - 1; r++) {
    const rowA = r * cols;
    const rowB = (r + 1) * cols;
    for (let c = 0; c < cols; c++) {
      const cn = (c + 1) % cols;
      const a = rowA + c;
      const b = rowA + cn;
      const d = rowB + c;
      const e = rowB + cn;
      if (windZPos) {
        indices.push(a, b, d, b, e, d);
      } else {
        indices.push(a, d, b, b, d, e);
      }
    }
  }

  const extraCaps = closeEnd ? 2 : 1;
  const fullPositions = new Float32Array((vertCount + extraCaps) * 3);
  fullPositions.set(positions, 0);

  const startCapIdx = vertCount;
  if (axis === 'z') {
    fullPositions[startCapIdx * 3] = s0.xCenter ?? 0;
    fullPositions[startCapIdx * 3 + 1] = s0.offsetCenter ?? 0;
    fullPositions[startCapIdx * 3 + 2] = s0.t;
  } else {
    fullPositions[startCapIdx * 3] = s0.xCenter ?? 0;
    fullPositions[startCapIdx * 3 + 1] = s0.t;
    fullPositions[startCapIdx * 3 + 2] = s0.offsetCenter ?? 0;
  }
  for (let c = 0; c < cols; c++) {
    const cn = (c + 1) % cols;
    if (windZPos) indices.push(startCapIdx, cn, c);
    else indices.push(startCapIdx, c, cn);
  }

  if (closeEnd) {
    const endCapIdx = vertCount + 1;
    if (axis === 'z') {
      fullPositions[endCapIdx * 3] = sN.xCenter ?? 0;
      fullPositions[endCapIdx * 3 + 1] = sN.offsetCenter ?? 0;
      fullPositions[endCapIdx * 3 + 2] = sN.t;
    } else {
      fullPositions[endCapIdx * 3] = sN.xCenter ?? 0;
      fullPositions[endCapIdx * 3 + 1] = sN.t;
      fullPositions[endCapIdx * 3 + 2] = sN.offsetCenter ?? 0;
    }
    const lastRow = (rings - 1) * cols;
    for (let c = 0; c < cols; c++) {
      const cn = (c + 1) % cols;
      if (windZPos) indices.push(endCapIdx, lastRow + c, lastRow + cn);
      else indices.push(endCapIdx, lastRow + cn, lastRow + c);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.BufferAttribute(fullPositions, 3));
  indexed.setIndex(indices);
  indexed.computeVertexNormals();

  if (typeof colorFn === 'number') {
    return paintIndexedInPlace(indexed, colorFn, opts);
  }

  const posAttr = indexed.getAttribute('position');
  const normAttr = indexed.getAttribute('normal');
  const totalV = posAttr.count;
  const { minY, ySpan } = computeYBounds(posAttr.array, totalV);
  const bottomAO = opts.bottomAO ?? 0.14;
  const topLift = opts.topLift ?? 0.08;
  const colors = new Float32Array(totalV * 3);

  for (let i = 0; i < totalV; i++) {
    _tmpPos.fromBufferAttribute(posAttr, i);
    _tmpNorm.fromBufferAttribute(normAttr, i);
    const u = i < vertCount ? stationUs[i] : (i === startCapIdx ? 0.0 : 1.0);
    const theta = i < vertCount ? stationThetas[i] : 0.0;

    const resolved = colorFn(_tmpPos, _tmpNorm, u, theta, _tmpColor);
    if (typeof resolved === 'number') _tmpColor.setHex(resolved);
    else if (resolved && resolved !== _tmpColor) _tmpColor.copy(resolved);

    const tY = Math.max(0, Math.min(1, (_tmpPos.y - minY) / ySpan));
    if (bottomAO > 0) {
      const ao = Math.min(0.30, (1.0 - Math.min(1.0, tY * 1.55)) * bottomAO + Math.max(0, -_tmpNorm.y) * (bottomAO * 0.36));
      _tmpColor.lerp(_aoTint, ao);
    }
    if (topLift > 0) {
      const lift = Math.min(0.24, Math.max(0, tY - 0.45) * 1.8 * topLift);
      _tmpColor.lerp(_topTint, lift);
    }
    colors[i * 3] = _tmpColor.r;
    colors[i * 3 + 1] = _tmpColor.g;
    colors[i * 3 + 2] = _tmpColor.b;
  }

  indexed.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return indexed;
}

export function transformGeo(geom, opts = {}) {
  if (opts.scale) {
    const [sx, sy, sz] = opts.scale;
    geom.scale(sx, sy, sz);
    if (sx * sy * sz < 0) {
      const idx = geom.getIndex();
      if (idx) {
        const arr = idx.array;
        for (let i = 0; i + 2 < arr.length; i += 3) {
          const tmp = arr[i + 1];
          arr[i + 1] = arr[i + 2];
          arr[i + 2] = tmp;
        }
        idx.needsUpdate = true;
      }
    }
  }
  if (opts.rot) {
    if (opts.rot[0]) geom.rotateX(opts.rot[0]);
    if (opts.rot[1]) geom.rotateY(opts.rot[1]);
    if (opts.rot[2]) geom.rotateZ(opts.rot[2]);
    if ((Math.abs(opts.rot[0]) > 0.01 || Math.abs(opts.rot[2]) > 0.01) && geom.userData?.paintMeta) {
      paintIndexedInPlace(geom, geom.userData.paintMeta.colorHex, geom.userData.paintMeta);
    }
  }
  if (opts.pos) {
    geom.translate(opts.pos[0], opts.pos[1], opts.pos[2]);
  }
  return geom;
}

export function mergeParts(parts) {
  if (!parts || parts.length === 0) return rbox(0.1, 0.1, 0.1, 0.02, 0xffffff);
  if (parts.length === 1) return parts[0];
  const normalized = parts.map((p) => {
    let clean = p.index ? p : mergeVertices(p, 1e-4);
    if (clean.getAttribute('uv')) clean.deleteAttribute('uv');
    if (!clean.getAttribute('normal')) clean.computeVertexNormals();
    if (!clean.getAttribute('color')) paintIndexedInPlace(clean, 0xffffff);
    return clean;
  });
  const merged = mergeGeometries(normalized, false);
  for (let i = 0; i < parts.length; i++) {
    if (normalized[i] !== parts[i]) normalized[i].dispose();
    parts[i].dispose();
  }
  if (!merged) {
    throw new Error('Failed to merge sculpted geometry parts');
  }
  return merged;
}

export function rbox(w, h, d, radius = 0.04, hex = 0xffffff, segments = 2, paintOpts = {}) {
  const safeR = Math.max(0.002, Math.min(radius, w * 0.45, h * 0.45, d * 0.45));
  const hw = Math.max(0.002, w * 0.5 - safeR);
  const hh = Math.max(0.002, h * 0.5 - safeR);
  const depth = Math.max(0.002, d - safeR * 2);

  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.closePath();

  const raw = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: safeR,
    bevelSize: safeR,
    bevelSegments: Math.max(1, segments),
    curveSegments: 2
  });
  raw.center();
  const painted = paintGeometry(raw, hex, paintOpts);
  raw.dispose();
  return painted;
}

export function rcyl(rTop, rBottom, height, hex, radialSegments = 16, paintOpts = {}) {
  const raw = new THREE.CylinderGeometry(rTop, rBottom, height, radialSegments, 1);
  const painted = paintGeometry(raw, hex, paintOpts);
  raw.dispose();
  return painted;
}

export function smoothSphere(radius, colorHex, wSegs = 16, hSegs = 12, scaleOrOpts = null, maybeOpts = {}) {
  const hasScale = Array.isArray(scaleOrOpts);
  const scale = hasScale ? scaleOrOpts : null;
  const paintOpts = hasScale ? maybeOpts : (scaleOrOpts || {});
  const raw = new THREE.SphereGeometry(radius, wSegs, hSegs);
  if (scale) {
    const [sx, sy, sz] = scale;
    raw.scale(sx, sy, sz);
    raw.computeVertexNormals();
  }
  const painted = paintGeometry(raw, colorHex, paintOpts);
  raw.dispose();
  return painted;
}

export function lathe(profile, hex, segments = 20, phiLength = Math.PI * 2, paintOpts = {}) {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.0002, r), y));
  const raw = new THREE.LatheGeometry(pts, segments, 0, phiLength);
  raw.computeVertexNormals();
  const painted = paintGeometry(raw, hex, paintOpts);
  raw.dispose();
  return painted;
}

export function extrudeShape(shape, depth, bevelSize = 0, hex = 0xffffff, curveSegments = 10, paintOpts = {}) {
  const raw = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevelSize > 0,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 2,
    curveSegments
  });
  raw.center();
  const painted = paintGeometry(raw, hex, paintOpts);
  raw.dispose();
  return painted;
}

export function tube(points, radius, hex, tubularSegs = 16, radialSegs = 8, closed = false, paintOpts = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)), closed);
  const raw = new THREE.TubeGeometry(curve, tubularSegs, radius, radialSegs, closed);
  const painted = paintGeometry(raw, hex, paintOpts);
  raw.dispose();
  return painted;
}

export function taperedTube(points, rStart, rEnd, colorHex, tubularSegs = 14, radialSegs = 8, paintOpts = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const positions = new Float32Array((tubularSegs + 1) * radialSegs * 3);
  const indices = [];
  const pt = new THREE.Vector3();
  const n = new THREE.Vector3();
  const b = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const u = i / tubularSegs;
    curve.getPointAt(u, pt);
    n.copy(frames.normals[i]);
    b.copy(frames.binormals[i]);
    const r = rStart + (rEnd - rStart) * u;
    for (let j = 0; j < radialSegs; j++) {
      const theta = (j / radialSegs) * Math.PI * 2;
      const sin = Math.sin(theta);
      const cos = -Math.cos(theta);
      const idx = i * radialSegs + j;
      positions[idx * 3] = pt.x + r * (cos * n.x + sin * b.x);
      positions[idx * 3 + 1] = pt.y + r * (cos * n.y + sin * b.y);
      positions[idx * 3 + 2] = pt.z + r * (cos * n.z + sin * b.z);
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    const rA = i * radialSegs;
    const rB = (i + 1) * radialSegs;
    for (let j = 0; j < radialSegs; j++) {
      const jn = (j + 1) % radialSegs;
      indices.push(rA + j, rB + j, rA + jn, rA + jn, rB + j, rB + jn);
    }
  }

  const raw = new THREE.BufferGeometry();
  raw.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  raw.setIndex(indices);
  raw.computeVertexNormals();
  const painted = paintGeometry(raw, colorHex, paintOpts);
  raw.dispose();
  return painted;
}

// ============================================================================
// MATERIALES STUDIO, DEFORMACIÓN GPU POR SHADER Y PATRONES POR PÍXEL
// ============================================================================

const _animalShaderTimeUniform = { value: 0.0 };

export function updateAllAnimalShaders(timeSec) {
  if (Number.isFinite(timeSec)) {
    _animalShaderTimeUniform.value = timeSec;
  }
}

let _contactShadowTex = null;
export function createContactShadowDisc(rx = 0.65, rz = 0.65, opacity = 0.42) {
  if (typeof document === 'undefined') return new THREE.Group();
  if (!_contactShadowTex) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
    g.addColorStop(0.0, 'rgba(6, 12, 24, 0.85)');
    g.addColorStop(0.55, 'rgba(6, 12, 24, 0.36)');
    g.addColorStop(1.0, 'rgba(6, 12, 24, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    _contactShadowTex = new THREE.CanvasTexture(c);
  }
  const disc = new THREE.Mesh(
    new THREE.PlaneGeometry(rx * 2, rz * 2),
    new THREE.MeshBasicMaterial({
      map: _contactShadowTex,
      transparent: true,
      opacity,
      depthWrite: false
    })
  );
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.015;
  return disc;
}

const _DEFORM_IDS = {
  none: 0,
  cetacean: 1,
  lateral_swim: 2,
  bell_pulse: 3,
  tentacle_wave: 4,
  breath: 5
};

const _PATTERN_IDS = {
  none: 0,
  jaguar_rosettes: 1,
  poison_frog: 2,
  reptile_scales: 3,
  avian_plumage: 4
};

export function createOrganicAnimalMaterial(opts = {}) {
  const isPhysical = Boolean(opts.physical || opts.clearcoat || opts.transmission);
  const mat = isPhysical
    ? new THREE.MeshPhysicalMaterial({
      vertexColors: opts.vertexColors !== false,
      color: opts.color ?? 0xffffff,
      roughness: opts.roughness ?? 0.38,
      metalness: opts.metalness ?? 0.04,
      clearcoat: opts.clearcoat ?? 0.35,
      clearcoatRoughness: opts.clearcoatRoughness ?? 0.14,
      transmission: opts.transmission ?? 0.0,
      transparent: Boolean(opts.transparent),
      opacity: opts.opacity ?? 1.0,
      emissive: opts.emissive ?? 0x000000,
      emissiveIntensity: opts.emissiveIntensity ?? 0,
      side: opts.side ?? THREE.FrontSide
    })
    : new THREE.MeshStandardMaterial({
      vertexColors: opts.vertexColors !== false,
      color: opts.color ?? 0xffffff,
      roughness: opts.roughness ?? 0.50,
      metalness: opts.metalness ?? 0.06,
      transparent: Boolean(opts.transparent),
      opacity: opts.opacity ?? 1.0,
      emissive: opts.emissive ?? 0x000000,
      emissiveIntensity: opts.emissiveIntensity ?? 0,
      side: opts.side ?? THREE.FrontSide
    });

  const rimStrength = opts.rimStrength ?? 0.24;
  const sssStrength = opts.sssStrength ?? 0.10;
  const rimRgb = new THREE.Color(opts.rimColor ?? 0xfff3d6);
  const sssRgb = new THREE.Color(opts.sssColor ?? 0xffe4b5);
  const deformMode = opts.deformMode || 'none';
  const patternMode = opts.patternMode || 'none';
  const deformId = _DEFORM_IDS[deformMode] ?? 0;
  const patternId = _PATTERN_IDS[patternMode] ?? 0;
  const deformSpeed = opts.deformSpeed ?? 3.8;
  const deformFreq = opts.deformFreq ?? 1.85;
  const deformAmp = opts.deformAmp ?? 0.09;
  const deformPhase = opts.deformPhase ?? 0.0;

  mat.userData.shaderUniforms = {
    uAniTime: _animalShaderTimeUniform,
    uAniDeformSpeed: { value: deformSpeed },
    uAniDeformFreq: { value: deformFreq },
    uAniDeformAmp: { value: deformAmp },
    uAniDeformPhase: { value: deformPhase },
    uAniRimCol: { value: rimRgb },
    uAniSssCol: { value: sssRgb },
    uAniRimStr: { value: rimStrength },
    uAniSssStr: { value: sssStrength }
  };

  if (deformId > 0 || patternId > 0 || rimStrength > 0 || sssStrength > 0) {
    mat.customProgramCacheKey = () =>
      `ani_d${deformId}_p${patternId}_r${rimStrength.toFixed(2)}_s${sssStrength.toFixed(2)}_${rimRgb.getHexString()}`;

    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, mat.userData.shaderUniforms);

      shader.vertexShader = `
        uniform float uAniTime;
        uniform float uAniDeformSpeed;
        uniform float uAniDeformFreq;
        uniform float uAniDeformAmp;
        uniform float uAniDeformPhase;
        varying vec3 vAniLocalPos;
        varying vec3 vAniLocalNorm;
      ` + shader.vertexShader;

      let deformGlsl = '';
      if (deformId === 1) {
        // 'cetacean': onda dorsoventral viajera a lo largo de -Z
        deformGlsl = `
          float dBack = max(0.0, -transformed.z);
          float dEnv = smoothstep(0.10, 2.2, dBack);
          float dWave = sin(uAniTime * uAniDeformSpeed + uAniDeformPhase - dBack * uAniDeformFreq);
          transformed.y += dWave * uAniDeformAmp * dEnv;
        `;
      } else if (deformId === 2) {
        // 'lateral_swim': serpenteo horizontal en S a lo largo de -Z
        deformGlsl = `
          float lBack = max(0.0, 0.25 - transformed.z);
          float lEnv = smoothstep(0.05, 0.75, lBack);
          float lWave = sin(uAniTime * uAniDeformSpeed + uAniDeformPhase - lBack * uAniDeformFreq);
          transformed.x += lWave * uAniDeformAmp * lEnv;
        `;
      } else if (deformId === 3) {
        // 'bell_pulse': contracción rítmica radial de medusa
        deformGlsl = `
          float bPhase = sin(uAniTime * uAniDeformSpeed + uAniDeformPhase + transformed.y * 2.2);
          float bRadial = clamp((0.55 - transformed.y) * 1.9, 0.0, 1.0);
          transformed.xz *= (1.0 + bPhase * uAniDeformAmp * bRadial);
          transformed.y -= bPhase * uAniDeformAmp * 0.28 * bRadial;
        `;
      } else if (deformId === 4) {
        // 'tentacle_wave': onda helicoidal orgánica de pulpo
        deformGlsl = `
          float tR = length(transformed.xz);
          float tEnv = smoothstep(0.18, 0.85, tR);
          float tWave = sin(uAniTime * uAniDeformSpeed + uAniDeformPhase - tR * uAniDeformFreq + atan(transformed.z, transformed.x) * 2.0);
          transformed.y += tWave * uAniDeformAmp * tEnv;
        `;
      } else if (deformId === 5) {
        // 'breath': sutil respiración costal
        deformGlsl = `
          float br = sin(uAniTime * uAniDeformSpeed + uAniDeformPhase) * uAniDeformAmp;
          float brMask = smoothstep(-0.15, 0.35, transformed.y);
          transformed.xz *= (1.0 + br * brMask);
        `;
      }

      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vAniLocalPos = position;
        vAniLocalNorm = normal;
        ${deformGlsl}`
      );

      shader.fragmentShader = `
        uniform vec3 uAniRimCol;
        uniform vec3 uAniSssCol;
        uniform float uAniRimStr;
        uniform float uAniSssStr;
        varying vec3 vAniLocalPos;
        varying vec3 vAniLocalNorm;

        float aniHash2(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        vec2 aniCell(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          float minD = 8.0;
          float secondD = 8.0;
          for (int y = -1; y <= 1; y++) {
            for (int x = -1; x <= 1; x++) {
              vec2 nb = vec2(float(x), float(y));
              vec2 pt = vec2(aniHash2(i + nb), aniHash2(i + nb + vec2(17.3, 41.9))) * 0.72 + 0.14;
              float d = length(nb + pt - f);
              if (d < minD) { secondD = minD; minD = d; }
              else if (d < secondD) { secondD = d; }
            }
          }
          return vec2(minD, secondD);
        }
      ` + shader.fragmentShader;

      let patternGlsl = '';
      if (patternId === 1) {
        // 'jaguar_rosettes': rosetas negras con núcleo ámbar sobre pelaje dorado y vientre crema
        patternGlsl = `
          {
            vec2 jp = vec2(vAniLocalPos.z * 5.2, vAniLocalPos.x * 5.2 + vAniLocalPos.y * 4.4);
            vec2 jc = aniCell(jp);
            float belly = smoothstep(0.30, 0.44, vAniLocalPos.y);
            float ring = smoothstep(0.18, 0.24, jc.x) * (1.0 - smoothstep(0.31, 0.37, jc.x));
            float gap = smoothstep(0.02, 0.08, jc.y - jc.x);
            float spot = ring * (0.35 + 0.65 * gap);
            float centerTint = 1.0 - smoothstep(0.12, 0.20, jc.x);
            vec3 coatGold = vec3(0.95, 0.62, 0.08);
            vec3 coatCore = vec3(0.76, 0.34, 0.04);
            vec3 coatDark = vec3(0.11, 0.09, 0.08);
            vec3 bellyCream = vec3(0.99, 0.94, 0.78);
            vec3 jCol = mix(coatGold, coatCore, centerTint * 0.65);
            jCol = mix(jCol, coatDark, clamp(spot * 1.15, 0.0, 1.0));
            jCol = mix(bellyCream, jCol, belly);
            diffuseColor.rgb = mix(diffuseColor.rgb, jCol, 0.78);
          }
        `;
      } else if (patternId === 2) {
        // 'poison_frog': manchas aposemáticas esmeralda/obsidiana definidas por píxel
        patternGlsl = `
          {
            vec2 fp = vec2(vAniLocalPos.x * 8.2, vAniLocalPos.z * 8.2 + vAniLocalPos.y * 5.5);
            vec2 fc = aniCell(fp);
            float darkSpot = 1.0 - smoothstep(0.24, 0.30, fc.x);
            float topMask = smoothstep(0.08, 0.22, vAniLocalPos.y);
            vec3 emerald = vec3(0.04, 0.84, 0.56);
            vec3 obsidian = vec3(0.06, 0.09, 0.14);
            vec3 bellyBlue = vec3(0.14, 0.76, 0.88);
            vec3 fCol = mix(bellyBlue, mix(emerald, obsidian, darkSpot), topMask);
            diffuseColor.rgb = mix(diffuseColor.rgb, fCol, 0.76);
          }
        `;
      } else if (patternId === 3) {
        // 'reptile_scales': relieve hexagonal de escamas marinas
        patternGlsl = `
          {
            vec2 sp = vec2(vAniLocalPos.z * 14.0, (vAniLocalPos.x + vAniLocalPos.y) * 14.0);
            vec2 sc = aniCell(sp);
            float edge = smoothstep(0.01, 0.09, sc.y - sc.x);
            diffuseColor.rgb *= (0.86 + 0.18 * edge);
          }
        `;
      } else if (patternId === 4) {
        // 'avian_plumage': estriado sutil de barbas en el plumaje
        patternGlsl = `
          {
            float featherLine = 0.5 + 0.5 * cos(vAniLocalPos.y * 46.0 + sin(vAniLocalPos.z * 26.0) * 1.8);
            diffuseColor.rgb *= (0.93 + 0.09 * featherLine);
          }
        `;
      }

      if (patternGlsl) {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          ${patternGlsl}`
        );
      }

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          vec3 stV = normalize( vViewPosition );
          float stNdotV = clamp( abs( dot( normal, stV ) ), 0.0, 1.0 );
          float stRim = pow( 1.0 - stNdotV, 2.4 );
          float stUp = clamp( normal.y * 0.5 + 0.5, 0.0, 1.0 );
          totalEmissiveRadiance += diffuseColor.rgb * uAniRimCol * ( stRim * stUp * uAniRimStr );
          totalEmissiveRadiance += diffuseColor.rgb * uAniSssCol * ( ( 0.35 + 0.65 * stRim ) * uAniSssStr );
        }`
      );
    };
  }
  return mat;
}

export function createStudioMaterial(opts = {}) {
  return createOrganicAnimalMaterial({
    roughness: opts.roughness ?? 0.56,
    metalness: opts.metalness ?? 0.06,
    rimStrength: opts.rimStrength ?? 0.22,
    sssStrength: opts.sssStrength ?? 0.08,
    rimColor: opts.rimColor ?? 0xfff3d6,
    sssColor: opts.sssColor ?? 0xffe4b5,
    ...opts
  });
}

export function createVertexMat(opts = {}) {
  return createStudioMaterial(opts);
}

// ============================================================================
// TEXTURAS PROCEDURALES DETERMINISTAS (DESK RACER & PELICAN V5 INSPIRED)
// ============================================================================

function buildNoiseGrid(size, seed = 1337) {
  let s = seed >>> 0;
  const out = new Float32Array(size * size);
  for (let i = 0; i < out.length; i++) {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    out[i] = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return out;
}

function sampleTileNoise(grid, size, fx, fy) {
  const mask = size - 1;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  const sx = tx * tx * (3.0 - 2.0 * tx);
  const sy = ty * ty * (3.0 - 2.0 * ty);
  const ix0 = x0 & mask;
  const ix1 = (x0 + 1) & mask;
  const iy0 = (y0 & mask) * size;
  const iy1 = ((y0 + 1) & mask) * size;
  const a = grid[iy0 + ix0] + (grid[iy0 + ix1] - grid[iy0 + ix0]) * sx;
  const b = grid[iy1 + ix0] + (grid[iy1 + ix1] - grid[iy1 + ix0]) * sx;
  return a + (b - a) * sy;
}

let _cachedBasaltTextures = null;
export function createBasaltAsphaltTextures() {
  if (_cachedBasaltTextures) return _cachedBasaltTextures;
  if (typeof document === 'undefined') return null;

  const w = 512;
  const h = 512;
  const nCoarse = buildNoiseGrid(64, 9101);
  const nFine = buildNoiseGrid(128, 4423);

  const albCanvas = document.createElement('canvas');
  albCanvas.width = w;
  albCanvas.height = h;
  const aCtx = albCanvas.getContext('2d');
  const aImg = aCtx.createImageData(w, h);

  const normCanvas = document.createElement('canvas');
  normCanvas.width = w;
  normCanvas.height = h;
  const nCtx = normCanvas.getContext('2d');
  const nImg = nCtx.createImageData(w, h);

  const heightBuf = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const v = y / h;
      const cVal = sampleTileNoise(nCoarse, 64, u * 16, v * 16);
      const fVal = sampleTileNoise(nFine, 128, u * 64, v * 64);
      const wearL = Math.exp(-Math.pow((u - 0.30) / 0.11, 2));
      const wearR = Math.exp(-Math.pow((u - 0.70) / 0.11, 2));
      const wear = Math.min(1, wearL + wearR);

      // Shoulder darkening + worn tire polish
      const baseLuma = 36 + cVal * 18 + fVal * 12 - wear * 7;
      const idx = (y * w + x) * 4;
      aImg.data[idx] = Math.round(baseLuma);
      aImg.data[idx + 1] = Math.round(baseLuma + 2);
      aImg.data[idx + 2] = Math.round(baseLuma + 6);
      aImg.data[idx + 3] = 255;

      heightBuf[y * w + x] = (cVal * 0.55 + fVal * 0.45) * (1 - wear * 0.4);
    }
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const hC = heightBuf[y * w + x];
      const hX = heightBuf[y * w + ((x + 1) & (w - 1))];
      const hY = heightBuf[((y + 1) & (h - 1)) * w + x];
      const idx = (y * w + x) * 4;
      nImg.data[idx] = Math.round(128 + (hC - hX) * 180);
      nImg.data[idx + 1] = Math.round(128 + (hC - hY) * 180);
      nImg.data[idx + 2] = 240;
      nImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  nCtx.putImageData(nImg, 0, 0);

  const map = new THREE.CanvasTexture(albCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 14);

  const normalMap = new THREE.CanvasTexture(normCanvas);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(1, 14);

  _cachedBasaltTextures = { map, normalMap };
  return _cachedBasaltTextures;
}

let _cachedOceanNormalTex = null;
export function createOceanNormalTexture() {
  if (_cachedOceanNormalTex) return _cachedOceanNormalTex;
  if (typeof document === 'undefined') return null;

  const size = 256;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = (y / size) * Math.PI * 2;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const dx =
        Math.cos(u * 3 + Math.sin(v * 2)) * 0.42 +
        Math.cos(u * 7 - v * 3) * 0.25 +
        Math.cos(u * 13 + v * 9) * 0.14;
      const dy =
        Math.sin(v * 4 + Math.cos(u * 2)) * 0.42 +
        Math.sin(v * 6 + u * 4) * 0.25 +
        Math.sin(v * 11 - u * 8) * 0.14;
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round(128 + dx * 68);
      img.data[idx + 1] = Math.round(128 + dy * 68);
      img.data[idx + 2] = 242;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  _cachedOceanNormalTex = tex;
  return tex;
}

let _cachedWoodTex = null;
export function createWoodDeckTexture() {
  if (_cachedWoodTex) return _cachedWoodTex;
  if (typeof document === 'undefined') return null;

  const w = 512;
  const h = 512;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');

  ctx.fillStyle = '#8b5a2b';
  ctx.fillRect(0, 0, w, h);
  const plankCount = 8;
  const pw = w / plankCount;
  const shades = ['#9f6a39', '#8a582b', '#7b4d23', '#956233'];

  for (let i = 0; i < plankCount; i++) {
    ctx.fillStyle = shades[i % shades.length];
    ctx.fillRect(i * pw + 2, 0, pw - 4, h);
    ctx.fillStyle = 'rgba(30, 16, 6, 0.72)';
    ctx.fillRect(i * pw, 0, 3, h);

    // Vetas de madera detalladas
    ctx.strokeStyle = 'rgba(255, 224, 180, 0.14)';
    ctx.lineWidth = 1.5;
    for (let g = 0; g < 3; g++) {
      const gx = i * pw + pw * (0.25 + g * 0.25);
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.bezierCurveTo(gx - 6, h * 0.35, gx + 7, h * 0.7, gx - 2, h);
      ctx.stroke();
    }

    // Juntas transversales alternadas con clavos de bronce
    const buttY = ((i * 197 + 90) % (h - 60)) + 30;
    ctx.fillStyle = 'rgba(30, 16, 6, 0.65)';
    ctx.fillRect(i * pw, buttY, pw, 2.5);
    ctx.fillStyle = 'rgba(40, 24, 12, 0.8)';
    for (const ny of [buttY - 8, buttY + 10]) {
      for (const nx of [i * pw + 12, i * pw + pw - 12]) {
        ctx.beginPath();
        ctx.arc(nx, ny, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  _cachedWoodTex = tex;
  return tex;
}

let _cachedSandTex = null;
export function createSandTerrainTexture() {
  if (_cachedSandTex) return _cachedSandTex;
  if (typeof document === 'undefined') return null;

  const size = 256;
  const grid = buildNoiseGrid(64, 7001);
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = sampleTileNoise(grid, 64, (x / size) * 24, (y / size) * 24);
      const ripple = Math.sin((y / size) * Math.PI * 16 + n * 2.5) * 8;
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.min(255, Math.max(0, Math.round(234 + ripple + n * 16)));
      img.data[idx + 1] = Math.min(255, Math.max(0, Math.round(212 + ripple + n * 14)));
      img.data[idx + 2] = Math.min(255, Math.max(0, Math.round(154 + ripple * 0.7 + n * 10)));
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  _cachedSandTex = tex;
  return tex;
}

// ============================================================================
// SKY DOME & EQUATORIAL LIGHTING
// ============================================================================

export function createSkyDome(topHex = 0x0284c7, midHex = 0x38bdf8, horizonHex = 0xe0f2fe, bottomHex = 0xbae6fd) {
  const geo = new THREE.SphereGeometry(220, 28, 18);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTop: { value: new THREE.Color(topHex) },
      uMid: { value: new THREE.Color(midHex) },
      uHorizon: { value: new THREE.Color(horizonHex) },
      uBottom: { value: new THREE.Color(bottomHex) }
    },
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uBottom;
      varying vec3 vLocalPos;
      void main() {
        float ny = normalize(vLocalPos).y;
        vec3 col = uHorizon;
        if (ny > 0.0) {
          col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, ny));
          col = mix(col, uTop, smoothstep(0.28, 0.85, ny));
        } else {
          col = mix(uHorizon, uBottom, smoothstep(0.0, -0.32, ny));
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}

const _pmremCache = typeof WeakMap !== 'undefined' ? new WeakMap() : null;

export function bakeEquatorialEnvironmentMap(renderer, opts = {}) {
  if (!renderer || typeof THREE.PMREMGenerator !== 'function') return null;
  if (_pmremCache && _pmremCache.has(renderer)) return _pmremCache.get(renderer);

  let envRT = null;
  let pmrem = null;
  const envScene = new THREE.Scene();
  const sphereGeo = new THREE.SphereGeometry(16, 20, 14);
  const pos = sphereGeo.attributes.position;
  const cols = new Float32Array(pos.count * 3);

  const zenith = new THREE.Color(opts.zenithHex ?? 0x0284c7);
  const skyMid = new THREE.Color(opts.midHex ?? 0x7dd3fc);
  const horizon = new THREE.Color(opts.horizonHex ?? 0xe0f2fe);
  const warmGlow = new THREE.Color(opts.warmHex ?? 0xfef3c7);
  const ground = new THREE.Color(opts.groundHex ?? 0x0f766e);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const ny = pos.getY(i) / 16.0;
    const nx = pos.getX(i) / 16.0;
    const nz = pos.getZ(i) / 16.0;
    const sunDot = Math.max(0, nx * 0.45 + ny * 0.55 - nz * 0.7);
    if (ny >= 0) {
      const t = Math.pow(Math.max(ny, 1e-4), 0.62);
      if (t < 0.45) tmp.lerpColors(horizon, skyMid, t / 0.45);
      else tmp.lerpColors(skyMid, zenith, (t - 0.45) / 0.55);
      tmp.lerp(warmGlow, Math.min(0.45, Math.pow(sunDot, 2.2) * (1 - ny * 0.6)));
    } else {
      tmp.lerpColors(horizon, ground, Math.min(1.0, -ny * 2.2));
    }
    cols[i * 3] = tmp.r;
    cols[i * 3 + 1] = tmp.g;
    cols[i * 3 + 2] = tmp.b;
  }
  sphereGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const domeMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide });
  envScene.add(new THREE.Mesh(sphereGeo, domeMat));

  const sunGeo = new THREE.SphereGeometry(2.2, 12, 10);
  const sunMat = new THREE.MeshBasicMaterial({ color: 0xfff7d6 });
  const sunDisc = new THREE.Mesh(sunGeo, sunMat);
  sunDisc.position.set(6, 7.5, -9.5);
  envScene.add(sunDisc);

  try {
    pmrem = new THREE.PMREMGenerator(renderer);
    if (typeof pmrem.compileCubemapShader === 'function') pmrem.compileCubemapShader();
    envRT = pmrem.fromScene(envScene, 0.04);
    if (envRT && _pmremCache) _pmremCache.set(renderer, envRT);
  } catch (_) {
    envRT = null;
  } finally {
    sphereGeo.dispose();
    domeMat.dispose();
    sunGeo.dispose();
    sunMat.dispose();
    if (pmrem) pmrem.dispose();
  }
  return envRT;
}

export function ensureSceneEnvironment(scene, renderer, intensity = 0.72) {
  if (!scene || !renderer) return null;
  const envRT = bakeEquatorialEnvironmentMap(renderer);
  if (envRT && envRT.texture) {
    scene.environment = envRT.texture;
    if ('environmentIntensity' in scene) scene.environmentIntensity = intensity;
  }
  return envRT;
}

export function setupEquatorialLighting(scene, opts = {}) {
  const hemi = new THREE.HemisphereLight(
    opts.hemiSky ?? 0xe0f2fe,
    opts.hemiGround ?? 0x475569,
    opts.hemiIntensity ?? 1.15
  );
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(opts.sunColor ?? 0xfff3d6, opts.sunIntensity ?? 2.35);
  const sp = opts.sunPos || [28, 42, 24];
  sun.position.set(sp[0], sp[1], sp[2]);
  if (opts.shadows) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 140;
    const d = opts.shadowSpan || 36;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
  }
  scene.add(sun);

  const rim = new THREE.DirectionalLight(opts.rimColor ?? 0xbae6fd, opts.rimIntensity ?? 0.72);
  rim.position.set(-22, 16, -24);
  scene.add(rim);

  if (opts.renderer) {
    ensureSceneEnvironment(scene, opts.renderer, opts.envIntensity ?? 0.72);
  }

  return { hemi, sun, rim };
}

// ============================================================================
// FLORA, ARQUITECTURA COSTERA Y ARRECIFES (SPARROW SIM INSPIRED)
// ============================================================================

export function buildScallopedFoliagePadGeometry(rx, ry, rz, hex, lobes = 7, phase = 0, paintOpts = {}) {
  return loftOrganicHull(
    [
      { t: -ry * 0.42, rx: rx * 0.14, rPlus: rz * 0.14, rMinus: rz * 0.14, scallopLobes: lobes, scallopAmp: 0.05, scallopPhase: phase },
      { t: -ry * 0.28, rx: rx * 0.74, rPlus: rz * 0.72, rMinus: rz * 0.74, scallopLobes: lobes, scallopAmp: 0.13, scallopPhase: phase },
      { t: -ry * 0.05, rx: rx * 1.00, rPlus: rz * 1.02, rMinus: rz * 0.98, scallopLobes: lobes, scallopAmp: 0.15, scallopPhase: phase + 0.2 },
      { t: ry * 0.28, rx: rx * 0.88, rPlus: rz * 0.88, rMinus: rz * 0.86, scallopLobes: lobes, scallopAmp: 0.14, scallopPhase: phase + 0.4 },
      { t: ry * 0.62, rx: rx * 0.56, rPlus: rz * 0.58, rMinus: rz * 0.54, scallopLobes: lobes, scallopAmp: 0.11, scallopPhase: phase + 0.6 },
      { t: ry * 0.86, rx: rx * 0.14, rPlus: rz * 0.14, rMinus: rz * 0.14, scallopLobes: lobes, scallopAmp: 0.04, scallopPhase: phase + 0.8 }
    ],
    20,
    hex,
    { axis: 'y', subdivideAxial: 1, bottomAO: paintOpts.bottomAO ?? 0.15, topLift: paintOpts.topLift ?? 0.12 }
  );
}

const _treeAssetCache = new Map();
export function buildOrganicTree3D(height = 6.5, canopyHex = 0x16a34a, seed = 0) {
  const variant = Math.abs(Math.round(seed)) % 4;
  const key = `${height.toFixed(1)}_${canopyHex}_${variant}`;
  let cached = _treeAssetCache.get(key);
  if (!cached) {
    const woodParts = [];
    const foliageParts = [];
    const trunkForkY = height * 0.44;
    const leanX = Math.sin(variant * 1.7 + 0.4) * (height * 0.038);
    const leanZ = Math.cos(variant * 1.3 + 0.8) * (height * 0.038);
    const rBase = Math.max(0.26, height * 0.052);
    const rMid = rBase * 0.68;
    const barkHex = 0x6b4423;

    woodParts.push(
      taperedTube(
        [
          [0, 0.0, 0],
          [leanX * 0.35, trunkForkY * 0.38, leanZ * 0.35],
          [leanX * 0.8, trunkForkY * 0.75, leanZ * 0.8],
          [leanX, trunkForkY, leanZ]
        ],
        rBase * 1.18,
        rMid,
        barkHex,
        10,
        8,
        { bottomAO: 0.24 }
      )
    );

    // 3 contrafuertes de raíz abrazando el suelo
    for (let r = 0; r < 3; r++) {
      const ra = variant * 0.9 + (r / 3) * Math.PI * 2;
      woodParts.push(
        taperedTube(
          [
            [Math.cos(ra) * rBase * 1.65, 0.02, Math.sin(ra) * rBase * 1.65],
            [Math.cos(ra) * rBase * 0.85, height * 0.06, Math.sin(ra) * rBase * 0.85],
            [leanX * 0.15, height * 0.15, leanZ * 0.15]
          ],
          rBase * 0.44,
          rBase * 0.18,
          barkHex,
          6,
          6
        )
      );
    }

    const underShade = new THREE.Color(canopyHex).offsetHSL(0.0, 0.0, -0.05).getHex();
    const crownSunlit = new THREE.Color(canopyHex).offsetHSL(-0.015, 0.05, 0.08).getHex();

    for (let b = 0; b < 4; b++) {
      const ba = variant * 1.1 + (b / 4) * Math.PI * 2 + (b % 2) * 0.24;
      const reach = height * (0.22 + (b % 2) * 0.035);
      const endY = trunkForkY + height * (0.18 + (b % 3) * 0.05);
      const midX = leanX + Math.cos(ba) * reach * 0.55;
      const midZ = leanZ - Math.sin(ba) * reach * 0.55;
      const endX = leanX + Math.cos(ba) * reach;
      const endZ = leanZ - Math.sin(ba) * reach;

      woodParts.push(
        taperedTube(
          [
            [leanX, trunkForkY - 0.18, leanZ],
            [midX, trunkForkY + (endY - trunkForkY) * 0.52, midZ],
            [endX, endY, endZ]
          ],
          rMid * 0.64,
          rMid * 0.24,
          barkHex,
          8,
          7
        )
      );

      const subA = ba + (b % 2 === 0 ? 0.45 : -0.45);
      const subX = midX + Math.cos(subA) * (reach * 0.48);
      const subZ = midZ - Math.sin(subA) * (reach * 0.48);
      const subY = endY + height * 0.11;
      woodParts.push(
        taperedTube(
          [
            [midX, trunkForkY + (endY - trunkForkY) * 0.52, midZ],
            [subX, subY, subZ]
          ],
          rMid * 0.34,
          rMid * 0.14,
          barkHex,
          6,
          6
        )
      );

      const padR = height * (0.165 + (b % 2) * 0.02);
      const padH = height * 0.11;
      foliageParts.push(
        transformGeo(buildScallopedFoliagePadGeometry(padR * 1.08, padH, padR * 0.98, underShade, 7, ba), {
          rot: [Math.sin(ba) * 0.08, ba * 0.5, -Math.cos(ba) * 0.08],
          pos: [endX, endY + padH * 0.15, endZ]
        }),
        transformGeo(buildScallopedFoliagePadGeometry(padR * 0.92, padH * 0.95, padR * 0.90, canopyHex, 8, ba + 0.9), {
          rot: [0, -ba * 0.4, 0],
          pos: [subX * 0.92, subY + padH * 0.18, subZ * 0.92]
        })
      );
    }

    // Copa central luminosa
    foliageParts.push(
      transformGeo(buildScallopedFoliagePadGeometry(height * 0.23, height * 0.14, height * 0.22, canopyHex, 9, variant), {
        pos: [leanX * 0.9, trunkForkY + height * 0.26, leanZ * 0.9]
      }),
      transformGeo(buildScallopedFoliagePadGeometry(height * 0.17, height * 0.12, height * 0.16, crownSunlit, 7, variant + 1.2, { bottomAO: 0.1, topLift: 0.16 }), {
        pos: [leanX * 0.6 + 0.22, trunkForkY + height * 0.41, leanZ * 0.6 - 0.16]
      }),
      transformGeo(buildScallopedFoliagePadGeometry(height * 0.11, height * 0.09, height * 0.10, crownSunlit, 6, variant + 2.4, { bottomAO: 0.08, topLift: 0.18 }), {
        pos: [leanX * 0.5 - 0.24, trunkForkY + height * 0.50, leanZ * 0.5 + 0.18]
      })
    );

    cached = {
      woodGeo: mergeParts(woodParts),
      foliageGeo: mergeParts(foliageParts),
      mat: createStudioMaterial({ roughness: 0.72, rimStrength: 0.24, sssColor: 0xd9f99d, sssStrength: 0.12 })
    };
    _treeAssetCache.set(key, cached);
  }

  const group = new THREE.Group();
  group.add(new THREE.Mesh(cached.woodGeo, cached.mat));
  group.add(new THREE.Mesh(cached.foliageGeo, cached.mat));
  return group;
}

const _palmCache = new Map();
export function buildCoconutPalm3D(height = 5.6, seed = 0) {
  const variant = Math.abs(Math.round(seed)) % 4;
  const key = `${height.toFixed(1)}_${variant}`;
  let cached = _palmCache.get(key);
  if (!cached) {
    const parts = [];
    const leanX = Math.sin(variant * 2.1 + 0.6) * (height * 0.12);
    const leanZ = Math.cos(variant * 1.4 + 0.3) * (height * 0.08);
    const crownY = height * 0.94;

    // Tronco curvo anillado
    parts.push(
      taperedTube(
        [
          [0, 0, 0],
          [leanX * 0.25, height * 0.32, leanZ * 0.25],
          [leanX * 0.68, height * 0.66, leanZ * 0.68],
          [leanX, crownY, leanZ]
        ],
        height * 0.048,
        height * 0.022,
        0x8b5a2b,
        12,
        8,
        { bottomAO: 0.22 }
      )
    );

    // Racimo de cocos maduros bajo la corona
    for (let c = 0; c < 4; c++) {
      const ca = (c / 4) * Math.PI * 2 + 0.4;
      parts.push(
        transformGeo(smoothSphere(height * 0.042, 0x5c3a1a, 10, 8), {
          pos: [leanX + Math.cos(ca) * (height * 0.042), crownY - height * 0.03, leanZ + Math.sin(ca) * (height * 0.042)]
        })
      );
    }

    // 8 frondas arqueadas pinnadas
    const frondColors = [0x15803d, 0x16a34a, 0x22c55e, 0x16a34a];
    for (let f = 0; f < 8; f++) {
      const fa = (f / 8) * Math.PI * 2 + variant * 0.35;
      const tierLift = f % 2 === 0 ? 0.18 : 0.04;
      const len = height * (0.42 + (f % 2) * 0.06);
      const col = frondColors[f % frondColors.length];
      const frondGeo = loftOrganicHull(
        [
          { t: 0.0, rx: 0.04, rPlus: 0.03, rMinus: 0.02 },
          { t: len * 0.25, rx: len * 0.16, rPlus: 0.06, rMinus: 0.03, offsetCenter: len * (0.14 + tierLift * 0.4), scallopLobes: 6, scallopAmp: 0.18 },
          { t: len * 0.58, rx: len * 0.20, rPlus: 0.05, rMinus: 0.03, offsetCenter: len * (0.16 + tierLift * 0.25), scallopLobes: 6, scallopAmp: 0.22 },
          { t: len * 0.85, rx: len * 0.11, rPlus: 0.03, rMinus: 0.02, offsetCenter: -len * 0.06, scallopLobes: 4, scallopAmp: 0.15 },
          { t: len * 1.02, rx: 0.02, rPlus: 0.015, rMinus: 0.015, offsetCenter: -len * 0.28 }
        ],
        10,
        col,
        { subdivideAxial: 1, bottomAO: 0.1, topLift: 0.16 }
      );
      transformGeo(frondGeo, {
        rot: [0, fa, 0],
        pos: [leanX, crownY, leanZ]
      });
      parts.push(frondGeo);
    }

    cached = {
      geo: mergeParts(parts),
      mat: createStudioMaterial({ roughness: 0.68, rimStrength: 0.24, sssColor: 0xbef264, sssStrength: 0.12 })
    };
    _palmCache.set(key, cached);
  }
  return new THREE.Mesh(cached.geo, cached.mat);
}

const _rockClusterCache = new Map();
export function buildRockCluster3D(radius = 1.0, hex = 0x475569, seed = 0) {
  const v = Math.abs(Math.round(seed)) % 4;
  const key = `${radius.toFixed(2)}_${hex}_${v}`;
  let cached = _rockClusterCache.get(key);
  if (!cached) {
    const parts = [];
    const altHex = new THREE.Color(hex).offsetHSL(0, 0, -0.07).getHex();
    const specs = [
      { ox: 0, oz: 0, rx: 1.0, h: 0.72, rot: v * 0.6, col: hex },
      { ox: -0.62, oz: 0.28, rx: 0.64, h: 0.46, rot: v * 1.1 + 0.5, col: altHex },
      { ox: 0.58, oz: -0.22, rx: 0.54, h: 0.40, rot: v * 0.8 + 1.2, col: altHex }
    ];
    for (const sp of specs) {
      const rock = loftOrganicHull(
        [
          { t: -0.05 * radius, rx: sp.rx * radius * 0.95, rPlus: sp.rx * radius * 0.88, rMinus: sp.rx * radius * 0.92, scallopLobes: 5, scallopAmp: 0.12, scallopPhase: sp.rot },
          { t: sp.h * radius * 0.45, rx: sp.rx * radius * 0.84, rPlus: sp.rx * radius * 0.76, rMinus: sp.rx * radius * 0.8, scallopLobes: 5, scallopAmp: 0.16, scallopPhase: sp.rot + 0.4 },
          { t: sp.h * radius * 0.88, rx: sp.rx * radius * 0.42, rPlus: sp.rx * radius * 0.36, rMinus: sp.rx * radius * 0.38, scallopLobes: 4, scallopAmp: 0.12 },
          { t: sp.h * radius * 0.98, rx: sp.rx * radius * 0.12, rPlus: sp.rx * radius * 0.10, rMinus: sp.rx * radius * 0.10 }
        ],
        12,
        sp.col,
        { axis: 'y', subdivideAxial: 1, bottomAO: 0.28, topLift: 0.1 }
      );
      transformGeo(rock, { pos: [sp.ox * radius, 0, sp.oz * radius] });
      parts.push(rock);
    }
    cached = {
      geo: mergeParts(parts),
      mat: createStudioMaterial({ roughness: 0.88, rimStrength: 0.14, sssStrength: 0.02 })
    };
    _rockClusterCache.set(key, cached);
  }
  return new THREE.Mesh(cached.geo, cached.mat);
}

/**
 * Arrecife coralino detallado para los estanques de Estación 4 y laguna del Mapa 3D.
 */
export function buildCoralReefCluster3D(seed = 0) {
  const root = new THREE.Group();
  const mat = createStudioMaterial({ roughness: 0.62, rimStrength: 0.24, sssColor: 0xfda4af, sssStrength: 0.14 });
  const parts = [];

  // Base de roca coralina
  parts.push(transformGeo(smoothSphere(0.32, 0x475569, 10, 8, [1.45, 0.45, 1.15]), { pos: [0, 0.08, 0] }));
  // Coral cerebro festoneado
  const brainColors = [0xf43f5e, 0xf97316, 0xa855f7, 0x14b8a6];
  const bCol = brainColors[Math.abs(seed) % brainColors.length];
  parts.push(
    transformGeo(
      loftOrganicHull(
        [
          { t: 0.0, rx: 0.18, rPlus: 0.16, rMinus: 0.16, scallopLobes: 8, scallopAmp: 0.09 },
          { t: 0.16, rx: 0.24, rPlus: 0.22, rMinus: 0.22, scallopLobes: 8, scallopAmp: 0.11 },
          { t: 0.28, rx: 0.15, rPlus: 0.14, rMinus: 0.14, scallopLobes: 8, scallopAmp: 0.07 },
          { t: 0.34, rx: 0.04, rPlus: 0.04, rMinus: 0.04 }
        ],
        14,
        bCol,
        { axis: 'y', subdivideAxial: 1 }
      ),
      { pos: [-0.22, 0.12, 0.10] }
    )
  );

  // Coral cuerno de ciervo ramificado (staghorn)
  const sCol = brainColors[(Math.abs(seed) + 1) % brainColors.length];
  parts.push(
    taperedTube([[0.18, 0.12, -0.05], [0.22, 0.38, -0.02], [0.34, 0.64, 0.06]], 0.055, 0.02, sCol, 8, 6),
    taperedTube([[0.22, 0.36, -0.02], [0.10, 0.56, -0.10], [0.06, 0.72, -0.14]], 0.042, 0.016, sCol, 8, 6),
    taperedTube([[0.18, 0.18, -0.05], [0.34, 0.34, -0.16], [0.42, 0.48, -0.22]], 0.040, 0.015, sCol, 8, 6)
  );

  root.add(new THREE.Mesh(mergeParts(parts), mat));

  // Algas kelp ondulantes animables
  const kelpBlades = [];
  const kelpMat = createStudioMaterial({ roughness: 0.55, rimStrength: 0.28, sssColor: 0x34d399, sssStrength: 0.18 });
  for (let k = 0; k < 3; k++) {
    const bladeGeo = loftOrganicHull(
      [
        { t: 0.0, rx: 0.04, rPlus: 0.014, rMinus: 0.014 },
        { t: 0.25, rx: 0.075, rPlus: 0.014, rMinus: 0.014, xCenter: Math.sin(k) * 0.03 },
        { t: 0.52, rx: 0.065, rPlus: 0.012, rMinus: 0.012, xCenter: -Math.sin(k) * 0.03 },
        { t: 0.76, rx: 0.018, rPlus: 0.008, rMinus: 0.008 }
      ],
      8,
      k % 2 === 0 ? 0x10b981 : 0x059669,
      { axis: 'y', subdivideAxial: 1 }
    );
    const blade = new THREE.Mesh(bladeGeo, kelpMat);
    blade.position.set(-0.32 + k * 0.28, 0.10, -0.18 + (k % 2) * 0.22);
    root.add(blade);
    kelpBlades.push(blade);
  }
  root.userData.kelpBlades = kelpBlades;
  return root;
}

const _villaCache = new Map();
/**
 * Villa / Estación Costera detallada 3D (portada de Sparrow Sim TownhouseBuilder.ts).
 */
export function buildCoastalVilla3D(opts = {}) {
  const w = opts.width ?? 3.6;
  const h = opts.height ?? 2.3;
  const d = opts.depth ?? 2.8;
  const wallHex = opts.wallHex ?? 0xfef3c7;
  const roofHex = opts.roofHex ?? 0xe11d48;
  const shutterHex = opts.shutterHex ?? 0x0284c7;
  const trimHex = 0xfffdf7;

  const key = `${w}_${h}_${d}_${wallHex}_${roofHex}_${shutterHex}`;
  let cached = _villaCache.get(key);
  if (!cached) {
    const parts = [];
    // 1. Zócalo de piedra coralina + cuerpo principal redondeado + pilastras de esquina
    parts.push(
      transformGeo(rbox(w + 0.18, 0.34, d + 0.18, 0.05, 0x94a3b8, 1), { pos: [0, 0.17, 0] }),
      transformGeo(rbox(w, h, d, 0.06, wallHex, 1, { bottomAO: 0.16 }), { pos: [0, 0.22 + h * 0.5, 0] }),
      transformGeo(rbox(w + 0.22, 0.16, d + 0.22, 0.04, trimHex, 1), { pos: [0, 0.22 + h, 0] })
    );
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        parts.push(
          transformGeo(rbox(0.22, h, 0.22, 0.03, trimHex, 1), {
            pos: [sx * (w * 0.5 - 0.06), 0.22 + h * 0.5, sz * (d * 0.5 - 0.06)]
          })
        );
      }
    }

    // 2. Tejado a cuatro aguas + chimenea costera
    const roofRaw = new THREE.CylinderGeometry(0.16, 1.0, h * 0.56, 4, 1);
    roofRaw.rotateY(Math.PI * 0.25);
    roofRaw.scale((w + 0.55) / Math.SQRT2, 1, (d + 0.55) / Math.SQRT2);
    roofRaw.computeVertexNormals();
    const roofGeo = paintGeometry(roofRaw, roofHex, { bottomAO: 0.15, topLift: 0.1 });
    roofRaw.dispose();
    transformGeo(roofGeo, { pos: [0, 0.22 + h + h * 0.28, 0] });
    parts.push(roofGeo);
    parts.push(transformGeo(rbox(0.32, 0.55, 0.32, 0.03, 0xb45309, 1), { pos: [w * 0.26, h + 0.72, -d * 0.18] }));

    // 3. Puerta de madera + toldo rayado + 2 ventanas con contraventanas y jardineras en fachadas front/side
    const doorZ = d * 0.5 + 0.04;
    parts.push(
      transformGeo(rbox(0.68, 1.15, 0.12, 0.03, trimHex, 1), { pos: [0, 0.85, doorZ] }),
      transformGeo(rbox(0.52, 1.05, 0.15, 0.02, 0x78350f, 1), { pos: [0, 0.82, doorZ] }),
      transformGeo(rbox(1.15, 0.14, 0.52, 0.04, shutterHex, 1), { rot: [0.22, 0, 0], pos: [0, 1.56, doorZ + 0.22] })
    );

    for (const sx of [-1, 1]) {
      const wx = sx * (w * 0.28);
      parts.push(
        transformGeo(rbox(0.52, 0.64, 0.1, 0.02, trimHex, 1), { pos: [wx, 1.48, doorZ] }),
        transformGeo(rbox(0.38, 0.50, 0.12, 0.01, 0x38bdf8, 1), { pos: [wx, 1.48, doorZ] }),
        transformGeo(rbox(0.14, 0.54, 0.11, 0.02, shutterHex, 1), { pos: [wx - 0.31, 1.48, doorZ] }),
        transformGeo(rbox(0.14, 0.54, 0.11, 0.02, shutterHex, 1), { pos: [wx + 0.31, 1.48, doorZ] }),
        transformGeo(rbox(0.54, 0.16, 0.20, 0.03, 0xb45309, 1), { pos: [wx, 1.12, doorZ + 0.06] }),
        transformGeo(smoothSphere(0.10, 0xf43f5e, 8, 6), { pos: [wx - 0.12, 1.24, doorZ + 0.07] }),
        transformGeo(smoothSphere(0.10, 0xfacc15, 8, 6), { pos: [wx + 0.12, 1.24, doorZ + 0.07] })
      );
      // Ventanas laterales
      const sideX = sx * (w * 0.5 + 0.04);
      parts.push(
        transformGeo(rbox(0.1, 0.66, 0.54, 0.02, trimHex, 1), { pos: [sideX, 1.38, 0] }),
        transformGeo(rbox(0.12, 0.52, 0.40, 0.01, 0x38bdf8, 1), { pos: [sideX, 1.38, 0] }),
        transformGeo(rbox(0.11, 0.54, 0.14, 0.02, shutterHex, 1), { pos: [sideX, 1.38, -0.32] }),
        transformGeo(rbox(0.11, 0.54, 0.14, 0.02, shutterHex, 1), { pos: [sideX, 1.38, 0.32] })
      );
    }

    cached = {
      geo: mergeParts(parts),
      mat: createStudioMaterial({ roughness: 0.7, rimStrength: 0.18, sssStrength: 0.06 })
    };
    _villaCache.set(key, cached);
  }
  return new THREE.Mesh(cached.geo, cached.mat);
}

// ============================================================================
// FAUNA MARINA & COSTERA 3D EN ALTA DEFINICIÓN (ESTACIONES 1, 3 Y 4)
// ============================================================================

function addGlossyEyePair(parent, xOffset, yPos, zPos, radius = 0.055, irisHex = 0x0f172a, opts = {}) {
  const scleraHex = opts.scleraHex ?? 0x1e293b;
  const scleraMat = new THREE.MeshStandardMaterial({ color: scleraHex, roughness: 0.25 });
  const irisMat = new THREE.MeshPhysicalMaterial({
    color: irisHex,
    roughness: 0.05,
    metalness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02
  });
  const pupilMat = new THREE.MeshBasicMaterial({ color: opts.pupilHex ?? 0x090b10 });
  const catchMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  for (const s of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(s * xOffset, yPos, zPos);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.12, 12, 10), scleraMat);
    sclera.scale.set(0.82, 1.0, 0.92);
    eyeGroup.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(radius, 14, 12), irisMat);
    iris.position.set(s * radius * 0.14, 0, radius * 0.12);
    eyeGroup.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.56, 10, 8), pupilMat);
    if (opts.slitPupil) {
      pupil.scale.set(0.42, 1.18, 0.72);
    } else if (opts.barPupil) {
      pupil.scale.set(1.22, 0.36, 0.72);
    } else {
      pupil.scale.set(0.86, 0.86, 0.76);
    }
    pupil.position.set(s * radius * 0.28, 0, radius * 0.42);
    eyeGroup.add(pupil);

    // Doble brillo especular animado estilo Storybook (primary + secondary catchlight)
    const glintA = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.27, 8, 6), catchMat);
    glintA.position.set(s * radius * 0.46, radius * 0.40, radius * 0.62);
    const glintB = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.13, 6, 5), catchMat);
    glintB.position.set(s * radius * 0.38, -radius * 0.32, radius * 0.64);
    eyeGroup.add(glintA, glintB);

    parent.add(eyeGroup);
  }
}

/**
 * Helper: ala aviar bi-articulada de dos etapas (inner covert wing + outer 6-feather primary wing)
 * inspirada en Sparrow Sim SparrowMesh.ts.
 */
function buildLayeredAvianWing(side, wingMat, opts = {}) {
  const span = opts.span ?? 1.0;
  const chord = opts.chord ?? 0.32;
  const covertHex = opts.covertHex ?? 0x5c4033;
  const barHex = opts.barHex ?? covertHex;
  const primaryHex = opts.primaryHex ?? 0x1e293b;

  const innerPivot = new THREE.Group();
  innerPivot.position.set(side * (opts.rootX ?? 0.22), opts.rootY ?? 0.10, opts.rootZ ?? 0.12);

  const innerParts = [];
  const covertShape = new THREE.Shape();
  covertShape.moveTo(0, chord * 0.28);
  covertShape.bezierCurveTo(side * span * 0.26, chord * 0.36, side * span * 0.46, chord * 0.18, side * span * 0.52, -chord * 0.25);
  covertShape.bezierCurveTo(side * span * 0.44, -chord * 0.85, side * span * 0.20, -chord * 0.92, 0, -chord * 0.72);
  covertShape.closePath();

  innerParts.push(
    transformGeo(extrudeShape(covertShape, 0.028, 0.01, covertHex, 8, { topLift: 0.06 }), {
      rot: [Math.PI * 0.5, 0, 0],
      pos: [0, 0, 0]
    })
  );

  // Cobertoras escalonadas con banda contrastante
  for (let b = 0; b < 4; b++) {
    innerParts.push(
      transformGeo(rbox(span * 0.12, 0.022, chord * 0.44, 0.008, barHex, 1), {
        rot: [0, side * 0.16, 0],
        pos: [side * (span * 0.10 + b * span * 0.105), 0.018, -chord * 0.24 - b * 0.016]
      })
    );
  }
  innerPivot.add(new THREE.Mesh(mergeParts(innerParts), wingMat));

  // Pivote de muñeca (Outer primaries)
  const outerPivot = new THREE.Group();
  outerPivot.position.set(side * span * 0.48, 0, -chord * 0.10);

  const outerParts = [];
  const pShape = new THREE.Shape();
  pShape.moveTo(0, chord * 0.24);
  pShape.bezierCurveTo(side * span * 0.28, chord * 0.26, side * span * 0.52, chord * 0.08, side * span * 0.62, -chord * 0.20);
  pShape.bezierCurveTo(side * span * 0.50, -chord * 0.55, side * span * 0.22, -chord * 0.60, 0, -chord * 0.42);
  pShape.closePath();

  for (let f = 0; f < 6; f++) {
    const fCol = f % 2 === 0 ? primaryHex : covertHex;
    const sc = 1.0 - f * 0.08;
    outerParts.push(
      transformGeo(extrudeShape(pShape, 0.018, 0.006, fCol, 7, { topLift: 0.05 }), {
        scale: [sc, sc, 1],
        rot: [Math.PI * 0.5, 0, side * f * 0.075],
        pos: [side * (-f * 0.012), -f * 0.005, -f * chord * 0.16]
      })
    );
  }
  outerPivot.add(new THREE.Mesh(mergeParts(outerParts), wingMat));
  innerPivot.add(outerPivot);

  return { innerPivot, outerPivot };
}

/**
 * Ballena Jorobada 3D articulada de estudio (shader cetacean en columna,
 * mandíbula inferior articulada, 18 pliegues gulares, tubérculos,
 * aletas pectorales festoneadas blancas y fluke caudal hendido).
 */
export function buildHumpbackWhale3D() {
  const root = new THREE.Group();
  const bodyMat = createOrganicAnimalMaterial({
    roughness: 0.30,
    metalness: 0.08,
    rimStrength: 0.28,
    sssColor: 0xbae6fd,
    sssStrength: 0.10,
    deformMode: 'cetacean',
    deformSpeed: 3.4,
    deformFreq: 1.45,
    deformAmp: 0.11
  });
  const limbMat = createOrganicAnimalMaterial({
    roughness: 0.32,
    metalness: 0.08,
    rimStrength: 0.26,
    sssColor: 0xbae6fd,
    sssStrength: 0.09
  });

  const bodyStations = [
    { t: -2.55, rx: 0.11, rPlus: 0.09, rMinus: 0.08 },
    { t: -2.05, rx: 0.21, rPlus: 0.22, rMinus: 0.16 },
    { t: -1.45, rx: 0.38, rPlus: 0.38, rMinus: 0.30, offsetCenter: 0.03 },
    { t: -0.78, rx: 0.62, rPlus: 0.56, rMinus: 0.48, offsetCenter: 0.04, powerPlus: 0.94 },
    { t: -0.05, rx: 0.84, rPlus: 0.70, rMinus: 0.70, powerPlus: 0.90, powerMinus: 1.06 },
    { t: 0.72, rx: 0.94, rPlus: 0.72, rMinus: 0.86, powerPlus: 0.88, powerMinus: 1.15 },
    { t: 1.45, rx: 0.86, rPlus: 0.60, rMinus: 0.76, offsetCenter: -0.01, powerMinus: 1.12 },
    { t: 2.08, rx: 0.66, rPlus: 0.40, rMinus: 0.50, offsetCenter: -0.04 },
    { t: 2.58, rx: 0.42, rPlus: 0.21, rMinus: 0.26, offsetCenter: -0.05 },
    { t: 2.94, rx: 0.21, rPlus: 0.09, rMinus: 0.11, offsetCenter: -0.06 },
    { t: 3.12, rx: 0.07, rPlus: 0.035, rMinus: 0.04, offsetCenter: -0.06 }
  ];

  const bodyGeo = loftOrganicHull(bodyStations, 32, (pos, _norm, u, theta, out) => {
    const isBelly = Math.sin(theta) < -0.18;
    const isFlank = Math.sin(theta) < 0.06 && !isBelly;
    if (isBelly) {
      // Surcos gulares longitudinales realistas en el vientre blanco-perla
      const groove = u > 0.34 ? (Math.sin(pos.x * 38) > 0.12 ? 0.80 : 0.98) : 0.94;
      out.setHex(0xeef4f8).multiplyScalar(groove);
    } else if (isFlank) {
      // Transición difuminada pizarra hacia flanco inferior
      const streak = Math.sin(pos.z * 2.2 + pos.x * 3.0) * 0.08 + 0.5;
      out.setHex(streak > 0.52 ? 0x264161 : 0x16273d);
    } else {
      // Lomo negro-azulado profundo uniforme de Megaptera (sin manchas circulares artificiales)
      const tonal = Math.sin(pos.z * 1.8) * 0.04;
      out.setHex(0x111f32).offsetHSL(0, 0, tonal);
    }
  }, { subdivideAxial: 2 });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  root.add(bodyMesh);

  // Detalles cefálicos y aleta dorsal falcada con quilla caudal
  const staticParts = [];
  const dorsalShape = new THREE.Shape();
  dorsalShape.moveTo(0, 0);
  dorsalShape.bezierCurveTo(0.22, 0.18, 0.10, 0.44, -0.16, 0.48);
  dorsalShape.bezierCurveTo(-0.08, 0.25, -0.24, 0.08, -0.52, 0);
  dorsalShape.closePath();
  staticParts.push(
    transformGeo(extrudeShape(dorsalShape, 0.075, 0.024, 0x111f32, 8), {
      rot: [0, Math.PI * 0.5, 0],
      pos: [0, 0.60, -0.62]
    }),
    // Relieve de espiráculos gemelos en la corona
    transformGeo(smoothSphere(0.095, 0x182b45, 8, 6, [1.05, 0.40, 1.5]), { pos: [-0.07, 0.44, 1.58] }),
    transformGeo(smoothSphere(0.095, 0x182b45, 8, 6, [1.05, 0.40, 1.5]), { pos: [0.07, 0.44, 1.58] })
  );

  // 12 Tubérculos sensoriales oscuros reales de Megaptera a lo largo del rostro
  for (let i = 0; i < 12; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const row = Math.floor(i / 2);
    staticParts.push(
      transformGeo(smoothSphere(0.044, 0x1e334d, 8, 6), {
        pos: [side * (0.46 - row * 0.072), 0.24 - row * 0.038, 1.92 + row * 0.20]
      })
    );
  }
  root.add(new THREE.Mesh(mergeParts(staticParts), bodyMat));

  // Mandíbula inferior articulada con surcos ventrales
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.20, 1.65);
  const jawGeo = loftOrganicHull(
    [
      { t: 0.0, rx: 0.52, rPlus: 0.14, rMinus: 0.30 },
      { t: 0.65, rx: 0.42, rPlus: 0.10, rMinus: 0.24 },
      { t: 1.18, rx: 0.22, rPlus: 0.06, rMinus: 0.12 },
      { t: 1.42, rx: 0.06, rPlus: 0.03, rMinus: 0.04 }
    ],
    18,
    (p, _n, _u, theta, out) => {
      const groove = Math.sin(theta) < 0 ? (Math.sin(p.x * 38) > 0.12 ? 0.80 : 0.98) : 0.85;
      out.setHex(Math.sin(theta) > 0.18 ? 0x111f32 : 0xe2e8f0).multiplyScalar(groove);
    },
    { subdivideAxial: 1 }
  );
  jawPivot.add(new THREE.Mesh(jawGeo, limbMat));
  root.add(jawPivot);

  addGlossyEyePair(root, 0.74, 0.05, 1.85, 0.064, 0x0f172a, { scleraHex: 0x1e293b });

  // Aletas pectorales largas características (~1/3 del cuerpo), arqueadas hacia atrás
  const buildPectoral = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.76, -0.18, 0.92);
    const finStations = [
      { t: 0, rx: 0.22, rPlus: 0.068, rMinus: 0.068 },
      { t: 0.75, rx: 0.28, rPlus: 0.058, rMinus: 0.058, offsetCenter: 0.04, scallopLobes: 4, scallopAmp: 0.07 },
      { t: 1.70, rx: 0.19, rPlus: 0.042, rMinus: 0.042, scallopLobes: 4, scallopAmp: 0.09 },
      { t: 2.68, rx: 0.055, rPlus: 0.018, rMinus: 0.018 }
    ];
    const finGeo = loftOrganicHull(finStations, 16, (_p, _n, _u, theta, out) => {
      out.setHex(Math.sin(theta) < 0.08 ? 0xf1f5f9 : 0x162942);
    }, { subdivideAxial: 1 });
    transformGeo(finGeo, { rot: [0, side * (Math.PI * 0.34), side * -0.18] });
    pivot.add(new THREE.Mesh(finGeo, limbMat));
    root.add(pivot);
    return pivot;
  };
  const pecLeft = buildPectoral(-1);
  const pecRight = buildPectoral(1);

  // Cola / Fluke en forma de mariposa hendida articulada
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.02, -2.35);
  const flukeShape = new THREE.Shape();
  flukeShape.moveTo(0, 0.25);
  flukeShape.bezierCurveTo(0.45, 0.22, 1.05, 0.05, 1.38, -0.45);
  flukeShape.bezierCurveTo(0.92, -0.42, 0.36, -0.35, 0.06, -0.22);
  flukeShape.lineTo(0, -0.10);
  flukeShape.lineTo(-0.06, -0.22);
  flukeShape.bezierCurveTo(-0.36, -0.35, -0.92, -0.42, -1.38, -0.45);
  flukeShape.bezierCurveTo(-1.05, 0.05, -0.45, 0.22, 0, 0.25);
  const flukeGeo = transformGeo(
    extrudeShape(flukeShape, 0.06, 0.025, 0x1e293b, 10),
    { rot: [Math.PI * 0.5, 0, 0], pos: [0, 0, -0.42] }
  );
  tailPivot.add(new THREE.Mesh(flukeGeo, limbMat));
  root.add(tailPivot);

  root.userData.parts = { bodyMesh, jawPivot, pecLeft, pecRight, tailPivot };
  return root;
}

export function buildDolphin3D() {
  const root = new THREE.Group();
  const bodyMat = createOrganicAnimalMaterial({
    roughness: 0.22,
    metalness: 0.12,
    rimStrength: 0.30,
    sssColor: 0xbae6fd,
    deformMode: 'cetacean',
    deformSpeed: 5.5,
    deformFreq: 2.1,
    deformAmp: 0.065
  });
  const limbMat = createOrganicAnimalMaterial({ roughness: 0.24, metalness: 0.1, rimStrength: 0.28, sssColor: 0xbae6fd });

  const stations = [
    { t: -1.52, rx: 0.06, rPlus: 0.07, rMinus: 0.06 },
    { t: -0.82, rx: 0.22, rPlus: 0.26, rMinus: 0.21 },
    { t: 0.08, rx: 0.35, rPlus: 0.38, rMinus: 0.33 },
    { t: 0.88, rx: 0.29, rPlus: 0.32, rMinus: 0.28 },
    { t: 1.34, rx: 0.18, rPlus: 0.19, rMinus: 0.15, offsetCenter: 0.03 },
    { t: 1.56, rx: 0.09, rPlus: 0.065, rMinus: 0.06, offsetCenter: -0.05 },
    { t: 1.92, rx: 0.038, rPlus: 0.032, rMinus: 0.032, offsetCenter: -0.06 }
  ];
  const bodyGeo = loftOrganicHull(stations, 26, (_p, _n, _u, theta, out) => {
    const sT = Math.sin(theta);
    out.setHex(sT < -0.14 ? 0xf8fafc : (sT < 0.18 ? 0x6495c4 : 0x1e3a5f));
  }, { subdivideAxial: 2 });
  root.add(new THREE.Mesh(bodyGeo, bodyMat));

  const dShape = new THREE.Shape();
  dShape.moveTo(0, 0);
  dShape.bezierCurveTo(0.14, 0.26, 0.04, 0.44, -0.18, 0.48);
  dShape.bezierCurveTo(-0.08, 0.24, -0.22, 0.06, -0.34, 0);
  dShape.closePath();
  root.add(new THREE.Mesh(
    transformGeo(extrudeShape(dShape, 0.05, 0.015, 0x0369a1, 8), { rot: [0, Math.PI * 0.5, 0], pos: [0, 0.50, -0.05] }),
    bodyMat
  ));

  const mkPec = (s) => {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.34, -0.14, 0.42);
    const fShape = new THREE.Shape();
    fShape.moveTo(0, 0);
    fShape.bezierCurveTo(0.12, 0.18, 0.32, 0.24, 0.42, 0.06);
    fShape.bezierCurveTo(0.24, 0.02, 0.08, -0.08, 0, -0.12);
    const geo = transformGeo(extrudeShape(fShape, 0.04, 0.012, 0x0284c7, 7), {
      scale: [s, 1, 1],
      rot: [0.35, s * -0.4, s * -0.55]
    });
    pivot.add(new THREE.Mesh(geo, limbMat));
    root.add(pivot);
    return pivot;
  };
  const pecLeft = mkPec(-1);
  const pecRight = mkPec(1);

  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.09, 1.44);
  jawPivot.add(new THREE.Mesh(
    transformGeo(rcyl(0.032, 0.065, 0.34, 0xe0f2fe, 10), { rot: [Math.PI * 0.5, 0, 0], pos: [0, 0, 0.16] }),
    limbMat
  ));
  root.add(jawPivot);

  addGlossyEyePair(root, 0.22, 0.08, 1.18, 0.046, 0x0f172a);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0, -1.4);
  const fShape = new THREE.Shape();
  fShape.moveTo(0, 0.12);
  fShape.bezierCurveTo(0.25, 0.08, 0.52, -0.10, 0.58, -0.28);
  fShape.lineTo(0, -0.12);
  fShape.lineTo(-0.58, -0.28);
  fShape.bezierCurveTo(-0.52, -0.10, -0.25, 0.08, 0, 0.12);
  tailPivot.add(new THREE.Mesh(transformGeo(extrudeShape(fShape, 0.04, 0.014, 0x0369a1, 8), { rot: [Math.PI * 0.5, 0, 0], pos: [0, 0, -0.20] }), limbMat));
  root.add(tailPivot);

  root.userData.parts = { jawPivot, pecLeft, pecRight, tailPivot };
  return root;
}

export function buildSeaTurtle3D() {
  const root = new THREE.Group();
  const shellMat = createOrganicAnimalMaterial({ roughness: 0.42, rimStrength: 0.24 });
  const skinMat = createOrganicAnimalMaterial({
    roughness: 0.48,
    rimStrength: 0.22,
    patternMode: 'reptile_scales',
    deformMode: 'breath',
    deformSpeed: 1.8,
    deformAmp: 0.025
  });

  const staticParts = [];
  // Caparazón hidrodinámico + peto ventral crema + quilla marginal
  staticParts.push(
    transformGeo(
      loftOrganicHull(
        [
          { t: -0.92, rx: 0.12, rPlus: 0.08, rMinus: 0.04 },
          { t: -0.45, rx: 0.58, rPlus: 0.32, rMinus: 0.10, scallopLobes: 12, scallopAmp: 0.04 },
          { t: 0.10, rx: 0.72, rPlus: 0.36, rMinus: 0.12, scallopLobes: 12, scallopAmp: 0.04 },
          { t: 0.65, rx: 0.56, rPlus: 0.28, rMinus: 0.10, scallopLobes: 12, scallopAmp: 0.04 },
          { t: 0.90, rx: 0.20, rPlus: 0.10, rMinus: 0.06 }
        ],
        20,
        (_p, _n, _u, theta, out) => {
          out.setHex(Math.sin(theta) < -0.08 ? 0xfef3c7 : 0x365314);
        },
        { subdivideAxial: 1 }
      ),
      { pos: [0, 0.06, 0] }
    )
  );
  // 13 escudos vertebrales, costales y marginales hexagonales en relieve ámbar/carey
  const scuteCoords = [
    [0, 0.35, 0.50, 0.16, 0xd97706],
    [0, 0.39, 0.22, 0.22, 0xb45309],
    [0, 0.40, -0.08, 0.24, 0xd97706],
    [0, 0.36, -0.38, 0.20, 0xb45309],
    [-0.32, 0.30, 0.26, 0.18, 0x4d7c0f],
    [0.32, 0.30, 0.26, 0.18, 0x4d7c0f],
    [-0.36, 0.31, -0.02, 0.19, 0x65a30d],
    [0.36, 0.31, -0.02, 0.19, 0x65a30d],
    [-0.32, 0.28, -0.32, 0.17, 0x4d7c0f],
    [0.32, 0.28, -0.32, 0.17, 0x4d7c0f],
    [-0.48, 0.17, -0.52, 0.12, 0x3f6212],
    [0.48, 0.17, -0.52, 0.12, 0x3f6212],
    [0, 0.19, -0.70, 0.13, 0x3f6212]
  ];
  for (const [sx, sy, sz, sr, hex] of scuteCoords) {
    staticParts.push(
      transformGeo(rcyl(sr * 0.72, sr, 0.075, hex, 6), { pos: [sx, sy, sz] })
    );
  }
  root.add(new THREE.Mesh(mergeParts(staticParts), shellMat));

  // Cabeza y cuello articulados con pico córneo y ojos expresivos
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.08, 0.72);
  headPivot.add(new THREE.Mesh(
    mergeParts([
      loftOrganicHull(
        [
          { t: 0.0, rx: 0.14, rPlus: 0.12, rMinus: 0.12 },
          { t: 0.24, rx: 0.19, rPlus: 0.17, rMinus: 0.15, offsetCenter: 0.04 },
          { t: 0.46, rx: 0.11, rPlus: 0.09, rMinus: 0.08, offsetCenter: 0.01 }
        ],
        16,
        0x65a30d,
        { subdivideAxial: 1 }
      ),
      transformGeo(rbox(0.11, 0.06, 0.12, 0.02, 0xfef3c7, 1), { rot: [0.22, 0, 0], pos: [0, -0.02, 0.44] })
    ]),
    skinMat
  ));
  addGlossyEyePair(headPivot, 0.13, 0.08, 0.30, 0.042, 0x0f172a, { scleraHex: 0x4d7c0f });
  root.add(headPivot);

  // Aletas delanteras en hoz articuladas
  const mkFrontFlipper = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.52, -0.02, 0.45);
    const fs = new THREE.Shape();
    fs.moveTo(0, 0.08);
    fs.bezierCurveTo(side * 0.36, 0.14, side * 0.74, -0.04, side * 0.88, -0.34);
    fs.bezierCurveTo(side * 0.54, -0.34, side * 0.22, -0.18, 0, -0.10);
    const geo = transformGeo(extrudeShape(fs, 0.042, 0.012, 0x65a30d, 8), {
      rot: [Math.PI * 0.5, 0, 0],
      pos: [side * 0.38, 0, -0.10]
    });
    pivot.add(new THREE.Mesh(geo, skinMat));
    root.add(pivot);
    return pivot;
  };
  const flipLeft = mkFrontFlipper(-1);
  const flipRight = mkFrontFlipper(1);

  // Timones traseros articulados
  const mkHindFlipper = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.30, -0.04, -0.78);
    const rs = new THREE.Shape();
    rs.moveTo(0, 0);
    rs.bezierCurveTo(side * 0.16, -0.06, side * 0.26, -0.34, side * 0.14, -0.46);
    rs.bezierCurveTo(side * 0.04, -0.36, -side * 0.04, -0.14, 0, 0);
    const geo = transformGeo(extrudeShape(rs, 0.036, 0.01, 0x4d7c0f, 6), {
      rot: [Math.PI * 0.5, 0, side * 0.22],
      pos: [side * 0.04, 0, -0.04]
    });
    pivot.add(new THREE.Mesh(geo, skinMat));
    root.add(pivot);
    return pivot;
  };
  const hindLeft = mkHindFlipper(-1);
  const hindRight = mkHindFlipper(1);

  root.userData.parts = { headPivot, flipLeft, flipRight, hindLeft, hindRight };
  return root;
}

export function buildBlueFootedBooby3D() {
  const root = new THREE.Group();
  const mat = createOrganicAnimalMaterial({
    roughness: 0.46,
    rimStrength: 0.24,
    patternMode: 'avian_plumage',
    deformMode: 'breath',
    deformSpeed: 2.2,
    deformAmp: 0.015
  });

  // Fuselaje pelágico hidrodinámico y esbelto (piquero estilizado, nada rechoncho)
  const bodyGeo = loftOrganicHull(
    [
      { t: -0.88, rx: 0.04, rPlus: 0.04, rMinus: 0.03 },
      { t: -0.40, rx: 0.12, rPlus: 0.11, rMinus: 0.12 },
      { t: 0.06, rx: 0.155, rPlus: 0.14, rMinus: 0.15 },
      { t: 0.42, rx: 0.13, rPlus: 0.12, rMinus: 0.13, offsetCenter: 0.02 },
      { t: 0.68, rx: 0.085, rPlus: 0.09, rMinus: 0.085, offsetCenter: 0.07 }
    ],
    20,
    (_p, _n, u, theta, out) => {
      out.setHex(Math.sin(theta) > 0.06 && u < 0.72 ? 0x4b3629 : 0xf8fafc);
    },
    { subdivideAxial: 2 }
  );
  root.add(new THREE.Mesh(bodyGeo, mat));

  // Cuello esbelto curvado, cabeza estilizada y pico en daga azul grisáceo
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.11, 0.64);
  headPivot.add(new THREE.Mesh(
    loftOrganicHull(
      [
        { t: -0.04, rx: 0.082, rPlus: 0.086, rMinus: 0.080 },
        { t: 0.16, rx: 0.075, rPlus: 0.080, rMinus: 0.074, offsetCenter: 0.05 },
        { t: 0.34, rx: 0.095, rPlus: 0.105, rMinus: 0.090, offsetCenter: 0.09 },
        { t: 0.50, rx: 0.062, rPlus: 0.062, rMinus: 0.056, offsetCenter: 0.07 }
      ],
      18,
      (p, _n, u, _t, out) => {
        out.setHex(u > 0.48 && Math.sin(p.x * 52) > 0.1 ? 0x94a3b8 : 0xf8fafc);
      },
      { subdivideAxial: 2 }
    ),
    mat
  ));

  const upperBeakPivot = new THREE.Group();
  upperBeakPivot.position.set(0, 0.06, 0.46);
  upperBeakPivot.add(new THREE.Mesh(
    loftOrganicHull(
      [
        { t: 0.0, rx: 0.048, rPlus: 0.042, rMinus: 0.012 },
        { t: 0.18, rx: 0.030, rPlus: 0.026, rMinus: 0.008, offsetCenter: -0.006 },
        { t: 0.38, rx: 0.008, rPlus: 0.009, rMinus: 0.004, offsetCenter: -0.022 }
      ],
      12,
      0x38bdf8,
      { subdivideAxial: 1 }
    ),
    mat
  ));
  const lowerBeakPivot = new THREE.Group();
  lowerBeakPivot.position.set(0, 0.04, 0.46);
  lowerBeakPivot.add(new THREE.Mesh(
    loftOrganicHull(
      [
        { t: 0.0, rx: 0.042, rPlus: 0.010, rMinus: 0.032 },
        { t: 0.18, rx: 0.025, rPlus: 0.008, rMinus: 0.020, offsetCenter: -0.004 },
        { t: 0.35, rx: 0.007, rPlus: 0.004, rMinus: 0.008, offsetCenter: -0.014 }
      ],
      10,
      0x0284c7
    ),
    mat
  ));
  headPivot.add(upperBeakPivot, lowerBeakPivot);
  addGlossyEyePair(headPivot, 0.068, 0.095, 0.36, 0.028, 0xfde047, { scleraHex: 0x0f172a });
  root.add(headPivot);

  // Cola pelágica puntiaguda en cuña (sin tabla gruesa)
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.02, -0.84);
  const tShape = new THREE.Shape();
  tShape.moveTo(0, 0);
  tShape.lineTo(0.11, -0.10);
  tShape.lineTo(0.0, -0.44);
  tShape.lineTo(-0.11, -0.10);
  tShape.closePath();
  tailPivot.add(new THREE.Mesh(
    transformGeo(extrudeShape(tShape, 0.014, 0.005, 0x3b2d23, 6), { rot: [Math.PI * 0.5, 0, 0], pos: [0, 0, -0.02] }),
    mat
  ));
  root.add(tailPivot);

  // Patas azul turquesa esbeltas
  const mkLeg = (s) => {
    const lp = new THREE.Group();
    lp.position.set(s * 0.075, -0.11, -0.22);
    lp.add(new THREE.Mesh(
      mergeParts([
        transformGeo(rcyl(0.019, 0.016, 0.20, 0x06b6d4, 6), { pos: [0, -0.10, 0] }),
        transformGeo(rbox(0.12, 0.020, 0.16, 0.007, 0x06b6d4, 1), { pos: [0, -0.20, 0.04] })
      ]),
      mat
    ));
    root.add(lp);
    return lp;
  };
  const legLeft = mkLeg(-1);
  const legRight = mkLeg(1);

  // Alas pelágicas largas y afiladas de vuelo oceánico
  const leftWing = buildLayeredAvianWing(-1, mat, {
    span: 1.52,
    chord: 0.25,
    rootX: 0.14,
    rootY: 0.06,
    rootZ: 0.18,
    covertHex: 0x5c4033,
    barHex: 0x9a7b63,
    primaryHex: 0x2a1f18
  });
  const rightWing = buildLayeredAvianWing(1, mat, {
    span: 1.52,
    chord: 0.25,
    rootX: 0.14,
    rootY: 0.06,
    rootZ: 0.18,
    covertHex: 0x5c4033,
    barHex: 0x9a7b63,
    primaryHex: 0x2a1f18
  });
  root.add(leftWing.innerPivot, rightWing.innerPivot);

  root.userData.parts = {
    headPivot,
    upperBeakPivot,
    lowerBeakPivot,
    tailPivot,
    legLeft,
    legRight,
    wingLeft: leftWing.innerPivot,
    wingRight: rightWing.innerPivot,
    wingLeftInner: leftWing.innerPivot,
    wingLeftOuter: leftWing.outerPivot,
    wingRightInner: rightWing.innerPivot,
    wingRightOuter: rightWing.outerPivot
  };
  return root;
}

export function buildMarineIguana3D() {
  const root = new THREE.Group();
  const mat = createOrganicAnimalMaterial({
    roughness: 0.65,
    rimStrength: 0.20,
    patternMode: 'reptile_scales',
    deformMode: 'lateral_swim',
    deformSpeed: 4.5,
    deformFreq: 2.0,
    deformAmp: 0.045
  });
  const limbMat = createOrganicAnimalMaterial({ roughness: 0.68, rimStrength: 0.18, patternMode: 'reptile_scales' });

  const bodyParts = [
    loftOrganicHull(
      [
        { t: -0.56, rx: 0.16, rPlus: 0.16, rMinus: 0.14 },
        { t: -0.1, rx: 0.28, rPlus: 0.26, rMinus: 0.22, scallopLobes: 6, scallopAmp: 0.05 },
        { t: 0.38, rx: 0.24, rPlus: 0.22, rMinus: 0.20 },
        { t: 0.62, rx: 0.16, rPlus: 0.15, rMinus: 0.14 }
      ],
      16,
      (p, _n, _u, _t, out) => {
        out.setHex(Math.sin(p.z * 14 + p.x * 12) > 0.4 ? 0x9a3412 : 0x292524);
      },
      { subdivideAxial: 1 }
    )
  ];
  for (let i = 0; i < 10; i++) {
    const h = 0.16 - Math.abs(i - 4) * 0.012;
    bodyParts.push(transformGeo(rcyl(0.005, 0.036, h, 0x57534e, 5), { pos: [0, 0.24, 0.50 - i * 0.12] }));
  }
  root.add(new THREE.Mesh(mergeParts(bodyParts), mat));

  // Cabeza con gorro blanco de sal marina y papada gular
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.04, 0.60);
  headPivot.add(new THREE.Mesh(
    mergeParts([
      loftOrganicHull(
        [
          { t: 0.0, rx: 0.16, rPlus: 0.16, rMinus: 0.14 },
          { t: 0.22, rx: 0.17, rPlus: 0.17, rMinus: 0.14, offsetCenter: 0.04 },
          { t: 0.36, rx: 0.09, rPlus: 0.07, rMinus: 0.07, offsetCenter: 0.01 }
        ],
        14,
        (p, _n, u, _t, out) => {
          out.setHex(u > 0.42 && p.y > 0.07 ? 0xe2e8f0 : 0x292524);
        },
        { subdivideAxial: 1 }
      ),
      transformGeo(smoothSphere(0.08, 0x7c2d12, 8, 6, [0.55, 1.0, 1.3]), { pos: [0, -0.09, 0.14] }),
      transformGeo(rcyl(0.006, 0.032, 0.14, 0xcbd5e1, 5), { pos: [0, 0.20, 0.08] }),
      transformGeo(rcyl(0.006, 0.028, 0.12, 0xcbd5e1, 5), { pos: [0, 0.19, 0.18] })
    ]),
    limbMat
  ));
  addGlossyEyePair(headPivot, 0.13, 0.09, 0.20, 0.036, 0x1c1917);
  root.add(headPivot);

  const mkSprawlLeg = (side, zPos) => {
    const lp = new THREE.Group();
    lp.position.set(side * 0.22, -0.02, zPos);
    lp.add(new THREE.Mesh(
      mergeParts([
        taperedTube([[0, 0, 0], [side * 0.16, -0.02, 0.02], [side * 0.20, -0.18, 0.05]], 0.056, 0.034, 0x44403c, 8, 6),
        transformGeo(rbox(0.14, 0.045, 0.17, 0.015, 0x292524, 1), { pos: [side * 0.22, -0.19, 0.08] })
      ]),
      limbMat
    ));
    root.add(lp);
    return lp;
  };
  const legFL = mkSprawlLeg(-1, 0.34);
  const legFR = mkSprawlLeg(1, 0.34);
  const legHL = mkSprawlLeg(-1, -0.34);
  const legHR = mkSprawlLeg(1, -0.34);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.02, -0.52);
  tailPivot.add(new THREE.Mesh(taperedTube([[0, 0, 0], [0, -0.02, -0.48], [0, -0.03, -1.08]], 0.13, 0.016, 0x1c1917, 10, 7), limbMat));
  root.add(tailPivot);

  root.userData.parts = { headPivot, legFL, legFR, legHL, legHR, tailPivot };
  return root;
}

export function buildSallyLightfootCrab3D() {
  const root = new THREE.Group();
  const mat = createOrganicAnimalMaterial({
    roughness: 0.36,
    metalness: 0.08,
    rimStrength: 0.28,
    patternMode: 'reptile_scales'
  });

  const shell = transformGeo(
    loftOrganicHull(
      [
        { t: -0.36, rx: 0.26, rPlus: 0.10, rMinus: 0.06, scallopLobes: 10, scallopAmp: 0.05 },
        { t: 0.0, rx: 0.48, rPlus: 0.18, rMinus: 0.10, scallopLobes: 10, scallopAmp: 0.06 },
        { t: 0.32, rx: 0.40, rPlus: 0.15, rMinus: 0.08, scallopLobes: 10, scallopAmp: 0.05 },
        { t: 0.42, rx: 0.16, rPlus: 0.07, rMinus: 0.05 }
      ],
      18,
      (p, _n, _u, _t, out) => {
        out.setHex(Math.abs(p.x) < 0.16 && p.y > 0.06 ? 0x38bdf8 : (p.z > 0.08 ? 0xf97316 : 0xef4444));
      },
      { subdivideAxial: 1 }
    ),
    { pos: [0, 0.18, 0] }
  );
  root.add(new THREE.Mesh(shell, mat));
  root.add(createContactShadowDisc(0.55, 0.48, 0.34));

  // Pedúnculos oculares móviles
  const mkEyestalk = (s) => {
    const ep = new THREE.Group();
    ep.position.set(s * 0.15, 0.24, 0.32);
    ep.add(new THREE.Mesh(transformGeo(rcyl(0.025, 0.024, 0.14, 0xfacc15, 6), { pos: [0, 0.07, 0] }), mat));
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.040, 10, 8), new THREE.MeshPhysicalMaterial({ color: 0x090b10, roughness: 0.05, clearcoat: 1 }));
    eye.position.set(0, 0.15, 0.01);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    glint.position.set(s * 0.015, 0.165, 0.032);
    ep.add(eye, glint);
    root.add(ep);
    return ep;
  };
  const eyeL = mkEyestalk(-1);
  const eyeR = mkEyestalk(1);

  // Pinzas delanteras bi-articuladas con dáctilo móvil
  const mkClaw = (s) => {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.30, 0.16, 0.30);
    pivot.add(new THREE.Mesh(
      mergeParts([
        taperedTube([[0, 0, 0], [s * 0.14, 0.02, 0.12], [s * 0.12, 0.0, 0.26]], 0.045, 0.055, 0xf97316, 6, 6),
        transformGeo(smoothSphere(0.10, 0xf97316, 10, 8, [0.85, 0.72, 1.38]), { pos: [s * 0.08, 0.01, 0.34] })
      ]),
      mat
    ));
    const pincerTop = new THREE.Mesh(
      transformGeo(rbox(0.04, 0.035, 0.14, 0.012, 0xfef08a, 1), { pos: [s * 0.04, 0.035, 0.45] }),
      mat
    );
    pivot.add(pincerTop);
    pivot.userData.pincerTop = pincerTop;
    root.add(pivot);
    return pivot;
  };
  const clawLeft = mkClaw(-1);
  const clawRight = mkClaw(1);

  // 8 patas caminadoras articuladas
  const legsLeft = [];
  const legsRight = [];
  for (const s of [-1, 1]) {
    for (let l = 0; l < 4; l++) {
      const zB = 0.16 - l * 0.14;
      const lp = new THREE.Group();
      lp.position.set(s * 0.32, 0.14, zB);
      lp.add(new THREE.Mesh(
        taperedTube(
          [
            [0, 0, 0],
            [s * 0.24, 0.10, -0.02],
            [s * 0.38, -0.12, -0.06]
          ],
          0.038,
          0.015,
          l % 2 === 0 ? 0xdc2626 : 0xf97316,
          7,
          6
        ),
        mat
      ));
      root.add(lp);
      if (s < 0) legsLeft.push(lp);
      else legsRight.push(lp);
    }
  }

  root.userData.parts = { shell: root, eyeL, eyeR, clawLeft, clawRight, legsLeft, legsRight };
  return root;
}

export function buildOctopus3D() {
  const root = new THREE.Group();
  const mat = createOrganicAnimalMaterial({
    roughness: 0.34,
    rimStrength: 0.28,
    sssColor: 0xf0abfc,
    sssStrength: 0.14,
    deformMode: 'breath',
    deformSpeed: 2.6,
    deformAmp: 0.045
  });
  const tentMat = createOrganicAnimalMaterial({
    roughness: 0.36,
    rimStrength: 0.26,
    sssColor: 0xf0abfc,
    sssStrength: 0.12,
    deformMode: 'tentacle_wave',
    deformSpeed: 4.2,
    deformFreq: 4.5,
    deformAmp: 0.075
  });

  const mantle = new THREE.Mesh(
    transformGeo(
      mergeParts([
        loftOrganicHull(
          [
            { t: 0.0, rx: 0.28, rPlus: 0.26, rMinus: 0.26 },
            { t: 0.28, rx: 0.44, rPlus: 0.42, rMinus: 0.42 },
            { t: 0.60, rx: 0.39, rPlus: 0.37, rMinus: 0.37, offsetCenter: -0.05 },
            { t: 0.80, rx: 0.16, rPlus: 0.15, rMinus: 0.15, offsetCenter: -0.08 }
          ],
          20,
          (p, _n, _u, _t, out) => {
            const spot = Math.sin(p.x * 16 + p.y * 12) * Math.cos(p.z * 14) > 0.55;
            out.setHex(spot ? 0xd946ef : 0x7e22ce);
          },
          { axis: 'y', subdivideAxial: 1 }
        ),
        // Sifón lateral característico
        transformGeo(rcyl(0.055, 0.08, 0.20, 0x9333ea, 8), { rot: [0, 0, -0.9], pos: [0.34, 0.16, 0.04] })
      ]),
      { pos: [0, 0.06, 0] }
    ),
    mat
  );
  root.add(mantle);
  addGlossyEyePair(root, 0.24, 0.19, 0.26, 0.065, 0xfacc15, { barPupil: true, scleraHex: 0x581c87 });

  const tentacles = [];
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.position.set(Math.cos(ang) * 0.24, 0.02, Math.sin(ang) * 0.24);
    pivot.rotation.y = -ang;
    const armParts = [
      taperedTube([[0, 0, 0], [0.28, -0.10, 0.04], [0.56, -0.02, -0.03], [0.80, 0.14, 0]], 0.085, 0.018, 0xa855f7, 10, 7)
    ];
    for (let s = 0; s < 5; s++) {
      armParts.push(transformGeo(smoothSphere(0.026, 0xfef3c7, 6, 5), { pos: [0.14 + s * 0.14, -0.08 + s * 0.036, 0] }));
    }
    pivot.add(new THREE.Mesh(mergeParts(armParts), tentMat));
    root.add(pivot);
    tentacles.push(pivot);
  }

  root.userData.parts = { mantle, tentacles };
  return root;
}

export function buildClownfish3D() {
  const root = new THREE.Group();
  const mat = createOrganicAnimalMaterial({
    emissive: 0xea580c,
    emissiveIntensity: 0.18,
    roughness: 0.24,
    rimStrength: 0.28,
    deformMode: 'lateral_swim',
    deformSpeed: 6.8,
    deformFreq: 3.2,
    deformAmp: 0.055
  });

  const bodyGeo = loftOrganicHull(
    [
      { t: -0.48, rx: 0.05, rPlus: 0.11, rMinus: 0.11 },
      { t: -0.15, rx: 0.16, rPlus: 0.24, rMinus: 0.24 },
      { t: 0.22, rx: 0.20, rPlus: 0.26, rMinus: 0.24 },
      { t: 0.46, rx: 0.14, rPlus: 0.16, rMinus: 0.14 },
      { t: 0.60, rx: 0.05, rPlus: 0.06, rMinus: 0.05 }
    ],
    20,
    (p, _n, _u, _t, out) => {
      const z = p.z;
      const d1 = Math.abs(z - (-0.20));
      const d2 = Math.abs(z - 0.12);
      const d3 = Math.abs(z - 0.40);
      const white = d1 < 0.045 || d2 < 0.052 || d3 < 0.040;
      const outline = !white && (d1 < 0.072 || d2 < 0.080 || d3 < 0.065);
      out.setHex(white ? 0xffffff : (outline ? 0x0f172a : 0xff5500));
    },
    { subdivideAxial: 4 }
  );
  root.add(new THREE.Mesh(bodyGeo, mat));

  const dShape = new THREE.Shape();
  dShape.moveTo(0.18, 0);
  dShape.bezierCurveTo(0.08, 0.22, -0.18, 0.24, -0.26, 0);
  root.add(new THREE.Mesh(
    transformGeo(extrudeShape(dShape, 0.03, 0.008, 0xff5500, 6), { rot: [0, Math.PI * 0.5, 0], pos: [0, 0.24, 0.02] }),
    mat
  ));

  const mkPec = (s) => {
    const pp = new THREE.Group();
    pp.position.set(s * 0.18, -0.04, 0.16);
    pp.add(new THREE.Mesh(
      transformGeo(rbox(0.03, 0.15, 0.18, 0.008, 0xfdba74, 1), { rot: [0, s * 0.35, s * -0.35], pos: [s * 0.04, 0, -0.05] }),
      mat
    ));
    root.add(pp);
    return pp;
  };
  const pecLeft = mkPec(-1);
  const pecRight = mkPec(1);
  addGlossyEyePair(root, 0.11, 0.05, 0.46, 0.034, 0x0f172a);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0, -0.46);
  const tShape = new THREE.Shape();
  tShape.moveTo(0, 0.06);
  tShape.bezierCurveTo(-0.22, 0.22, -0.28, -0.22, 0, -0.06);
  tailPivot.add(new THREE.Mesh(transformGeo(extrudeShape(tShape, 0.03, 0.008, 0xff5500, 6), { rot: [0, Math.PI * 0.5, 0], pos: [0, 0, -0.12] }), mat));
  root.add(tailPivot);

  root.userData.parts = { pecLeft, pecRight, tailPivot };
  return root;
}

export function buildJellyfish3D() {
  const root = new THREE.Group();
  const bellMat = createOrganicAnimalMaterial({
    physical: true,
    color: 0xd8b4fe,
    emissive: 0x9333ea,
    emissiveIntensity: 0.65,
    roughness: 0.10,
    transmission: 0.35,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    deformMode: 'bell_pulse',
    deformSpeed: 3.4,
    deformAmp: 0.16
  });

  const bellGeo = loftOrganicHull(
    [
      { t: 0.05, rx: 0.44, rPlus: 0.44, rMinus: 0.44, scallopLobes: 12, scallopAmp: 0.08 },
      { t: 0.24, rx: 0.46, rPlus: 0.46, rMinus: 0.46, scallopLobes: 12, scallopAmp: 0.04 },
      { t: 0.46, rx: 0.32, rPlus: 0.32, rMinus: 0.32 },
      { t: 0.56, rx: 0.08, rPlus: 0.08, rMinus: 0.08 }
    ],
    24,
    0xe879f9,
    { axis: 'y', subdivideAxial: 1, closeEnd: true }
  );
  const bell = new THREE.Mesh(bellGeo, bellMat);
  root.add(bell);

  const core = new THREE.Mesh(
    smoothSphere(0.16, 0x38bdf8, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.82 })
  );
  core.position.set(0, 0.24, 0);
  root.add(core);

  // 4 brazos orales centrales fruncidos + 12 tentáculos marginales bioluminiscentes
  const tentMat = new THREE.MeshStandardMaterial({
    color: 0xf472b6,
    emissive: 0xdb2777,
    emissiveIntensity: 0.58,
    roughness: 0.24
  });
  const oralArms = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const op = new THREE.Group();
    op.position.set(Math.cos(a) * 0.09, 0.14, Math.sin(a) * 0.09);
    const armGeo = taperedTube([[0, 0, 0], [0.06, -0.22, 0.04], [-0.05, -0.46, -0.04], [0.03, -0.68, 0.03]], 0.048, 0.010, 0xc084fc, 8, 5);
    op.add(new THREE.Mesh(armGeo, tentMat));
    root.add(op);
    oralArms.push(op);
  }

  const tentacles = [];
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const tPivot = new THREE.Group();
    tPivot.position.set(Math.cos(ang) * 0.28, 0.08, Math.sin(ang) * 0.28);
    const tGeo = taperedTube([[0, 0, 0], [0.04, -0.25, 0.03], [-0.04, -0.54, -0.02], [0.02, -0.82, 0.02]], 0.022, 0.005, 0xf472b6, 8, 5);
    tPivot.add(new THREE.Mesh(tGeo, tentMat));
    root.add(tPivot);
    tentacles.push(tPivot);
  }
  root.userData.parts = { bell, core, oralArms, tentacles };
  return root;
}

export function buildFlyingFish3D() {
  const root = new THREE.Group();
  const mat = createOrganicAnimalMaterial({
    roughness: 0.20,
    metalness: 0.34,
    rimStrength: 0.28,
    deformMode: 'lateral_swim',
    deformSpeed: 8.5,
    deformFreq: 3.4,
    deformAmp: 0.045
  });
  const bodyGeo = loftOrganicHull(
    [
      { t: -0.45, rx: 0.04, rPlus: 0.06, rMinus: 0.06 },
      { t: 0.0, rx: 0.14, rPlus: 0.15, rMinus: 0.14 },
      { t: 0.38, rx: 0.09, rPlus: 0.09, rMinus: 0.08 }
    ],
    16,
    (_p, _n, _u, theta, out) => {
      out.setHex(Math.sin(theta) > 0 ? 0x1d4ed8 : 0xe2e8f0);
    }
  );
  root.add(new THREE.Mesh(bodyGeo, mat));
  addGlossyEyePair(root, 0.08, 0.04, 0.28, 0.032, 0x0f172a);

  const wingMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x0284c7,
    emissiveIntensity: 0.38,
    transparent: true,
    opacity: 0.86,
    side: THREE.DoubleSide
  });
  const wShape = new THREE.Shape();
  wShape.moveTo(0, 0.08);
  wShape.bezierCurveTo(0.32, 0.10, 0.68, -0.06, 0.78, -0.24);
  wShape.bezierCurveTo(0.45, -0.22, 0.18, -0.10, 0, -0.06);
  const wGeoL = transformGeo(extrudeShape(wShape, 0.015, 0.004, 0x7dd3fc, 6), { scale: [-1, 1, 1], rot: [Math.PI * 0.5, 0, 0.12], pos: [-0.36, 0.04, 0] });
  const wGeoR = transformGeo(extrudeShape(wShape, 0.015, 0.004, 0x7dd3fc, 6), { rot: [Math.PI * 0.5, 0, -0.12], pos: [0.36, 0.04, 0] });
  const wingLeft = new THREE.Mesh(wGeoL, wingMat);
  const wingRight = new THREE.Mesh(wGeoR, wingMat);
  root.add(wingLeft, wingRight);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0, -0.44);
  const tShape = new THREE.Shape();
  tShape.moveTo(0, 0.04);
  tShape.bezierCurveTo(-0.18, 0.18, -0.24, -0.22, 0, -0.04);
  tailPivot.add(new THREE.Mesh(transformGeo(extrudeShape(tShape, 0.015, 0.004, 0x38bdf8, 6), { rot: [0, Math.PI * 0.5, 0], pos: [0, 0, -0.1] }), mat));
  root.add(tailPivot);

  root.userData.parts = { wingLeft, wingRight, tailPivot };
  return root;
}

// ============================================================================
// PERSONAJES ARTICULADOS & FAUNA DE SELVA (SPARROW + PELICAN CAMPUS INSPIRED)
// ============================================================================

export function buildCaptainPelican3D() {
  const root = new THREE.Group();
  const fallbackGroup = new THREE.Group();
  root.add(fallbackGroup);

  const mat = createOrganicAnimalMaterial({
    roughness: 0.52,
    rimStrength: 0.24,
    sssColor: 0xffedd5,
    sssStrength: 0.12,
    patternMode: 'avian_plumage',
    deformMode: 'breath',
    deformSpeed: 2.0,
    deformAmp: 0.02
  });

  const staticParts = [];
  staticParts.push(
    transformGeo(
      loftOrganicHull(
        [
          { t: 0.18, rx: 0.13, rPlus: 0.14, rMinus: 0.14 },
          { t: 0.48, rx: 0.31, rPlus: 0.34, rMinus: 0.30, offsetCenter: 0.04 },
          { t: 0.92, rx: 0.34, rPlus: 0.36, rMinus: 0.32, offsetCenter: 0.10 },
          { t: 1.28, rx: 0.20, rPlus: 0.22, rMinus: 0.18, offsetCenter: 0.16 },
          { t: 1.48, rx: 0.14, rPlus: 0.15, rMinus: 0.14, offsetCenter: 0.20 }
        ],
        22,
        (p, _n, u, _t, out) => {
          out.setHex(p.z < -0.10 && u < 0.72 ? 0xcbd5e1 : 0xfff8eb);
        },
        { axis: 'y', subdivideAxial: 2 }
      ),
      { rot: [0.16, 0, 0] }
    ),
    transformGeo(rcyl(0.18, 0.22, 0.14, 0x1e3a8a, 14), { pos: [0, 1.24, 0.16] }),
    transformGeo(rbox(0.18, 0.045, 0.13, 0.015, 0xfbbf24, 1), { rot: [0, 0, 0.18], pos: [-0.28, 1.12, 0.12] }),
    transformGeo(rbox(0.18, 0.045, 0.13, 0.015, 0xfbbf24, 1), { rot: [0, 0, -0.18], pos: [0.28, 1.12, 0.12] })
  );
  for (let f = -2; f <= 2; f++) {
    staticParts.push(
      transformGeo(rbox(0.11, 0.035, 0.44, 0.012, f % 2 === 0 ? 0x64748b : 0xf1f5f9, 1), {
        rot: [-0.28, f * 0.14, 0],
        pos: [f * 0.06, 0.36, -0.44]
      })
    );
  }
  for (const s of [-1, 1]) {
    staticParts.push(
      transformGeo(rcyl(0.048, 0.040, 0.32, 0xea580c, 8), { pos: [s * 0.14, 0.16, 0.02] }),
      transformGeo(rbox(0.18, 0.036, 0.24, 0.012, 0xf97316, 1), { pos: [s * 0.14, 0.02, 0.10] })
    );
  }
  fallbackGroup.add(new THREE.Mesh(mergeParts(staticParts), mat));

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.44, 0.24);
  const headParts = [
    loftOrganicHull(
      [
        { t: -0.10, rx: 0.16, rPlus: 0.16, rMinus: 0.16 },
        { t: 0.06, rx: 0.22, rPlus: 0.24, rMinus: 0.22, offsetCenter: 0.04 },
        { t: 0.24, rx: 0.19, rPlus: 0.20, rMinus: 0.19, offsetCenter: 0.02 },
        { t: 0.34, rx: 0.11, rPlus: 0.11, rMinus: 0.11 }
      ],
      18,
      0xfffbf2,
      { axis: 'y', subdivideAxial: 2 }
    ),
    transformGeo(rcyl(0.21, 0.19, 0.11, 0x1e3a8a, 16), { pos: [0, 0.27, 0.01] }),
    transformGeo(rcyl(0.25, 0.22, 0.08, 0xf8fafc, 16), { pos: [0, 0.35, 0.0] }),
    transformGeo(rcyl(0.20, 0.20, 0.035, 0xfbbf24, 16), { pos: [0, 0.30, 0.01] }),
    transformGeo(rbox(0.30, 0.035, 0.20, 0.012, 0x0f172a, 1), { rot: [0.16, 0, 0], pos: [0, 0.21, 0.20] }),
    transformGeo(smoothSphere(0.045, 0xfbbf24, 8, 6), { pos: [0, 0.30, 0.21] })
  ];
  headPivot.add(new THREE.Mesh(mergeParts(headParts), mat));
  addGlossyEyePair(headPivot, 0.15, 0.09, 0.17, 0.048, 0x0ea5e9, { scleraHex: 0xf8fafc });

  const upperBeakPivot = new THREE.Group();
  upperBeakPivot.position.set(0, -0.01, 0.18);
  upperBeakPivot.add(new THREE.Mesh(
    loftOrganicHull(
      [
        { t: 0.0, rx: 0.10, rPlus: 0.08, rMinus: 0.035, offsetCenter: 0.03 },
        { t: 0.38, rx: 0.085, rPlus: 0.06, rMinus: 0.025, offsetCenter: 0.01 },
        { t: 0.78, rx: 0.06, rPlus: 0.045, rMinus: 0.02, offsetCenter: 0.0 },
        { t: 0.94, rx: 0.025, rPlus: 0.032, rMinus: 0.045, offsetCenter: -0.045 }
      ],
      14,
      (_p, _n, u, _t, out) => {
        out.setHex(u > 0.85 ? 0xe11d48 : (u > 0.5 ? 0xf59e0b : 0xfde68a));
      },
      { subdivideAxial: 1 }
    ),
    mat
  ));
  headPivot.add(upperBeakPivot);

  const pouchMat = createStudioMaterial({ roughness: 0.42, rimStrength: 0.32, sssColor: 0xfdba74, sssStrength: 0.28 });
  const pouchMesh = new THREE.Mesh(
    loftOrganicHull(
      [
        { t: 0.14, rx: 0.11, rPlus: 0.05, rMinus: 0.16 },
        { t: 0.48, rx: 0.14, rPlus: 0.04, rMinus: 0.24 },
        { t: 0.84, rx: 0.085, rPlus: 0.03, rMinus: 0.14 },
        { t: 1.04, rx: 0.025, rPlus: 0.02, rMinus: 0.04 }
      ],
      16,
      0xfbbf24,
      { subdivideAxial: 1 }
    ),
    pouchMat
  );
  pouchMesh.position.set(0, -0.04, 0.02);
  headPivot.add(pouchMesh);
  fallbackGroup.add(headPivot);

  const leftWing = buildLayeredAvianWing(-1, mat, { span: 0.72, chord: 0.28, rootX: 0.28, rootY: 0.94, rootZ: 0.06, covertHex: 0xf8fafc, barHex: 0xcbd5e1, primaryHex: 0x334155 });
  const rightWing = buildLayeredAvianWing(1, mat, { span: 0.72, chord: 0.28, rootX: 0.28, rootY: 0.94, rootZ: 0.06, covertHex: 0xf8fafc, barHex: 0xcbd5e1, primaryHex: 0x334155 });
  leftWing.innerPivot.rotation.set(0, 1.15, -0.14);
  rightWing.innerPivot.rotation.set(0, -1.15, 0.14);
  leftWing.outerPivot.rotation.y = -0.35;
  rightWing.outerPivot.rotation.y = 0.35;
  fallbackGroup.add(leftWing.innerPivot, rightWing.innerPivot);

  root.userData.fallbackGroup = fallbackGroup;
  root.userData.parts = {
    headPivot,
    upperBeakPivot,
    wingLeft: leftWing.innerPivot,
    wingRight: rightWing.innerPivot,
    wingLeftInner: leftWing.innerPivot,
    wingLeftOuter: leftWing.outerPivot,
    wingRightInner: rightWing.innerPivot,
    wingRightOuter: rightWing.outerPivot,
    pouchMesh
  };
  return root;
}

/**
 * Actualiza asíncronamente al Capitán Pelícano con la armadura `pelican_hero_v3.glb`
 * local offline y gorra naval de capitán cuando corre en navegador / WebView.
 */
export function attachCaptainPelicanGLBUpgrade(pelicanRoot) {
  if (!pelicanRoot || !_canLoadRelativeGLB()) return Promise.resolve(false);
  return loadLocalGLTFModel(LOCAL_GLB_PATHS.pelican).then((gltf) => {
    if (!gltf || !gltf.scene) return false;
    const armSrc = gltf.scene.getObjectByName('Pelican_Armature');
    if (!armSrc) return false;

    const glbContainer = new THREE.Group();
    glbContainer.scale.setScalar(1.38);
    glbContainer.position.set(0, 0.76, 0);
    glbContainer.rotation.y = Math.PI;

    const armClone = SkeletonUtils.clone(armSrc);
    const bones = {};
    const boneRest = {};
    armClone.updateMatrixWorld(true);
    const invArmWorld = armClone.matrixWorld.clone().invert();

    armClone.traverse((node) => {
      if (node.isSkinnedMesh || node.isMesh) {
        node.frustumCulled = false;
        if (node.isSkinnedMesh && node.skeleton && !node.skeleton.boneTexture) {
          node.skeleton.computeBoneTexture();
        }
      }
      if (node.isBone) {
        bones[node.name] = node;
        const armRestMat = node.matrixWorld.clone().premultiply(invArmWorld);
        const p = new THREE.Vector3();
        const q = new THREE.Quaternion();
        const s = new THREE.Vector3();
        armRestMat.decompose(p, q, s);
        boneRest[node.name] = {
          localQuat: node.quaternion.clone(),
          armQuat: q,
          invArmQuat: q.clone().invert(),
          invArmRestMat: armRestMat.clone().invert()
        };
      }
    });
    glbContainer.add(armClone);

    // Gorra naval del Capitán anclada directamente al hueso Head
    if (bones.Head && boneRest.Head) {
      const crownSocket = new THREE.Group();
      const capMat4 = new THREE.Matrix4().makeTranslation(0.0, 0.5572, -0.192).premultiply(boneRest.Head.invArmRestMat);
      capMat4.decompose(crownSocket.position, crownSocket.quaternion, crownSocket.scale);
      const navCap = new THREE.Mesh(
        mergeParts([
          transformGeo(rcyl(0.11, 0.095, 0.055, 0x1e3a8a, 14), { pos: [0, 0.03, 0] }),
          transformGeo(rcyl(0.13, 0.115, 0.04, 0xf8fafc, 14), { pos: [0, 0.072, 0] }),
          transformGeo(rcyl(0.105, 0.105, 0.018, 0xfbbf24, 14), { pos: [0, 0.048, 0] }),
          transformGeo(rbox(0.15, 0.018, 0.095, 0.008, 0x0f172a, 1), { rot: [-0.18, 0, 0], pos: [0, 0.01, -0.095] }),
          transformGeo(smoothSphere(0.025, 0xfbbf24, 8, 6), { pos: [0, 0.052, -0.10] })
        ]),
        createStudioMaterial({ roughness: 0.42, rimStrength: 0.25 })
      );
      crownSocket.add(navCap);
      bones.Head.add(crownSocket);
    }

    // Pies palmeados y alas articuladas del GLB
    const wingL = new THREE.Group();
    const wingR = new THREE.Group();
    if (bones.Chest) {
      wingL.position.set(-0.126, 0.138, -0.115);
      wingR.position.set(0.126, 0.138, -0.115);
      glbContainer.add(wingL, wingR);
    }
    for (const [side, wGrp] of [['L', wingL], ['R', wingR]]) {
      for (const prefix of ['Pelican_Wing_Humerus_', 'Pelican_Wing_Fore_', 'Pelican_Wing_Primaries_', 'Pelican_Thigh_', 'Pelican_Shin_', 'Pelican_Foot_']) {
        const part = gltf.scene.getObjectByName(prefix + side);
        if (part) {
          const pc = part.clone(true);
          if (prefix.includes('Wing')) {
            pc.position.set(0, 0, 0);
            wGrp.add(pc);
          } else {
            pc.position.set(0, -0.25, 0);
            glbContainer.add(pc);
          }
        }
      }
    }

    if (pelicanRoot.userData.fallbackGroup) {
      pelicanRoot.userData.fallbackGroup.visible = false;
    }
    pelicanRoot.add(glbContainer);
    pelicanRoot.userData.glbPelican = { glbContainer, bones, boneRest, wingL, wingR };
    return true;
  });
}

/**
 * Niño Explorador 3D esculpido (portado de Sparrow Sim NPCManager.ts):
 * Cabeza con nariz, orejas, mejillas sonrosadas, cejas, pelo festoneado y sombrero safari,
 * torso Hermite con chaleco, botones, mochila con cantimplora y antena de radio.
 */
export function buildExplorerKid3D(shirtHex = 0x0ea5e9, vestHex = 0x059669) {
  const root = new THREE.Group();
  const mat = createStudioMaterial({ roughness: 0.62, rimStrength: 0.22, sssColor: 0xfed7aa, sssStrength: 0.1 });
  const skinHex = 0xfdba74;
  const hairHex = 0x451a03;

  const mkLeg = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.13, 0.45, 0);
    const legGeo = mergeParts([
      transformGeo(rcyl(0.085, 0.068, 0.32, 0xca8a04, 10), { pos: [0, -0.16, 0] }),
      transformGeo(rbox(0.15, 0.12, 0.24, 0.04, 0x78350f, 1), { pos: [0, -0.37, 0.04] }),
      transformGeo(rbox(0.16, 0.04, 0.25, 0.015, 0x292524, 1), { pos: [0, -0.42, 0.04] })
    ]);
    pivot.add(new THREE.Mesh(legGeo, mat));
    root.add(pivot);
    return pivot;
  };
  const legLeft = mkLeg(-1);
  const legRight = mkLeg(1);

  // Torso Hermite + chaleco guardaparque + botones dorados + mochila con cantimplora
  const torsoParts = [
    loftOrganicHull(
      [
        { t: 0.42, rx: 0.21, rPlus: 0.14, rMinus: 0.14 },
        { t: 0.62, rx: 0.22, rPlus: 0.15, rMinus: 0.15 },
        { t: 0.88, rx: 0.24, rPlus: 0.16, rMinus: 0.15 },
        { t: 0.96, rx: 0.13, rPlus: 0.11, rMinus: 0.11 }
      ],
      16,
      (p, _n, u, _t, out) => {
        if (u > 0.72 && Math.abs(p.x) < 0.09 && p.z > 0.06) out.setHex(shirtHex);
        else out.setHex(vestHex);
      },
      { axis: 'y', subdivideAxial: 1 }
    ),
    transformGeo(rcyl(0.10, 0.13, 0.10, 0xf97316, 12), { pos: [0, 0.96, 0.01] }), // pañuelo cuello
    transformGeo(rbox(0.32, 0.36, 0.18, 0.05, 0xb45309, 1), { pos: [0, 0.70, -0.18] }), // mochila
    transformGeo(rcyl(0.06, 0.06, 0.30, 0x10b981, 8), { rot: [0, 0, Math.PI * 0.5], pos: [0, 0.90, -0.20] }), // aislante enrollado
    transformGeo(rcyl(0.012, 0.014, 0.22, 0x94a3b8, 6), { pos: [0.11, 0.96, -0.20] }) // antena
  ];
  for (let b = 0; b < 3; b++) {
    torsoParts.push(transformGeo(smoothSphere(0.024, 0xfbbf24, 6, 5), { pos: [0, 0.55 + b * 0.11, 0.155] }));
  }
  root.add(new THREE.Mesh(mergeParts(torsoParts), mat));

  const antennaTip = new THREE.Mesh(
    new THREE.SphereGeometry(0.045, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.1 })
  );
  antennaTip.position.set(0.11, 1.09, -0.20);
  root.add(antennaTip);

  const mkArm = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.27, 0.88, 0);
    const armGeo = mergeParts([
      transformGeo(rcyl(0.072, 0.056, 0.26, shirtHex, 10), { pos: [0, -0.12, 0] }),
      transformGeo(smoothSphere(0.058, skinHex, 8, 6), { pos: [0, -0.27, 0.02] })
    ]);
    pivot.add(new THREE.Mesh(armGeo, mat));
    root.add(pivot);
    return pivot;
  };
  const armLeft = mkArm(-1);
  const armRight = mkArm(1);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.02, 0);
  const headParts = [
    transformGeo(
      loftOrganicHull(
        [
          { t: 0.0, rx: 0.10, rPlus: 0.10, rMinus: 0.10 },
          { t: 0.14, rx: 0.22, rPlus: 0.21, rMinus: 0.22, offsetCenter: 0.01 },
          { t: 0.28, rx: 0.21, rPlus: 0.20, rMinus: 0.22 },
          { t: 0.36, rx: 0.08, rPlus: 0.08, rMinus: 0.08 }
        ],
        18,
        (p, _n, _u, _t, out) => {
          const blush = p.z > 0.14 && p.y > 0.09 && p.y < 0.18 && Math.abs(p.x) > 0.08;
          out.setHex(blush ? 0xfb927a : skinHex);
        },
        { axis: 'y', subdivideAxial: 1 }
      ),
      { pos: [0, 0, 0] }
    ),
    transformGeo(smoothSphere(0.04, skinHex, 8, 6), { pos: [0, 0.15, 0.21] }), // nariz
    transformGeo(rbox(0.05, 0.08, 0.03, 0.015, skinHex, 1), { pos: [-0.21, 0.15, 0] }),
    transformGeo(rbox(0.05, 0.08, 0.03, 0.015, skinHex, 1), { pos: [0.21, 0.15, 0] }),
    // Casquete de pelo festoneado + sombrero explorador con ala ancha y cinta verde
    transformGeo(buildScallopedFoliagePadGeometry(0.24, 0.14, 0.24, hairHex, 7, 0.2), { pos: [0, 0.26, -0.02] }),
    transformGeo(rcyl(0.36, 0.38, 0.04, 0xd97706, 18), { pos: [0, 0.29, 0] }),
    transformGeo(rcyl(0.18, 0.22, 0.15, 0xb45309, 16), { pos: [0, 0.38, 0] }),
    transformGeo(rcyl(0.225, 0.225, 0.04, vestHex, 16), { pos: [0, 0.33, 0] })
  ];
  headPivot.add(new THREE.Mesh(mergeParts(headParts), mat));
  addGlossyEyePair(headPivot, 0.082, 0.17, 0.185, 0.034, 0x0f172a);
  root.add(headPivot);
  root.add(createContactShadowDisc(0.36, 0.36, 0.34));

  root.userData.parts = { headPivot, armLeft, armRight, legLeft, legRight, antennaTip };
  return root;
}

export function buildToucan3D() {
  const root = new THREE.Group();
  const mat = createOrganicAnimalMaterial({
    roughness: 0.44,
    rimStrength: 0.28,
    patternMode: 'avian_plumage',
    deformMode: 'breath',
    deformSpeed: 2.4,
    deformAmp: 0.018
  });

  // Tronco musgoso de percha + patas cigodáctilas esbeltas + sombra de contacto
  const perchParts = [
    transformGeo(rcyl(0.12, 0.14, 0.54, 0x5c4033, 10), { rot: [0, 0, Math.PI * 0.5], pos: [0, 0.02, 0.0] })
  ];
  for (const s of [-1, 1]) {
    perchParts.push(
      transformGeo(rcyl(0.024, 0.020, 0.19, 0x64748b, 6), { pos: [s * 0.075, 0.11, 0.0] }),
      taperedTube([[s * 0.075, 0.04, 0.0], [s * 0.09, 0.06, 0.09], [s * 0.09, 0.01, 0.12]], 0.013, 0.007, 0x64748b, 6, 5),
      taperedTube([[s * 0.075, 0.04, 0.0], [s * 0.06, 0.06, -0.07], [s * 0.06, 0.01, -0.09]], 0.013, 0.007, 0x64748b, 6, 5)
    );
  }
  root.add(new THREE.Mesh(mergeParts(perchParts), createStudioMaterial({ roughness: 0.78 })));
  root.add(createContactShadowDisc(0.38, 0.44, 0.36));

  // Cuerpo estilizado inclinado hacia adelante (ave arborícola esbelta, no esférica)
  const bodyGeo = transformGeo(
    loftOrganicHull(
      [
        { t: 0.14, rx: 0.09, rPlus: 0.11, rMinus: 0.10 },
        { t: 0.42, rx: 0.16, rPlus: 0.175, rMinus: 0.165, offsetCenter: 0.02 },
        { t: 0.72, rx: 0.145, rPlus: 0.16, rMinus: 0.145, offsetCenter: 0.03 },
        { t: 0.88, rx: 0.095, rPlus: 0.10, rMinus: 0.095, offsetCenter: 0.03 }
      ],
      22,
      (p, _n, u, _t, out) => {
        if (p.z > 0.05 && u > 0.42 && u < 0.90) out.setHex(0xfde047);
        else if (p.z > 0.05 && u >= 0.30 && u <= 0.42) out.setHex(0xf97316);
        else if (p.z < -0.06 && u < 0.24) out.setHex(0xe11d48);
        else out.setHex(0x0f172a);
      },
      { axis: 'y', subdivideAxial: 2 }
    ),
    { rot: [0.34, 0, 0], pos: [0, 0.08, -0.06] }
  );
  root.add(new THREE.Mesh(bodyGeo, mat));

  // Cabeza articulada + anillo orbital azul + pico arcoíris largo bi-articulado
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.78, 0.20);
  headPivot.add(new THREE.Mesh(
    loftOrganicHull(
      [
        { t: -0.05, rx: 0.105, rPlus: 0.11, rMinus: 0.105 },
        { t: 0.08, rx: 0.125, rPlus: 0.135, rMinus: 0.12, offsetCenter: 0.025 },
        { t: 0.21, rx: 0.08, rPlus: 0.085, rMinus: 0.08, offsetCenter: 0.01 }
      ],
      18,
      (p, _n, u, _t, out) => {
        out.setHex(p.z > 0.03 && u < 0.50 ? 0xfde047 : 0x0f172a);
      },
      { axis: 'y', subdivideAxial: 2 }
    ),
    mat
  ));
  addGlossyEyePair(headPivot, 0.10, 0.055, 0.08, 0.038, 0x0ea5e9, { scleraHex: 0x0284c7 });

  const upperBeakPivot = new THREE.Group();
  upperBeakPivot.position.set(0, 0.035, 0.105);
  upperBeakPivot.add(new THREE.Mesh(
    loftOrganicHull(
      [
        { t: 0.0, rx: 0.078, rPlus: 0.095, rMinus: 0.018, offsetCenter: 0.018 },
        { t: 0.30, rx: 0.068, rPlus: 0.082, rMinus: 0.015, offsetCenter: 0.008 },
        { t: 0.58, rx: 0.044, rPlus: 0.056, rMinus: 0.012, offsetCenter: -0.024 },
        { t: 0.74, rx: 0.014, rPlus: 0.020, rMinus: 0.010, offsetCenter: -0.072 }
      ],
      16,
      (p, _n, u, _t, out) => {
        out.setHex(u > 0.78 ? 0x1e293b : (u > 0.56 ? 0xef4444 : (p.y > 0.04 ? 0xfbbf24 : 0x22c55e)));
      },
      { subdivideAxial: 2 }
    ),
    mat
  ));
  const lowerBeakPivot = new THREE.Group();
  lowerBeakPivot.position.set(0, -0.005, 0.105);
  lowerBeakPivot.add(new THREE.Mesh(
    loftOrganicHull(
      [
        { t: 0.0, rx: 0.070, rPlus: 0.015, rMinus: 0.048 },
        { t: 0.34, rx: 0.056, rPlus: 0.012, rMinus: 0.038 },
        { t: 0.65, rx: 0.014, rPlus: 0.008, rMinus: 0.015, offsetCenter: -0.028 }
      ],
      12,
      (_p, _n, u, _t, out) => {
        out.setHex(u > 0.75 ? 0xef4444 : 0xf97316);
      },
      { subdivideAxial: 1 }
    ),
    mat
  ));
  headPivot.add(upperBeakPivot, lowerBeakPivot);
  root.add(headPivot);

  // Cola esbelta alargada en ángulo diagonal posterior
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.24, -0.18);
  const tailParts = [];
  for (let i = -2; i <= 2; i++) {
    tailParts.push(
      transformGeo(rbox(0.055, 0.016, 0.54, 0.006, i === 0 ? 0x0f172a : 0x1e293b, 1), {
        rot: [-0.42, i * 0.08, 0],
        pos: [i * 0.024, -0.12, -0.24]
      })
    );
  }
  tailPivot.add(new THREE.Mesh(mergeParts(tailParts), mat));
  root.add(tailPivot);

  const leftWing = buildLayeredAvianWing(-1, mat, {
    span: 0.64,
    chord: 0.22,
    rootX: 0.15,
    rootY: 0.54,
    rootZ: 0.06,
    covertHex: 0x0f172a,
    barHex: 0x334155,
    primaryHex: 0x1e293b
  });
  const rightWing = buildLayeredAvianWing(1, mat, {
    span: 0.64,
    chord: 0.22,
    rootX: 0.15,
    rootY: 0.54,
    rootZ: 0.06,
    covertHex: 0x0f172a,
    barHex: 0x334155,
    primaryHex: 0x1e293b
  });
  leftWing.innerPivot.rotation.set(0, 1.18, -0.14);
  rightWing.innerPivot.rotation.set(0, -1.18, 0.14);
  leftWing.outerPivot.rotation.y = -0.38;
  rightWing.outerPivot.rotation.y = 0.38;
  root.add(leftWing.innerPivot, rightWing.innerPivot);

  root.userData.parts = {
    headPivot,
    head: headPivot,
    upperBeakPivot,
    lowerBeakPivot,
    tailPivot,
    wingLeft: leftWing.innerPivot,
    wingRight: rightWing.innerPivot,
    wingLeftInner: leftWing.innerPivot,
    wingLeftOuter: leftWing.outerPivot,
    wingRightInner: rightWing.innerPivot,
    wingRightOuter: rightWing.outerPivot
  };
  return root;
}

export function buildHowlerMonkey3D() {
  const root = new THREE.Group();
  const mat = createOrganicAnimalMaterial({
    roughness: 0.68,
    rimStrength: 0.22,
    deformMode: 'breath',
    deformSpeed: 2.0,
    deformAmp: 0.025
  });

  // Base de tronco + sombra de contacto
  root.add(
    new THREE.Mesh(
      transformGeo(rcyl(0.14, 0.16, 0.65, 0x5c4033, 10), { rot: [0, 0, Math.PI * 0.5], pos: [0, 0.02, 0.02] }),
      createStudioMaterial({ roughness: 0.85 })
    )
  );
  root.add(createContactShadowDisc(0.45, 0.45, 0.36));

  // Torso peludo agazapado naturalmente hacia adelante sobre la rama
  root.add(new THREE.Mesh(
    transformGeo(
      loftOrganicHull(
        [
          { t: 0.14, rx: 0.16, rPlus: 0.18, rMinus: 0.16 },
          { t: 0.44, rx: 0.23, rPlus: 0.24, rMinus: 0.21, offsetCenter: 0.03 },
          { t: 0.72, rx: 0.20, rPlus: 0.19, rMinus: 0.18, offsetCenter: 0.05 }
        ],
        18,
        (_p, _n, u, _t, out) => {
          out.setHex(u > 0.65 ? 0x9a3412 : 0x5c280a);
        },
        { axis: 'y', subdivideAxial: 2 }
      ),
      { rot: [0.34, 0, 0], pos: [0, 0.05, -0.04] }
    ),
    mat
  ));

  // 4 extremidades flexionadas agarrando la rama (en lugar de cilindros rectos)
  const mkMonkeyArm = (side) => {
    const lp = new THREE.Group();
    lp.position.set(side * 0.20, 0.56, 0.14);
    lp.add(new THREE.Mesh(
      mergeParts([
        taperedTube([[0, 0, 0], [side * 0.04, -0.18, 0.08], [0, -0.38, 0.02]], 0.055, 0.036, 0x78350f, 8, 7),
        transformGeo(smoothSphere(0.044, 0x292524, 8, 6, [0.9, 0.7, 1.3]), { pos: [0, -0.40, 0.04] })
      ]),
      mat
    ));
    root.add(lp);
    return lp;
  };
  const mkMonkeyLeg = (side) => {
    const lp = new THREE.Group();
    lp.position.set(side * 0.13, 0.22, -0.02);
    lp.add(new THREE.Mesh(
      mergeParts([
        taperedTube([[0, 0, 0], [side * 0.03, -0.08, 0.10], [0, -0.18, 0.02]], 0.062, 0.040, 0x451a03, 7, 6),
        transformGeo(smoothSphere(0.046, 0x292524, 8, 6, [0.95, 0.6, 1.4]), { pos: [0, -0.19, 0.05] })
      ]),
      mat
    ));
    root.add(lp);
    return lp;
  };
  const armLeft = mkMonkeyArm(-1);
  const armRight = mkMonkeyArm(1);
  const legLeft = mkMonkeyLeg(-1);
  const legRight = mkMonkeyLeg(1);

  // Cola prensil en espiral articulada
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.24, -0.22);
  tailPivot.add(new THREE.Mesh(
    taperedTube([[0, 0, 0], [0, 0.22, -0.36], [0.06, 0.58, -0.28], [-0.04, 0.66, -0.12]], 0.064, 0.025, 0x78350f, 12, 7),
    mat
  ));
  root.add(tailPivot);

  // Cabeza expresiva + mandíbula de aullido + saco hioideo resonador inflable
  const head = new THREE.Group();
  head.position.set(0, 0.78, 0.06);
  head.add(new THREE.Mesh(
    mergeParts([
      smoothSphere(0.23, 0x451a03, 14, 10),
      transformGeo(smoothSphere(0.15, 0x92400e, 10, 8, [1.1, 0.6, 1.0]), { pos: [0, 0.09, 0.11] }),
      transformGeo(rbox(0.06, 0.10, 0.04, 0.02, 0x451a03, 1), { pos: [-0.22, 0.04, 0] }),
      transformGeo(rbox(0.06, 0.10, 0.04, 0.02, 0x451a03, 1), { pos: [0.22, 0.04, 0] }),
      transformGeo(smoothSphere(0.055, 0x292524, 8, 6), { pos: [0, 0.01, 0.22] })
    ]),
    mat
  ));
  addGlossyEyePair(head, 0.08, 0.07, 0.19, 0.034, 0x78350f);

  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.05, 0.10);
  jawPivot.add(new THREE.Mesh(
    mergeParts([
      transformGeo(smoothSphere(0.13, 0x78350f, 10, 8, [1.0, 0.75, 1.15]), { pos: [0, -0.02, 0.07] }),
      transformGeo(rbox(0.09, 0.03, 0.04, 0.01, 0xf8fafc, 1), { pos: [0, 0.03, 0.15] })
    ]),
    mat
  ));
  head.add(jawPivot);

  const throatSac = new THREE.Mesh(
    smoothSphere(0.14, 0xb45309, 12, 10, [1.0, 0.85, 1.0]),
    createStudioMaterial({ roughness: 0.45, rimStrength: 0.28, sssColor: 0xfdba74, sssStrength: 0.24 })
  );
  throatSac.position.set(0, -0.18, 0.08);
  head.add(throatSac);
  root.add(head);

  root.userData.parts = { head, headPivot: head, jawPivot, throatSac, armLeft, armRight, legLeft, legRight, tailPivot };
  return root;
}

export function buildMacaw3D() {
  const root = new THREE.Group();
  const mat = createOrganicAnimalMaterial({
    roughness: 0.44,
    rimStrength: 0.28,
    patternMode: 'avian_plumage',
    deformMode: 'breath',
    deformSpeed: 2.4,
    deformAmp: 0.016
  });

  // Percha y patas cigodáctilas esbeltas + sombra
  const perchParts = [
    transformGeo(rcyl(0.11, 0.13, 0.52, 0x5c4033, 10), { rot: [0, 0, Math.PI * 0.5], pos: [0, 0.02, 0.0] })
  ];
  for (const s of [-1, 1]) {
    perchParts.push(
      transformGeo(rcyl(0.022, 0.018, 0.16, 0x64748b, 6), { pos: [s * 0.075, 0.09, 0.0] }),
      taperedTube([[s * 0.075, 0.03, 0], [s * 0.085, 0.05, 0.08], [s * 0.085, 0.01, 0.11]], 0.012, 0.006, 0x475569, 6, 5)
    );
  }
  root.add(new THREE.Mesh(mergeParts(perchParts), createStudioMaterial({ roughness: 0.8 })));
  root.add(createContactShadowDisc(0.38, 0.44, 0.34));

  // Cuerpo estilizado de guacamayo escarlata inclinado sobre la percha
  root.add(new THREE.Mesh(
    transformGeo(
      loftOrganicHull(
        [
          { t: 0.12, rx: 0.09, rPlus: 0.10, rMinus: 0.10 },
          { t: 0.42, rx: 0.155, rPlus: 0.17, rMinus: 0.16, offsetCenter: 0.02 },
          { t: 0.72, rx: 0.145, rPlus: 0.16, rMinus: 0.145, offsetCenter: 0.03 },
          { t: 0.86, rx: 0.095, rPlus: 0.10, rMinus: 0.095, offsetCenter: 0.03 }
        ],
        20,
        (_p, _n, u, _t, out) => {
          out.setHex(u < 0.24 ? 0x2563eb : 0xef4444);
        },
        { axis: 'y', subdivideAxial: 2 }
      ),
      { rot: [0.30, 0, 0], pos: [0, 0.06, -0.04] }
    ),
    mat
  ));

  // Cabeza esculpida + parche facial blanco + pico ganchudo curvo real
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.78, 0.18);
  headPivot.add(new THREE.Mesh(
    loftOrganicHull(
      [
        { t: -0.05, rx: 0.105, rPlus: 0.11, rMinus: 0.105 },
        { t: 0.10, rx: 0.135, rPlus: 0.145, rMinus: 0.135, offsetCenter: 0.025 },
        { t: 0.24, rx: 0.08, rPlus: 0.085, rMinus: 0.08 }
      ],
      18,
      (p, _n, u, _t, out) => {
        const facePatch = Math.abs(p.x) > 0.04 && p.z > 0.03 && u > 0.25 && u < 0.78;
        out.setHex(facePatch ? 0xf8fafc : 0xef4444);
      },
      { axis: 'y', subdivideAxial: 2 }
    ),
    mat
  ));
  addGlossyEyePair(headPivot, 0.10, 0.075, 0.095, 0.032, 0xfde047, { scleraHex: 0xf8fafc });

  const upperBeakPivot = new THREE.Group();
  upperBeakPivot.position.set(0, 0.05, 0.12);
  upperBeakPivot.add(new THREE.Mesh(
    loftOrganicHull(
      [
        { t: 0.0, rx: 0.068, rPlus: 0.075, rMinus: 0.020 },
        { t: 0.09, rx: 0.056, rPlus: 0.060, rMinus: 0.016, offsetCenter: -0.015 },
        { t: 0.17, rx: 0.026, rPlus: 0.030, rMinus: 0.010, offsetCenter: -0.055 },
        { t: 0.22, rx: 0.006, rPlus: 0.008, rMinus: 0.006, offsetCenter: -0.098 }
      ],
      14,
      0xfef3c7,
      { subdivideAxial: 2 }
    ),
    mat
  ));
  const lowerBeakPivot = new THREE.Group();
  lowerBeakPivot.position.set(0, -0.015, 0.10);
  lowerBeakPivot.add(new THREE.Mesh(
    loftOrganicHull(
      [
        { t: 0.0, rx: 0.056, rPlus: 0.014, rMinus: 0.044 },
        { t: 0.08, rx: 0.036, rPlus: 0.010, rMinus: 0.028 },
        { t: 0.12, rx: 0.012, rPlus: 0.006, rMinus: 0.012 }
      ],
      10,
      0x1e293b
    ),
    mat
  ));
  headPivot.add(upperBeakPivot, lowerBeakPivot);
  root.add(headPivot);

  // Cola larga y afilada de guacamayo (escalonada roja, dorada y azul cobalto)
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.20, -0.14);
  tailPivot.add(new THREE.Mesh(
    mergeParts([
      transformGeo(rbox(0.08, 0.018, 0.88, 0.006, 0xef4444, 1), { rot: [-0.55, 0, 0], pos: [0, -0.22, -0.38] }),
      transformGeo(rbox(0.06, 0.016, 0.72, 0.005, 0x2563eb, 1), { rot: [-0.54, 0.08, 0], pos: [0.032, -0.19, -0.32] }),
      transformGeo(rbox(0.06, 0.016, 0.72, 0.005, 0xfacc15, 1), { rot: [-0.54, -0.08, 0], pos: [-0.032, -0.19, -0.32] })
    ]),
    mat
  ));
  root.add(tailPivot);

  const leftWing = buildLayeredAvianWing(-1, mat, {
    span: 0.66,
    chord: 0.23,
    rootX: 0.14,
    rootY: 0.54,
    rootZ: 0.05,
    covertHex: 0xef4444,
    barHex: 0xfacc15,
    primaryHex: 0x2563eb
  });
  const rightWing = buildLayeredAvianWing(1, mat, {
    span: 0.66,
    chord: 0.23,
    rootX: 0.14,
    rootY: 0.54,
    rootZ: 0.05,
    covertHex: 0xef4444,
    barHex: 0xfacc15,
    primaryHex: 0x2563eb
  });
  leftWing.innerPivot.rotation.set(0, 1.18, -0.14);
  rightWing.innerPivot.rotation.set(0, -1.18, 0.14);
  leftWing.outerPivot.rotation.y = -0.40;
  rightWing.outerPivot.rotation.y = 0.40;
  root.add(leftWing.innerPivot, rightWing.innerPivot);

  root.userData.parts = {
    headPivot,
    head: headPivot,
    upperBeakPivot,
    lowerBeakPivot,
    tailPivot,
    wingLeft: leftWing.innerPivot,
    wingRight: rightWing.innerPivot,
    wingLeftInner: leftWing.innerPivot,
    wingLeftOuter: leftWing.outerPivot,
    wingRightInner: rightWing.innerPivot,
    wingRightOuter: rightWing.outerPivot
  };
  return root;
}

export function buildPoisonFrog3D() {
  const root = new THREE.Group();
  const frogMat = createOrganicAnimalMaterial({
    physical: true,
    roughness: 0.14,
    metalness: 0.10,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
    rimStrength: 0.34,
    sssColor: 0x6ee7b7,
    sssStrength: 0.18,
    patternMode: 'poison_frog',
    deformMode: 'breath',
    deformSpeed: 3.5,
    deformAmp: 0.035
  });

  // Hoja tropical esculpida bajo la rana + sombra
  const leafPad = new THREE.Mesh(
    transformGeo(buildScallopedFoliagePadGeometry(0.46, 0.08, 0.46, 0x15803d, 7, 0.2), { pos: [0, 0.03, 0] }),
    createStudioMaterial({ roughness: 0.62, rimStrength: 0.2 })
  );
  root.add(leafPad);
  root.add(createContactShadowDisc(0.48, 0.48, 0.32));

  const bodyPivot = new THREE.Group();
  bodyPivot.add(new THREE.Mesh(
    transformGeo(
      loftOrganicHull(
        [
          { t: -0.28, rx: 0.15, rPlus: 0.11, rMinus: 0.09 },
          { t: -0.02, rx: 0.24, rPlus: 0.18, rMinus: 0.11 },
          { t: 0.22, rx: 0.19, rPlus: 0.15, rMinus: 0.10, offsetCenter: 0.02 },
          { t: 0.40, rx: 0.11, rPlus: 0.08, rMinus: 0.07, offsetCenter: -0.02 }
        ],
        20,
        0x10b981,
        { subdivideAxial: 2 }
      ),
      { rot: [-0.26, 0, 0], pos: [0, 0.22, 0] }
    ),
    frogMat
  ));

  // Cabeza con hocico triangular + crestas supraorbitales + ojos dorados + saco vocal inflable
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.31, 0.24);
  headPivot.add(new THREE.Mesh(
    loftOrganicHull(
      [
        { t: -0.06, rx: 0.18, rPlus: 0.10, rMinus: 0.07 },
        { t: 0.06, rx: 0.15, rPlus: 0.09, rMinus: 0.06 },
        { t: 0.17, rx: 0.08, rPlus: 0.05, rMinus: 0.04, offsetCenter: -0.02 }
      ],
      14,
      0x10b981,
      { subdivideAxial: 1 }
    ),
    frogMat
  ));
  addGlossyEyePair(headPivot, 0.125, 0.075, 0.01, 0.060, 0xfacc15, { barPupil: true, scleraHex: 0x059669 });

  const vocalSac = new THREE.Mesh(
    smoothSphere(0.11, 0x38bdf8, 12, 10, [1.15, 0.72, 1.0]),
    new THREE.MeshPhysicalMaterial({
      color: 0x2dd4bf,
      emissive: 0x0d9488,
      emissiveIntensity: 0.35,
      roughness: 0.12,
      transmission: 0.35,
      transparent: true,
      opacity: 0.88
    })
  );
  vocalSac.position.set(0, -0.10, 0.05);
  headPivot.add(vocalSac);
  bodyPivot.add(headPivot);

  // 4 patas bi-articuladas con discos adhesivos turquesa
  const mkHindLeg = (s) => {
    const hp = new THREE.Group();
    hp.position.set(s * 0.20, 0.16, -0.12);
    hp.add(new THREE.Mesh(
      mergeParts([
        transformGeo(smoothSphere(0.095, 0x059669, 10, 8, [0.9, 0.65, 1.65]), { rot: [0.3, s * 0.25, 0], pos: [s * 0.05, -0.02, 0] }),
        taperedTube([[s * 0.08, -0.04, 0.08], [s * 0.12, -0.10, -0.08], [s * 0.16, -0.12, 0.06]], 0.032, 0.018, 0x0d9488, 6, 5),
        transformGeo(smoothSphere(0.032, 0x38bdf8, 6, 5, [1.2, 0.4, 1.4]), { pos: [s * 0.18, -0.12, 0.08] })
      ]),
      frogMat
    ));
    bodyPivot.add(hp);
    return hp;
  };
  const mkFrontLeg = (s) => {
    const fp = new THREE.Group();
    fp.position.set(s * 0.18, 0.19, 0.16);
    fp.add(new THREE.Mesh(
      mergeParts([
        taperedTube([[0, 0, 0], [s * 0.06, -0.08, 0.04], [s * 0.04, -0.15, 0.08]], 0.034, 0.020, 0x10b981, 6, 5),
        transformGeo(smoothSphere(0.028, 0x38bdf8, 6, 5, [1.1, 0.4, 1.3]), { pos: [s * 0.05, -0.15, 0.09] })
      ]),
      frogMat
    ));
    bodyPivot.add(fp);
    return fp;
  };
  const legFL = mkFrontLeg(-1);
  const legFR = mkFrontLeg(1);
  const legHL = mkHindLeg(-1);
  const legHR = mkHindLeg(1);

  root.add(bodyPivot);
  root.userData.parts = { body: bodyPivot, bodyPivot, headPivot, vocalSac, legFL, legFR, legHL, legHR };
  return root;
}

export function buildJaguar3D() {
  const root = new THREE.Group();
  const coatMat = createOrganicAnimalMaterial({
    roughness: 0.48,
    rimStrength: 0.24,
    patternMode: 'jaguar_rosettes',
    deformMode: 'breath',
    deformSpeed: 2.2,
    deformAmp: 0.025
  });
  const detailMat = createStudioMaterial({ roughness: 0.50, rimStrength: 0.22 });

  root.add(createContactShadowDisc(0.62, 0.95, 0.42));

  // Torso felino musculoso con rosetas procedurales por píxel
  const torso = new THREE.Mesh(
    transformGeo(
      loftOrganicHull(
        [
          { t: -0.70, rx: 0.21, rPlus: 0.23, rMinus: 0.18 },
          { t: -0.22, rx: 0.27, rPlus: 0.29, rMinus: 0.23 },
          { t: 0.28, rx: 0.30, rPlus: 0.32, rMinus: 0.26 },
          { t: 0.64, rx: 0.25, rPlus: 0.26, rMinus: 0.22 }
        ],
        22,
        0xf59e0b,
        { subdivideAxial: 2 }
      ),
      { pos: [0, 0.46, 0] }
    ),
    coatMat
  );
  root.add(torso);

  // 4 patas bi-articuladas (hip -> thigh -> pawPivot) para caminata cuadrúpeda real
  const mkJaguarLeg = (side, zOff) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.19, 0.42, zOff);
    hip.add(new THREE.Mesh(
      taperedTube([[0, 0, 0], [0, -0.12, -0.02], [0, -0.22, 0.0]], 0.088, 0.062, 0xf59e0b, 8, 7),
      coatMat
    ));
    const pawPivot = new THREE.Group();
    pawPivot.position.set(0, -0.22, 0);
    pawPivot.add(new THREE.Mesh(
      mergeParts([
        taperedTube([[0, 0, 0], [0, -0.10, 0.02], [0, -0.18, 0.02]], 0.062, 0.048, 0xd97706, 6, 6),
        transformGeo(smoothSphere(0.075, 0xb45309, 8, 6, [1.0, 0.60, 1.35]), { pos: [0, -0.18, 0.05] })
      ]),
      detailMat
    ));
    hip.add(pawPivot);
    hip.userData.pawPivot = pawPivot;
    root.add(hip);
    return hip;
  };
  const legFL = mkJaguarLeg(-1, 0.38);
  const legFR = mkJaguarLeg(1, 0.38);
  const legHL = mkJaguarLeg(-1, -0.42);
  const legHR = mkJaguarLeg(1, -0.42);

  // Cola en S articulada
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.50, -0.64);
  tailPivot.add(new THREE.Mesh(
    taperedTube([[0, 0, 0], [0, -0.08, -0.34], [0, 0.10, -0.62]], 0.060, 0.028, 0xd97706, 12, 7),
    coatMat
  ));
  root.add(tailPivot);

  // Cabeza felina anatómica + puente nasal + orejas redondeadas con mancha oscura + bigotes
  const head = new THREE.Group();
  head.position.set(0, 0.65, 0.78);
  head.add(
    new THREE.Mesh(
      mergeParts([
        loftOrganicHull(
          [
            { t: -0.22, rx: 0.17, rPlus: 0.17, rMinus: 0.15 },
            { t: 0.0, rx: 0.22, rPlus: 0.20, rMinus: 0.18 },
            { t: 0.18, rx: 0.16, rPlus: 0.14, rMinus: 0.13, offsetCenter: -0.02 },
            { t: 0.30, rx: 0.085, rPlus: 0.065, rMinus: 0.075, offsetCenter: -0.04 }
          ],
          18,
          (p, _n, u, theta, out) => {
            const muzzleCrest = u > 0.62 && Math.sin(theta) < 0.05;
            out.setHex(muzzleCrest ? 0xfef3c7 : 0xf59e0b);
          },
          { subdivideAxial: 2 }
        ),
        transformGeo(smoothSphere(0.048, 0x1c1917, 10, 8, [1.2, 0.8, 0.9]), { pos: [0, -0.02, 0.295] }), // trufa nasal
        transformGeo(rcyl(0.042, 0.068, 0.09, 0x451a03, 10), { rot: [0.18, 0, 0.38], pos: [-0.15, 0.18, -0.05] }),
        transformGeo(rcyl(0.042, 0.068, 0.09, 0x451a03, 10), { rot: [0.18, 0, -0.38], pos: [0.15, 0.18, -0.05] }),
        transformGeo(rcyl(0.026, 0.042, 0.05, 0xfef3c7, 8), { rot: [0.18, 0, 0.38], pos: [-0.15, 0.17, -0.02] }),
        transformGeo(rcyl(0.026, 0.042, 0.05, 0xfef3c7, 8), { rot: [0.18, 0, -0.38], pos: [0.15, 0.17, -0.02] }),
        transformGeo(rcyl(0.004, 0.002, 0.28, 0xfef9c3, 4), { rot: [0, 0.22, Math.PI * 0.48], pos: [-0.16, -0.06, 0.22] }),
        transformGeo(rcyl(0.004, 0.002, 0.28, 0xfef9c3, 4), { rot: [0, -0.22, Math.PI * 0.48], pos: [0.16, -0.06, 0.22] })
      ]),
      detailMat
    )
  );
  addGlossyEyePair(head, 0.095, 0.05, 0.18, 0.036, 0xfbbf24, { slitPupil: true, scleraHex: 0x0f172a });

  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.10, 0.08);
  jawPivot.add(new THREE.Mesh(
    mergeParts([
      transformGeo(smoothSphere(0.10, 0xfef3c7, 10, 8, [1.0, 0.55, 1.25]), { pos: [0, -0.02, 0.12] }),
      transformGeo(rcyl(0.002, 0.014, 0.05, 0xffffff, 6), { pos: [-0.045, 0.025, 0.19] }),
      transformGeo(rcyl(0.002, 0.014, 0.05, 0xffffff, 6), { pos: [0.045, 0.025, 0.19] })
    ]),
    detailMat
  ));
  head.add(jawPivot);
  root.add(head);

  root.userData.parts = { torso, head, headPivot: head, jawPivot, legFL, legFR, legHL, legHR, tailPivot };
  return root;
}

// ============================================================================
// DIRECTOR BIOMECÁNICO UNIFICADO DE ANIMACIONES 3D (15 ESPECIES + GLBs)
// ============================================================================

const _aniEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const _aniQuat = new THREE.Quaternion();

function _poseBoneConjugated(bone, rest, rx, ry, rz) {
  if (!bone || !rest) return;
  _aniEuler.set(rx, ry, rz, 'XYZ');
  _aniQuat.setFromEuler(_aniEuler);
  bone.quaternion
    .copy(rest.localQuat)
    .multiply(rest.invArmQuat)
    .multiply(_aniQuat)
    .multiply(rest.armQuat);
}

export function animateCreature3D(mesh, species, time, opts = {}) {
  if (!mesh) return;
  const speed = opts.speed ?? 1.0;
  const phaseOffset = opts.phaseOffset ?? 0.0;
  const t = time * speed + phaseOffset;
  const isSinging = Boolean(opts.isSinging);
  const isMoving = Boolean(opts.isMoving);
  const isGreeting = Boolean(opts.isGreeting);

  // 1. Modelos GLB con AnimationMixer nativo (Parrot.glb / Flamingo.glb / Stork.glb)
  if (mesh.userData.glbMixer) {
    const lastT = mesh.userData.lastMixerTime;
    const dt = (lastT === null || lastT === undefined) ? 0.016 : Math.max(0, Math.min(0.1, time - lastT));
    mesh.userData.lastMixerTime = time;
    mesh.userData.glbMixer.update(dt * speed);
    return;
  }

  // 2. Capitán Pelícano actualizado con pelican_hero_v3.glb
  const glbP = mesh.userData.glbPelican;
  if (glbP && glbP.bones && glbP.boneRest) {
    const b = glbP.bones;
    const r = glbP.boneRest;
    const bob = Math.sin(t * 2.1) * 0.025;
    glbP.glbContainer.position.y = 0.76 + bob;
    _poseBoneConjugated(b.Head, r.Head, Math.sin(t * 1.4) * 0.05, Math.sin(t * 1.1) * 0.22, Math.sin(t * 0.9) * 0.06);
    _poseBoneConjugated(b.Neck_02, r.Neck_02, Math.sin(t * 1.7) * 0.04, Math.sin(t * 1.1) * 0.08, 0);
    _poseBoneConjugated(b.JawPouch, r.JawPouch, isGreeting ? Math.abs(Math.sin(t * 13)) * 0.34 : Math.sin(t * 2.4) * 0.03, 0, 0);
    _poseBoneConjugated(b.Chest, r.Chest, bob * 0.4, Math.sin(t * 1.2) * 0.05, 0);
    const blink = (Math.sin(t * 0.85) > 0.96) ? 0.45 : 0.0;
    _poseBoneConjugated(b.Eyelid_L, r.Eyelid_L, blink, 0, 0);
    _poseBoneConjugated(b.Eyelid_R, r.Eyelid_R, blink, 0, 0);
    const flap = isGreeting ? Math.sin(t * 11) * 0.45 : Math.sin(t * 2.1) * 0.08;
    glbP.wingL.rotation.z = flap;
    glbP.wingR.rotation.z = -flap;
    return;
  }

  const parts = mesh.userData.parts;
  if (!parts) return;

  switch (species) {
    case 'jaguar': {
      const strideFreq = isMoving ? 8.5 : 1.8;
      const g = t * strideFreq;
      if (isMoving) {
        // Marcha cuadrúpeda diagonal real (FL+HR vs FR+HL) con flexión de garras
        const aL = Math.sin(g) * 0.56;
        const aR = -aL;
        if (parts.legFL) {
          parts.legFL.rotation.x = aL;
          parts.legFL.userData.pawPivot.rotation.x = Math.max(0, -Math.cos(g)) * 0.55;
        }
        if (parts.legHR) {
          parts.legHR.rotation.x = aL * 0.95;
          parts.legHR.userData.pawPivot.rotation.x = Math.max(0, -Math.cos(g)) * 0.48;
        }
        if (parts.legFR) {
          parts.legFR.rotation.x = aR;
          parts.legFR.userData.pawPivot.rotation.x = Math.max(0, Math.cos(g)) * 0.55;
        }
        if (parts.legHL) {
          parts.legHL.rotation.x = aR * 0.95;
          parts.legHL.userData.pawPivot.rotation.x = Math.max(0, Math.cos(g)) * 0.48;
        }
      } else {
        for (const leg of [parts.legFL, parts.legFR, parts.legHL, parts.legHR]) {
          if (leg) {
            leg.rotation.x = Math.sin(t * 1.4) * 0.04;
            if (leg.userData.pawPivot) leg.userData.pawPivot.rotation.x = 0;
          }
        }
      }
      if (parts.jawPivot) {
        parts.jawPivot.rotation.x = isSinging ? (0.18 + Math.abs(Math.sin(t * 10)) * 0.36) : Math.max(0, Math.sin(t * 1.3) * 0.05);
      }
      if (parts.head) {
        parts.head.rotation.y = isSinging ? Math.sin(t * 6) * 0.14 : Math.sin(t * 1.5) * 0.18;
        parts.head.rotation.x = isSinging ? -0.18 : Math.sin(t * 2.2) * 0.05;
      }
      if (parts.tailPivot) {
        parts.tailPivot.rotation.y = Math.sin(t * (isMoving ? 5.2 : 2.6)) * 0.34;
        parts.tailPivot.rotation.x = Math.cos(t * 3.0) * 0.12;
      }
      break;
    }

    case 'monkey': {
      const howl = isSinging ? (0.5 + 0.5 * Math.sin(t * 11)) : 0;
      if (parts.head) {
        parts.head.rotation.x = isSinging ? (-0.28 + Math.sin(t * 7) * 0.08) : Math.sin(t * 2.1) * 0.08;
        parts.head.rotation.y = Math.sin(t * 1.6) * 0.22;
      }
      if (parts.jawPivot) {
        parts.jawPivot.rotation.x = isSinging ? (0.28 + howl * 0.32) : 0.04;
      }
      if (parts.throatSac) {
        const inflate = isSinging ? (1.0 + howl * 0.48) : (0.88 + Math.sin(t * 2.4) * 0.05);
        parts.throatSac.scale.set(inflate, inflate * 0.92, inflate);
      }
      const armAmp = isMoving ? 0.45 : (isSinging ? 0.34 : 0.10);
      if (parts.armLeft) parts.armLeft.rotation.x = -0.35 + Math.sin(t * 5.2) * armAmp;
      if (parts.armRight) parts.armRight.rotation.x = -0.35 - Math.sin(t * 5.2) * armAmp;
      if (parts.tailPivot) {
        parts.tailPivot.rotation.z = Math.sin(t * 2.8) * 0.28;
        parts.tailPivot.rotation.x = Math.cos(t * 2.1) * 0.14;
      }
      break;
    }

    case 'frog': {
      const croak = isSinging ? Math.abs(Math.sin(t * 9.5)) : 0;
      if (parts.vocalSac) {
        const s = isSinging ? (1.05 + croak * 0.72) : (0.55 + Math.sin(t * 3.2) * 0.10);
        parts.vocalSac.scale.set(s, s * 0.85, s);
      }
      if (parts.body) {
        const hop = isMoving ? Math.abs(Math.sin(t * 5.5)) : croak * 0.4;
        parts.body.position.y = hop * 0.18;
        parts.body.rotation.x = isMoving ? -Math.sin(t * 5.5) * 0.25 : 0;
      }
      if (parts.legHL) {
        const kick = isMoving ? Math.max(0, Math.sin(t * 5.5)) * 0.65 : 0;
        parts.legHL.rotation.x = kick;
        if (parts.legHR) parts.legHR.rotation.x = kick;
      }
      break;
    }

    case 'toucan':
    case 'macaw':
    case 'booby':
    case 'pelican':
    case 'seagull': {
      const flying = Boolean(opts.isFlying);
      const wingFreq = flying ? 9.5 : (isSinging || isGreeting ? 11.5 : 2.2);
      const wave = Math.sin(t * wingFreq);
      const outerLag = Math.sin(t * wingFreq - 0.55);

      if (parts.wingLeftInner) {
        if (flying) {
          // Vuelo pelágico/selvático con envergadura extendida y batido con retardo de muñeca
          const flapAmp = 0.52;
          parts.wingLeftInner.rotation.set(0, -0.14, wave * flapAmp);
          parts.wingRightInner.rotation.set(0, 0.14, -(wave * flapAmp));
          if (parts.wingLeftOuter) {
            parts.wingLeftOuter.rotation.set(0, 0, outerLag * 0.40);
            parts.wingRightOuter.rotation.set(0, 0, -outerLag * 0.40);
          }
        } else {
          // Posadas: alas plegadas hacia atrás pegadas al cuerpo (-Z), sin postura de pingüino
          const foldWave = (isSinging || isGreeting) ? Math.sin(t * 10) * 0.22 : Math.sin(t * 2.2) * 0.035;
          parts.wingLeftInner.rotation.set(0, 1.16, -0.14 + foldWave);
          parts.wingRightInner.rotation.set(0, -1.16, 0.14 - foldWave);
          if (parts.wingLeftOuter) {
            parts.wingLeftOuter.rotation.set(0, -0.36, foldWave * 0.4);
            parts.wingRightOuter.rotation.set(0, 0.36, -foldWave * 0.4);
          }
        }
      } else if (parts.wingLeft) {
        parts.wingLeft.rotation.z = wave * (flying ? 0.52 : 0.08);
        parts.wingRight.rotation.z = -wave * (flying ? 0.52 : 0.08);
      }

      if (parts.headPivot) {
        parts.headPivot.rotation.y = Math.sin(t * 1.45) * 0.22;
        parts.headPivot.rotation.z = isSinging ? Math.sin(t * 8) * 0.14 : Math.sin(t * 1.1) * 0.07;
      }
      if (parts.upperBeakPivot) {
        const open = (isSinging || isGreeting) ? Math.abs(Math.sin(t * 12)) * 0.26 : 0;
        parts.upperBeakPivot.rotation.x = -open * 0.4;
        if (parts.lowerBeakPivot) parts.lowerBeakPivot.rotation.x = open * 0.9;
      }
      if (parts.pouchMesh) {
        parts.pouchMesh.scale.y = isGreeting ? (0.85 + Math.abs(Math.sin(t * 14)) * 0.36) : (0.9 + Math.sin(t * 2.4) * 0.05);
      }
      if (parts.tailPivot) {
        parts.tailPivot.rotation.x = Math.sin(t * 3.8) * 0.12;
      }
      if (parts.legLeft && flying) {
        parts.legLeft.rotation.x = -0.32;
        parts.legRight.rotation.x = -0.32;
      }
      break;
    }

    case 'turtle': {
      // Natación en 8 de las aletas delanteras + timones traseros + cuello
      const fPhase = opts.flipperPhase ?? t * 3.4;
      const stroke = Math.sin(fPhase);
      const feather = Math.cos(fPhase);
      if (parts.flipLeft) {
        parts.flipLeft.rotation.y = stroke * 0.42;
        parts.flipLeft.rotation.z = feather * 0.28;
        parts.flipLeft.rotation.x = stroke * 0.18;
        parts.flipRight.rotation.y = -stroke * 0.42;
        parts.flipRight.rotation.z = -feather * 0.28;
        parts.flipRight.rotation.x = stroke * 0.18;
      }
      if (parts.hindLeft) {
        parts.hindLeft.rotation.y = Math.sin(fPhase + 1.1) * 0.20;
        parts.hindRight.rotation.y = -Math.sin(fPhase + 1.1) * 0.20;
      }
      if (parts.headPivot) {
        parts.headPivot.rotation.x = Math.sin(t * 1.9) * 0.08;
        parts.headPivot.rotation.y = Math.sin(t * 1.1) * 0.12;
      }
      break;
    }

    case 'crab': {
      // Escabuillido metacronal en 8 patas + chasquido rítmico de pinzas + pedúnculos
      const legsL = parts.legsLeft || [];
      const legsR = parts.legsRight || [];
      for (let i = 0; i < 4; i++) {
        const wL = Math.sin(t * 9.5 + i * 1.15);
        const wR = Math.sin(t * 9.5 + i * 1.15 + Math.PI);
        if (legsL[i]) {
          legsL[i].rotation.z = wL * 0.22;
          legsL[i].rotation.y = Math.cos(t * 9.5 + i * 1.15) * 0.16;
        }
        if (legsR[i]) {
          legsR[i].rotation.z = -wR * 0.22;
          legsR[i].rotation.y = -Math.cos(t * 9.5 + i * 1.15) * 0.16;
        }
      }
      if (parts.clawLeft) {
        parts.clawLeft.rotation.y = 0.22 + Math.sin(t * 3.8) * 0.18;
        parts.clawLeft.rotation.x = Math.sin(t * 5.2) * 0.12;
        if (parts.clawLeft.userData.pincerTop) {
          parts.clawLeft.userData.pincerTop.rotation.x = -Math.abs(Math.sin(t * 6.5)) * 0.35;
        }
      }
      if (parts.clawRight) {
        parts.clawRight.rotation.y = -0.22 - Math.cos(t * 3.8) * 0.18;
        parts.clawRight.rotation.x = Math.cos(t * 5.2) * 0.12;
        if (parts.clawRight.userData.pincerTop) {
          parts.clawRight.userData.pincerTop.rotation.x = -Math.abs(Math.cos(t * 6.5)) * 0.35;
        }
      }
      if (parts.eyeL) {
        parts.eyeL.rotation.z = Math.sin(t * 2.4) * 0.14;
        parts.eyeR.rotation.z = -Math.sin(t * 2.4) * 0.14;
      }
      break;
    }

    case 'octopus': {
      const pulse = Math.sin(t * 2.8);
      if (parts.mantle) {
        parts.mantle.scale.set(1 + pulse * 0.06, 1 - pulse * 0.07, 1 + pulse * 0.06);
      }
      const tpList = parts.tentacles || [];
      for (let i = 0; i < tpList.length; i++) {
        tpList[i].rotation.z = Math.sin(t * 3.4 + i * 0.78) * 0.26;
        tpList[i].rotation.x = Math.cos(t * 2.9 + i * 0.6) * 0.14;
      }
      break;
    }

    case 'jellyfish': {
      const pulse = Math.sin(t * 3.4);
      if (parts.core) {
        parts.core.scale.setScalar(0.92 + pulse * 0.15);
      }
      const oral = parts.oralArms || [];
      for (let i = 0; i < oral.length; i++) {
        oral[i].rotation.z = Math.sin(t * 2.5 + i * 1.4) * 0.24;
        oral[i].rotation.x = Math.cos(t * 2.1 + i * 1.1) * 0.20;
      }
      const tList = parts.tentacles || [];
      for (let i = 0; i < tList.length; i++) {
        tList[i].rotation.z = Math.sin(t * 3.1 - 0.5 + i * 0.55) * 0.22;
        tList[i].rotation.x = Math.cos(t * 2.7 + i * 0.62) * 0.16;
      }
      break;
    }

    case 'whale': {
      if (parts.tailPivot) {
        parts.tailPivot.rotation.x = opts.tailKick ?? Math.sin(t * 2.8) * 0.24;
      }
      if (parts.jawPivot) {
        parts.jawPivot.rotation.x = opts.isBreaching ? 0.08 : (0.02 + Math.max(0, Math.sin(t * 1.2)) * 0.03);
      }
      if (parts.pecLeft) {
        // Las ballenas reales NO aletean sus pectorales en el aire como pájaros:
        // mantienen barrido hidrodinámico firme; solo en 'pectoral_slap' azotan una aleta en el agua.
        const isSlap = Boolean(opts.isPectoralSlap);
        const trim = Math.sin(t * 1.6) * 0.035;
        parts.pecLeft.rotation.y = 0.20;
        parts.pecLeft.rotation.z = -0.22 + trim;
        if (isSlap) {
          parts.pecRight.rotation.y = -0.10;
          parts.pecRight.rotation.z = 0.10 + Math.abs(Math.sin(t * 4.5)) * 0.65;
        } else {
          parts.pecRight.rotation.y = -0.20;
          parts.pecRight.rotation.z = 0.22 - trim;
        }
      }
      break;
    }

    case 'dolphin': {
      if (parts.tailPivot) {
        parts.tailPivot.rotation.x = Math.sin(t * 6.5) * 0.28;
      }
      if (parts.pecLeft) {
        parts.pecLeft.rotation.z = Math.sin(t * 3.8) * 0.20;
        parts.pecRight.rotation.z = -Math.sin(t * 3.8) * 0.20;
      }
      break;
    }

    case 'clownfish': {
      if (parts.tailPivot) parts.tailPivot.rotation.y = Math.sin(t * 9.5) * 0.38;
      if (parts.pecLeft) {
        parts.pecLeft.rotation.y = Math.sin(t * 11) * 0.42;
        parts.pecRight.rotation.y = -Math.sin(t * 11) * 0.42;
      }
      break;
    }

    case 'flyingfish': {
      if (parts.tailPivot) parts.tailPivot.rotation.y = Math.sin(t * 14) * 0.35;
      if (parts.wingLeft) {
        const f = Math.sin(t * 18) * 0.14;
        parts.wingLeft.rotation.z = f;
        parts.wingRight.rotation.z = -f;
      }
      break;
    }

    case 'iguana': {
      if (parts.tailPivot) parts.tailPivot.rotation.y = Math.sin(t * 4.5) * 0.34;
      if (parts.headPivot) parts.headPivot.rotation.x = Math.sin(t * 3.2) * 0.10;
      const g = Math.sin(t * 6.5) * (isMoving ? 0.38 : 0.08);
      if (parts.legFL) {
        parts.legFL.rotation.y = g;
        parts.legHR.rotation.y = g;
        parts.legFR.rotation.y = -g;
        parts.legHL.rotation.y = -g;
      }
      break;
    }
  }
}

// ============================================================================
// VEHÍCULO DE RESCATE ECOLÓGICO 3D (PORTADO DE DESK RACER MICROKART BUILDER)
// ============================================================================

function createExhaustFlameMaterial(pipePhase) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uIntensity: { value: 1.0 },
      uPhase: { value: pipePhase }
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
    vertexShader: `
      uniform float uTime;
      uniform float uPhase;
      varying float vPlumeU;
      varying float vRadialR;
      varying vec3 vLocalPos;
      void main() {
        float u = clamp(-position.z / 0.85, 0.0, 1.0);
        vPlumeU = u;
        vRadialR = clamp(length(position.xy) / 0.14, 0.0, 1.0);
        vLocalPos = position;
        float flutter = u * u * 0.035;
        vec3 displaced = position;
        displaced.x += sin(u * 18.0 - uTime * 42.0 + uPhase) * flutter;
        displaced.y += cos(u * 15.0 - uTime * 36.0 + uPhase * 1.6) * flutter * 0.85;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uIntensity;
      uniform float uPhase;
      varying float vPlumeU;
      varying float vRadialR;
      varying vec3 vLocalPos;
      void main() {
        float u = clamp(vPlumeU, 0.0, 1.0);
        float radialCore = exp(-vRadialR * vRadialR * (2.0 + u * 2.3));
        float angle = atan(vLocalPos.y, vLocalPos.x);
        float turb = 0.82 + 0.18 * sin(u * 22.0 - uTime * 50.0 + angle * 2.0 + uPhase);
        float machWave = max(0.0, cos(u * 15.0 - uTime * 32.0 + uPhase));
        float machDiamond = pow(machWave, 3.0) * smoothstep(0.85, 0.05, u) * exp(-vRadialR * vRadialR * 3.4);
        float axialEnv = (0.35 + 0.65 * smoothstep(0.0, 0.08, u)) * pow(max(0.0, 1.0 - u), 1.45);

        vec3 butaneBlue = vec3(0.30, 0.78, 1.35);
        vec3 whiteHot = vec3(1.5, 1.38, 0.96);
        vec3 cyanAmber = mix(butaneBlue, vec3(0.15, 0.95, 0.72), smoothstep(0.15, 0.65, u));
        vec3 flameRgb = mix(cyanAmber, whiteHot, pow(clamp(radialCore * (1.0 - u * 0.5) + machDiamond * 0.9, 0.0, 1.0), 1.35));
        float alpha = clamp(axialEnv * radialCore * turb * uIntensity * 1.4, 0.0, 1.0);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(flameRgb * alpha * 1.3, alpha);
      }
    `
  });
}

export function buildEcoRescueKart3D() {
  const kartRoot = new THREE.Group();
  kartRoot.name = 'EcoRescueKart3D';

  const chassisGroup = new THREE.Group();
  kartRoot.add(chassisGroup);

  const bodyMat = createStudioMaterial({ roughness: 0.24, metalness: 0.22, rimStrength: 0.28 });
  const carbonMat = new THREE.MeshStandardMaterial({ color: 0x181b22, roughness: 0.42, metalness: 0.45 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdce4f0, roughness: 0.14, metalness: 0.92 });
  const goldRimMat = new THREE.MeshStandardMaterial({ color: 0xffbb44, roughness: 0.24, metalness: 0.85 });
  const tireRubberMat = new THREE.MeshStandardMaterial({ color: 0x121419, roughness: 0.84, metalness: 0.05 });

  // Sombra de contacto multicapa (Deck + 4 llantas) inspirada en Desk Racer
  if (typeof document !== 'undefined') {
    const sc = document.createElement('canvas');
    sc.width = 256;
    sc.height = 256;
    const sCtx = sc.getContext('2d');
    const penumbra = sCtx.createRadialGradient(128, 128, 20, 128, 128, 118);
    penumbra.addColorStop(0.0, 'rgba(2, 4, 12, 0.88)');
    penumbra.addColorStop(0.55, 'rgba(4, 8, 18, 0.62)');
    penumbra.addColorStop(1.0, 'rgba(6, 10, 22, 0.0)');
    sCtx.fillStyle = penumbra;
    sCtx.fillRect(0, 0, 256, 256);
    const shadowQuad = new THREE.Mesh(
      new THREE.PlaneGeometry(2.5, 3.6),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false })
    );
    shadowQuad.rotation.x = -Math.PI / 2;
    shadowQuad.position.y = 0.025;
    kartRoot.add(shadowQuad);
  }

  // Chasis esculpido aerodinámico de Ambulancia Racing
  const chassisParts = [
    transformGeo(rbox(1.36, 0.16, 2.75, 0.04, 0x1e293b, 1), { pos: [0, 0.22, 0] }),
    transformGeo(rbox(1.32, 0.34, 0.96, 0.08, 0xf8fafc, 2), { rot: [0.18, 0, 0], pos: [0, 0.44, 0.94] }),
    // Franja dorsal + placa médica + cruz roja en trompa
    transformGeo(rbox(0.54, 0.05, 0.48, 0.02, 0xffffff, 1), { rot: [0.18, 0, 0], pos: [0, 0.63, 0.94] }),
    transformGeo(rbox(0.38, 0.05, 0.12, 0.015, 0xf43f5e, 1), { rot: [0.18, 0, 0], pos: [0, 0.65, 0.94] }),
    transformGeo(rbox(0.12, 0.05, 0.38, 0.015, 0xf43f5e, 1), { rot: [0.18, 0, 0], pos: [0, 0.65, 0.94] }),
    // Pontones laterales esmeralda/blanco estilo F1
    transformGeo(rbox(0.38, 0.36, 1.48, 0.08, 0xf8fafc, 2), { pos: [-0.74, 0.40, -0.04] }),
    transformGeo(rbox(0.38, 0.36, 1.48, 0.08, 0xf8fafc, 2), { pos: [0.74, 0.40, -0.04] }),
    transformGeo(rbox(0.41, 0.12, 1.38, 0.03, 0x10b981, 1), { pos: [-0.74, 0.42, -0.04] }),
    transformGeo(rbox(0.41, 0.12, 1.38, 0.03, 0x10b981, 1), { pos: [0.74, 0.42, -0.04] }),
    // Cabina médica trasera + difusor + alerón carbono de doble plano
    transformGeo(rbox(1.24, 0.62, 0.86, 0.09, 0xf8fafc, 2), { pos: [0, 0.65, -0.78] }),
    transformGeo(rbox(1.28, 0.14, 0.80, 0.03, 0x0284c7, 1), { pos: [0, 0.68, -0.78] }),
    transformGeo(rbox(1.62, 0.10, 0.40, 0.03, 0x1e293b, 2), { rot: [-0.15, 0, 0], pos: [0, 1.18, -1.16] }),
    transformGeo(rbox(0.06, 0.42, 0.44, 0.02, 0xf43f5e, 1), { pos: [-0.80, 1.05, -1.14] }),
    transformGeo(rbox(0.06, 0.42, 0.44, 0.02, 0xf43f5e, 1), { pos: [0.80, 1.05, -1.14] }),
    // Bloque motor trasero cromado con aletas de enfriamiento
    transformGeo(rbox(0.52, 0.38, 0.46, 0.04, 0x94a3b8, 1), { pos: [0.24, 0.62, -1.04] }),
    // Asiento bucket y traje del paramédico
    transformGeo(rbox(0.68, 0.68, 0.52, 0.08, 0x1e293b, 1), { rot: [-0.18, 0, 0], pos: [0, 0.56, -0.18] }),
    transformGeo(rbox(0.54, 0.56, 0.40, 0.1, 0xf0f4fa, 2), { rot: [0.12, 0, 0], pos: [0, 0.72, -0.10] })
  ];
  chassisGroup.add(new THREE.Mesh(mergeParts(chassisParts), bodyMat));

  // Barra de sirenas de emergencia
  const sirenRedMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.0 });
  const sirenBlueMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 2.0 });
  const sirenRed = new THREE.Mesh(rbox(0.42, 0.16, 0.24, 0.05, 0xef4444, 1), sirenRedMat);
  sirenRed.position.set(-0.30, 1.04, -0.68);
  const sirenBlue = new THREE.Mesh(rbox(0.42, 0.16, 0.24, 0.05, 0x38bdf8, 1), sirenBlueMat);
  sirenBlue.position.set(0.30, 1.04, -0.68);
  chassisGroup.add(sirenRed, sirenBlue);

  // Faros delanteros LED + halos ópticos de freno traseros
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfef08a, emissiveIntensity: 1.6 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xff1e42, emissive: 0xff0024, emissiveIntensity: 1.8 });
  const tailGlowMat = new THREE.MeshBasicMaterial({
    color: 0xff1e42,
    transparent: true,
    opacity: 0.75,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  for (const sx of [-0.46, 0.46]) {
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), headMat);
    hl.position.set(sx, 0.44, 1.40);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.06), tailMat);
    tl.position.set(sx, 0.56, -1.22);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.34), tailGlowMat);
    glow.position.set(sx, 0.56, -1.26);
    glow.rotation.y = Math.PI;
    chassisGroup.add(hl, tl, glow);
  }

  // Casco del piloto paramédico + visor iridiscente + franja central y collar HANS trasero
  const driverHead = new THREE.Group();
  driverHead.position.set(0, 1.04, -0.08);
  const helmet = new THREE.Mesh(
    smoothSphere(0.27, 0x10b981, 16, 12, [0.95, 1.0, 1.08]),
    new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.16, metalness: 0.2, clearcoat: 0.9 })
  );
  const helmetStripe = new THREE.Mesh(
    rbox(0.08, 0.24, 0.56, 0.02, 0xf8fafc, 1),
    bodyMat
  );
  helmetStripe.position.set(0, 0.16, -0.02);
  const backBadge = new THREE.Mesh(
    rbox(0.16, 0.12, 0.04, 0.015, 0xf43f5e, 1),
    bodyMat
  );
  backBadge.position.set(0, 0.02, -0.28);
  const collarHoop = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.05, 8, 16, Math.PI),
    carbonMat
  );
  collarHoop.rotation.set(Math.PI * 0.5, 0, Math.PI);
  collarHoop.position.set(0, -0.18, -0.04);
  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.275, 16, 12, -0.85, 1.7, 1.0, 0.7),
    new THREE.MeshStandardMaterial({ color: 0x1e6bff, emissive: 0x0ea5e9, emissiveIntensity: 0.55, roughness: 0.08, metalness: 0.9 })
  );
  visor.rotation.y = Math.PI / 2;
  driverHead.add(helmet, helmetStripe, backBadge, collarHoop, visor);
  chassisGroup.add(driverHead);

  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.036, 8, 16), carbonMat);
  steeringWheel.position.set(0, 0.74, 0.36);
  steeringWheel.rotation.x = 0.48;
  chassisGroup.add(steeringWheel);

  // Doble escape cromado + Shader Plumes Mach-Diamond (Desk Racer!)
  const flameCones = [];
  const exhaustUniforms = [];
  const jetConeGeo = new THREE.CylinderGeometry(0.11, 0.03, 0.85, 14, 6, true);
  jetConeGeo.rotateX(-Math.PI / 2);
  jetConeGeo.translate(0, 0, -0.42);

  for (let i = 0; i < 2; i++) {
    const sx = i === 0 ? -0.24 : 0.24;
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.38, 12), chromeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(sx, 0.34, -1.26);
    chassisGroup.add(pipe);

    const fMat = createExhaustFlameMaterial(i * 2.1);
    exhaustUniforms.push(fMat.uniforms);
    const plume = new THREE.Mesh(jetConeGeo, fMat);
    plume.position.set(sx, 0.34, -1.42);
    plume.visible = false;
    plume.frustumCulled = false;
    chassisGroup.add(plume);
    flameCones.push(plume);
  }

  // 4 Ruedas de carreras con llantas anchas slick y aros dorados
  const tireGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.28, 20);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.30, 14);
  rimGeo.rotateZ(Math.PI / 2);

  const wheelSpinMeshes = [];
  const frontSteerPivots = [];
  for (const wc of [
    { x: -0.88, y: 0.32, z: 0.90, front: true },
    { x: 0.88, y: 0.32, z: 0.90, front: true },
    { x: -0.92, y: 0.34, z: -0.86, front: false },
    { x: 0.92, y: 0.34, z: -0.86, front: false }
  ]) {
    const pivot = new THREE.Group();
    pivot.position.set(wc.x, wc.y, wc.z);
    const spinGroup = new THREE.Group();
    spinGroup.add(new THREE.Mesh(tireGeo, tireRubberMat));
    spinGroup.add(new THREE.Mesh(rimGeo, goldRimMat));
    pivot.add(spinGroup);
    kartRoot.add(pivot);
    wheelSpinMeshes.push(spinGroup);
    if (wc.front) frontSteerPivots.push(pivot);
  }

  kartRoot.userData.parts = {
    chassisGroup,
    driverHead,
    steeringWheel,
    sirenRed,
    sirenBlue,
    sirenRedMat,
    sirenBlueMat,
    flameCones,
    exhaustUniforms,
    tailGlowMat,
    wheelSpinMeshes,
    frontSteerPivots
  };
  return kartRoot;
}
