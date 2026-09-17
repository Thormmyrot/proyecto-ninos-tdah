/**
 * Neuroaventura: Main Student App Controller
 * Gestiona el flujo entre pantallas, la selección de carné, la narrativa del Pelícano,
 * la regla de circuito secuencial (1 -> 2 -> 3 -> 4) y la sesión de juego de Ballenas.
 */

let whaleGame = null;

document.addEventListener('DOMContentLoaded', () => {
  initScreenNavigation();
  initLoginScreen();
  initMapStations();
  initWhaleGameControls();
  initFieldJournal();
  initCalibrationControls();
  registerServiceWorker();
});

// Registro Seguro de Service Worker (PWA Offline / Capacitor Web Foundation)
function registerServiceWorker() {
  const isSecure = window.isSecureContext || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if ('serviceWorker' in navigator && isSecure) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js')
        .then((reg) => {
          console.log('[PWA] Service Worker registrado con éxito en scope:', reg.scope);
        })
        .catch((err) => {
          console.warn('[PWA] Registro de Service Worker no disponible:', err && err.message ? err.message : err);
        });
    });
  }
}

// Navegación de Pantallas
function showScreen(screenId) {
  document.querySelectorAll('.app-screen').forEach(s => s.classList.remove('active'));
  const target = document.getElementById(screenId);
  if (target) {
    target.classList.add('active');
  }

  // Si entra al juego de ballenas, iniciar motor
  if (screenId === 'screen-game-whale') {
    startWhaleGameSession();
  } else {
    if (whaleGame) {
      whaleGame.stop();
    }
  }

  // Si entra al mapa, refrescar estado de candados
  if (screenId === 'screen-map') {
    refreshMapCircuit();
  }

  if (window.audioEngine) window.audioEngine.playButtonTap();
}

function bindAccessibleActivation(element, handler, label) {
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

function initScreenNavigation() {
  document.getElementById('btnStartApp').addEventListener('click', () => {
    showScreen('screen-login');
  });

  document.getElementById('btnNarrativeNext').addEventListener('click', () => {
    showScreen('screen-map');
  });

  document.getElementById('btnSpeakPelican').addEventListener('click', () => {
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

// Pantalla de Carné (Login Visual)
function initLoginScreen() {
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
      document.getElementById('narrativeKidName').innerText = student.name;
      document.getElementById('hudKidName').innerText = student.name;
      document.getElementById('hudKidAvatar').innerText = student.avatar;
      showScreen('screen-narrative');
    }, `Seleccionar perfil ${student.name}`);

    container.appendChild(card);
  });
}

// Mapa de la Isla y Control de Circuito Cerrado (1 -> 2 -> 3 -> 4)
function initMapStations() {
  // Estación 1: Mirador de Ballenas
  bindAccessibleActivation(document.getElementById('station-1'), () => {
    showScreen('screen-game-whale');
  }, 'Jugar Mirador de Ballenas');

  // Estaciones 2, 3, 4: Bloqueadas hasta que se complete la anterior
  [2, 3, 4].forEach(gameNum => {
    const el = document.getElementById(`station-${gameNum}`);
    if (!el) return;
    bindAccessibleActivation(el, () => {
      if (window.sessionState.canAccessGame(gameNum)) {
        openStationPreview(gameNum);
      } else {
        showLockedStationModal(gameNum);
      }
    }, `Abrir estación ${gameNum}`);
  });
}

function refreshMapCircuit() {
  if (!window.sessionState) return;
  const circuit = window.sessionState.circuit;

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

function showLockedStationModal(gameNum) {
  const titles = {
    2: 'Los Animales de la Isla (Memoria Auditiva)',
    3: 'Misión de Rescate (Stop-Signal Ambulancia)',
    4: 'El Acuario Marino (Flexibilidad Cognitiva)'
  };
  const modal = document.getElementById('modalLocked');
  document.getElementById('lockedStationTitle').innerText = titles[gameNum] || 'Estación de la Isla';
  document.getElementById('lockedStationMsg').innerText =
    `¡Poco a poco, Guardián! La regla del circuito de exploración requiere completar primero el Avistamiento de Ballenas para ganar tu primera llave de la isla.`;
  modal.classList.add('show');
  if (window.audioEngine) window.audioEngine.playMildAlert();
}

function openStationPreview(gameNum) {
  const modal = document.getElementById('modalLocked');
  document.getElementById('lockedStationTitle').innerText = `Estación ${gameNum} en preparación`;
  document.getElementById('lockedStationMsg').innerText =
    'Esta parada ya está desbloqueada, pero su experiencia jugable aún no forma parte de la vertical slice validada.';
  modal.classList.add('show');
  if (window.audioEngine) window.audioEngine.playButtonTap();
}

function closeLockedModal() {
  document.getElementById('modalLocked').classList.remove('show');
}

// ==========================================
// CONTROL DEL MINIJUEGO 1: BALLENAS
// ==========================================
function initWhaleGameControls() {
  // Nota: Las fotos se capturan haciendo clic o tocando directamente sobre la ballena en el canvas

  // Soporte de accesibilidad para teclado (Barra espaciadora o Enter)
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'Enter') {
      const gameScreen = document.getElementById('screen-game-whale');
      if (gameScreen && gameScreen.classList.contains('active')) {
        e.preventDefault();
        if (whaleGame) {
          whaleGame.takePhoto();
        }
      }
    }
  });

  document.getElementById('btnExitGameToMap').addEventListener('click', () => {
    showScreen('screen-map');
  });

  document.getElementById('btnWhaleVictoryNext').addEventListener('click', () => {
    document.getElementById('modalWhaleVictory').classList.remove('show');
    // Desbloquear Minijuego 2 y volver al mapa con la nueva estación abierta
    window.sessionState.recordLevelProgress(1, 5, whaleGame ? whaleGame.score : 200);
    window.sessionState.recordGame1Completion({
      hits: whaleGame ? whaleGame.totalHits : 15,
      commissions: whaleGame ? whaleGame.commissions : 1,
      omissions: whaleGame ? whaleGame.omissions : 0,
      score: whaleGame ? whaleGame.score : 160,
      starsWon: 3
    });
    showScreen('screen-map');
  });

  // Botón de Pausa en HUD
  const btnPause = document.getElementById('btnPauseGame');
  if (btnPause) {
    btnPause.addEventListener('click', () => {
      pauseWhaleGame();
    });
  }

  // Botones del Modal de Pausa
  const btnResume = document.getElementById('btnResumePause');
  if (btnResume) {
    btnResume.addEventListener('click', () => {
      resumeWhaleGame();
    });
  }

  const btnRestart = document.getElementById('btnRestartLevelPause');
  if (btnRestart) {
    btnRestart.addEventListener('click', () => {
      const modal = document.getElementById('modalGamePause');
      if (modal) modal.classList.remove('show');
      if (whaleGame) {
        whaleGame.setLevel(whaleGame.currentLevel);
        whaleGame.resume();
      }
      if (window.audioEngine) window.audioEngine.playButtonTap();
    });
  }

  const btnExitPause = document.getElementById('btnExitPauseToMap');
  if (btnExitPause) {
    btnExitPause.addEventListener('click', () => {
      const modal = document.getElementById('modalGamePause');
      if (modal) modal.classList.remove('show');
      if (whaleGame) whaleGame.stop();
      showScreen('screen-map');
    });
  }

  // Teclado para Pausa (P o Escape)
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyP' || e.code === 'Escape') {
      const gameScreen = document.getElementById('screen-game-whale');
      if (gameScreen && gameScreen.classList.contains('active')) {
        const pauseModal = document.getElementById('modalGamePause');
        const levelModal = document.getElementById('modalSelectLevel');
        if (levelModal && levelModal.classList.contains('show')) {
          closeLevelSelectorModal();
          return;
        }
        if (pauseModal && pauseModal.classList.contains('show')) {
          resumeWhaleGame();
        } else {
          pauseWhaleGame();
        }
      }
    }
  });

  // Selector de Niveles (Badge clickeable)
  const btnLevelBadge = document.getElementById('hudWhaleLevelBadge');
  if (btnLevelBadge) {
    btnLevelBadge.addEventListener('click', () => {
      openLevelSelectorModal();
    });
  }

  const btnCloseLevelSelect = document.getElementById('btnCloseLevelSelect');
  if (btnCloseLevelSelect) {
    btnCloseLevelSelect.addEventListener('click', () => {
      closeLevelSelectorModal();
    });
  }

  // Delegación o registro en las 5 tarjetas de nivel
  const levelSelectCards = document.querySelectorAll('.level-select-card');
  levelSelectCards.forEach(card => {
    card.addEventListener('click', (e) => {
      const lvl = parseInt(card.getAttribute('data-level'), 10);
      if (lvl && !isNaN(lvl)) {
        selectWhaleLevel(lvl);
      }
    });
  });

  const levelSelectBtns = document.querySelectorAll('.btn-select-lvl');
  levelSelectBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const lvl = parseInt(btn.getAttribute('data-level'), 10);
      if (lvl && !isNaN(lvl)) {
        selectWhaleLevel(lvl);
      }
    });
  });

  // Botón de Siguiente Nivel en Modal de Nivel Completado
  const btnNextLevel = document.getElementById('btnNextWhaleLevel');
  if (btnNextLevel) {
    btnNextLevel.addEventListener('click', () => {
      document.getElementById('modalLevelComplete').classList.remove('show');
      if (whaleGame) {
        if (whaleGame.currentLevel < 5) {
          whaleGame.setLevel(whaleGame.currentLevel + 1);
        } else {
          openWhaleVictoryModal();
        }
      }
    });
  }

  // Botón Salir al Mapa desde Nivel Completado
  const btnLevelExit = document.getElementById('btnLevelExitToMap');
  if (btnLevelExit) {
    btnLevelExit.addEventListener('click', () => {
      document.getElementById('modalLevelComplete').classList.remove('show');
      showScreen('screen-map');
    });
  }

  // Botón de Alternar Audio
  const audioBtn = document.getElementById('btnToggleAudio');
  if (audioBtn) {
    audioBtn.addEventListener('click', () => {
      if (window.audioEngine) {
        const enabled = window.audioEngine.toggleSound();
        audioBtn.innerText = enabled ? '🔊' : '🔇';
      }
    });
  }
}

