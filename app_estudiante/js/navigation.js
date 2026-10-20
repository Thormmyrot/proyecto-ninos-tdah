/**
 * Neuroaventura: Navigation & Shell Controller
 * Modulo ES nativo para navegacion entre pantallas, carnes de explorador,
 * dialogo narrativo y regla de circuito cerrado de la isla.
 */

const screenChangeListeners = [];
const NARRATIVE_FAREWELL_MS = 420;

function leaveNarrativeForMap() {
  const narrative = document.getElementById('screen-narrative');
  const nextButton = document.getElementById('btnNarrativeNext');
  if (!narrative || narrative.dataset.leaving === 'true') return;

  narrative.dataset.leaving = 'true';
  narrative.classList.add('narrative-is-leaving');
  if (nextButton) nextButton.disabled = true;

  window.setTimeout(() => {
    narrative.classList.remove('narrative-is-leaving');
    delete narrative.dataset.leaving;
    if (nextButton) nextButton.disabled = false;
    showScreen('screen-map');
  }, NARRATIVE_FAREWELL_MS);
}

/**
 * Registra un callback para cambios de pantalla (utilizado por el coordinador del juego).
 * @param {Function} listener (screenId: string) => void
 */
export function onScreenChange(listener) {
  if (typeof listener === 'function') {
    screenChangeListeners.push(listener);
  }
}

/**
 * Transiciona la vista activa hacia la pantalla indicada por screenId.
 * @param {string} screenId Identificador del contenedor .app-screen
 */
export function showScreen(screenId) {
  document.querySelectorAll('.app-screen').forEach(s => s.classList.remove('active'));
  const target = document.getElementById(screenId);
  if (target) {
    target.classList.add('active');
  }

  // Notificar a observadores registrados
  for (const listener of screenChangeListeners) {
    try {
      listener(screenId);
    } catch (err) {
      console.error('[Navigation] Error en listener de cambio de pantalla:', err);
    }
  }

  if (window.audioEngine) {
    window.audioEngine.syncStationAudioForScreen(screenId);
    window.audioEngine.playButtonTap();
  }
}

/**
 * Asigna accesibilidad de boton (role, tabindex, enter/space) a cualquier elemento interactivo.
 */
export function bindAccessibleActivation(element, handler, label) {
  if (!element) return;
  element.setAttribute('role', 'button');
  element.setAttribute('tabindex', '0');
  if (label) element.setAttribute('aria-label', label);
  element.addEventListener('click', handler);
  element.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handler();
    }
  });
}

/**
 * Inicializa los disparadores basicos de navegacion de la shell.
 */
export function initScreenNavigation() {
  const btnStartApp = document.getElementById('btnStartApp');
  if (btnStartApp) {
    btnStartApp.addEventListener('click', () => {
      showScreen('screen-login');
    });
  }

  const btnNarrativeNext = document.getElementById('btnNarrativeNext');
  if (btnNarrativeNext) {
    btnNarrativeNext.addEventListener('click', () => {
      leaveNarrativeForMap();
    });
  }

  const btnSpeakPelican = document.getElementById('btnSpeakPelican');
  if (btnSpeakPelican) {
    btnSpeakPelican.addEventListener('click', () => {
      if (window.audioEngine) {
        const explorerName = (window.sessionState && window.sessionState.currentStudent)
          ? window.sessionState.currentStudent.name
          : 'Explorador de la Isla';
        window.audioEngine.speakPelican(
          `¡Hola, ${explorerName}! Qué alegría que seas Guardián de la Isla de la Plata. Hoy empezaremos en el Mirador de las Ballenas. Recuerda que equivocarse es parte de explorar. ¡Acompáñame!`
        );
      }
    });
  }

  // Soporte para boton de cambiar nino en mapa si existe en markup
  const btnChangeKid = document.querySelector('button[onclick*="screen-login"]');
  if (btnChangeKid && !btnChangeKid.__boundNav) {
    btnChangeKid.__boundNav = true;
    btnChangeKid.addEventListener('click', () => {
      showScreen('screen-login');
    });
  }

  const btnUnlockForTesting = document.getElementById('btnUnlockForTesting');
  if (btnUnlockForTesting && !btnUnlockForTesting.__boundNav) {
    btnUnlockForTesting.__boundNav = true;
    btnUnlockForTesting.addEventListener('click', () => {
      if (window.sessionState && typeof window.sessionState.unlockAllStations === 'function') {
        window.sessionState.unlockAllStations();
      }
      refreshMapCircuit();
      closeLockedModal();
      showScreen('screen-game-aquarium');
    });
  }

  const btnBackToCurrentStation = document.getElementById('btnBackToCurrentStation');
  if (btnBackToCurrentStation && !btnBackToCurrentStation.__boundNav) {
    btnBackToCurrentStation.__boundNav = true;
    btnBackToCurrentStation.addEventListener('click', () => {
      closeLockedModal();
    });
  }
}

