import test from 'node:test';
import assert from 'node:assert/strict';
import '../app_estudiante/js/session_state.js';
import '../app_estudiante/js/telemetry_engine.js';
import {
  DIFFICULTY_MODE_ORDER,
  normalizeDifficultyMode,
  computeDifficultyDirection,
  buildStation1PresetForMode,
  buildStation2PresetForMode,
  buildStation3PresetForMode,
  buildStation4PresetForMode,
  recordDifficultyAuditEvent
} from '../app_estudiante/js/difficulty_profiles.js';
import { WHALE_LEVELS } from '../app_estudiante/js/whale_canvas_engine.js';
import { PANEL_AJUSTE_PASSWORD, verifyPanelAjustePassword } from '../app_estudiante/js/panel_ajuste_gate.js';

test('Clave numérica del Panel de Ajuste es 1243', () => {
  assert.equal(PANEL_AJUSTE_PASSWORD, '1243');
  assert.equal(verifyPanelAjustePassword('1243'), true);
  assert.equal(verifyPanelAjustePassword('admin1234'), false);
});

test('Registro multiusuario persistente, bloqueo de nombres duplicados y auto-carga del último usuario', () => {
  const store = {};
  globalThis.localStorage = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  };

  const s1 = new globalThis.SessionState();
  assert.equal(s1.hasRegisteredDeviceUser(), false);

  const r1 = s1.registerDeviceUser({ name: 'Sofía', avatar: '🐬' });
  assert.equal(r1.ok, true);
  s1.totalStars = 7;
  s1.savePersistedState();

  const dup = s1.registerDeviceUser({ name: '  sofía  ', avatar: '🐢' });
  assert.equal(dup.ok, false);
  assert.equal(dup.error, 'DUPLICATE_NAME');

  const r2 = s1.registerDeviceUser({ name: 'Mateo', avatar: '🐋' });
  assert.equal(r2.ok, true);
  assert.equal(s1.totalStars, 0);
  assert.equal(s1.getDeviceUsers().length, 2);

  // Reinicio simulado: debe cargar automáticamente el último usuario (Mateo)
  const s2 = new globalThis.SessionState();
  assert.equal(s2.hasRegisteredDeviceUser(), true);
  assert.equal(s2.currentStudent.name, 'Mateo');

  // Cambiar a Sofía desde el panel recupera sus 7 estrellas sin borrar a Mateo
  const switched = s2.switchDeviceUser(r1.profile.id);
  assert.equal(switched.name, 'Sofía');
  assert.equal(s2.totalStars, 7);

  // Nuevo reinicio carga automáticamente el último usuario ingresado (Sofía)
  const s3 = new globalThis.SessionState();
  assert.equal(s3.currentStudent.name, 'Sofía');
  assert.equal(s3.totalStars, 7);
});

test('Modos de dificultad: 3 modos canónicos y dirección UP/DOWN/SAME', () => {
  assert.deepEqual(DIFFICULTY_MODE_ORDER, ['normal', 'avanzada', 'superior']);
  assert.equal(normalizeDifficultyMode(1), 'normal');
  assert.equal(normalizeDifficultyMode(2), 'avanzada');
  assert.equal(normalizeDifficultyMode(3), 'superior');
  assert.equal(computeDifficultyDirection('normal', 'avanzada'), 'UP');
  assert.equal(computeDifficultyDirection('avanzada', 'superior'), 'UP');
  assert.equal(computeDifficultyDirection('superior', 'normal'), 'DOWN');
  assert.equal(computeDifficultyDirection('avanzada', 'avanzada'), 'SAME');
});

test('Presets de 3 modos escalan progresivamente las 4 estaciones', () => {
  const s1Normal = buildStation1PresetForMode('normal', WHALE_LEVELS);
  const s1Sup = buildStation1PresetForMode('superior', WHALE_LEVELS);
  assert.ok(s1Sup[1].whaleDuration < s1Normal[1].whaleDuration);
  assert.ok(s1Sup[1].actorSpeed > s1Normal[1].actorSpeed);

  const s2Normal = buildStation2PresetForMode('normal');
  const s2Sup = buildStation2PresetForMode('superior');
  assert.ok(s2Sup[1].span > s2Normal[1].span);
  assert.ok(s2Sup[2].retentionMs > s2Normal[2].retentionMs);

  const s3Normal = buildStation3PresetForMode('normal');
  const s3Sup = buildStation3PresetForMode('superior');
  assert.ok(s3Sup.level1Minutes >= 1 && s3Sup.level1Minutes > s3Normal.level1Minutes);
  assert.ok(s3Sup.level3Minutes >= 5 && s3Sup.level3Minutes > s3Normal.level3Minutes);

  const s4Normal = buildStation4PresetForMode('normal');
  const s4Sup = buildStation4PresetForMode('superior');
  assert.ok(s4Sup[1].welfareDecayPerSec > s4Normal[1].welfareDecayPerSec);
  assert.ok(s4Sup[1].baseCareTimeSec <= s4Normal[1].baseCareTimeSec);
  assert.equal(s4Sup[1].hasDistractors, true);
});