// Control de Pausa y Selector de Niveles
function pauseWhaleGame() {
  if (whaleGame) whaleGame.pause();
  const modal = document.getElementById('modalGamePause');
  if (modal) modal.classList.add('show');
  if (window.audioEngine) window.audioEngine.playButtonTap();
}

function resumeWhaleGame() {
  const modal = document.getElementById('modalGamePause');
  if (modal) modal.classList.remove('show');
  if (whaleGame) whaleGame.resume();
  if (window.audioEngine) window.audioEngine.playButtonTap();
}

function openLevelSelectorModal() {
  if (whaleGame) whaleGame.pause();
  const modal = document.getElementById('modalSelectLevel');
  if (modal) {
    modal.classList.add('show');
    const currentLvl = whaleGame ? whaleGame.currentLevel : 1;
    document.querySelectorAll('.level-select-card').forEach(card => {
      const cardLvl = parseInt(card.getAttribute('data-level'), 10);
      if (cardLvl === currentLvl) {
        card.style.borderColor = '#0284c7';
        card.style.boxShadow = '0 0 0 3px rgba(2, 132, 199, 0.3)';
      } else {
        card.style.borderColor = cardLvl === 5 ? '#fde047' : '#bae6fd';
        card.style.boxShadow = 'none';
      }
    });
  }
  if (window.audioEngine) window.audioEngine.playButtonTap();
}

function closeLevelSelectorModal() {
  const modal = document.getElementById('modalSelectLevel');
  if (modal) modal.classList.remove('show');
  if (whaleGame && whaleGame.isPaused) whaleGame.resume();
  if (window.audioEngine) window.audioEngine.playButtonTap();
}

function selectWhaleLevel(levelNum) {
  const modal = document.getElementById('modalSelectLevel');
  if (modal) modal.classList.remove('show');
  if (whaleGame) {
    whaleGame.setLevel(levelNum);
    whaleGame.resume();
  }
  if (window.audioEngine) window.audioEngine.playPositiveReward();
}

function startWhaleGameSession() {
  if (!whaleGame) {
    whaleGame = new WhaleCanvasEngine('whale-game-canvas', {
      onHit: (score, totalHits, levelPhotos, targetGoal, calmStreak) => {
        const scoreEl = document.getElementById('hudWhaleScore');
        if (scoreEl) scoreEl.innerText = `⭐ ${score} Pts`;

        const goalEl = document.getElementById('hudWhaleGoalProgress');
        if (goalEl) goalEl.innerText = `📸 ${levelPhotos} / ${targetGoal} Fotos`;

        const streakEl = document.getElementById('hudCalmStreak');
        if (streakEl) {
          if (calmStreak >= 2) {
            streakEl.style.display = 'flex';
            streakEl.innerText = calmStreak >= 3 ? `⭐ Racha x${calmStreak} (x2 🔥)` : `⭐ Racha x${calmStreak}`;
          } else {
            streakEl.style.display = 'none';
          }
        }
      },
      onCommission: (target, score) => {
        const scoreEl = document.getElementById('hudWhaleScore');
        if (scoreEl) scoreEl.innerText = `⭐ ${score} Pts`;
        const streakEl = document.getElementById('hudCalmStreak');
        if (streakEl) streakEl.style.display = 'none';
      },
      onMiss: (score) => {
        const scoreEl = document.getElementById('hudWhaleScore');
        if (scoreEl) scoreEl.innerText = `⭐ ${score} Pts`;
        const streakEl = document.getElementById('hudCalmStreak');
        if (streakEl) streakEl.style.display = 'none';
      },
      onLevelChange: (levelNum, config) => {
        const badge = document.getElementById('hudWhaleLevelBadge');
        if (badge) badge.innerText = `${config.badge}: ${config.name}`;
        const goalEl = document.getElementById('hudWhaleGoalProgress');
        if (goalEl) goalEl.innerText = `📸 0 / ${config.targetGoal} Fotos`;
        const instr = document.getElementById('hudWhaleInstruction');
        if (instr) instr.innerHTML = `💡 <b>${config.name}:</b> ${config.description}`;
        syncGameTimerWithConfig(config);
      },
      onLevelComplete: (levelNum, totalScore, stats) => {
        if (window.whaleGameTimerInterval) {
          clearInterval(window.whaleGameTimerInterval);
          window.whaleGameTimerInterval = null;
        }
        const modal = document.getElementById('modalLevelComplete');
        document.getElementById('levelCompleteTitle').innerText = `¡Nivel ${levelNum} Superado!`;
        document.getElementById('levelCompleteSubtitle').innerText = `¡Completaste tus ${stats.photos} fotos en ${stats.levelName}!`;
        document.getElementById('levelCompleteScore').innerText = `+${totalScore} Pts`;
        document.getElementById('levelCompletePhotos').innerText = `${stats.photos} / ${stats.photos}`;

        const nextBtn = document.getElementById('btnNextWhaleLevel');
        if (nextBtn) {
          if (levelNum < 5) {
            nextBtn.innerText = `¡Avanzar al Nivel ${levelNum + 1}! ➔`;
          } else {
            nextBtn.innerText = `¡Completar Estación y Ganar Llave! 🏆`;
          }
        }

        if (window.sessionState) {
          window.sessionState.recordLevelProgress(1, levelNum, totalScore);
        }

        modal.classList.add('show');
      },
      onPolaroid: (polaroids) => {
        if (polaroids && polaroids.length > 0) {
          polaroids.forEach(p => {
            if (p && p.level) {
              savedLevelPolaroids[p.level] = p;
            }
          });
        }
        const tray = document.getElementById('polaroidTrayThumbnails');
        if (!tray) return;
        tray.innerHTML = '';
        polaroids.slice(0, 4).forEach(p => {
          const item = document.createElement('div');
          item.className = 'polaroid-thumbnail';
          item.style.cursor = 'pointer';
          item.title = `Toca para ver tu foto de ${p.poseTitle}`;
          if (p.dataUrl) {
            item.innerHTML = `<img src="${p.dataUrl}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 2px;">`;
          } else {
            item.innerText = '🐋';
          }
          item.addEventListener('click', () => openPolaroidModal(p));
          tray.appendChild(item);
        });
      }
    });
  }

  whaleGame.resize();
  whaleGame.start();

  // Si el niño ya completó el Nivel 5 anteriormente, abrir selector para que elija nivel
  if (window.sessionState && window.sessionState.hasCompletedWhaleLevel5 && window.sessionState.hasCompletedWhaleLevel5()) {
    setTimeout(() => {
      openLevelSelectorModal();
    }, 350);
  }

  // Sincronizar temporizador de cuenta regresiva según el nivel actual
  const currentLvlCfg = whaleGame.getEffectiveLevelConfig(whaleGame.currentLevel || 1);
  syncGameTimerWithConfig(currentLvlCfg);
}

