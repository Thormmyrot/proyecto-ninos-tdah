import test from 'node:test';
import assert from 'node:assert/strict';
import { AnimalsGameModel, ANIMALS_CALIBRATION_KEY, STATES } from '../app_estudiante/js/animals_game_model.js';
import { attachCabinHoldToPlay } from '../app_estudiante/js/animals_game_coordinator.js';
import '../app_estudiante/js/audio_engine.js';

const makeStorage = () => {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key)
  };
};

test('Calibración aplica límites, secuencia, opciones y meta de rondas', () => {
  const scheduler = { setTimeout: () => 1, clearTimeout: () => {} };
  const model = new AnimalsGameModel({}, { scheduler, rng: { random: () => 0.25 } });
  const config = model.updateLevelConfig(1, {
    span: 99, poolSize: 0, roundsGoal: 0, maxReplaysPerRound: 0,
    stepDurationMs: 99, stepPauseMs: 9999, retentionMs: 9999,
    environmentalDistractor: true
  });
  assert.equal(config.span, 5);
  assert.equal(config.poolSize, 5);
  assert.equal(config.roundsGoal, 1);
  assert.equal(config.maxReplaysPerRound, 0);
  assert.equal(config.stepDurationMs, 400);
  assert.equal(config.stepPauseMs, 800);
  assert.equal(config.retentionMs, 3000);
  assert.equal(config.environmentalDistractor, true);
  const trial = model.generateTrialData();
  assert.equal(trial.sequence.length, 5);
  assert.equal(trial.choices.length, 5);
  model.qa.forceRecallPhase();
  assert.equal(model.replaysRemaining, 0);
  assert.equal(model.replaySequence(), false);
  model.submitSequence(model.qa.getPresentedSequence());
  model.qa.flushFeedback();
  assert.equal(model.state, STATES.LEVEL_COMPLETE);
});

test('Calibración persiste por nivel y restaura referencias', () => {
  const storage = makeStorage();
  const model = new AnimalsGameModel();
  model.updateLevelConfig(2, { span: 4, roundsGoal: 5 });
  assert.equal(model.saveCustomLevels(storage), true);
  assert.ok(storage.getItem(ANIMALS_CALIBRATION_KEY));
  const restored = new AnimalsGameModel();
  restored.loadCustomLevels(storage);
  restored.setLevel(2);
  assert.equal(restored.levelConfig.span, 4);
  assert.equal(restored.roundsGoal, 5);
  restored.resetLevelConfigs();
  assert.equal(restored.getLevelConfig(2).span, 3);
  assert.equal(restored.getLevelConfig(2).roundsGoal, 2);
  assert.throws(() => restored.updateLevelConfig(1, { unknown: 1 }), RangeError);
});

test('Calibración guardada se recupera automáticamente en una nueva sesión', () => {
  const previousStorage = globalThis.localStorage;
  const storage = makeStorage();
  globalThis.localStorage = storage;
  try {
    const firstSession = new AnimalsGameModel();
    firstSession.updateLevelConfig(1, { span: 5, poolSize: 5, roundsGoal: 4 });
    assert.equal(firstSession.saveCustomLevels(), true);
    const nextSession = new AnimalsGameModel();
    assert.equal(nextSession.levelConfig.span, 5);
    assert.equal(nextSession.roundsGoal, 4);
  } finally {
    globalThis.localStorage = previousStorage;
  }
});

test('Audio de desafío limita duración incluso ante opción mayor', () => {
  const engine = new globalThis.AudioEngine();
  engine.init = () => {};
  engine.duckAmbientVolume = () => {};
  engine.triggerHaptic = () => {};
  engine.faunaBuffers.set('toucan', {});
  const stops = [];
  let looping = false;
  engine.ctx = {
    currentTime: 10,
    destination: {},
    createBufferSource: () => ({
      set loop(value) { looping = value; },
      connect: () => {}, disconnect: () => {}, start: () => {},
      stop: time => stops.push(time)
    }),
    createGain: () => ({
      gain: { value: 1, setValueAtTime: () => {}, linearRampToValueAtTime: () => {}, cancelScheduledValues: () => {} },
      connect: () => {}
    })
  };
  engine.playAnimalSound('toucan', { maxDuration: 20, loop: true });
  assert.equal(stops[0], 12);
  assert.equal(looping, false);
  engine.playAnimalSound('toucan', { maxDuration: 0.5 });
  assert.equal(stops[1], 10.5);
});

test('Cabaña detiene el canto al soltar o cancelar', () => {
  const previousDocument = globalThis.document;
  const previousAudio = globalThis.window?.audioEngine;
  const handlers = new Map();
  const classes = new Set();
  const button = {
    dataset: {},
    classList: { add: value => classes.add(value), remove: value => classes.delete(value) },
    addEventListener: (event, handler) => handlers.set(event, handler),
    setPointerCapture: () => {}, releasePointerCapture: () => {}
  };
  let starts = 0;
  let stops = 0;
  globalThis.document = { querySelectorAll: () => [] };
  if (!globalThis.window) globalThis.window = {};
  globalThis.window.audioEngine = {
    stopAllAnimalSounds: () => {},
    playAnimalSound: (_id, options) => {
      starts++;
      assert.equal(options.isCabin, true);
      assert.equal(options.loop, true);
      return { stop: () => { stops++; } };
    }
  };
  try {
    attachCabinHoldToPlay(button, 'toucan');
    handlers.get('pointerdown')({ pointerId: 1 });
    assert.equal(starts, 1);
    assert.equal(classes.has('is-holding'), true);
    handlers.get('pointerup')({ pointerId: 1 });
    assert.equal(stops, 1);
    assert.equal(classes.has('is-holding'), false);
    handlers.get('pointerdown')({ pointerId: 2 });
    handlers.get('pointercancel')();
    assert.equal(stops, 2);
  } finally {
    globalThis.document = previousDocument;
    globalThis.window.audioEngine = previousAudio;
  }
});

