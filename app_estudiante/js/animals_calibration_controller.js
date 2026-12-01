import { AnimalsGameModel, ANIMAL_LEVELS, ANIMAL_LEVEL_LIMITS, ANIMALS_CALIBRATION_KEY } from './animals_game_model.js';
import { requestPanelAjusteAccess } from './panel_ajuste_gate.js';
import {
  mountDifficultyModeControl,
  buildStation2PresetForMode,
  recordDifficultyAuditEvent
} from './difficulty_profiles.js';

const FIELDS = Object.freeze({
  span: ['Longitud de secuencia', 'Aumenta la carga de memoria de trabajo auditiva secuencial (Baddeley).'],
  poolSize: ['Opciones de animales', 'Más alternativas exigen discriminar los cantos y resistir intrusiones.'],
  roundsGoal: ['Rondas para avanzar', 'Más rondas requieren sostener el rendimiento y regular la impulsividad (Barkley).'],
  maxReplaysPerRound: ['Repeticiones permitidas', 'Más escuchas facilitan la codificación; cero exige recordar tras una sola exposición.'],
  stepDurationMs: ['Duración del canto (ms)', 'Más duración facilita codificar cada estímulo auditivo.'],
  stepPauseMs: ['Pausa entre cantos (ms)', 'Más pausa separa los estímulos; menos pausa aumenta interferencia temporal.'],
  retentionMs: ['Tiempo de retención (ms)', 'Más espera exige mantener la secuencia en memoria antes del recuerdo.'],
  environmentalDistractor: ['Distractor ambiental', 'El sonido ambiente añade interferencia auditiva y demanda atención selectiva.']
});