function syncGameTimerWithConfig(config) {
  if (window.whaleGameTimerInterval) {
    clearInterval(window.whaleGameTimerInterval);
    window.whaleGameTimerInterval = null;
  }

  const timerLabel = document.getElementById('hudGameTimer');
  const timerBadge = timerLabel ? timerLabel.closest('.hud-badge') || timerLabel.parentElement : null;

  const isEnabled = config && config.countdownEnabled !== false;
  const totalSeconds = (config && config.countdownTime !== undefined) ? parseInt(config.countdownTime, 10) : 120;

  window.whaleGameCountdownEnabled = isEnabled;
  window.whaleGameCurrentTotalTime = totalSeconds;

  if (!isEnabled) {
    if (timerLabel) timerLabel.innerText = '∞ Libre';
    if (timerBadge) {
      timerBadge.title = 'Modo Libre: Sin límite de tiempo (exploración relajada)';
      timerBadge.style.background = '#ecfdf5';
      timerBadge.style.borderColor = '#86efac';
      timerBadge.style.color = '#065f46';
    }
    return;
  }

  // Cuenta regresiva activa
  window.whaleGameTimeLeft = totalSeconds;
  if (timerBadge) {
    timerBadge.title = `Tiempo límite de la misión: ${totalSeconds}s`;
    timerBadge.style.background = '';
    timerBadge.style.borderColor = '';
    timerBadge.style.color = '';
  }

  const updateDisplay = () => {
    if (!timerLabel) return;
    const m = Math.floor(window.whaleGameTimeLeft / 60);
    const s = String(window.whaleGameTimeLeft % 60).padStart(2, '0');
    timerLabel.innerText = `${m}:${s}`;
  };

  updateDisplay();

  window.whaleGameTimerInterval = setInterval(() => {
    if (whaleGame && whaleGame.isPaused) return; // No descontar tiempo si el juego está en pausa

    window.whaleGameTimeLeft--;
    updateDisplay();

    if (window.whaleGameTimeLeft <= 0) {
      clearInterval(window.whaleGameTimerInterval);
      window.whaleGameTimerInterval = null;
      handleWhaleGameTimeout();
    }
  }, 1000);
}

function handleWhaleGameTimeout() {
  if (!whaleGame) return;
  whaleGame.pause();
  if (window.audioEngine) window.audioEngine.playPositiveReward();

  const modal = document.getElementById('modalLevelComplete');
  const levelNum = whaleGame.currentLevel || 1;
  const cfg = whaleGame.getEffectiveLevelConfig(levelNum);
  const photos = whaleGame.levelPhotos || 0;
  const totalScore = whaleGame.score || 0;

  const titleEl = document.getElementById('levelCompleteTitle');
  const subEl = document.getElementById('levelCompleteSubtitle');
  const scoreEl = document.getElementById('levelCompleteScore');
  const photosEl = document.getElementById('levelCompletePhotos');

  if (titleEl) titleEl.innerText = `⏱️ ¡Tiempo de Expedición Concluido!`;
  if (subEl) subEl.innerText = `¡Gran esfuerzo! Lograste capturar ${photos} de ${cfg.targetGoal} fotos en ${cfg.name}.`;
  if (scoreEl) scoreEl.innerText = `+${totalScore} Pts`;
  if (photosEl) photosEl.innerText = `${photos} / ${cfg.targetGoal}`;

  const nextBtn = document.getElementById('btnNextWhaleLevel');
  if (nextBtn) {
    if (photos >= cfg.targetGoal) {
      nextBtn.innerText = levelNum < 5 ? `¡Avanzar al Nivel ${levelNum + 1}! ➔` : `¡Completar Estación! 🏆`;
    } else {
      nextBtn.innerText = `🔄 Reintentar Nivel ${levelNum}`;
      nextBtn.onclick = () => {
        modal.classList.remove('show');
        whaleGame.setLevel(levelNum);
        whaleGame.resume();
      };
    }
  }

  if (modal) modal.classList.add('show');
}

function openPolaroidModal(photo) {
  if (!photo) return;
  const modal = document.getElementById('modalPolaroidView');
  const img = document.getElementById('polaroidInspectImg');
  const reflex = document.getElementById('polaroidInspectReflex');
  const time = document.getElementById('polaroidInspectTime');
  const quality = document.getElementById('polaroidInspectQuality');

  if (img) {
    if (photo.dataUrl) {
      img.src = photo.dataUrl;
      img.style.display = 'block';
    } else {
      img.style.display = 'none';
    }
  }
  if (reflex) reflex.innerText = photo.reflexBadge || '¡Ojo de Lince! ⚡';
  if (time) time.innerText = photo.timestamp || 'Ahora';
  if (quality) quality.innerText = photo.quality || '⭐⭐⭐ ¡Excelente Encuadre!';

  modal.classList.add('show');
  if (window.audioEngine) window.audioEngine.playPositiveReward();
}

function closePolaroidModal() {
  const modal = document.getElementById('modalPolaroidView');
  if (modal) modal.classList.remove('show');
  if (window.audioEngine) window.audioEngine.playButtonTap();
}

function openWhaleVictoryModal() {
  if (whaleGame) whaleGame.stop();
  if (window.audioEngine) window.audioEngine.playVictoryFanfare();

  const hitsEl = document.getElementById('victoryHits');
  const scoreEl = document.getElementById('victoryScore');

  if (hitsEl) hitsEl.innerText = whaleGame ? whaleGame.totalHits : 15;
  if (scoreEl) scoreEl.innerText = whaleGame ? `${whaleGame.score} Pts` : '160 Pts';

  document.getElementById('modalWhaleVictory').classList.add('show');
}

