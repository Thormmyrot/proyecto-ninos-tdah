/**
 * Neuroaventura: Pruebas Unitarias del Adaptador de Plataforma (Tarea A-203)
 * Valida la abstracción desacoplada de Capacitor nativo vs Web fallback:
 * 1. Detección de plataforma nativa y entorno web.
 * 2. Cascada y prioridad en la pila de manejadores del botón Back.
 * 3. Ciclo de vida (pause / resume / appStateChange).
 * 4. Persistencia y restauración de estado de proceso recreado.
 * 5. Orientación e insets de pantalla.
 * 6. Ausencia estricta de llamadas directas a Capacitor en motores de juego.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  PlatformAdapter,
  initPlatformAdapter,
  getPlatformAdapter,
  isCapacitorNativePlatform,
  getEffectiveCanvasDpr
} from '../app_estudiante/js/platform_adapter.js';

test('A-203 Android: limita DPR del canvas nativo sin alterar el DPR web', () => {
  assert.equal(getEffectiveCanvasDpr(3, true), 1.5);
  assert.equal(getEffectiveCanvasDpr(2, true), 1.5);
  assert.equal(getEffectiveCanvasDpr(2, false), 2);
  assert.equal(getEffectiveCanvasDpr(undefined, true), 1);
});

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

// =========================================================================
// 1. DETECCIÓN DE PLATAFORMA (CAPACITOR NATIVO VS PWA WEB)
// =========================================================================

test('A-203 PlatformAdapter: Detección de plataforma Capacitor nativo vs Web', () => {
  // Caso 1: Capacitor nativo detectado via window.Capacitor.isNativePlatform()
  const mockWindowCapacitor = {
    Capacitor: {
      isNativePlatform: () => true,
      getPlatform: () => 'android'
    },
    location: { protocol: 'https:' }
  };
  const adapterNative = new PlatformAdapter({ window: mockWindowCapacitor });
  assert.equal(adapterNative.isNativePlatform(), true, 'Debe identificar entorno nativo Capacitor');
  assert.equal(adapterNative.getPlatformName(), 'android', 'Debe reportar android');

  // Caso 2: Capacitor web (en navegador normal, no nativo)
  const mockWindowWebCap = {
    Capacitor: {
      isNativePlatform: () => false,
      getPlatform: () => 'web'
    },
    location: { protocol: 'http:' }
  };
  const adapterWebCap = new PlatformAdapter({ window: mockWindowWebCap });
  assert.equal(adapterWebCap.isNativePlatform(), false, 'Capacitor en navegador no es nativo');
  assert.equal(adapterWebCap.getPlatformName(), 'web', 'Debe reportar web');

  // Caso 3: Protocolos capacitor: e ionic: sin objeto Capacitor cargado
  const mockWindowCapProtocol = { location: { protocol: 'capacitor:' } };
  const adapterCapProtocol = new PlatformAdapter({ window: mockWindowCapProtocol });
  assert.equal(adapterCapProtocol.isNativePlatform(), true, 'capacitor: protocol es nativo');
  assert.equal(adapterCapProtocol.getPlatformName(), 'android');

  const mockWindowIonicProtocol = { location: { protocol: 'ionic:' } };
  const adapterIonicProtocol = new PlatformAdapter({ window: mockWindowIonicProtocol });
  assert.equal(adapterIonicProtocol.isNativePlatform(), true, 'ionic: protocol es nativo');

  // Caso 4: Entorno navegador web estricto (https)
  const mockWindowBrowser = { location: { protocol: 'https:' } };
  const adapterBrowser = new PlatformAdapter({ window: mockWindowBrowser });
  assert.equal(adapterBrowser.isNativePlatform(), false, 'https no es nativo');
  assert.equal(adapterBrowser.getPlatformName(), 'web');

  // Caso 5: Entorno sin window (Node / SSR)
  const adapterNoWindow = new PlatformAdapter({ window: null });
  assert.equal(adapterNoWindow.isNativePlatform(), false);
  assert.equal(adapterNoWindow.getPlatformName(), 'web');
});

// =========================================================================
// 2. BOTÓN BACK: PILA DE ACCIONES Y PRIORIDADES
// =========================================================================

test('A-203 PlatformAdapter: Pila de acciones del botón Back respeta prioridades y desregistro', () => {
  const executionOrder = [];
  const adapter = new PlatformAdapter({ window: {} });

  // Registrar tres acciones con diferentes prioridades
  const unregisterLow = adapter.registerBackAction(() => {
    executionOrder.push('low_priority_10');
    return true;
  }, 10);

  const unregisterHigh = adapter.registerBackAction(() => {
    executionOrder.push('high_priority_100');
    return false; // No consume el evento; permite que baje a la siguiente prioridad
  }, 100);

  const unregisterMid = adapter.registerBackAction(() => {
    executionOrder.push('mid_priority_50');
    return true; // Consume el evento
  }, 50);

  // Ejecución 1: Debe evaluar High (100) -> Mid (50, consume) -> Low (10 no se ejecuta)
  const handled1 = adapter.triggerBack();
  assert.equal(handled1, true, 'El evento debe ser consumido');
  assert.deepEqual(executionOrder, ['high_priority_100', 'mid_priority_50'],
    'Debe evaluar en orden descendente de prioridad y detenerse al ser consumido');

  // Ejecución 2: Desregistrar Mid (50). Ahora debe evaluar High (100) -> Low (10, consume)
  executionOrder.length = 0;
  unregisterMid();
  const handled2 = adapter.triggerBack();
  assert.equal(handled2, true);
  assert.deepEqual(executionOrder, ['high_priority_100', 'low_priority_10']);

  // Ejecución 3: Desregistrar todos. Pila vacía.
  unregisterHigh();
  unregisterLow();
  const handled3 = adapter.triggerBack();
  assert.equal(handled3, false, 'Sin manejadores, triggerBack debe retornar false');
});

test('A-203 PlatformAdapter: Botón Back invoca exitApp en Capacitor nativo si no hay manejadores', () => {
  let exitAppCalled = false;
  const mockCapacitorApp = {
    exitApp: () => { exitAppCalled = true; },
    addListener: () => ({ remove: () => {} })
  };
  const mockWindow = {
    Capacitor: {
      isNativePlatform: () => true,
      Plugins: { App: mockCapacitorApp }
    },
    location: { protocol: 'capacitor:' }
  };

  const adapter = new PlatformAdapter({
    window: mockWindow,
    capacitorApp: mockCapacitorApp
  });

  // Sin acciones registradas, debe invocar exitApp nativo
  const handled = adapter.triggerBack();
  assert.equal(handled, true, 'Debe invocar exitApp y marcar como gestionado');
  assert.equal(exitAppCalled, true, 'App.exitApp debe haber sido llamado');
});

// =========================================================================
// 3. CICLO DE VIDA (PAUSE / RESUME / APP STATE)
// =========================================================================

test('A-203 PlatformAdapter: Ciclo de vida notifica appStateChange con active/background', () => {
  const mockDoc = {
    hidden: false,
    addEventListener: (evt, cb) => {
      if (evt === 'visibilitychange') mockDoc._onVisibility = cb;
    },
    removeEventListener: () => {}
  };

  const adapter = new PlatformAdapter({ document: mockDoc });
  adapter.init();

  const states = [];
  const unsubscribe = adapter.subscribeAppState((s) => {
    states.push(s);
  });

  assert.equal(adapter.isAppActive(), true, 'App debe iniciar activa');

  // Simular que la app pasa a segundo plano (background / hidden)
  mockDoc.hidden = true;
  mockDoc._onVisibility();

  assert.equal(adapter.isAppActive(), false, 'isAppActive debe ser false cuando hidden=true');
  assert.equal(states.length, 1);
  assert.equal(states[0].isActive, false);
  assert.equal(states[0].state, 'background');

  // Simular que la app vuelve a primer plano (foreground / visible)
  mockDoc.hidden = false;
  mockDoc._onVisibility();

  assert.equal(adapter.isAppActive(), true, 'isAppActive debe ser true cuando hidden=false');
  assert.equal(states.length, 2);
  assert.equal(states[1].isActive, true);
  assert.equal(states[1].state, 'active');

  // Desuscribir observador
  unsubscribe();
  mockDoc.hidden = true;
  mockDoc._onVisibility();
  assert.equal(states.length, 2, 'No debe recibir eventos tras desuscribir');

  adapter.destroy();
});

// =========================================================================
// 4. PERSISTENCIA DE PROCESO RECREADO (PROCESS RECREATION)
// =========================================================================

test('A-203 PlatformAdapter: Persistencia y restauración de estado transitorio de proceso', () => {
  const store = {};
  const mockSessionStorage = {
    setItem: (k, v) => { store[k] = String(v); },
    getItem: (k) => store[k] || null,
    removeItem: (k) => { delete store[k]; }
  };

  const adapter = new PlatformAdapter({ storage: mockSessionStorage });

  // 1. Guardar estado transitorio
  const stateToSave = {
    screenId: 'screen-game-whale',
    studentId: 'estudiante_03',
    level: 2,
    isGameActive: true
  };
  const saved = adapter.saveProcessState(stateToSave);
  assert.equal(saved, true, 'saveProcessState debe retornar true');

  // 2. Restaurar estado y verificar estructura
  const restored = adapter.restoreProcessState();
  assert.ok(restored, 'Debe restaurar el estado almacenado');
  assert.equal(restored.screenId, 'screen-game-whale');
  assert.equal(restored.studentId, 'estudiante_03');
  assert.equal(restored.level, 2);
  assert.equal(restored.isGameActive, true);
  assert.ok(typeof restored.timestamp === 'number');

  // 3. Limpiar estado
  adapter.clearProcessState();
  assert.equal(adapter.restoreProcessState(), null, 'clearProcessState debe eliminar los datos');

  // 4. Descarte de estados obsoletos (> 24 horas)
  const expiredPayload = JSON.stringify({
    version: 1,
    timestamp: Date.now() - (25 * 60 * 60 * 1000), // 25 horas atras
    screenId: 'screen-map',
    studentId: 'estudiante_01',
    level: 1,
    isGameActive: false
  });
  store['neuroaventura_process_state_v1'] = expiredPayload;

  const expiredRestored = adapter.restoreProcessState();
  assert.equal(expiredRestored, null, 'Estados mayores a 24h deben descartarse y eliminarse');
});

// =========================================================================
// 5. ORIENTACIÓN E INSETS DE PANTALLA
// =========================================================================

test('A-203 PlatformAdapter: Orientación e insets manejan landscape y variables CSS', () => {
  const mockWindowLandscape = {
    innerWidth: 1280,
    innerHeight: 800,
    screen: {
      orientation: {
        type: 'landscape-primary',
        lock: () => Promise.resolve()
      }
    },
    addEventListener: () => {},
    removeEventListener: () => {}
  };

  const rootStyleProps = {};
  const mockDocument = {
    documentElement: {
      style: {
        getPropertyValue: (prop) => rootStyleProps[prop] || '',
        setProperty: (prop, val) => { rootStyleProps[prop] = val; }
      }
    }
  };

  const adapter = new PlatformAdapter({
    window: mockWindowLandscape,
    document: mockDocument
  });

  assert.equal(adapter.getOrientation(), 'landscape', 'Debe detectar landscape en 1280x800');

  // Aplicar insets en variables CSS
  adapter.applyInsetsToCSS();
  assert.ok(rootStyleProps['--safe-area-top'], 'Debe definir variable CSS --safe-area-top');
  assert.ok(rootStyleProps['--safe-area-bottom'], 'Debe definir variable CSS --safe-area-bottom');

  // Simular portrait
  const mockWindowPortrait = {
    innerWidth: 768,
    innerHeight: 1024,
    screen: { orientation: { type: 'portrait-primary' } },
    addEventListener: () => {},
    removeEventListener: () => {}
  };
  const adapterPortrait = new PlatformAdapter({ window: mockWindowPortrait });
  assert.equal(adapterPortrait.getOrientation(), 'portrait', 'Debe detectar portrait en 768x1024');
});

// =========================================================================
// 6. AISLAMIENTO ARQUITECTÓNICO: CERO LLAMADAS DIRECTAS A CAPACITOR EN JUEGOS
// =========================================================================

test('A-203 Arquitectura: whale_canvas_engine.js no contiene llamadas directas ni referencias a Capacitor', () => {
  const enginePath = path.resolve(ROOT_DIR, 'app_estudiante', 'js', 'whale_canvas_engine.js');
  const engineCode = fs.readFileSync(enginePath, 'utf8');

  // Verificar que el motor es 100% puro Canvas/DOM sin acoplamiento a Capacitor
  assert.equal(engineCode.includes('@capacitor'), false, 'whale_canvas_engine.js no debe importar @capacitor');
  assert.equal(engineCode.includes('window.Capacitor'), false, 'whale_canvas_engine.js no debe acceder a window.Capacitor');
  assert.equal(engineCode.includes('Capacitor.'), false, 'whale_canvas_engine.js no debe usar APIs directas de Capacitor');
});