/**
 * Genera dinamicamente la cuadricula de carnes anonimos de explorador.
 */
export function initLoginScreen(options = {}) {
  const container = document.getElementById('avatarGridContainer');
  if (!container || !window.sessionState) return;

  container.innerHTML = '';
  window.sessionState.students.forEach(student => {
    const card = document.createElement('div');
    card.className = 'avatar-card';
    card.innerHTML = `
      <div class="avatar-icon-bubble" style="border-color: ${student.color};">
        ${student.avatar}
      </div>
      <div class="avatar-info">
        <h3>${student.name}</h3>
        <span>${student.title}</span>
      </div>
    `;

    bindAccessibleActivation(card, () => {
      window.sessionState.setStudent(student.id);
      if (typeof options.onStudentChange === 'function') {
        options.onStudentChange(student.id);
      }
      const narrativeKidName = document.getElementById('narrativeKidName');
      if (narrativeKidName) narrativeKidName.innerText = student.name;

      const hudKidName = document.getElementById('hudKidName');
      if (hudKidName) hudKidName.innerText = student.name;

      const hudKidAvatar = document.getElementById('hudKidAvatar');
      if (hudKidAvatar) hudKidAvatar.innerText = student.avatar;

      showScreen('screen-narrative');
    }, `Seleccionar perfil ${student.name}`);

    container.appendChild(card);
  });
}

/**
 * Configura los nodos interactivos de las cuatro estaciones en el mapa.
 */
export function initMapStations() {
  // Estacion 1: Mirador de Ballenas
  const st1 = document.getElementById('station-1');
  if (st1) {
    bindAccessibleActivation(st1, () => {
      showScreen('screen-game-whale');
    }, 'Jugar Mirador de Ballenas');
  }

  // Estacion 2: Selva de los Animales (Productiva)
  const st2 = document.getElementById('station-2');
  if (st2) {
    bindAccessibleActivation(st2, () => {
      if (window.sessionState && window.sessionState.canAccessGame(2)) {
        showScreen('screen-game-animals');
      } else {
        showLockedStationModal(2);
      }
    }, 'Jugar Selva de los Animales');
  }

  // Estacion 3: Ruta de Rescate (Productiva)
  const st3 = document.getElementById('station-3');
  if (st3) {
    bindAccessibleActivation(st3, () => {
      if (window.sessionState && window.sessionState.canAccessGame(3)) {
        showScreen('screen-game-rescue');
      } else {
        showLockedStationModal(3);
      }
    }, 'Jugar Ruta de Rescate');
  }

  // Estacion 4: Acuario Marino (Productiva tras completar Estacion 3)
  const st4 = document.getElementById('station-4');
  if (st4) {
    bindAccessibleActivation(st4, () => {
      if (window.sessionState && window.sessionState.canAccessGame(4)) {
        showScreen('screen-game-aquarium');
      } else {
        showLockedStationModal(4);
      }
    }, 'Jugar Acuario Marino');
  }
}