// ==========================================================================
// DIARIO DE CAMPO DEL GUARDIÁN & ÁLBUM DE SELLOS DE EXPEDICIÓN
// ==========================================================================
const FIELD_JOURNAL_DATA = {
  1: {
    title: 'Nivel 1: Aguas Mansas',
    subtitle: 'Iniciación de Vigía Marino',
    species: '🐋 Ballena Jorobada (Megaptera novaeangliae)',
    pelicanNote: '¡Excelente inicio, Guardián! Las ballenas jorobadas suben a la superficie para respirar aire puro y jugar con las olas. ¡Un aplauso para este explorador marino!',
    stamps: [
      { id: 's1_1', title: 'Salto Limpio', desc: 'Completó fotos requeridas en Nivel 1.', icon: '🥇' },
      { id: 's1_2', title: 'Reflejo Despierto', desc: 'Captura ágil en el momento oportuno.', icon: '⚡' },
      { id: 's1_3', title: 'Enfoque Dorado', desc: 'Encuadre exacto en la zona central.', icon: '🎯' },
      { id: 's1_4', title: 'Estrella Marina', desc: 'Misión cumplida con alta precisión.', icon: '🌟' }
    ]
  },
  2: {
    title: 'Nivel 2: Brisa Marina',
    subtitle: 'Navegación con Aves Costeras',
    species: '🕊️ Gaviota Costera (Larus argentatus)',
    pelicanNote: '¡Ojo avizor! Las gaviotas sobrevuelan el mar buscando peces. Recuerda que son nuestras amigas del aire, ¡déjalas volar libres sin tomarles foto!',
    stamps: [
      { id: 's2_1', title: 'Paciencia de Vigía', desc: 'Ignoró a las gaviotas voladoras.', icon: '🥇' },
      { id: 's2_2', title: 'Ojo Relámpago', desc: 'Foto a la ballena a velocidad mayor.', icon: '⚡' },
      { id: 's2_3', title: 'Encuadre de Viento', desc: 'Captura perfecta entre las olas.', icon: '🎯' },
      { id: 's2_4', title: 'Guardián del Viento', desc: 'Nivel 2 superado exitosamente.', icon: '🌟' }
    ]
  },
  3: {
    title: 'Nivel 3: Arrecife Escondido',
    subtitle: 'Protección de Especies Lentas',
    species: '🐢 Tortuga Carey (Eretmochelys imbricata)',
    pelicanNote: 'Las tortugas carey nadan despacito entre los corales. Son criaturas protegidas de la isla; ¡nuestro objetivo son los saltos de las ballenas!',
    stamps: [
      { id: 's3_1', title: 'Amigo del Arrecife', desc: 'Respetó el nado tranquilo de las tortugas.', icon: '🥇' },
      { id: 's3_2', title: 'Reflejo de Lince', desc: 'Reacción oportuna en aguas más rápidas.', icon: '⚡' },
      { id: 's3_3', title: 'Triple Corona', desc: '3 fotos consecutivas en el ápice.', icon: '🎯' },
      { id: 's3_4', title: 'Vigía de Corales', desc: 'Nivel 3 superado con honores.', icon: '🌟' }
    ]
  },
  4: {
    title: 'Nivel 4: Carrera de Olas',
    subtitle: 'Atención Selectiva de Cetáceos',
    species: '🐬 Delfín Manchado (Stenella attenuata)',
    pelicanNote: '¡Atención máxima! Los delfines saltan muy parecido a las ballenas pequeñas, pero sus aletas son más curvas y rápidas. ¡Tu atención selectiva es clave!',
    stamps: [
      { id: 's4_1', title: 'Ojo Científico', desc: 'Diferenció con calma delfín de ballena.', icon: '🥇' },
      { id: 's4_2', title: 'Velocidad Sónica', desc: 'Tiempo de respuesta impecable.', icon: '⚡' },
      { id: 's4_3', title: 'Enfoque Maestro', desc: 'Centrado perfecto en movimiento veloz.', icon: '🎯' },
      { id: 's4_4', title: 'As de la Costa', desc: 'Nivel 4 superado sin comisiones.', icon: '🌟' }
    ]
  },
  5: {
    title: 'Nivel 5: Tormenta de Ballenas',
    subtitle: 'Gran Odisea Marina Legendaria',
    species: '🌊 Gran Odisea Marina (Fauna Completa)',
    pelicanNote: '¡La prueba suprema del Guardián! Todos los animales del océano comparten las olas. Quien domine este nivel se convierte en Leyenda de la Isla de la Plata.',
    stamps: [
      { id: 's5_1', title: 'Explorador Legendario', desc: 'Completó los 5 niveles del Mirador.', icon: '🥇' },
      { id: 's5_2', title: 'Racha de Calma', desc: 'Racha x3 o superior lograda.', icon: '⚡' },
      { id: 's5_3', title: 'Álbum de Oro', desc: 'Colección de fotos marinas completa.', icon: '🎯' },
      { id: 's5_4', title: 'Llave Marina', desc: 'Primera Llave de la Isla desbloqueada.', icon: '🌟' }
    ]
  }
};

let activeJournalLevel = 1;
let savedLevelPolaroids = {};

function initFieldJournal() {
  const btnMap = document.getElementById('btnOpenJournalMap');
  if (btnMap) btnMap.addEventListener('click', () => openFieldJournal(1));

  const btnHUD = document.getElementById('btnOpenJournalHUD');
  if (btnHUD) btnHUD.addEventListener('click', () => {
    const lvl = whaleGame ? whaleGame.currentLevel : 1;
    openFieldJournal(lvl);
  });

  const btnClose = document.getElementById('btnCloseFieldJournal');
  if (btnClose) btnClose.addEventListener('click', closeFieldJournal);

  const btnCloseBottom = document.getElementById('btnJournalCloseBottom');
  if (btnCloseBottom) btnCloseBottom.addEventListener('click', closeFieldJournal);

  const btnActionPlay = document.getElementById('btnJournalActionPlay');
  if (btnActionPlay) {
    btnActionPlay.addEventListener('click', () => {
      closeFieldJournal();
      showScreen('screen-game-whale');
      if (whaleGame) {
        whaleGame.setLevel(activeJournalLevel);
      }
    });
  }

  // Pestañas de niveles
  const tabBtns = document.querySelectorAll('#journalLevelTabs .journal-tab');
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const lvl = parseInt(btn.getAttribute('data-level'), 10);
      renderFieldJournalTab(lvl);
      if (window.audioEngine) window.audioEngine.playButtonTap();
    });
  });
}

function openFieldJournal(levelNum = 1) {
  const modal = document.getElementById('modalFieldJournal');
  if (!modal) return;

  const kidNameEl = document.getElementById('journalKidName');
  if (kidNameEl && window.sessionState && window.sessionState.currentStudent) {
    kidNameEl.innerText = window.sessionState.currentStudent.name;
  }

  renderFieldJournalTab(levelNum);
  modal.classList.add('show');
  if (window.audioEngine) window.audioEngine.playVictoryFanfare();
}

function closeFieldJournal() {
  const modal = document.getElementById('modalFieldJournal');
  if (modal) modal.classList.remove('show');
  if (window.audioEngine) window.audioEngine.playButtonTap();
}

function renderFieldJournalTab(levelNum) {
  activeJournalLevel = levelNum;
  const data = FIELD_JOURNAL_DATA[levelNum] || FIELD_JOURNAL_DATA[1];

  // Actualizar tabs activas
  document.querySelectorAll('#journalLevelTabs .journal-tab').forEach(btn => {
    const bLvl = parseInt(btn.getAttribute('data-level'), 10);
    btn.classList.toggle('active', bLvl === levelNum);
  });

  // Título e info
  const titleEl = document.getElementById('journalLevelTitle');
  if (titleEl) titleEl.innerText = data.title;

  const subEl = document.getElementById('journalLevelSubtitle');
  if (subEl) subEl.innerText = data.subtitle;

  const spEl = document.getElementById('journalSpeciesBadge');
  if (spEl) spEl.innerText = data.species;

  const noteEl = document.getElementById('journalPelicanText');
  if (noteEl) noteEl.innerText = data.pelicanNote;

  // Polaroid destacada
  let photo = savedLevelPolaroids[levelNum];
  if (!photo && whaleGame && whaleGame.polaroids) {
    photo = whaleGame.polaroids.find(p => p.level === levelNum);
  }

  const imgEl = document.getElementById('journalPolaroidImg');
  const phEl = document.getElementById('journalPolaroidPlaceholder');
  const capEl = document.getElementById('journalPolaroidCaption');
  const starsEl = document.getElementById('journalPolaroidStars');
  const reflexEl = document.getElementById('journalPolaroidReflex');

  if (photo && photo.dataUrl) {
    if (imgEl) {
      imgEl.src = photo.dataUrl;
      imgEl.style.display = 'block';
    }
    if (phEl) phEl.style.display = 'none';
    if (capEl) capEl.innerText = photo.poseTitle || 'Ballena Jorobada';
    if (starsEl) starsEl.innerText = photo.quality || '⭐⭐⭐ ¡Excelente Encuadre!';
    if (reflexEl) reflexEl.innerText = photo.reflexBadge || '⚡ ¡Ojo de Lince!';
  } else {
    if (imgEl) imgEl.style.display = 'none';
    if (phEl) phEl.style.display = 'flex';
    if (capEl) capEl.innerText = 'Sin Foto Registrada';
    if (starsEl) starsEl.innerText = '☆☆☆';
    if (reflexEl) reflexEl.innerText = '¡Explora el nivel para capturarla!';
  }

  // Sellos del Nivel
  const grid = document.getElementById('journalStampsGrid');
  if (grid) {
    grid.innerHTML = '';
    const isCompleted = window.sessionState && window.sessionState.metrics && 
                        window.sessionState.metrics.game1_cpt && 
                        window.sessionState.metrics.game1_cpt.levels && 
                        window.sessionState.metrics.game1_cpt.levels[levelNum];
    
    // Si tiene foto o completó, desbloquea sellos progresivamente
    const unlockedCount = isCompleted ? 4 : (photo ? 2 : (levelNum === 1 ? 1 : 0));

    data.stamps.forEach((stamp, idx) => {
      const unlocked = idx < unlockedCount;
      const card = document.createElement('div');
      card.className = `journal-stamp-card ${unlocked ? 'unlocked' : 'locked'}`;
      card.innerHTML = `
        <div class="journal-stamp-icon">${stamp.icon}</div>
        <div>
          <div class="journal-stamp-title">${stamp.title} ${unlocked ? '✔' : '🔒'}</div>
          <div class="journal-stamp-desc">${stamp.desc}</div>
        </div>
      `;
      grid.appendChild(card);
    });

    const progLabel = document.getElementById('journalLevelStampProgress');
    if (progLabel) {
      progLabel.innerText = `${unlockedCount} / 4 Sellos`;
      progLabel.style.color = unlockedCount >= 3 ? '#10b981' : '#b45309';
    }
  }

  // Progreso general de sellos
  let totalUnlocked = 0;
  for (let l = 1; l <= 5; l++) {
    const isComp = window.sessionState && window.sessionState.metrics && 
                   window.sessionState.metrics.game1_cpt && 
                   window.sessionState.metrics.game1_cpt.levels && 
                   window.sessionState.metrics.game1_cpt.levels[l];
    const p = savedLevelPolaroids[l] || (whaleGame && whaleGame.polaroids && whaleGame.polaroids.find(x => x.level === l));
    totalUnlocked += isComp ? 4 : (p ? 2 : (l === 1 ? 1 : 0));
  }

  const totalLabel = document.getElementById('journalTotalStampsLabel');
  if (totalLabel) {
    totalLabel.innerText = `⭐ ${totalUnlocked} de 20 Sellos de Oro Obtenidos`;
  }

  // Botón de acción
  const actBtn = document.getElementById('btnJournalActionPlay');
  if (actBtn) {
    actBtn.innerText = `¡Jugar Nivel ${levelNum}! ➔`;
  }
}