export function initAnimalsCalibration(getGame, refresh, selectLevel) {
  const modal = document.getElementById('modalAnimalsCalibrationPanel');
  if (!modal || typeof modal.querySelector !== 'function' || !modal.dataset || modal.dataset.initialized) return;
  modal.dataset.initialized = 'true';
  const style = document.createElement('style');
  style.textContent = `
    .animals-calibration-card { width: min(92vw, 680px); max-height: 88vh; overflow: auto; background: #ecfdf5; color: #064e3b; border: 3px solid #d4af37; text-align: left; }
    .animals-calibration-card h3 { color: #065f46; margin-bottom: 8px; }
    .animals-calibration-tabs, .animals-calibration-actions { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0; }
    .animals-calibration-tabs button[aria-selected="true"] { background: #065f46; color: white; }
    .animals-calibration-card button { border: 1px solid #047857; border-radius: 8px; padding: 8px 10px; background: white; color: #064e3b; cursor: pointer; }
    .animals-calibration-card button:focus-visible, .animals-calibration-card input:focus-visible { outline: 3px solid #d4af37; outline-offset: 2px; }
    .animals-calibration-row { display: grid; grid-template-columns: minmax(140px, 1fr) auto minmax(100px, 2fr) 42px; align-items: center; gap: 8px; margin: 8px 0; }
    .animals-calibration-row input[type="range"] { width: 100%; accent-color: #047857; }
    .animals-calibration-row p { grid-column: 1 / -1; margin: 0 0 8px; font-size: 0.9em; }
    .animals-calibration-row output { text-align: right; }
    .animals-calibration-actions button { flex: 1 1 145px; }
    @media (max-width: 600px) { .animals-calibration-row { grid-template-columns: 1fr auto 42px; } .animals-calibration-row input { grid-column: 1 / 3; } }
  `;
  document.head.append(style);
  const tabs = modal.querySelector('[data-calibration-tabs]');
  const form = modal.querySelector('[data-calibration-fields]');
  const message = modal.querySelector('[data-calibration-status]');
  let selectedLevel = 1;
  let draft = {};
  let fallbackGame = null;
  const resolveGame = () => {
    const active = typeof getGame === 'function' ? getGame() : null;
    if (active) return active;
    if (!fallbackGame) fallbackGame = new AnimalsGameModel();
    return fallbackGame;
  };

  function render() {
    const game = resolveGame();
    if (!game) return;
    tabs.replaceChildren();
    for (const base of ANIMAL_LEVELS) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = `Nivel ${base.level}`;
      button.setAttribute('role', 'tab');
      button.setAttribute('aria-selected', String(selectedLevel === base.level));
      button.addEventListener('click', () => { selectedLevel = base.level; render(); });
      tabs.append(button);
    }
    draft = { ...game.getLevelConfig(selectedLevel) };
    form.replaceChildren();
    for (const [key, [label, explanation]] of Object.entries(FIELDS)) {
      const row = document.createElement('div');
      row.className = 'animals-calibration-row';
      const title = document.createElement('label');
      title.textContent = label;
      const input = document.createElement('input');
      input.id = `animals-cal-${key}`;
      title.htmlFor = input.id;
      input.type = key === 'environmentalDistractor' ? 'checkbox' : 'range';
      if (input.type === 'range') {
        [input.min, input.max] = ANIMAL_LEVEL_LIMITS[key];
        input.step = '1';
        input.value = draft[key];
      } else input.checked = draft[key];
      const value = document.createElement('output');
      value.textContent = input.type === 'checkbox' ? (input.checked ? 'Sí' : 'No') : input.value;
      const info = document.createElement('button');
      info.type = 'button';
      info.className = 'animals-calibration-info';
      info.textContent = 'ⓘ';
      info.setAttribute('aria-label', `Información: ${label}`);
      info.setAttribute('aria-expanded', 'false');
      const detail = document.createElement('p');
      detail.textContent = explanation;
      detail.hidden = true;
      info.addEventListener('click', () => {
        detail.hidden = !detail.hidden;
        info.setAttribute('aria-expanded', String(!detail.hidden));
      });
      input.addEventListener('input', () => {
        draft[key] = input.type === 'checkbox' ? input.checked : Number(input.value);
        value.textContent = input.type === 'checkbox' ? (input.checked ? 'Sí' : 'No') : input.value;
        try {
          game.updateLevelConfig(selectedLevel, { [key]: draft[key] });
          game.saveCustomLevels();
          if (typeof refresh === 'function' && getGame()) refresh();
          message.textContent = '⚡ Aplicado en tiempo real.';
        } catch (err) {
          message.textContent = err.message;
        }
      });
      input.addEventListener('change', () => {
        recordDifficultyAuditEvent({
          station: 2,
          stationName: 'Selva de los Animales',
          level: selectedLevel,
          previousMode: window.sessionState?.getStationDifficultyMode?.(2) || 'normal',
          newMode: window.sessionState?.getStationDifficultyMode?.(2) || 'normal',
          changeType: 'CUSTOM_PARAM',
          changedParams: { [key]: draft[key] },
          configSnapshot: { ...draft }
        });
      });
      row.append(title, info, input, value, detail);
      form.append(row);
    }
  }

  function apply(save = false) {
    const game = resolveGame();
    if (!game) return;
    try {
      game.updateLevelConfig(selectedLevel, Object.fromEntries(Object.keys(FIELDS).map(key => [key, draft[key]])));
      if (save && !game.saveCustomLevels()) {
        message.textContent = 'Aplicado, pero no se pudo guardar en este dispositivo.';
      } else message.textContent = save ? 'Panel de ajuste guardado.' : 'Cambios aplicados en vivo.';
      if (typeof refresh === 'function' && getGame()) refresh();
      render();
    } catch (error) { message.textContent = error.message; }
  }

  const diffHost = document.getElementById('difficultyHostStation2');
  if (diffHost) {
    mountDifficultyModeControl(diffHost, {
      station: 2,
      stationName: 'Selva de los Animales',
      onApplyMode: (mode) => {
        const game = resolveGame();
        const presetMap = buildStation2PresetForMode(mode);
        if (game) {
          Object.entries(presetMap).forEach(([lvlKey, lvlCfg]) => {
            game.updateLevelConfig(Number(lvlKey), lvlCfg);
          });
          game.saveCustomLevels();
          if (typeof refresh === 'function' && getGame()) refresh();
          render();
          message.textContent = `⚡ Dificultad ${mode} aplicada en todos los niveles.`;
        }
        return presetMap[selectedLevel] || presetMap;
      }
    });
  }

  const syncStation2LevelJumpUI = (activeLvl) => {
    const targetLvl = Math.max(1, Math.min(3, Number(activeLvl) || 1));
    modal.querySelectorAll('[data-station2-play-level]').forEach((btn) => {
      btn.classList.toggle('active', parseInt(btn.getAttribute('data-station2-play-level'), 10) === targetLvl);
    });
  };

  modal.querySelectorAll('[data-station2-play-level]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const lvl = Math.max(1, Math.min(3, parseInt(btn.getAttribute('data-station2-play-level'), 10) || 1));
      window.sessionState?.setStationLastLevel?.(2, lvl);
      syncStation2LevelJumpUI(lvl);
      selectedLevel = lvl;
      render();
      const inAnimalsScreen = document.getElementById('screen-game-animals')?.classList.contains('active');
      if (inAnimalsScreen && typeof selectLevel === 'function' && getGame()) {
        document.getElementById('modalAnimalsPause')?.classList.remove('show');
        selectLevel(lvl);
        close();
      } else {
        message.textContent = `🎯 Nivel ${lvl} seleccionado (se abrirá al iniciar la Estación 2).`;
      }
    });
  });

  const open = () => {
    const game = resolveGame();
    if (!game) return;
    selectedLevel = game.currentLevel || window.sessionState?.getStationLastLevel?.(2) || 1;
    syncStation2LevelJumpUI(selectedLevel);
    if (diffHost && typeof diffHost.__syncDifficultyModeUI === 'function') {
      diffHost.__syncDifficultyModeUI(window.sessionState?.getStationDifficultyMode?.(2) || 'normal');
    }
    render();
    modal.classList.add('show');
    modal.querySelector('[data-calibration-close]').focus();
  };
  const close = () => modal.classList.remove('show');
  if (typeof window !== 'undefined') {
    window.openAnimalsCalibrationModal = open;
  }
  for (const id of ['btnOpenAnimalsCalibration', 'btnPauseAnimalsCalibration']) {
    document.getElementById(id)?.addEventListener('click', () => {
      requestPanelAjusteAccess('Estación 2: Selva de los Animales', () => {
        open();
      });
    });
  }
  modal.querySelector('[data-calibration-close]').addEventListener('click', close);
  modal.querySelector('[data-calibration-apply]').addEventListener('click', () => apply());
  modal.querySelector('[data-calibration-save]').addEventListener('click', () => apply(true));
  modal.querySelector('[data-calibration-test]').addEventListener('click', () => {
    if (typeof selectLevel === 'function' && getGame()) selectLevel(selectedLevel);
    close();
  });
  modal.querySelector('[data-calibration-reset]').addEventListener('click', () => {
    const game = resolveGame();
    if (!game) return;
    game.resetLevelConfigs();
    try { localStorage.removeItem(ANIMALS_CALIBRATION_KEY); } catch (_) {}
    render();
    if (typeof refresh === 'function' && getGame()) refresh();
    message.textContent = 'Valores predeterminados restaurados.';
  });
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && modal.classList.contains('show')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      close();
    } else if (event.key?.toLowerCase() === 'c' && !event.repeat &&
      !event.ctrlKey && !event.altKey && !event.metaKey &&
      !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) &&
      document.getElementById('screen-game-animals')?.classList.contains('active')) {
      event.preventDefault();
      if (modal.classList.contains('show')) {
        close();
      } else {
        requestPanelAjusteAccess('Estación 2: Selva de los Animales', () => {
          open();
        });
      }
    }
  }, true);
}
