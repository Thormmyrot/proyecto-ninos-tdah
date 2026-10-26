/**
 * Neuroaventura: Session State & Circuit Progression Manager
 * Controla la identidad anónima del explorador, el circuito cerrado (1 -> 2 -> 3 -> 4)
 * y la persistencia local sin PII (Identificadores anónimos sin nombres reales).
 */

(function(root, factory) {
  const mod = factory();
  if (typeof exports === 'object' && typeof module !== 'undefined') {
    module.exports = mod;
  }
  if (root) {
    root.SessionState = mod;
    if (!root.sessionState) {
      root.sessionState = new mod();
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this), function() {

  class SessionState {
    constructor() {
      // Perfiles estrictamente anónimos y sin PII
      this.students = [
        { id: 'NINO_01', name: 'Explorador Ballena', avatar: '🐋', title: 'Guardián del Mar', color: '#0284c7' },
        { id: 'NINO_02', name: 'Guardiana Tucán', avatar: '🦜', title: 'Vigía del Viento', color: '#10b981' },
        { id: 'NINO_03', name: 'Vigía Tortuga', avatar: '🐢', title: 'Guardián de Arrecife', color: '#f59e0b' },
        { id: 'NINO_04', name: 'Capitana Delfín', avatar: '🐬', title: 'Líder de Olas', color: '#8b5cf6' },
        { id: 'NINO_05', name: 'Rastreador Jaguar', avatar: '🐆', title: 'Explorador Costero', color: '#ec4899' },
        { id: 'NINO_06', name: 'Amigo Perezoso', avatar: '🦥', title: 'Vigía de Copas', color: '#14b8a6' }
      ];

      this.currentStudent = this.students[0];
      try {
        if (typeof localStorage !== 'undefined') {
          const selectedId = localStorage.getItem('neuroaventura_selected_profile');
          const selectedProfile = this.students.find((student) => student.id === selectedId);
          if (selectedProfile) this.currentStudent = selectedProfile;
        }
      } catch (e) {
        console.warn('[SessionState] No se pudo recuperar el perfil seleccionado:', e);
      }

      this.resetProgressState();
      this.loadPersistedState(this.currentStudent.id);
      this.ensureSessionId();
    }

    resetProgressState() {
      this.totalStars = 0;
      this.rank = 'Explorador Inicial';
      this.sessionId = null;

      // Circuito Cerrado Progresivo Obligatorio (1 ➔ 2 ➔ 3 ➔ 4)
      this.circuit = {
        order: [1, 2, 3, 4],
        unlocked: [1],
        completed: false
      };

      this.metrics = {
        game1_cpt: {
          completed: false,
          hits: 0,
          commissions: 0,
          omissions: 0,
          reactionTimes: [],
          meanTR: 0,
          score: 0,
          starsWon: 0,
          photos: [],
          levels: {}
        },
        game2_animals: {
          completed: false,
          roundsWon: 0,
          totalScore: 0,
          starsWon: 0,
          maxSpan: 0,
          levels: {}
        },
        game3_rescue: {
          completed: false,
          totalScore: 0,
          starsWon: 0,
          successfulStops: 0,
          commissions: 0,
          anticipations: 0,
          meanSSD: 0,
          levels: {}
        },
        game4_aquarium: {
          completed: false,
          totalScore: 0,
          starsWon: 0,
          welfare: 100,
          updatingErrors: 0,
          repetitions: 0,
          phases: {}
        }
      };

    }

    ensureSessionId() {
      if (!this.sessionId) {
        const ts = Date.now().toString(36);
        const rnd = Math.random().toString(36).substring(2, 7);
        this.sessionId = `SES_${this.currentStudent.id}_${ts}_${rnd}`;
      }
      return this.sessionId;
    }

    getStateKey(studentId) {
      return `neuroaventura_session_state_${studentId}`;
    }

    loadPersistedState(studentId) {
      try {
        if (typeof localStorage !== 'undefined') {
          const targetId = studentId || this.currentStudent.id;
          let saved = localStorage.getItem(this.getStateKey(targetId));

          // Migración conservadora: solo importar el formato anterior cuando
          // ya contiene un identificador anónimo compatible. Los datos antiguos
          // con nombres no se borran ni se mezclan automáticamente.
          if (!saved) {
            const legacy = localStorage.getItem('neuroaventura_session_state');
            if (legacy) {
              const legacyData = JSON.parse(legacy);
              if (legacyData.currentStudent && legacyData.currentStudent.id === targetId) {
                saved = legacy;
                localStorage.setItem(this.getStateKey(targetId), legacy);
              }
            }
          }

          if (saved) {
            const data = JSON.parse(saved);
            const canonicalProfile = this.students.find((student) => student.id === targetId);
            if (canonicalProfile) this.currentStudent = canonicalProfile;
            if (data.totalStars !== undefined) this.totalStars = data.totalStars;
            if (data.circuit) this.circuit = data.circuit;
            if (data.metrics) this.metrics = data.metrics;
            if (data.sessionId) this.sessionId = data.sessionId;
          }
        }
      } catch (e) {
        console.warn('[SessionState] Error cargando estado persistido:', e);
      }
    }

    savePersistedState() {
      try {
        const payload = {
          currentStudent: this.currentStudent,
          totalStars: this.totalStars,
          circuit: this.circuit,
          metrics: this.metrics,
          sessionId: this.sessionId,
          timestamp: new Date().toISOString()
        };
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(this.getStateKey(this.currentStudent.id), JSON.stringify(payload));
          localStorage.setItem('neuroaventura_selected_profile', this.currentStudent.id);
        }

        // Persistir asíncronamente en el repositorio IndexedDB si está disponible
        if (typeof window !== 'undefined' && window.StorageRepository && typeof window.StorageRepository.saveSession === 'function') {
          window.StorageRepository.saveSession({
            sessionId: this.sessionId,
            anonChildId: this.currentStudent.id,
            totalStars: this.totalStars,
            circuit: this.circuit,
            updatedAt: new Date().toISOString()
          });
        }
      } catch (e) {
        console.warn('[SessionState] Error guardando estado:', e);
      }
    }

    setStudent(studentId) {
      const found = this.students.find(s => s.id === studentId);
      if (found) {
        this.currentStudent = found;
        this.resetProgressState();
        this.loadPersistedState(found.id);
        this.sessionId = null; // Cada selección inicia una sesión nueva.
        this.ensureSessionId();
        this.savePersistedState();
      }
    }

    canAccessGame(gameNumber) {
      if (this.circuit.completed) return true;
      return this.circuit.unlocked.includes(Number(gameNumber));
    }

    recordGame1Completion(results) {
      this.metrics.game1_cpt = {
        completed: true,
        hits: results.hits || 0,
        commissions: results.commissions || 0,
        omissions: results.omissions || 0,
        reactionTimes: results.reactionTimes || [],
        meanTR: results.meanTR || 0,
        score: results.score || 0,
        starsWon: results.starsWon || 3,
        photos: results.photos || [],
        levels: this.metrics.game1_cpt.levels || {}
      };

      this.totalStars += results.starsWon || 3;

      if (!this.circuit.unlocked.includes(2)) {
        this.circuit.unlocked.push(2);
      }

      this.savePersistedState();
    }

    recordLevelProgress(gameNumber, levelNumber, score) {
      if (!this.metrics.game1_cpt.levels) {
        this.metrics.game1_cpt.levels = {};
      }
      this.metrics.game1_cpt.levels[levelNumber] = {
        completed: true,
        score: score,
        timestamp: new Date().toISOString()
      };
      if (levelNumber === 5) {
        this.metrics.game1_cpt.whaleAllLevelsCompleted = true;
      }
      this.savePersistedState();
    }

    hasCompletedWhaleLevel5() {
      return Boolean(
        this.metrics &&
        this.metrics.game1_cpt &&
        (this.metrics.game1_cpt.whaleAllLevelsCompleted ||
          (this.metrics.game1_cpt.levels && this.metrics.game1_cpt.levels[5]))
      );
    }

    recordGame2Completion(results = {}) {
      if (!this.metrics.game2_animals) {
        this.metrics.game2_animals = {
          completed: false,
          roundsWon: 0,
          totalScore: 0,
          starsWon: 0,
          maxSpan: 0,
          levels: {}
        };
      }
      this.metrics.game2_animals.completed = true;
      this.metrics.game2_animals.totalScore = (this.metrics.game2_animals.totalScore || 0) + (results.score || 0);
      this.metrics.game2_animals.starsWon = results.starsWon || 3;
      this.metrics.game2_animals.maxSpan = Math.max(this.metrics.game2_animals.maxSpan || 0, results.maxSpan || 2);
      this.metrics.game2_animals.animalsAllLevelsCompleted = true;
      this.metrics.game2_animals.levels = Object.assign({}, this.metrics.game2_animals.levels, results.levels || {});

      this.totalStars += results.starsWon || 3;

      // Desbloquear Estación 3: Ruta de Rescate
      if (!this.circuit.unlocked.includes(3)) {
        this.circuit.unlocked.push(3);
      }

      this.savePersistedState();
    }

    recordAnimalLevelProgress(levelNumber, score) {
      if (!this.metrics.game2_animals) {
        this.metrics.game2_animals = { levels: {} };
      }
      if (!this.metrics.game2_animals.levels) {
        this.metrics.game2_animals.levels = {};
      }
      this.metrics.game2_animals.levels[levelNumber] = {
        completed: true,
        score: score,
        timestamp: new Date().toISOString()
      };
      if (levelNumber === 3) {
        this.metrics.game2_animals.animalsAllLevelsCompleted = true;
        if (!this.circuit.unlocked.includes(3)) {
          this.circuit.unlocked.push(3);
        }
      }
      this.savePersistedState();
    }

    hasCompletedAnimalLevel3() {
      return Boolean(
        this.metrics &&
        this.metrics.game2_animals &&
        (this.metrics.game2_animals.animalsAllLevelsCompleted ||
          (this.metrics.game2_animals.levels && this.metrics.game2_animals.levels[3]))
      );
    }

    recordGame3Completion(results = {}) {
      if (!this.metrics.game3_rescue) {
        this.metrics.game3_rescue = {
          completed: false,
          totalScore: 0,
          starsWon: 0,
          successfulStops: 0,
          commissions: 0,
          anticipations: 0,
          meanSSD: 0,
          levels: {}
        };
      }
      this.metrics.game3_rescue.completed = true;
      this.metrics.game3_rescue.totalScore = (this.metrics.game3_rescue.totalScore || 0) + (results.score || 0);
      this.metrics.game3_rescue.starsWon = results.starsWon || 3;
      this.metrics.game3_rescue.successfulStops = (this.metrics.game3_rescue.successfulStops || 0) + (results.successfulStops || 0);
      this.metrics.game3_rescue.commissions = (this.metrics.game3_rescue.commissions || 0) + (results.commissions || 0);
      this.metrics.game3_rescue.anticipations = (this.metrics.game3_rescue.anticipations || 0) + (results.anticipations || 0);
      this.metrics.game3_rescue.meanSSD = results.meanSSD || this.metrics.game3_rescue.meanSSD || 0;
      this.metrics.game3_rescue.rescueAllLevelsCompleted = true;
      this.metrics.game3_rescue.levels = Object.assign({}, this.metrics.game3_rescue.levels, results.levels || {});

      this.totalStars += results.starsWon || 3;

      // Desbloquear Estación 4: Acuario Marino
      if (!this.circuit.unlocked.includes(4)) {
        this.circuit.unlocked.push(4);
      }

      this.savePersistedState();
    }

    recordRescueLevelProgress(levelNumber, score, details = {}) {
      if (!this.metrics.game3_rescue) {
        this.metrics.game3_rescue = { levels: {} };
      }
      if (!this.metrics.game3_rescue.levels) {
        this.metrics.game3_rescue.levels = {};
      }
      this.metrics.game3_rescue.levels[levelNumber] = {
        completed: true,
        score: score,
        timestamp: new Date().toISOString(),
        ...details
      };
      if (levelNumber === 3) {
        this.metrics.game3_rescue.rescueAllLevelsCompleted = true;
        if (!this.circuit.unlocked.includes(4)) {
          this.circuit.unlocked.push(4);
        }
      }
      this.savePersistedState();
    }

    hasCompletedRescueLevel3() {
      return Boolean(
        this.metrics &&
        this.metrics.game3_rescue &&
        (this.metrics.game3_rescue.rescueAllLevelsCompleted ||
          (this.metrics.game3_rescue.levels && this.metrics.game3_rescue.levels[3]))
      );
    }

    /**
     * Restablece exclusivamente el progreso de la Estación 3 (Ruta de Rescate)
     * al Nivel 1, limpiando sus niveles completados e indicadores sin alterar
     * las Estaciones 1, 2 y 4 ni usar resetCircuit(). Operación idempotente.
     */
    resetGame3Progress() {
      const prevGame3 = (this.metrics && this.metrics.game3_rescue) ? this.metrics.game3_rescue : null;
      const prevStars = prevGame3 && Number.isFinite(Number(prevGame3.starsWon))
        ? Math.max(0, Number(prevGame3.starsWon))
        : 0;

      this.totalStars = Math.max(0, (Number(this.totalStars) || 0) - prevStars);

      if (!this.metrics) {
        this.metrics = {};
      }

      this.metrics.game3_rescue = {
        completed: false,
        rescueAllLevelsCompleted: false,
        currentLevel: 1,
        totalScore: 0,
        starsWon: 0,
        successfulStops: 0,
        commissions: 0,
        anticipations: 0,
        meanSSD: 0,
        levels: {}
      };

      const game4 = this.metrics.game4_aquarium;
      const hasGame4Progress = Boolean(
        game4 &&
        (game4.completed ||
          game4.aquariumAllPhasesCompleted ||
          (Number(game4.totalScore) > 0) ||
          (game4.phases && Object.keys(game4.phases).length > 0))
      );

      if (this.circuit && Array.isArray(this.circuit.unlocked) && !hasGame4Progress) {
        this.circuit.unlocked = this.circuit.unlocked.filter((stationId) => stationId !== 4);
        this.circuit.completed = false;
      }

      this.savePersistedState();
      return { ...this.metrics.game3_rescue };
    }

    resetCircuit() {
      this.circuit = {
        order: [1, 2, 3, 4],
        unlocked: [1],
        completed: false
      };
      if (this.metrics.game1_cpt) this.metrics.game1_cpt.completed = false;
      if (this.metrics.game2_animals) this.metrics.game2_animals.completed = false;
      if (this.metrics.game3_rescue) this.metrics.game3_rescue.completed = false;
      if (this.metrics.game4_aquarium) this.metrics.game4_aquarium.completed = false;
      this.savePersistedState();
    }

    recordAquariumPhaseProgress(phaseNumber, score, details = {}) {
      if (!this.metrics.game4_aquarium) {
        this.metrics.game4_aquarium = { phases: {} };
      }
      if (!this.metrics.game4_aquarium.phases) {
        this.metrics.game4_aquarium.phases = {};
      }
      this.metrics.game4_aquarium.phases[phaseNumber] = {
        completed: true,
        score: score,
        timestamp: new Date().toISOString(),
        ...details
      };
      if (phaseNumber === 4) {
        this.metrics.game4_aquarium.aquariumAllPhasesCompleted = true;
        this.circuit.completed = true;
      }
      this.savePersistedState();
    }

    recordGame4Completion(results = {}) {
      if (!this.metrics.game4_aquarium) {
        this.metrics.game4_aquarium = {
          completed: false,
          totalScore: 0,
          starsWon: 0,
          welfare: 100,
          updatingErrors: 0,
          repetitions: 0,
          phases: {}
        };
      }
      this.metrics.game4_aquarium.completed = true;
      this.metrics.game4_aquarium.totalScore = (this.metrics.game4_aquarium.totalScore || 0) + (results.score || 0);
      this.metrics.game4_aquarium.starsWon = results.starsWon || 3;
      this.metrics.game4_aquarium.welfare = results.welfare !== undefined ? results.welfare : (this.metrics.game4_aquarium.welfare || 100);
      this.metrics.game4_aquarium.updatingErrors = (this.metrics.game4_aquarium.updatingErrors || 0) + (results.updatingErrors || 0);
      this.metrics.game4_aquarium.repetitions = (this.metrics.game4_aquarium.repetitions || 0) + (results.repetitions || 0);
      this.metrics.game4_aquarium.aquariumAllPhasesCompleted = true;
      this.metrics.game4_aquarium.phases = Object.assign({}, this.metrics.game4_aquarium.phases, results.phases || {});

      this.totalStars += results.starsWon || 3;

      // Finalizar circuito obligatorio de la Isla de la Plata al completar Estación 4
      this.circuit.completed = true;

      this.savePersistedState();
    }

    hasCompletedAquariumPhase4() {
      return Boolean(
        this.metrics &&
        this.metrics.game4_aquarium &&
        (this.metrics.game4_aquarium.aquariumAllPhasesCompleted ||
          (this.metrics.game4_aquarium.phases && this.metrics.game4_aquarium.phases[4]))
      );
    }

    unlockAllStations() {
      this.circuit.unlocked = [1, 2, 3, 4];
      this.circuit.completed = true;
      this.savePersistedState();
    }
  }

  return SessionState;
});