function formatMinutesSeconds(sec) {
  const s = parseInt(sec, 10) || 0;
  const m = Math.floor(s / 60);
  const rem = String(s % 60).padStart(2, '0');
  return `${m}:${rem} (${s}s)`;
}

let calibSelectedLevel = 1;

function initCalibrationControls() {
  const btnOpen = document.getElementById('btnOpenCalibration');
  const btnClose = document.getElementById('btnCloseCalibration');
  const modal = document.getElementById('modalCalibrationPanel');

  if (btnOpen) {
    btnOpen.addEventListener('click', () => {
      openCalibrationModal();
    });
  }

  if (btnClose) {
    btnClose.addEventListener('click', () => {
      closeCalibrationModal();
    });
  }

  // Atajo de teclado: Tecla 'C' para alternar panel de calibración
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyC') {
      const gameScreen = document.getElementById('screen-game-whale');
      if (gameScreen && gameScreen.classList.contains('active')) {
        if (modal && modal.classList.contains('show')) {
          closeCalibrationModal();
        } else {
          openCalibrationModal();
        }
      }
    }
  });

  // Pestañas de niveles 1 a 5
  const tabs = document.querySelectorAll('.calib-lvl-tab');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const lvl = parseInt(tab.getAttribute('data-level'), 10);
      if (lvl && !isNaN(lvl)) {
        setCalibrationLevel(lvl);
      }
    });
  });

  // =========================================================================
  // DICCIONARIO DE CONSECUENCIAS CLÍNICAS Y LÚDICAS DE CALIBRACIÓN
  // =========================================================================
  const CALIB_PARAM_INFO = {
    whaleIntervalMin: {
      title: 'Frecuencia Mínima de Ballena (s)',
      desc: 'Tiempo mínimo de espera (ISI) entre la inmersión de una ballena y la alerta de la siguiente.',
      up: '▲ Al subir: Esperas más largas entre estímulos; da descansos al niño y un ritmo más pausado.',
      down: '▼ Al bajar: Las ballenas emergen casi sin pausa (hasta cada 0.5s); máxima demanda de alerta fásica continua.'
    },
    whaleIntervalMax: {
      title: 'Frecuencia Máxima de Ballena (s)',
      desc: 'Límite superior del tiempo aleatorio de espera entre apariciones de ballenas.',
      up: '▲ Al subir: Gran variabilidad e incertidumbre temporal, evaluando paciencia y atención sostenida.',
      down: '▼ Al bajar: Cadencia constante y predecible de apariciones.'
    },
    whaleDuration: {
      title: 'Tiempo de Exposición en Pantalla (s)',
      desc: 'Ventana temporal durante la cual la ballena permanece visible fuera del agua antes de sumergirse.',
      up: '▲ Al subir: La ballena se queda hasta 6.0s en superficie; da tiempo suficiente para apuntar con calma.',
      down: '▼ Al bajar: Asomos relámpago (hasta 0.6s); exige reflejos rápidos y tiempo de reacción visual-motor inmediato.'
    },
    whaleScale: {
      title: 'Tamaño Visual de Ballena',
      desc: 'Multiplicador de escala del cuerpo y área táctil del cetáceo en pantalla.',
      up: '▲ Al subir: Ballena enorme (hasta 2.5x); blanco visual muy prominente y fácil de acertar.',
      down: '▼ Al bajar: Ballena diminuta (hasta 0.25x); objetivo pequeño que exige alta agudeza visual y motricidad fina.'
    },
    whaleZMin: {
      title: 'Distancia Mínima Z (Horizonte Lejano)',
      desc: 'Plano de profundidad más alejado en el que puede emerger la ballena.',
      up: '▲ Al subir: No aparece en el horizonte lejano; se acerca a la nave.',
      down: '▼ Al bajar: Aparece en la línea del horizonte entre bruma marina y olas tenues.'
    },
    whaleZMax: {
      title: 'Distancia Máxima Z (Proa Cercana)',
      desc: 'Plano de profundidad más próximo a la cubierta del barco.',
      up: '▲ Al subir: Emerge muy cerca de la proa con salpicaduras masivas en lente y gran tamaño.',
      down: '▼ Al bajar: Se mantiene a distancia media sin acercarse demasiado a la nave.'
    },
    targetGoal: {
      title: 'Fotos Meta para Completar Nivel',
      desc: 'Cantidad de fotografías válidas requeridas para superar el nivel y obtener el sello de oro.',
      up: '▲ Al subir: Misión prolongada (hasta 30 fotos); mide resistencia a la fatiga atencional.',
      down: '▼ Al bajar: Misión rápida y corta (3 a 5 fotos); ideal para sesiones breves o niños con baja tolerancia a la espera.'
    },
    speciesSelector: {
      title: 'Especies Activas en el Nivel',
      desc: 'Selecciona libremente qué tipos de fauna distraen en este nivel.',
      up: '▲ Con más especies: Mayor variedad de estímulos sensoriales (aves aéreas, reptiles, peces y cetáceos).',
      down: '▼ Con menos especies: Entorno más uniforme y predecible con un solo tipo de distractor.'
    },
    distractorInterval: {
      title: 'Intervalo entre Distractores (s)',
      desc: 'Cadencia de tiempo con la que cruzan animales protegidos que NO deben ser fotografiados.',
      up: '▲ Al subir: Pocos distractores cruzando la pantalla; aguas despejadas.',
      down: '▼ Al bajar: Lluvia continua de distractores (hasta cada 0.3s); máxima sobrecarga de control inhibitorio (No-Go).'
    },
    maxDistractors: {
      title: 'Máximo de Distractores Simultáneos',
      desc: 'Límite de animales no objetivo presentes al mismo tiempo en el campo visual.',
      up: '▲ Al subir: Hasta 20 animales concurrentes; genera caos visual para evaluar atención selectiva.',
      down: '▼ Al bajar (0): Ningún animal distractor; el niño solo debe reaccionar a la ballena.'
    },
    actorSpeed: {
      title: 'Velocidad de Nado y Vuelo',
      desc: 'Multiplicador de velocidad de desplazamiento de toda la fauna marina y aérea de Galápagos.',
      up: '▲ Al subir: Animales cruzan como ráfagas (hasta 3.5x); el movimiento rápido induce pulsaciones impulsivas por error.',
      down: '▼ Al bajar: Movimientos lentos y pausados (hasta 0.4x); fácil discriminación y seguimiento ocular.'
    },
    penaltyPoints: {
      title: 'Penalización por Error No-Go',
      desc: 'Puntos que se restan del marcador al disparar por error a un animal protegido.',
      up: '▲ Al subir: Castigo severo (hasta -10 pts); fuerza al niño a frenar la impulsividad motora antes de tocar.',
      down: '▼ Al bajar (0 pts): Sin penalización; exploración libre sin frustración para niños con ansiedad ante el error.'
    },
    scaleTurtle: {
      title: 'Tamaño de Tortuga Carey',
      desc: 'Escala visual de la tortuga nadando en la superficie.',
      up: '▲ Al subir: Tortuga grande; fácil de identificar su caparazón miel.',
      down: '▼ Al bajar: Tortuga pequeña; su silueta lejana puede confundirse con el lomo de la ballena.'
    },
    scaleIguana: {
      title: 'Tamaño de Iguana Marina',
      desc: 'Escala visual de la iguana negra ondulando en el agua o en las rocas.',
      up: '▲ Al subir: Silueta oscura y cresta dorsal claramente visibles.',
      down: '▼ Al bajar: Pequeña ondulación que puede inducir clics erróneos al confundirla con olas oscuras.'
    },
    scaleBooby: {
      title: 'Tamaño de Piquero Patas Azules',
      desc: 'Escala visual de las aves marinas volando en formación.',
      up: '▲ Al subir: Aves muy grandes en el cielo.',
      down: '▼ Al bajar: Aves pequeñas que cruzan a lo lejos.'
    },
    scaleCrab: {
      title: 'Tamaño de Cangrejo Sally Lightfoot',
      desc: 'Escala del cangrejo rojo caminando en las rocas basálticas.',
      up: '▲ Al subir: Mancha roja prominente en el arrecife inferior.',
      down: '▼ Al bajar: Punto rojizo pequeño en las rocas.'
    },
    birdFlockSize: {
      title: 'Aves por Bandada',
      desc: 'Cantidad de piqueros que sobrevuelan sincronizados en formación V.',
      up: '▲ Al subir: Bandadas densas de hasta 8 aves; genera estímulos dinámicos continuos en el cielo.',
      down: '▼ Al bajar: Vuelos individuales o en parejas.'
    },
    birdAltMin: {
      title: 'Altitud Mínima de Vuelo (% cielo)',
      desc: 'Punto más bajo donde pueden volar las aves sobre el horizonte.',
      up: '▲ Al subir: Vuelan más alto cerca de las nubes.',
      down: '▼ Al bajar: Vuelan a ras de agua, cruzándose directamente en la línea de visión de las ballenas.'
    },
    birdAltMax: {
      title: 'Altitud Máxima de Vuelo (% cielo)',
      desc: 'Límite superior del cielo por donde cruzan las aves.',
      up: '▲ Al subir: Ocupan todo el campo visual superior hasta el cenit.',
      down: '▼ Al bajar: Vuelo concentrado cerca de la línea del horizonte.'
    },
    birdZRange: {
      title: 'Profundidad Z de las Aves',
      desc: 'Distancia relativa del vuelo respecto a la embarcación.',
      up: '▲ Al subir: Vuelo muy cercano a la proa con alas nítidas y veloces.',
      down: '▼ Al bajar: Vuelo lejano cerca de las montañas del archipiélago.'
    },
    waveSpeed: {
      title: 'Velocidad y Marejada Marina',
      desc: 'Velocidad de movimiento de las 8 capas de oleaje oceánico.',
      up: '▲ Al subir: Marejada intensa (hasta 3.5x); el oleaje agitado distrae y enmascara a las ballenas sumergidas.',
      down: '▼ Al bajar: Mar en calma como un espejo; facilita la detección inmediata de las siluetas.'
    },
    countdownEnabled: {
      title: 'Habilitar Cuenta Regresiva',
      desc: 'Controla si el nivel impone una cuenta regresiva con límite de tiempo o si se ejecuta en modo libre continuo.',
      up: '▲ Habilitada: Introduce presión temporal y exige control de impulsividad con límite de tiempo para alcanzar la meta de fotos.',
      down: '▼ Deshabilitada (Modo Libre): Elimina la ansiedad por tiempo. El estudiante puede jugar a su propio ritmo sin el estrés del cronómetro.'
    },
    countdownTime: {
      title: 'Duración de la Cuenta Regresiva (s)',
      desc: 'Tiempo total asignado al cronómetro para completar las fotos requeridas del nivel.',
      up: '▲ Al subir: Da más tiempo (hasta 10 minutos); calma la ansiedad y se adapta a niños con ritmo de procesamiento pausado.',
      down: '▼ Al bajar: Cronómetro corto (hasta 15s); exige agilidad psicomotora extrema y máxima concentración sostenida.'
    }
  };

  // Popover explicativo interactivo
  const popover = document.getElementById('calibInfoPopover');
  const popoverTitle = document.getElementById('popoverTitle');
  const popoverDesc = document.getElementById('popoverDesc');
  const popoverUp = document.getElementById('popoverImpactUp');
  const popoverDown = document.getElementById('popoverImpactDown');
  const btnClosePop = document.getElementById('btnClosePopover');

  if (btnClosePop && popover) {
    btnClosePop.addEventListener('click', () => {
      popover.style.display = 'none';
      document.querySelectorAll('.calib-info-btn.active').forEach(b => b.classList.remove('active'));
    });
  }

  const showParamInfo = (paramKey, btnEl) => {
    if (!popover) return;
    const info = CALIB_PARAM_INFO[paramKey];
    if (!info) return;

    document.querySelectorAll('.calib-info-btn.active').forEach(b => b.classList.remove('active'));
    btnEl.classList.add('active');

    popoverTitle.innerHTML = `ℹ️ ${info.title}`;
    popoverDesc.innerText = info.desc;
    popoverUp.innerText = info.up;
    popoverDown.innerText = info.down;

    // Posicionamiento inteligente relativo al botón
    const btnRect = btnEl.getBoundingClientRect();
    const popW = 330;
    let left = btnRect.right + 10;
    if (left + popW > window.innerWidth - 20) {
      left = Math.max(10, btnRect.left - popW - 10);
    }
    let top = Math.min(window.innerHeight - 220, Math.max(20, btnRect.top - 20));

    popover.style.left = `${left}px`;
    popover.style.top = `${top}px`;
    popover.style.display = 'block';
  };

  document.querySelectorAll('.calib-info-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const param = btn.getAttribute('data-param');
      if (popover && popover.style.display === 'block' && btn.classList.contains('active')) {
        popover.style.display = 'none';
        btn.classList.remove('active');
      } else {
        showParamInfo(param, btn);
      }
    });
  });

  // Cerrar popover al hacer clic fuera
  document.addEventListener('click', (e) => {
    if (popover && popover.style.display === 'block') {
      if (!popover.contains(e.target) && !e.target.classList.contains('calib-info-btn')) {
        popover.style.display = 'none';
        document.querySelectorAll('.calib-info-btn.active').forEach(b => b.classList.remove('active'));
      }
    }
  });

  // Selector interactivo de chips de especies
  document.querySelectorAll('#calibSpeciesChipsContainer .calib-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      chip.classList.toggle('active');
      if (window.audioEngine) window.audioEngine.playButtonTap();
    });
  });

  // Escuchadores de cambio en tiempo real para todos los sliders
  const sliderMappings = [
    { id: 'input_whaleIntervalMin', labelId: 'val_whaleIntervalMin', format: v => `${parseFloat(v).toFixed(1)}s` },
    { id: 'input_whaleIntervalMax', labelId: 'val_whaleIntervalMax', format: v => `${parseFloat(v).toFixed(1)}s` },
    { id: 'input_whaleDuration', labelId: 'val_whaleDuration', format: v => `${parseFloat(v).toFixed(1)}s` },
    { id: 'input_whaleScale', labelId: 'val_whaleScale', format: v => `${parseFloat(v).toFixed(2)}x` },
    { id: 'input_whaleZMin', labelId: 'val_whaleZMin', format: v => parseFloat(v).toFixed(2) },
    { id: 'input_whaleZMax', labelId: 'val_whaleZMax', format: v => parseFloat(v).toFixed(2) },
    { id: 'input_targetGoal', labelId: 'val_targetGoal', format: v => `${parseInt(v, 10)} Fotos` },
    { id: 'input_distractorInterval', labelId: 'val_distractorInterval', format: v => `${parseFloat(v).toFixed(1)}s` },
    { id: 'input_maxDistractors', labelId: 'val_maxDistractors', format: v => `${parseInt(v, 10)}` },
    { id: 'input_actorSpeed', labelId: 'val_actorSpeed', format: v => `${parseFloat(v).toFixed(1)}x` },
    { id: 'input_penaltyPoints', labelId: 'val_penaltyPoints', format: v => parseInt(v, 10) === 0 ? '0 Pts' : `-${parseInt(v, 10)} Pts` },
    { id: 'input_scaleTurtle', labelId: 'val_scaleTurtle', format: v => `${parseFloat(v).toFixed(2)}x` },
    { id: 'input_scaleIguana', labelId: 'val_scaleIguana', format: v => `${parseFloat(v).toFixed(2)}x` },
    { id: 'input_scaleBooby', labelId: 'val_scaleBooby', format: v => `${parseFloat(v).toFixed(2)}x` },
    { id: 'input_scaleCrab', labelId: 'val_scaleCrab', format: v => `${parseFloat(v).toFixed(2)}x` },
    { id: 'input_birdFlockSize', labelId: 'val_birdFlockSize', format: v => `${parseInt(v, 10)} Aves` },
    { id: 'input_birdAltMin', labelId: 'val_birdAltMin', format: v => `${parseInt(v, 10)}%` },
    { id: 'input_birdAltMax', labelId: 'val_birdAltMax', format: v => `${parseInt(v, 10)}%` },
    { id: 'input_birdZRange', labelId: 'val_birdZRange', format: v => `Z: ${parseFloat(v).toFixed(2)}` },
    { id: 'input_waveSpeed', labelId: 'val_waveSpeed', format: v => `${parseFloat(v).toFixed(1)}x` },
    { id: 'input_countdownTime', labelId: 'val_countdownTime', format: v => formatMinutesSeconds(v) }
  ];

  sliderMappings.forEach(mapping => {
    const el = document.getElementById(mapping.id);
    const lbl = document.getElementById(mapping.labelId);
    if (el && lbl) {
      el.addEventListener('input', () => {
        lbl.innerText = mapping.format(el.value);
      });
    }
  });

  // Switch interactivo para habilitar/deshabilitar cuenta regresiva
  const inputCountdownEnabled = document.getElementById('input_countdownEnabled');
  const labelCountdownStatus = document.getElementById('label_countdownStatus');
  const wrapCountdownTime = document.getElementById('wrap_countdownTime');
  const noticeCountdownDisabled = document.getElementById('countdownDisabledNotice');

  function updateCountdownUIState(enabled) {
    if (labelCountdownStatus) {
      labelCountdownStatus.innerText = enabled ? '⏱️ Activa (Con límite de tiempo)' : '♾️ Desactivada (Modo libre sin límite)';
      labelCountdownStatus.style.color = enabled ? '#16a34a' : '#64748b';
    }
    if (wrapCountdownTime) {
      wrapCountdownTime.style.opacity = enabled ? '1' : '0.45';
      wrapCountdownTime.style.pointerEvents = enabled ? 'auto' : 'none';
    }
    if (noticeCountdownDisabled) {
      noticeCountdownDisabled.style.display = enabled ? 'none' : 'block';
    }
  }

  if (inputCountdownEnabled) {
    inputCountdownEnabled.addEventListener('change', () => {
      updateCountdownUIState(inputCountdownEnabled.checked);
      if (window.audioEngine) window.audioEngine.playButtonTap();
    });
  }

  // Presets rápidos de tiempo de cronómetro
  document.querySelectorAll('#calibTimePresetsContainer .calib-time-preset').forEach(btn => {
    btn.addEventListener('click', () => {
      const sec = parseInt(btn.getAttribute('data-seconds'), 10);
      const input = document.getElementById('input_countdownTime');
      const lbl = document.getElementById('val_countdownTime');
      if (input) input.value = sec;
      if (lbl) lbl.innerText = formatMinutesSeconds(sec);
      if (window.audioEngine) window.audioEngine.playButtonTap();
    });
  });

  // Botón Aplicar en Vivo
  const btnApply = document.getElementById('btnApplyCalibration');
  if (btnApply) {
    btnApply.addEventListener('click', () => {
      const config = readCalibrationFormValues();
      if (whaleGame) {
        whaleGame.applyLiveTuning(calibSelectedLevel, config);
        if (calibSelectedLevel === whaleGame.currentLevel) {
          syncGameTimerWithConfig(config);
        }
        whaleGame.addPopup(`⚡ Calibración aplicada en vivo al Nivel ${calibSelectedLevel}`, whaleGame.width * 0.5, whaleGame.height * 0.3, '#4f46e5');
      }
      if (window.audioEngine) window.audioEngine.playPositiveReward();
    });
  }

  // Botón Guardar para este Nivel
  const btnSave = document.getElementById('btnSaveCalibration');
  if (btnSave) {
    btnSave.addEventListener('click', () => {
      const config = readCalibrationFormValues();
      if (whaleGame) {
        whaleGame.saveTuning(calibSelectedLevel, config);
        if (calibSelectedLevel === whaleGame.currentLevel) {
          syncGameTimerWithConfig(config);
        }
        whaleGame.addPopup(`💾 Configuración guardada para Nivel ${calibSelectedLevel}`, whaleGame.width * 0.5, whaleGame.height * 0.3, '#059669');
      }
      if (window.audioEngine) window.audioEngine.playVictoryFanfare();
    });
  }

  // Botón Restablecer Predeterminados
  const btnReset = document.getElementById('btnResetCalibration');
  if (btnReset) {
    btnReset.addEventListener('click', () => {
      if (whaleGame) {
        const defaultCfg = whaleGame.resetTuning(calibSelectedLevel);
        populateCalibrationForm(defaultCfg);
        if (calibSelectedLevel === whaleGame.currentLevel) {
          syncGameTimerWithConfig(defaultCfg);
        }
        whaleGame.addPopup(`🔄 Valores de fábrica restaurados para Nivel ${calibSelectedLevel}`, whaleGame.width * 0.5, whaleGame.height * 0.3, '#d97706');
      }
      if (window.audioEngine) window.audioEngine.playButtonTap();
    });
  }
}

