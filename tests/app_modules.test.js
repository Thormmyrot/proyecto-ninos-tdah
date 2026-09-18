/**
 * Neuroaventura: Focal Test Suite for Modular Architecture (A-101)
 * Valida contratos de modulos ES nativos, integridad de datos clinicos
 * y aislamiento de responsabilidades sin mockups sinteticos ni dependencias pesadas.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

import * as navigation from '../app_estudiante/js/navigation.js';
import * as gameCoord from '../app_estudiante/js/whale_game_coordinator.js';
import * as journal from '../app_estudiante/js/field_journal.js';
import * as calib from '../app_estudiante/js/calibration_controller.js';
import * as app from '../app_estudiante/js/app.js';

test('Navigation Module - Contratos y funciones de accesibilidad', () => {
  assert.equal(typeof navigation.showScreen, 'function');
  assert.equal(typeof navigation.bindAccessibleActivation, 'function');
  assert.equal(typeof navigation.initScreenNavigation, 'function');
  assert.equal(typeof navigation.initLoginScreen, 'function');
  assert.equal(typeof navigation.initMapStations, 'function');
  assert.equal(typeof navigation.refreshMapCircuit, 'function');
  assert.equal(typeof navigation.showLockedStationModal, 'function');
  assert.equal(typeof navigation.openStationPreview, 'function');
  assert.equal(typeof navigation.closeLockedModal, 'function');
  assert.equal(typeof navigation.onScreenChange, 'function');

  // Validar contrato de accesibilidad tactil/teclado
  const listeners = {};
  const attributes = {};
  const mockElement = {
    setAttribute: (k, v) => { attributes[k] = v; },
    addEventListener: (evt, handler) => { listeners[evt] = handler; }
  };

  let invoked = 0;
  navigation.bindAccessibleActivation(mockElement, () => { invoked++; }, 'Boton Accesible');

  assert.equal(attributes['role'], 'button');
  assert.equal(attributes['tabindex'], '0');
  assert.equal(attributes['aria-label'], 'Boton Accesible');

  // Invocar click
  assert.equal(typeof listeners['click'], 'function');
  listeners['click']();
  assert.equal(invoked, 1);

  // Invocar Enter
  assert.equal(typeof listeners['keydown'], 'function');
  let prevented = false;
  listeners['keydown']({ key: 'Enter', preventDefault: () => { prevented = true; } });
  assert.equal(invoked, 2);
  assert.equal(prevented, true);

  // Invocar Espacio
  prevented = false;
  listeners['keydown']({ key: ' ', preventDefault: () => { prevented = true; } });
  assert.equal(invoked, 3);
  assert.equal(prevented, true);

  // Otra tecla no debe disparar
  listeners['keydown']({ key: 'Tab', preventDefault: () => {} });
  assert.equal(invoked, 3);
});

test('Field Journal Module - Integridad del esquema de 5 niveles y sellos', () => {
  assert.equal(typeof journal.initFieldJournal, 'function');
  assert.equal(typeof journal.openFieldJournal, 'function');
  assert.equal(typeof journal.closeFieldJournal, 'function');
  assert.equal(typeof journal.renderFieldJournalTab, 'function');

  const data = journal.FIELD_JOURNAL_DATA;
  assert.ok(data, 'FIELD_JOURNAL_DATA debe estar exportado');
  assert.equal(Object.keys(data).length, 5, 'Debe haber exactamente 5 niveles en el diario');

  for (let lvl = 1; lvl <= 5; lvl++) {
    const lvlData = data[lvl];
    assert.ok(lvlData, `Nivel ${lvl} debe existir en el diario`);
    assert.ok(lvlData.title, `Nivel ${lvl} debe tener titulo`);
    assert.ok(lvlData.subtitle, `Nivel ${lvl} debe tener subtitulo`);
    assert.ok(lvlData.species, `Nivel ${lvl} debe tener especie`);
    assert.ok(lvlData.pelicanNote, `Nivel ${lvl} debe tener nota pedagogica del pelicano`);
    assert.ok(Array.isArray(lvlData.stamps), `Nivel ${lvl} debe tener array de sellos`);
    assert.equal(lvlData.stamps.length, 4, `Nivel ${lvl} debe contener exactamente 4 sellos dorados`);

    lvlData.stamps.forEach((stamp, idx) => {
      assert.ok(stamp.id, `Sello ${idx + 1} de nivel ${lvl} debe tener id`);
      assert.ok(stamp.title, `Sello ${idx + 1} de nivel ${lvl} debe tener titulo`);
      assert.ok(stamp.desc, `Sello ${idx + 1} de nivel ${lvl} debe tener descripcion`);
      assert.ok(stamp.icon, `Sello ${idx + 1} de nivel ${lvl} debe tener icono`);
    });
  }
});

test('Calibration Controller Module - Diccionario clinico de parametros y formateo', () => {
  assert.equal(typeof calib.formatMinutesSeconds, 'function');
  assert.equal(calib.formatMinutesSeconds(120), '2:00 (120s)');
  assert.equal(calib.formatMinutesSeconds(65), '1:05 (65s)');
  assert.equal(calib.formatMinutesSeconds(0), '0:00 (0s)');

  const info = calib.CALIB_PARAM_INFO;
  assert.ok(info, 'CALIB_PARAM_INFO debe estar exportado');

  const requiredParams = [
    'whaleIntervalMin',
    'whaleIntervalMax',
    'whaleDuration',
    'whaleScale',
    'targetGoal',
    'distractorInterval',
    'maxDistractors',
    'actorSpeed',
    'penaltyPoints',
    'countdownEnabled',
    'countdownTime'
  ];

  requiredParams.forEach(param => {
    assert.ok(info[param], `Parametro clinico ${param} debe existir en el diccionario`);
    assert.ok(info[param].title, `Parametro ${param} debe tener titulo descriptivo`);
    assert.ok(info[param].desc, `Parametro ${param} debe tener descripcion psicopedagogica`);
    assert.ok(info[param].up, `Parametro ${param} debe describir impacto al subir`);
    assert.ok(info[param].down, `Parametro ${param} debe describir impacto al bajar`);
  });
});

test('Whale Game Coordinator Module - Contratos del ciclo de vida', () => {
  assert.equal(typeof gameCoord.initWhaleGameControls, 'function');
  assert.equal(typeof gameCoord.startWhaleGameSession, 'function');
  assert.equal(typeof gameCoord.stopWhaleGameSession, 'function');
  assert.equal(typeof gameCoord.getWhaleGame, 'function');
  assert.equal(typeof gameCoord.getSavedLevelPolaroids, 'function');
  assert.equal(typeof gameCoord.pauseWhaleGame, 'function');
  assert.equal(typeof gameCoord.resumeWhaleGame, 'function');
  assert.equal(typeof gameCoord.openLevelSelectorModal, 'function');
  assert.equal(typeof gameCoord.closeLevelSelectorModal, 'function');
  assert.equal(typeof gameCoord.selectWhaleLevel, 'function');
  assert.equal(typeof gameCoord.syncGameTimerWithConfig, 'function');
  assert.equal(typeof gameCoord.handleWhaleGameTimeout, 'function');
  assert.equal(typeof gameCoord.openPolaroidModal, 'function');
  assert.equal(typeof gameCoord.closePolaroidModal, 'function');
  assert.equal(typeof gameCoord.openWhaleVictoryModal, 'function');
});

test('App Main Module - Inicializacion y re-exportacion de contratos', () => {
  assert.equal(typeof app.initApp, 'function');
  assert.equal(typeof app.registerServiceWorker, 'function');
  assert.equal(typeof app.showScreen, 'function');
  assert.equal(typeof app.startWhaleGameSession, 'function');
  assert.equal(typeof app.openFieldJournal, 'function');
  assert.equal(typeof app.openCalibrationModal, 'function');
});

test('WhaleCanvasEngine Integration - El coordinador resuelve la clase desde globalThis', async () => {
  // Simular la carga del script clasico whale_canvas_engine.js en el entorno
  await import('../app_estudiante/js/whale_canvas_engine.js');

  assert.equal(typeof globalThis.WhaleCanvasEngine, 'function', 'WhaleCanvasEngine debe estar expuesto en globalThis');
  assert.equal(typeof globalThis.WHALE_LEVELS, 'object', 'WHALE_LEVELS debe estar expuesto en globalThis');
  assert.equal(globalThis.WHALE_LEVELS.length, 5, 'WHALE_LEVELS debe contener 5 niveles');

  const EngineClass = gameCoord.getWhaleCanvasEngineClass();
  assert.equal(EngineClass, globalThis.WhaleCanvasEngine, 'getWhaleCanvasEngineClass debe resolver la clase expuesta');
  assert.equal(typeof EngineClass.prototype.start, 'function');
  assert.equal(typeof EngineClass.prototype.stop, 'function');
  assert.equal(typeof EngineClass.prototype.setLevel, 'function');
  assert.equal(typeof EngineClass.prototype.takePhoto, 'function');
});

test('A-101B: stopWhaleGameSession limpia temporizador window.whaleGameTimerInterval', () => {
  globalThis.window = globalThis.window || {};
  globalThis.window.whaleGameTimerInterval = setInterval(() => {}, 5000);
  assert.ok(globalThis.window.whaleGameTimerInterval !== null);

  gameCoord.stopWhaleGameSession();
  assert.equal(globalThis.window.whaleGameTimerInterval, null, 'stopWhaleGameSession debe cancelar y anular el timer interval');
});

test('A-101B: Polaroids aisladas por perfil de estudiante y clearStudentWhaleSession', () => {
  globalThis.window = globalThis.window || {};
  globalThis.window.sessionState = { currentStudent: { id: 'NINO_01' } };

  // Limpiar sesion de estudiante
  gameCoord.clearStudentWhaleSession();
  const polaroids1 = gameCoord.getSavedLevelPolaroids();
  assert.deepEqual(polaroids1, {}, 'Debe iniciar vacio para NINO_01');

  // Cambiar a NINO_02
  globalThis.window.sessionState.currentStudent = { id: 'NINO_02' };
  const polaroids2 = gameCoord.getSavedLevelPolaroids();
  assert.deepEqual(polaroids2, {}, 'NINO_02 debe tener su propio almacén de polaroids');
});

test('A-101B: Service Worker precachea los 4 modulos ES nuevos (CORE_SHELL_ASSETS)', () => {
  const swPath = path.resolve(ROOT_DIR, 'app_estudiante', 'sw.js');
  const swContent = fs.readFileSync(swPath, 'utf8');

  assert.ok(swContent.includes('neuroaventura-shell-v1.0.4'), 'sw.js debe incrementar version a v1.0.4');
  assert.ok(swContent.includes("'./js/navigation.js'"), 'sw.js debe precachear navigation.js');
  assert.ok(swContent.includes("'./js/whale_game_coordinator.js'"), 'sw.js debe precachear whale_game_coordinator.js');
  assert.ok(swContent.includes("'./js/field_journal.js'"), 'sw.js debe precachear field_journal.js');
  assert.ok(swContent.includes("'./js/calibration_controller.js'"), 'sw.js debe precachear calibration_controller.js');
});
