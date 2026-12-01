import test from 'node:test';
import assert from 'node:assert/strict';
import { AquariumGameModel } from '../app_estudiante/js/aquarium_game_model.js';
import { AquariumCanvasEngine } from '../app_estudiante/js/aquarium_canvas_engine.js';

test('Los ciclos ambientales se aíslan del resultado clínico y respetan la pausa', () => {
  const model = new AquariumGameModel();
  model.isRunning = true;
  const first = model.getHabitatCare().turtle.feedingTimer;
  model.tickHabitatCare(.1);
  assert.ok(model.getHabitatCare().turtle.feedingTimer < first);
  model.isPaused = true;
  const paused = model.getHabitatCare().turtle.feedingTimer;
  model.tickHabitatCare(.1);
  assert.equal(model.getHabitatCare().turtle.feedingTimer, paused);
  model.isPaused = false;
  assert.equal(model.completeHabitatCare('turtle', 'feed'), true);
  assert.equal(model.score, 0);
  assert.equal(model.trialHistory.length, 0);
  assert.equal(model.getHabitatCare().turtle.feedingTimer, 35);
});

test('Tocar un tanque mueve al acuarista y comunica la llegada al finalizar', () => {
  const listeners = {};
  const canvas = {
    width: 960,
    height: 540,
    getContext: () => ({}),
    addEventListener: (name, callback) => { listeners[name] = callback; },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 540 })
  };
  const selected = [];
  const arrived = [];
  const engine = new AquariumCanvasEngine(canvas, {
    onHabitatSelect: (id) => selected.push(id),
    onHabitatArrive: (id) => arrived.push(id)
  });
  engine.isRunning = true;
  listeners.pointerdown({ clientX: 960 * 0.36, clientY: 540 * 0.44 });
  assert.deepEqual(selected, ['turtle']);
  assert.deepEqual(arrived, []);
  assert.ok(engine.destination);
  for (let i = 0; i < 35 && !arrived.length; i++) engine.update(.1);
  assert.deepEqual(arrived, ['turtle']);
  assert.equal(engine.pendingHabitat, null);
});