function openCalibrationModal() {
  if (whaleGame) {
    whaleGame.pause();
    calibSelectedLevel = whaleGame.currentLevel || 1;
  }
  setCalibrationLevel(calibSelectedLevel);
  const modal = document.getElementById('modalCalibrationPanel');
  if (modal) modal.classList.add('show');
  if (window.audioEngine) window.audioEngine.playButtonTap();
}

function closeCalibrationModal() {
  const modal = document.getElementById('modalCalibrationPanel');
  if (modal) modal.classList.remove('show');
  const popover = document.getElementById('calibInfoPopover');
  if (popover) popover.style.display = 'none';
  if (whaleGame && whaleGame.isPaused) {
    whaleGame.resume();
  }
  if (window.audioEngine) window.audioEngine.playButtonTap();
}

function setCalibrationLevel(levelNum) {
  calibSelectedLevel = Math.max(1, Math.min(5, levelNum));
  document.querySelectorAll('.calib-lvl-tab').forEach(tab => {
    const tLvl = parseInt(tab.getAttribute('data-level'), 10);
    tab.classList.toggle('active', tLvl === calibSelectedLevel);
  });

  const levelNames = {
    1: '🌊 Nivel 1: Aguas Mansas',
    2: '💨 Nivel 2: Brisa de Galápagos',
    3: '🐢 Nivel 3: Arrecife de Lava y Coral',
    4: '🦎 Nivel 4: Santuario Marino',
    5: '⚡ Nivel 5: Tormenta de Fauna Galápagos'
  };

  const badge = document.getElementById('calibActiveLevelBadge');
  if (badge) badge.innerText = levelNames[calibSelectedLevel] || `Nivel ${calibSelectedLevel}`;

  if (whaleGame) {
    const cfg = whaleGame.getEffectiveLevelConfig(calibSelectedLevel);
    populateCalibrationForm(cfg);
  }
}