/**
 * Actualiza la apariencia visual de candados y progreso del circuito cerrado.
 */
export function refreshMapCircuit() {
  if (!window.sessionState) return;
  const circuit = window.sessionState.circuit;

  const mapStars = document.getElementById('mapStars');
  if (mapStars) {
    const totalStars = Number(window.sessionState.totalStars) || 0;
    mapStars.textContent = `⭐ ${totalStars} Estrellas`;
  }

  [1, 2, 3, 4].forEach(num => {
    const card = document.querySelector(`#station-${num} .station-card`);
    const statusText = document.getElementById(`station-${num}-status`);
    if (!card) return;

    if (window.sessionState.canAccessGame(num)) {
      card.classList.remove('locked');
      card.classList.add('active-unlocked');
      if (statusText) statusText.innerHTML = `<span style="color: #34d399;">✔ Desbloqueado • ¡Toca para jugar!</span>`;
    } else {
      card.classList.add('locked');
      card.classList.remove('active-unlocked');
      if (statusText) statusText.innerHTML = `<span style="color: #f43f5e;">🔒 Paso ${num} • Completa la parada anterior</span>`;
    }
  });

  const progressLabel = document.getElementById('circuitProgressLabel');
  if (progressLabel) {
    if (circuit.completed) {
      progressLabel.innerText = "⭐ ¡Circuito de la Isla Completado! Puedes jugar en cualquier estación libremente.";
      progressLabel.style.color = "#34d399";
    } else {
      const currentStep = circuit.unlocked.length;
      progressLabel.innerText = `Ronda Obligatoria: Estación ${currentStep} de 4 desbloqueada.`;
      progressLabel.style.color = "#fef08a";
    }
  }
}

/**
 * Muestra el aviso pedagogico cuando una estacion aun no ha sido desbloqueada.
 */
export function showLockedStationModal(gameNum) {
  const titles = {
    2: 'Los Animales de la Isla (Memoria Auditiva)',
    3: 'Misión de Rescate (Stop-Signal Ambulancia)',
    4: 'Acuario Marino (Flexibilidad y Memoria)'
  };
  const modal = document.getElementById('modalLocked');
  if (!modal) return;

  const titleEl = document.getElementById('lockedStationTitle');
  if (titleEl) titleEl.innerText = titles[gameNum] || 'Estación de la Isla';

  const iconEl = document.getElementById('lockedStationIcon');
  if (iconEl) iconEl.innerText = gameNum === 4 ? '🔒 🐬' : '🔒 🦆';

  const msgEl = document.getElementById('lockedStationMsg');
  if (msgEl) {
    if (gameNum === 2) {
      msgEl.innerText =
        '¡Poco a poco, Guardián! La regla del circuito requiere completar primero el Mirador de Ballenas para adentrarte en la Selva de los Animales.';
    } else if (gameNum === 3) {
      msgEl.innerText =
        '¡Poco a poco, Guardián! Completa primero la Selva de los Animales para desbloquear la Ruta de Rescate.';
    } else if (gameNum === 4) {
      msgEl.innerText =
        '¡Poco a poco, Guardián! Completa primero la Ruta de Rescate para desbloquear el Acuario Marino de la Isla.';
    } else {
      msgEl.innerText =
        '¡Poco a poco, Guardián! La regla del circuito requiere completar las estaciones en orden (1 ➔ 2 ➔ 3 ➔ 4).';
    }
  }

  modal.classList.add('show');
  if (window.audioEngine) window.audioEngine.playMildAlert();
}

/**
 * Compatibilidad para llamadas históricas: las estaciones productivas no tienen
 * vista previa; si una llamada obsoleta llega aquí, conserva el bloqueo pedagógico.
 */
export function openStationPreview(gameNum) {
  showLockedStationModal(gameNum);
}

/**
 * Cierra el modal de estación bloqueada.
 */
export function closeLockedModal() {
  const modal = document.getElementById('modalLocked');
  if (modal) modal.classList.remove('show');
}
