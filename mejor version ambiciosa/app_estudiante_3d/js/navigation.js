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
      if (window.sessionState && typeof window.sessionState.hasRegisteredDeviceUser === 'function' && window.sessionState.hasRegisteredDeviceUser()) {
        syncAllProfileHUDs();
        refreshMapCircuit();
        showScreen('screen-map');
      } else if (typeof window.openProfileRegistrationScreen === 'function') {
        window.openProfileRegistrationScreen('create');
      } else {
        showScreen('screen-login');
      }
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
        const explorerName = window.sessionState?.getFirstName
          ? window.sessionState.getFirstName()
          : ((window.sessionState && window.sessionState.currentStudent)
              ? String(window.sessionState.currentStudent.firstName || window.sessionState.currentStudent.name || 'Explorador').split(/\s+/)[0]
              : 'Explorador de la Isla');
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

const DEVICE_EMBLEM_ANIMALS = [
  { avatar: '🐋', label: 'Ballena' },
  { avatar: '🦜', label: 'Tucán' },
  { avatar: '🐢', label: 'Tortuga' },
  { avatar: '🐬', label: 'Delfín' },
  { avatar: '🐆', label: 'Jaguar' },
  { avatar: '🐒', label: 'Mono' },
  { avatar: '🦭', label: 'Lobo Marino' },
  { avatar: '🐙', label: 'Pulpo' }
];

export function syncAllProfileHUDs() {
  if (typeof document === 'undefined' || !window.sessionState) return;
  const student = window.sessionState.currentStudent || { name: 'Explorador', avatar: '🐋' };
  const firstName = typeof window.sessionState.getFirstName === 'function'
    ? window.sessionState.getFirstName(student)
    : (String(student.firstName || student.name || 'Explorador').trim().split(/\s+/)[0] || 'Explorador');
  const displayName = firstName.toUpperCase();
  const avatar = student.avatar || '🐋';

  const pairs = [
    ['hudKidAvatar', 'hudKidName'],
    ['hudKidAvatarAnimals', 'hudKidNameAnimals'],
    ['hudKidAvatarRescue', 'hudKidNameRescue'],
    ['hudKidAvatarAquarium', 'hudKidNameAquarium']
  ];
  pairs.forEach(([avatarId, nameId]) => {
    const aEl = document.getElementById(avatarId);
    const nEl = document.getElementById(nameId);
    if (aEl) aEl.textContent = avatar;
    if (nEl) nEl.textContent = displayName;
  });

  const narrativeKidName = document.getElementById('narrativeKidName');
  if (narrativeKidName) narrativeKidName.textContent = firstName;

  const journalKidName = document.getElementById('journalKidName');
  if (journalKidName) journalKidName.textContent = displayName;
}

/**
 * Configura la pantalla de perfil por dispositivo (Nombre + Apellidos separados + animal insignia).
 */