function populateCalibrationForm(cfg) {
  if (!cfg) return;

  const setVal = (inputId, valId, value, formatFn) => {
    const inp = document.getElementById(inputId);
    const lbl = document.getElementById(valId);
    if (inp) inp.value = value;
    if (lbl && formatFn) lbl.innerText = formatFn(value);
  };

  setVal('input_whaleIntervalMin', 'val_whaleIntervalMin', cfg.whaleIntervalMin || 4.5, v => `${parseFloat(v).toFixed(1)}s`);
  setVal('input_whaleIntervalMax', 'val_whaleIntervalMax', cfg.whaleIntervalMax || 6.5, v => `${parseFloat(v).toFixed(1)}s`);
  setVal('input_whaleDuration', 'val_whaleDuration', cfg.whaleDuration || 3.2, v => `${parseFloat(v).toFixed(1)}s`);
  setVal('input_whaleScale', 'val_whaleScale', cfg.whaleScale || 1.0, v => `${parseFloat(v).toFixed(2)}x`);
  setVal('input_whaleZMin', 'val_whaleZMin', cfg.whaleZMin || 0.45, v => parseFloat(v).toFixed(2));
  setVal('input_whaleZMax', 'val_whaleZMax', cfg.whaleZMax || 1.15, v => parseFloat(v).toFixed(2));
  setVal('input_targetGoal', 'val_targetGoal', cfg.targetGoal || 5, v => `${parseInt(v, 10)} Fotos`);

  const avgDistInt = ((cfg.distractorIntervalMin || 2.0) + (cfg.distractorIntervalMax || 3.5)) / 2;
  setVal('input_distractorInterval', 'val_distractorInterval', avgDistInt.toFixed(1), v => `${parseFloat(v).toFixed(1)}s`);
  setVal('input_maxDistractors', 'val_maxDistractors', cfg.maxDistractors !== undefined ? cfg.maxDistractors : 6, v => `${parseInt(v, 10)}`);
  setVal('input_actorSpeed', 'val_actorSpeed', cfg.actorSpeed || 1.0, v => `${parseFloat(v).toFixed(1)}x`);
  setVal('input_penaltyPoints', 'val_penaltyPoints', cfg.penaltyPoints !== undefined ? cfg.penaltyPoints : 2, v => parseInt(v, 10) === 0 ? '0 Pts' : `-${parseInt(v, 10)} Pts`);

  setVal('input_scaleTurtle', 'val_scaleTurtle', cfg.scaleTurtle || 1.0, v => `${parseFloat(v).toFixed(2)}x`);
  setVal('input_scaleIguana', 'val_scaleIguana', cfg.scaleIguana || 1.0, v => `${parseFloat(v).toFixed(2)}x`);
  setVal('input_scaleBooby', 'val_scaleBooby', cfg.scaleBooby || 1.0, v => `${parseFloat(v).toFixed(2)}x`);
  setVal('input_scaleCrab', 'val_scaleCrab', cfg.scaleCrab || 1.0, v => `${parseFloat(v).toFixed(2)}x`);

  setVal('input_birdFlockSize', 'val_birdFlockSize', cfg.birdFlockSize || 3, v => `${parseInt(v, 10)} Aves`);
  setVal('input_birdAltMin', 'val_birdAltMin', Math.round((cfg.birdAltMin || 0.08) * 100), v => `${parseInt(v, 10)}%`);
  setVal('input_birdAltMax', 'val_birdAltMax', Math.round((cfg.birdAltMax || 0.35) * 100), v => `${parseInt(v, 10)}%`);
  setVal('input_birdZRange', 'val_birdZRange', cfg.birdZMin || 0.50, v => `Z: ${parseFloat(v).toFixed(2)}`);
  setVal('input_waveSpeed', 'val_waveSpeed', cfg.waveSpeed || 1.2, v => `${parseFloat(v).toFixed(1)}x`);

  // Cuenta regresiva
  const inputCountdownEnabled = document.getElementById('input_countdownEnabled');
  const labelCountdownStatus = document.getElementById('label_countdownStatus');
  const wrapCountdownTime = document.getElementById('wrap_countdownTime');
  const noticeCountdownDisabled = document.getElementById('countdownDisabledNotice');

  const isCountdownOn = cfg.countdownEnabled !== false;
  if (inputCountdownEnabled) {
    inputCountdownEnabled.checked = isCountdownOn;
  }
  if (labelCountdownStatus) {
    labelCountdownStatus.innerText = isCountdownOn ? '⏱️ Activa (Con límite de tiempo)' : '♾️ Desactivada (Modo libre sin límite)';
    labelCountdownStatus.style.color = isCountdownOn ? '#16a34a' : '#64748b';
  }
  if (wrapCountdownTime) {
    wrapCountdownTime.style.opacity = isCountdownOn ? '1' : '0.45';
    wrapCountdownTime.style.pointerEvents = isCountdownOn ? 'auto' : 'none';
  }
  if (noticeCountdownDisabled) {
    noticeCountdownDisabled.style.display = isCountdownOn ? 'none' : 'block';
  }
  setVal('input_countdownTime', 'val_countdownTime', cfg.countdownTime !== undefined ? cfg.countdownTime : 120, v => formatMinutesSeconds(v));

  // Especies activas en chips
  const activeTypes = cfg.distractorTypes || [];
  document.querySelectorAll('#calibSpeciesChipsContainer .calib-chip').forEach(chip => {
    const sp = chip.getAttribute('data-species');
    const isActive = activeTypes.includes(sp);
    chip.classList.toggle('active', isActive);
  });
}

