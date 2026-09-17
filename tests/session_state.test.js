import test from 'node:test';
import assert from 'node:assert/strict';

// Proveer mock de localStorage antes de importar
const mockStorage = new Map();
globalThis.localStorage = {
  getItem: (key) => mockStorage.get(key) || null,
  setItem: (key, val) => mockStorage.set(key, String(val)),
  removeItem: (key) => mockStorage.delete(key),
  clear: () => mockStorage.clear()
};

await import('../app_estudiante/js/session_state.js');
const SessionState = globalThis.SessionState;

test('SessionState - Inicialización con perfiles estrictamente anónimos', () => {
  mockStorage.clear();
  const session = new SessionState();

  assert.equal(session.students.length, 6);
  assert.equal(session.currentStudent.id, 'NINO_01');
  assert.ok(session.sessionId.startsWith('SES_NINO_01_'));

  session.students.forEach(s => {
    assert.match(s.id, /^NINO_0[1-6]$/);
  });
});

test('SessionState - Regla de circuito secuencial cerrado (1 -> 2 -> 3 -> 4)', () => {
  mockStorage.clear();
  const session = new SessionState();

  // Estación 1 accesible, estaciones 2, 3, 4 bloqueadas inicialmente
  assert.equal(session.canAccessGame(1), true);
  assert.equal(session.canAccessGame(2), false);
  assert.equal(session.canAccessGame(3), false);
  assert.equal(session.canAccessGame(4), false);

  // Al completar la estación 1 (Ballenas), se desbloquea la estación 2
  session.recordGame1Completion({
    hits: 15,
    commissions: 2,
    omissions: 1,
    starsWon: 3,
    score: 85
  });

  assert.equal(session.canAccessGame(2), true);
  assert.equal(session.canAccessGame(3), false);
  assert.equal(session.totalStars, 3);
});

test('SessionState - Progresión de niveles de Ballenas y nivel 5', () => {
  mockStorage.clear();
  const session = new SessionState();

  assert.equal(session.hasCompletedWhaleLevel5(), false);

  session.recordLevelProgress(1, 1, 20);
  session.recordLevelProgress(1, 2, 22);
  session.recordLevelProgress(1, 3, 24);
  session.recordLevelProgress(1, 4, 26);
  session.recordLevelProgress(1, 5, 30);

  assert.equal(session.hasCompletedWhaleLevel5(), true);
  assert.equal(session.metrics.game1_cpt.levels[5].score, 30);
});

test('SessionState - Cambio de perfil anónimo renueva sesión', () => {
  mockStorage.clear();
  const session = new SessionState();
  const initialSid = session.sessionId;

  session.setStudent('NINO_03');

  assert.equal(session.currentStudent.id, 'NINO_03');
  assert.notEqual(session.sessionId, initialSid);
  assert.ok(session.sessionId.startsWith('SES_NINO_03_'));
});

test('SessionState - Aísla progreso y métricas entre perfiles anónimos', () => {
  mockStorage.clear();
  const session = new SessionState();

  session.recordGame1Completion({ hits: 5, starsWon: 3, score: 50 });
  assert.equal(session.totalStars, 3);
  assert.equal(session.canAccessGame(2), true);

  session.setStudent('NINO_02');
  assert.equal(session.totalStars, 0);
  assert.equal(session.canAccessGame(2), false);
  assert.equal(session.metrics.game1_cpt.hits, 0);

  session.setStudent('NINO_01');
  assert.equal(session.totalStars, 3);
  assert.equal(session.canAccessGame(2), true);
  assert.equal(session.metrics.game1_cpt.hits, 5);
});