export function initLoginScreen(options = {}) {
  const container = document.getElementById('avatarGridContainer');
  const nameInput = document.getElementById('inputDeviceProfileName');
  const lastNameInput = document.getElementById('inputDeviceProfileLastName');
  const saveBtn = document.getElementById('btnSaveDeviceProfile');
  const nextBtn = document.getElementById('btnProfileNextToAnimal');
  const backBtn = document.getElementById('btnProfileBackToName');
  const stepName = document.getElementById('profileStepName');
  const stepAnimal = document.getElementById('profileStepAnimal');
  const subtitleEl = document.getElementById('loginStepSubtitle');
  const animalPromptEl = document.getElementById('profileAnimalPrompt');
  const keyboardEl = document.getElementById('deviceOnScreenKeyboard');
  const dupErrorEl = document.getElementById('msgProfileDuplicateError');
  if (!container || !window.sessionState) return;

  let profileFlowMode = (typeof window.sessionState.hasRegisteredDeviceUser === 'function' && window.sessionState.hasRegisteredDeviceUser())
    ? 'edit'
    : 'create';

  const savedProfile = typeof window.sessionState.loadDeviceProfile === 'function'
    ? window.sessionState.loadDeviceProfile()
    : null;

  let selectedAvatar = savedProfile?.avatar || window.sessionState?.currentStudent?.avatar || '🐋';
  let activeTextField = nameInput;

  const setActiveTextField = (fieldEl) => {
    activeTextField = fieldEl || nameInput;
    if (nameInput) nameInput.classList.toggle('is-focused-field', activeTextField === nameInput);
    if (lastNameInput) lastNameInput.classList.toggle('is-focused-field', activeTextField === lastNameInput);
  };

  if (nameInput) {
    nameInput.value = savedProfile?.firstName || (profileFlowMode === 'edit' ? (window.sessionState?.currentStudent?.firstName || '') : '');
    if (!nameInput.__boundFieldFocus) {
      nameInput.__boundFieldFocus = true;
      nameInput.addEventListener('click', () => setActiveTextField(nameInput));
      nameInput.addEventListener('focus', () => setActiveTextField(nameInput));
    }
  }
  if (lastNameInput) {
    lastNameInput.value = savedProfile?.lastName || (profileFlowMode === 'edit' ? (window.sessionState?.currentStudent?.lastName || '') : '');
    if (!lastNameInput.__boundFieldFocus) {
      lastNameInput.__boundFieldFocus = true;
      lastNameInput.addEventListener('click', () => setActiveTextField(lastNameInput));
      lastNameInput.addEventListener('focus', () => setActiveTextField(lastNameInput));
    }
  }
  setActiveTextField(nameInput);

  syncAllProfileHUDs();

  const isCurrentNameDuplicate = () => {
    const firstVal = (nameInput?.value || '').trim();
    const lastVal = (lastNameInput?.value || '').trim();
    if (!firstVal || typeof window.sessionState?.isDuplicateDeviceUserName !== 'function') return false;
    const excludeId = profileFlowMode === 'edit' ? window.sessionState?.currentStudent?.id : null;
    return window.sessionState.isDuplicateDeviceUserName(firstVal, lastVal, excludeId);
  };

  const syncNextButtonState = () => {
    const firstVal = (nameInput?.value || '').trim();
    const lastVal = (lastNameInput?.value || '').trim();
    const hasFullIdentity = Boolean(firstVal.length) && Boolean(lastVal.length);
    const isDup = hasFullIdentity && isCurrentNameDuplicate();
    if (dupErrorEl) {
      dupErrorEl.style.display = isDup ? 'block' : 'none';
    }
    if (nextBtn) {
      const allowed = hasFullIdentity && !isDup;
      nextBtn.disabled = !allowed;
      nextBtn.setAttribute('aria-disabled', allowed ? 'false' : 'true');
    }
  };

  const syncAvatarSelectionUI = () => {
    container.querySelectorAll('.device-emblem-btn').forEach((btn) => {
      const btnAvatar = btn.getAttribute('data-avatar');
      const active = btnAvatar === selectedAvatar;
      btn.classList.toggle('is-selected', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  };

  const showStep = (step) => {
    const isName = step === 'name';
    if (stepName) stepName.style.display = isName ? 'flex' : 'none';
    if (stepAnimal) stepAnimal.style.display = isName ? 'none' : 'flex';
    if (subtitleEl) {
      subtitleEl.textContent = isName
        ? 'Paso 1 de 2: Toca cada casilla para escribir tu nombre y apellidos.'
        : 'Paso 2 de 2: Elige tu animal insignia.';
    }
    if (!isName && animalPromptEl) {
      const firstOnly = ((nameInput?.value || '').trim().split(/\s+/)[0] || 'Explorador').slice(0, 20);
      animalPromptEl.textContent = `¡Hola, ${firstOnly}! Elige tu animal insignia:`;
    }
    if (isName) syncNextButtonState();
  };

  if (keyboardEl) {
    keyboardEl.innerHTML = '';
    const rows = [
      ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
      ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ñ'],
      ['Z', 'X', 'C', 'V', 'B', 'N', 'M', '⌫'],
      ['ESPACIO', 'CAMBIAR CAMPO', 'LIMPIAR']
    ];
    const applyKeyToField = (rawKey) => {
      if (rawKey === 'CAMBIAR CAMPO') {
        setActiveTextField(activeTextField === nameInput && lastNameInput ? lastNameInput : nameInput);
        return;
      }
      const targetEl = activeTextField || nameInput;
      if (!targetEl) return;
      const maxLen = Number(targetEl.getAttribute('maxlength')) || 20;
      const cur = targetEl.value || '';
      if (rawKey === '⌫') {
        targetEl.value = cur.slice(0, -1);
      } else if (rawKey === 'LIMPIAR') {
        targetEl.value = '';
      } else if (rawKey === 'ESPACIO') {
        if (cur.length > 0 && cur.length < maxLen && !cur.endsWith(' ')) {
          targetEl.value = cur + ' ';
        }
      } else if (cur.length < maxLen) {
        const ch = cur.length === 0 || cur.endsWith(' ') ? rawKey.toUpperCase() : rawKey.toLowerCase();
        targetEl.value = cur + ch;
      }
      syncNextButtonState();
    };
    rows.forEach((keys) => {
      const rowEl = document.createElement('div');
      rowEl.className = 'osk-row';
      keys.forEach((key) => {
        const keyBtn = document.createElement('button');
        keyBtn.type = 'button';
        const isSwitch = key === 'CAMBIAR CAMPO';
        const isAction = key === '⌫' || key === 'LIMPIAR';
        keyBtn.className = 'osk-key' + (key === 'ESPACIO' ? ' osk-space' : (isSwitch ? ' osk-switch' : (isAction ? ' osk-action' : '')));
        keyBtn.textContent = key === 'ESPACIO' ? 'Espacio'
          : (key === 'LIMPIAR' ? 'Limpiar'
          : (isSwitch ? '⇄ Cambiar campo' : key));
        if (isSwitch) {
          keyBtn.setAttribute('title', 'Alternar entre Nombres y Apellidos');
        }
        keyBtn.addEventListener('pointerdown', (ev) => ev.preventDefault());
        keyBtn.addEventListener('click', () => applyKeyToField(key));
        rowEl.appendChild(keyBtn);
      });
      keyboardEl.appendChild(rowEl);
    });

    if (!window.__neuroLoginPhysicalKeyBound) {
      window.__neuroLoginPhysicalKeyBound = true;
      window.addEventListener('keydown', (e) => {
        const loginScreen = document.getElementById('screen-login');
        if (!loginScreen || !loginScreen.classList.contains('active')) return;
        if (stepName && stepName.style.display === 'none') return;
        const activeTag = document.activeElement?.tagName;
        if (activeTag === 'BUTTON' || activeTag === 'SELECT' || activeTag === 'TEXTAREA') return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === 'Backspace') {
          e.preventDefault();
          applyKeyToField('⌫');
        } else if (e.key === ' ') {
          e.preventDefault();
          applyKeyToField('ESPACIO');
        } else if (e.key === 'Tab') {
          e.preventDefault();
          applyKeyToField('CAMBIAR CAMPO');
        } else if (e.key === 'Enter') {
          if ((nameInput?.value || '').trim().length && !(lastNameInput?.value || '').trim().length && lastNameInput) {
            e.preventDefault();
            setActiveTextField(lastNameInput);
          } else if (nextBtn && !nextBtn.disabled) {
            e.preventDefault();
            nextBtn.click();
          }
        } else if (e.key.length === 1 && /^[a-zA-ZñÑáéíóúÁÉÍÓÚüÜ]$/.test(e.key)) {
          e.preventDefault();
          applyKeyToField(e.key);
        }
      });
    }
  }

  syncNextButtonState();

  container.innerHTML = '';
  DEVICE_EMBLEM_ANIMALS.forEach((emblem) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `avatar-card device-emblem-btn${emblem.avatar === selectedAvatar ? ' is-selected' : ''}`;
    card.setAttribute('data-avatar', emblem.avatar);
    card.setAttribute('aria-pressed', emblem.avatar === selectedAvatar ? 'true' : 'false');
    card.innerHTML = `
      <div class="avatar-icon-bubble">${emblem.avatar}</div>
      <div class="avatar-info"><h3>${emblem.label}</h3></div>
    `;

    card.addEventListener('click', () => {
      selectedAvatar = emblem.avatar;
      syncAvatarSelectionUI();
    });

    container.appendChild(card);
  });

  if (nextBtn && !nextBtn.__boundProfile) {
    nextBtn.__boundProfile = true;
    nextBtn.addEventListener('click', () => {
      if (!(nameInput?.value || '').trim().length || !(lastNameInput?.value || '').trim().length || isCurrentNameDuplicate()) {
        if ((nameInput?.value || '').trim().length && !(lastNameInput?.value || '').trim().length && lastNameInput) {
          setActiveTextField(lastNameInput);
        }
        syncNextButtonState();
        return;
      }
      showStep('animal');
    });
  }
  if (backBtn && !backBtn.__boundProfile) {
    backBtn.__boundProfile = true;
    backBtn.addEventListener('click', () => {
      showStep('name');
    });
  }

  const commitProfileAndContinue = () => {
    const cleanFirst = (nameInput ? nameInput.value : '').trim().slice(0, 20);
    const cleanLast = (lastNameInput ? lastNameInput.value : '').trim().slice(0, 30);
    if (!cleanFirst || !cleanLast || isCurrentNameDuplicate()) {
      syncNextButtonState();
      showStep('name');
      return;
    }

    const shouldCreateNew = profileFlowMode === 'create' ||
      !(typeof window.sessionState.hasRegisteredDeviceUser === 'function' && window.sessionState.hasRegisteredDeviceUser());

    let savedUser = null;
    if (shouldCreateNew && typeof window.sessionState.registerDeviceUser === 'function') {
      const res = window.sessionState.registerDeviceUser({ firstName: cleanFirst, lastName: cleanLast, avatar: selectedAvatar });
      if (!res?.ok) {
        syncNextButtonState();
        showStep('name');
        return;
      }
      savedUser = res.profile;
    } else if (typeof window.sessionState.setDeviceProfile === 'function') {
      savedUser = window.sessionState.setDeviceProfile({ firstName: cleanFirst, lastName: cleanLast, avatar: selectedAvatar });
    }

    if (typeof options.onStudentChange === 'function') {
      options.onStudentChange(savedUser?.id || window.sessionState?.currentStudent?.id || 'device_player');
    }
    syncAllProfileHUDs();
    refreshMapCircuit();
    showStep('name');
    showScreen(shouldCreateNew ? 'screen-narrative' : 'screen-map');
  };

  if (saveBtn && !saveBtn.__boundProfile) {
    saveBtn.__boundProfile = true;
    saveBtn.addEventListener('click', commitProfileAndContinue);
  }

  window.openProfileRegistrationScreen = (mode = 'edit') => {
    profileFlowMode = mode === 'create' ? 'create' : 'edit';
    if (profileFlowMode === 'create') {
      if (nameInput) nameInput.value = '';
      if (lastNameInput) lastNameInput.value = '';
      selectedAvatar = '🐋';
    } else {
      const cur = window.sessionState?.currentStudent || window.sessionState?.loadDeviceProfile?.();
      if (nameInput) nameInput.value = cur?.firstName || cur?.name || '';
      if (lastNameInput) lastNameInput.value = cur?.lastName || '';
      selectedAvatar = cur?.avatar || '🐋';
    }
    setActiveTextField(nameInput);
    syncAvatarSelectionUI();
    syncNextButtonState();
    showStep('name');
    showScreen('screen-login');
  };

  showStep('name');
}

const ALL_STATIONS_UNLOCKED_FOR_TESTING = true;

function isStationAccessibleForMap(num) {
  if (ALL_STATIONS_UNLOCKED_FOR_TESTING) return true;
  return Boolean(window.sessionState && window.sessionState.canAccessGame(num));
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
      if (isStationAccessibleForMap(2)) {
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
      if (isStationAccessibleForMap(3)) {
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
      if (isStationAccessibleForMap(4)) {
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

    if (isStationAccessibleForMap(num)) {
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