test('Auditoría de dificultad y TelemetryEngine registran dirección y contexto de desafío', () => {
  const savedEvents = [];
  globalThis.window = {
    sessionState: new globalThis.SessionState(),
    TelemetryEngine: globalThis.TelemetryEngine,
    StorageRepository: {
      saveEvent(evt) {
        savedEvents.push(evt);
        return Promise.resolve(true);
      }
    }
  };

  const evtUp = recordDifficultyAuditEvent({
    station: 4,
    stationName: 'Parque Acuario Marino',
    previousMode: 'normal',
    newMode: 'superior',
    changeType: 'MODE_CHANGE'
  });

  assert.equal(evtUp.game, 'DIFFICULTY_AUDIT');
  assert.equal(evtUp.outcome, 'DIFFICULTY_CHANGE');
  assert.equal(evtUp.direction, 'UP');
  assert.equal(globalThis.window.sessionState.getStationDifficultyMode(4), 'superior');

  const trialEvt = globalThis.TelemetryEngine.createTrialEvent({
    sessionId: 'SES_TEST',
    anonChildId: 'NINO_01',
    game: 'BALLENAS_CPT',
    level: 1,
    isTarget: true,
    onsetTimestamp: 1000,
    tapTimestamp: 1450,
    action: 'TAP'
  });
  assert.equal(trialEvt.context.difficultyMode, 'normal');

  const trialEvt4 = globalThis.TelemetryEngine.createAquariumTrialEvent({
    sessionId: 'SES_TEST',
    anonChildId: 'NINO_01',
    phase: 1,
    outcome: 'INCORRECT',
    isSuccess: false,
    onsetTimestamp: 1000,
    actionTimestamp: 1600
  });
  assert.equal(trialEvt4.context.difficultyMode, 'superior');
  assert.equal(savedEvents.length, 1);

  const evtDown = recordDifficultyAuditEvent({
    station: 4,
    stationName: 'Parque Acuario Marino',
    previousMode: 'superior',
    newMode: 'normal',
    changeType: 'MODE_CHANGE'
  });
  assert.equal(evtDown.direction, 'DOWN');
  assert.equal(globalThis.window.sessionState.getStationDifficultyMode(4), 'normal');
});

test('TelemetryEngine.calculateSSRT reconoce SUCCESSFUL_STOP de Estación 3', () => {
  const res = globalThis.TelemetryEngine.calculateSSRT([
    { game: 'RESCUE_SST', signalType: 'GO', rawReactionTimeMs: 520, outcome: 'HIT' },
    { game: 'RESCUE_SST', signalType: 'STOP', ssdMs: 250, outcome: 'SUCCESSFUL_STOP' },
    { game: 'RESCUE_SST', signalType: 'STOP', ssdMs: 300, outcome: 'COMMISSION' }
  ]);
  assert.equal(res.stopSuccessRate, 50);
  assert.equal(res.meanSsdMs, 275);
  assert.equal(res.ssrtMs, 245);
});

test('SessionState persiste lastLevel por estación al progresar y reabrir la app', () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };
  const s1 = new globalThis.SessionState();
  s1.registerDeviceUser({ name: 'Tommy', avatar: '🐋' });
  assert.equal(s1.getStationLastLevel(1), 1);

  s1.recordLevelProgress(1, 3, 250);
  assert.equal(s1.getStationLastLevel(1), 4);

  s1.setStationLastLevel(4, 2);
  assert.equal(s1.getStationLastLevel(4), 2);

  // Simular reapertura de la app cargando el mismo perfil desde localStorage
  const s2 = new globalThis.SessionState();
  assert.equal(s2.getStationLastLevel(1), 4);
  assert.equal(s2.getStationLastLevel(4), 2);
});
