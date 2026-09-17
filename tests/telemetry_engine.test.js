import test from 'node:test';
import assert from 'node:assert/strict';

await import('../app_estudiante/js/telemetry_engine.js');
const TelemetryEngine = globalThis.TelemetryEngine;

test('TelemetryEngine - Constantes y perfiles anónimos', () => {
  assert.equal(TelemetryEngine.SCHEMA_VERSION, '1.0.0');
  assert.equal(TelemetryEngine.ANTICIPATION_THRESHOLD_MS, 150);
  assert.ok(Array.isArray(TelemetryEngine.ANONYMOUS_PROFILES));
  assert.equal(TelemetryEngine.ANONYMOUS_PROFILES.length, 6);

  // Verificar que ningún perfil contiene PII
  TelemetryEngine.ANONYMOUS_PROFILES.forEach((p) => {
    assert.match(p.id, /^NINO_\d{2}$/);
    assert.doesNotMatch(p.alias, /Mateo|Sofia|Lucas|Valentina|Camila|Santiago/i);
  });
});

test('TelemetryEngine - Cálculo de TR real sin clamp artificial', () => {
  const trial = TelemetryEngine.createTrialEvent({
    sessionId: 'SES_TEST_01',
    trialIndex: 1,
    game: 'BALLENAS_CPT',
    level: 1,
    stimulusType: 'breach',
    isTarget: true,
    onsetTimestamp: 1000.0,
    tapTimestamp: 1385.4,
    action: 'TAP',
    hitX: 450,
    hitY: 300
  });

  assert.equal(trial.rawReactionTimeMs, 385);
  assert.equal(trial.outcome, 'HIT');
  assert.equal(trial.action, 'TAP');
  assert.equal(trial.isTarget, true);
  assert.equal(trial.schemaVersion, '1.0.0');
});

test('TelemetryEngine - Clasificación de anticipación (< 150 ms)', () => {
  const anticipationTrial = TelemetryEngine.createTrialEvent({
    sessionId: 'SES_TEST_01',
    trialIndex: 2,
    game: 'BALLENAS_CPT',
    level: 2,
    stimulusType: 'breach',
    isTarget: true,
    onsetTimestamp: 2000,
    tapTimestamp: 2110, // TR = 110ms (< 150ms)
    action: 'TAP'
  });

  assert.equal(anticipationTrial.rawReactionTimeMs, 110);
  assert.equal(anticipationTrial.outcome, 'ANTICIPATION');
});

test('TelemetryEngine - Clasificación de comisión (No-Go tap en distractor)', () => {
  const commissionTrial = TelemetryEngine.createTrialEvent({
    sessionId: 'SES_TEST_01',
    trialIndex: 3,
    game: 'BALLENAS_CPT',
    level: 3,
    stimulusType: 'booby',
    isTarget: false,
    onsetTimestamp: 3000,
    tapTimestamp: 3420,
    action: 'TAP'
  });

  assert.equal(commissionTrial.outcome, 'COMMISSION');
  assert.equal(commissionTrial.isTarget, false);
  assert.equal(commissionTrial.rawReactionTimeMs, 420);
});

test('TelemetryEngine - Clasificación de omisión (Go target sumergido sin tap)', () => {
  const omissionTrial = TelemetryEngine.createTrialEvent({
    sessionId: 'SES_TEST_01',
    trialIndex: 4,
    game: 'BALLENAS_CPT',
    level: 1,
    stimulusType: 'fluke_dive',
    isTarget: true,
    onsetTimestamp: 4000,
    tapTimestamp: null,
    action: 'NO_ACTION'
  });

  assert.equal(omissionTrial.outcome, 'OMISSION');
  assert.equal(omissionTrial.rawReactionTimeMs, null);
  assert.equal(omissionTrial.action, 'NO_ACTION');
});

test('TelemetryEngine - Toque en agua vacía', () => {
  const emptyTap = TelemetryEngine.createTrialEvent({
    sessionId: 'SES_TEST_01',
    trialIndex: 5,
    game: 'BALLENAS_CPT',
    level: 1,
    stimulusType: 'WATER_EMPTY',
    isTarget: false,
    onsetTimestamp: null,
    tapTimestamp: 5000,
    action: 'TAP'
  });

  assert.equal(emptyTap.outcome, 'EMPTY_TAP');
});

test('TelemetryEngine - Métricas agregadas: media de TR y Desviación Estándar (IIV)', () => {
  const trials = [
    { outcome: 'HIT', rawReactionTimeMs: 400 },
    { outcome: 'HIT', rawReactionTimeMs: 450 },
    { outcome: 'HIT', rawReactionTimeMs: 500 },
    { outcome: 'ANTICIPATION', rawReactionTimeMs: 80 },
    { outcome: 'OMISSION', rawReactionTimeMs: null },
    { outcome: 'COMMISSION', rawReactionTimeMs: 320 }
  ];

  const meanRT = TelemetryEngine.calculateMeanRT(trials);
  assert.equal(meanRT, 450); // (400 + 450 + 500) / 3 = 450

  const sdRT = TelemetryEngine.calculateSDRT(trials);
  assert.equal(sdRT, 50); // Muestra [400, 450, 500], media 450, varianza sample = ((2500 + 0 + 2500) / 2) = 2500, sqrt = 50

  const aggregate = TelemetryEngine.aggregateLevelMetrics(trials, 2, 90, 125);
  assert.deepEqual(
    {
      hits: aggregate.hits,
      omissions: aggregate.omissions,
      commissions: aggregate.commissions,
      anticipations: aggregate.anticipations,
      meanReactionTimeMs: aggregate.meanReactionTimeMs,
      sdReactionTimeMs: aggregate.sdReactionTimeMs
    },
    { hits: 3, omissions: 1, commissions: 1, anticipations: 1, meanReactionTimeMs: 450, sdReactionTimeMs: 50 }
  );
});
