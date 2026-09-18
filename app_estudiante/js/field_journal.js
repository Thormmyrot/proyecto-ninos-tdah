/**
 * Neuroaventura: Field Journal & Exploration Stamps
 * Modulo ES nativo para el Diario de Campo del Guardian, visualizacion de Polaroids
 * y registro pedagogico de sellos dorados sin metricas clinicas estresantes.
 */

export const FIELD_JOURNAL_DATA = {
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
let wasGamePausedByJournal = false;
let extShowScreen = null;
let extGetWhaleGame = null;
let extGetSavedPolaroids = null;

export function getActiveJournalLevel() {
  return activeJournalLevel;
}

/**
 * Inicializa los controladores e interactividad del Diario de Campo.
 * @param {Object} options
 * @param {Function} options.showScreen Funcion de cambio de pantalla
 * @param {Function} options.getWhaleGame Acceso a la instancia de WhaleCanvasEngine
 * @param {Function} options.getSavedLevelPolaroids Acceso al mapa de polaroids guardadas
 */
export function initFieldJournal(options = {}) {
  extShowScreen = options.showScreen || window.showScreen;
  extGetWhaleGame = options.getWhaleGame || (() => window.whaleGame);
  extGetSavedPolaroids = options.getSavedLevelPolaroids || (() => ({}));

  const btnMap = document.getElementById('btnOpenJournalMap');
  if (btnMap) {
    btnMap.addEventListener('click', () => openFieldJournal(1));
  }

  const btnHUD = document.getElementById('btnOpenJournalHUD');
  if (btnHUD) {
    btnHUD.addEventListener('click', () => {
      const game = extGetWhaleGame ? extGetWhaleGame() : null;
      const lvl = game ? game.currentLevel : 1;
      openFieldJournal(lvl);
    });
  }

  const btnClose = document.getElementById('btnCloseFieldJournal');
  if (btnClose) btnClose.addEventListener('click', closeFieldJournal);

  const btnCloseBottom = document.getElementById('btnJournalCloseBottom');
  if (btnCloseBottom) btnCloseBottom.addEventListener('click', closeFieldJournal);

  const btnActionPlay = document.getElementById('btnJournalActionPlay');
  if (btnActionPlay) {
    btnActionPlay.addEventListener('click', () => {
      wasGamePausedByJournal = false;
      closeFieldJournal();
      if (extShowScreen) extShowScreen('screen-game-whale');
      const game = extGetWhaleGame ? extGetWhaleGame() : null;
      if (game) {
        game.setLevel(activeJournalLevel);
        game.resume();
      }
    });
  }

  // Pestanas de seleccion de niveles dentro del diario
  const tabBtns = document.querySelectorAll('#journalLevelTabs .journal-tab');
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const lvl = parseInt(btn.getAttribute('data-level'), 10);
      renderFieldJournalTab(lvl);
      if (window.audioEngine) window.audioEngine.playButtonTap();
    });
  });
}

/**
 * Despliega el modal del diario de campo en el nivel especificado.
 */
export function openFieldJournal(levelNum = 1) {
  const modal = document.getElementById('modalFieldJournal');
  if (!modal) return;

  // Si el diario se abre durante gameplay activo, pausar el motor de forma reversible
  const gameScreen = document.getElementById('screen-game-whale');
  const isGameActive = gameScreen && gameScreen.classList.contains('active');
  const game = extGetWhaleGame ? extGetWhaleGame() : null;
  if (isGameActive && game && game.isRunning && !game.isPaused) {
    game.pause();
    wasGamePausedByJournal = true;
  } else {
    wasGamePausedByJournal = false;
  }

  const kidNameEl = document.getElementById('journalKidName');
  if (kidNameEl && window.sessionState && window.sessionState.currentStudent) {
    kidNameEl.innerText = window.sessionState.currentStudent.name;
  }

  renderFieldJournalTab(levelNum);
  modal.classList.add('show');
  if (window.audioEngine) window.audioEngine.playVictoryFanfare();
}

/**
 * Oculta el modal del diario de campo.
 */
export function closeFieldJournal() {
  const modal = document.getElementById('modalFieldJournal');
  if (modal) modal.classList.remove('show');

  // Si el juego fue pausado por abrir el diario y seguimos en la pantalla del juego, reanudarlo
  if (wasGamePausedByJournal) {
    const gameScreen = document.getElementById('screen-game-whale');
    const isGameActive = gameScreen && gameScreen.classList.contains('active');
    const game = extGetWhaleGame ? extGetWhaleGame() : null;
    if (isGameActive && game && game.isRunning && game.isPaused) {
      game.resume();
    }
    wasGamePausedByJournal = false;
  }

  if (window.audioEngine) window.audioEngine.playButtonTap();
}

/**
 * Renderiza la pestana de nivel del diario, mostrando polaroid y sellos desbloqueados.
 */
export function renderFieldJournalTab(levelNum) {
  activeJournalLevel = levelNum;
  const data = FIELD_JOURNAL_DATA[levelNum] || FIELD_JOURNAL_DATA[1];

  // Actualizar pestanas activas
  document.querySelectorAll('#journalLevelTabs .journal-tab').forEach(btn => {
    const bLvl = parseInt(btn.getAttribute('data-level'), 10);
    btn.classList.toggle('active', bLvl === levelNum);
  });

  // Titulo e informacion descriptiva
  const titleEl = document.getElementById('journalLevelTitle');
  if (titleEl) titleEl.innerText = data.title;

  const subEl = document.getElementById('journalLevelSubtitle');
  if (subEl) subEl.innerText = data.subtitle;

  const spEl = document.getElementById('journalSpeciesBadge');
  if (spEl) spEl.innerText = data.species;

  const noteEl = document.getElementById('journalPelicanText');
  if (noteEl) noteEl.innerText = data.pelicanNote;

  // Polaroid destacada
  const savedMap = extGetSavedPolaroids ? extGetSavedPolaroids() : {};
  let photo = savedMap[levelNum];
  const game = extGetWhaleGame ? extGetWhaleGame() : null;
  if (!photo && game && game.polaroids) {
    photo = game.polaroids.find(p => p.level === levelNum);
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

    // Si tiene foto o completo, desbloquea sellos progresivamente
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

  // Progreso general de sellos (1 a 5)
  let totalUnlocked = 0;
  for (let l = 1; l <= 5; l++) {
    const isComp = window.sessionState && window.sessionState.metrics &&
                   window.sessionState.metrics.game1_cpt &&
                   window.sessionState.metrics.game1_cpt.levels &&
                   window.sessionState.metrics.game1_cpt.levels[l];
    const p = (savedMap && savedMap[l]) || (game && game.polaroids && game.polaroids.find(x => x.level === l));
    totalUnlocked += isComp ? 4 : (p ? 2 : (l === 1 ? 1 : 0));
  }

  const totalLabel = document.getElementById('journalTotalStampsLabel');
  if (totalLabel) {
    totalLabel.innerText = `⭐ ${totalUnlocked} de 20 Sellos de Oro Obtenidos`;
  }

  // Boton de accion para navegar al nivel activo
  const actBtn = document.getElementById('btnJournalActionPlay');
  if (actBtn) {
    actBtn.innerText = `¡Jugar Nivel ${levelNum}! ➔`;
  }
}
