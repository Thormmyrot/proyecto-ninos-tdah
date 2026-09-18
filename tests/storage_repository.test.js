import test from 'node:test';
import assert from 'node:assert/strict';

// Proveer mock de localStorage para el entorno Node antes de importar
const mockStorage = new Map();
globalThis.localStorage = {
  getItem: (key) => mockStorage.get(key) || null,
  setItem: (key, val) => mockStorage.set(key, String(val)),
  removeItem: (key) => mockStorage.delete(key),
  clear: () => mockStorage.clear()
};

await import('../app_estudiante/js/storage_repository.js');
const storageRepo = globalThis.StorageRepository;

test('StorageRepository - Guardar sesión retorna booleano true en fallback', async () => {
  mockStorage.clear();
  const session = {
    sessionId: 'SES_TEST_NODE_01',
    anonChildId: 'NINO_01',
    startedAt: new Date().toISOString()
  };

  const result = await storageRepo.saveSession(session);
  assert.equal(result, true);

  const stored = JSON.parse(mockStorage.get('neuro_ses_SES_TEST_NODE_01'));
  assert.equal(stored.sessionId, 'SES_TEST_NODE_01');
  assert.equal(stored.anonChildId, 'NINO_01');
});

test('StorageRepository - Deduplicación de eventos y confirmación booleana', async () => {
  mockStorage.clear();
  storageRepo.memoryCache.clear();

  const event1 = {
    eventId: 'EVT_UNIQUE_100',
    sessionId: 'SES_TEST_NODE_01',
    outcome: 'HIT',
    rawReactionTimeMs: 412
  };

  // Primer guardado
  const firstSave = await storageRepo.saveEvent(event1);
  assert.equal(firstSave, true);
  assert.ok(storageRepo.memoryCache.has('EVT_UNIQUE_100'));

  // Segundo guardado con mismo eventId (deduplicación)
  const secondSave = await storageRepo.saveEvent(event1);
  assert.equal(secondSave, true);

  // La cola no debe duplicar el evento
  const queue = JSON.parse(mockStorage.get('neuro_events_queue') || '[]');
  assert.equal(queue.filter(e => e.eventId === 'EVT_UNIQUE_100').length, 1);
});

test('StorageRepository - No marca memoryCache si falla la persistencia permitiendo reintentos', async () => {
  storageRepo.memoryCache.clear();

  const event2 = {
    eventId: 'EVT_FAIL_THEN_RETRY',
    sessionId: 'SES_TEST_NODE_01',
    outcome: 'COMMISSION'
  };

  // Simular fallo temporal en almacenamiento
  const originalSetItem = globalThis.localStorage.setItem;
  globalThis.localStorage.setItem = () => {
    throw new Error('Simulated storage quota exceeded');
  };

  const failedResult = await storageRepo.saveEvent(event2);
  assert.equal(failedResult, false);
  // Verificar que NO quedó marcado en memoria para no bloquear reintentos futuros
  assert.equal(storageRepo.memoryCache.has('EVT_FAIL_THEN_RETRY'), false);

  // Restaurar almacenamiento normal y reintentar
  globalThis.localStorage.setItem = originalSetItem;
  const retryResult = await storageRepo.saveEvent(event2);
  assert.equal(retryResult, true);
  assert.equal(storageRepo.memoryCache.has('EVT_FAIL_THEN_RETRY'), true);
});

test('StorageRepository - Consulta y filtrado de eventos por sesión', async () => {
  const events = await storageRepo.getAllEvents('SES_TEST_NODE_01');
  assert.ok(Array.isArray(events));
  assert.ok(events.length >= 1);
  assert.ok(events.every(e => e.sessionId === 'SES_TEST_NODE_01'));
});

test('A-117: exportacion JSON/CSV versionada y politica de retencion explicita', async () => {
  const json = await storageRepo.exportData('json', 'SES_TEST_NODE_01');
  assert.equal(json.ok, true);
  const payload = JSON.parse(json.content);
  assert.equal(payload.schemaVersion, 'neuroaventura.export.v1');
  assert.equal(payload.sessionFilter, 'SES_TEST_NODE_01');
  assert.ok(Array.isArray(payload.events));
  assert.equal(Object.hasOwn(payload, 'exportedAt'), false, 'El JSON debe ser determinista y no incluir timestamp de ejecucion');
  assert.equal(storageRepo.validateExport(payload).ok, true);
  assert.equal(storageRepo.importData(json.content).ok, true);

  const csv = await storageRepo.exportData('csv', 'SES_TEST_NODE_01');
  assert.equal(csv.ok, true);
  assert.match(csv.content, /^eventId,sessionId,/);
  assert.match(csv.content, /EVT_UNIQUE_100/);

  const invalid = await storageRepo.exportData('xml');
  assert.equal(invalid.ok, false);
  assert.equal(storageRepo.getRetentionPolicy().automaticDeletion, false);
});

test('A-117: borrado local devuelve resultado controlado', async () => {
  const result = await storageRepo.clearLocalData();
  assert.equal(result.ok, true);
  assert.equal((await storageRepo.getAllEvents()).length, 0);
});