function readCalibrationFormValues() {
  const getF = id => {
    const el = document.getElementById(id);
    return el ? parseFloat(el.value) : 1.0;
  };
  const getI = id => {
    const el = document.getElementById(id);
    return el ? parseInt(el.value, 10) : 1;
  };

  const distInt = getF('input_distractorInterval');

  // Leer especies seleccionadas
  const selectedSpecies = Array.from(document.querySelectorAll('#calibSpeciesChipsContainer .calib-chip.active'))
    .map(c => c.getAttribute('data-species'));

  const inputCountdownEnabled = document.getElementById('input_countdownEnabled');
  const isCountdownOn = inputCountdownEnabled ? inputCountdownEnabled.checked : true;
  const countdownSec = getI('input_countdownTime') || 120;

  return {
    whaleIntervalMin: getF('input_whaleIntervalMin'),
    whaleIntervalMax: getF('input_whaleIntervalMax'),
    whaleDuration: getF('input_whaleDuration'),
    whaleScale: getF('input_whaleScale'),
    whaleZMin: getF('input_whaleZMin'),
    whaleZMax: getF('input_whaleZMax'),
    targetGoal: getI('input_targetGoal'),
    countdownEnabled: isCountdownOn,
    countdownTime: countdownSec,
    distractorIntervalMin: Math.max(0.2, distInt * 0.75),
    distractorIntervalMax: Math.max(0.4, distInt * 1.25),
    maxDistractors: getI('input_maxDistractors'),
    distractorTypes: selectedSpecies,
    actorSpeed: getF('input_actorSpeed'),
    penaltyPoints: getI('input_penaltyPoints'),
    scaleTurtle: getF('input_scaleTurtle'),
    scaleIguana: getF('input_scaleIguana'),
    scaleBooby: getF('input_scaleBooby'),
    scaleCrab: getF('input_scaleCrab'),
    scaleDolphin: 1.0,
    birdFlockSize: getI('input_birdFlockSize'),
    birdAltMin: getI('input_birdAltMin') / 100,
    birdAltMax: getI('input_birdAltMax') / 100,
    birdZMin: getF('input_birdZRange'),
    birdZMax: Math.min(1.35, getF('input_birdZRange') + 0.45),
    waveSpeed: getF('input_waveSpeed')
  };
}
