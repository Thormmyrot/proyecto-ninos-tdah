/**
 * Neuroaventura: Session State & Circuit Progression Manager
 * Controla la identidad del explorador, el circuito secuencial obligado (1 -> 2 -> 3 -> 4)
 * y el almacenamiento de métricas neurocognitivas (TR en ms, comisiones, omisiones).
 */

class SessionState {
  constructor() {
    this.students = [
      { id: 'mateo', name: 'Mateo', avatar: '🐋', title: 'Explorador Ballena', color: '#0284c7' },
      { id: 'sofia', name: 'Sofía', avatar: '🦜', title: 'Guardiana Tucán', color: '#10b981' },
      { id: 'lucas', name: 'Lucas', avatar: '🐢', title: 'Vigía Tortuga', color: '#f59e0b' },
      { id: 'valentina', name: 'Valentina', avatar: '🐬', title: 'Capitana Delfín', color: '#8b5cf6' },
      { id: 'carlos', name: 'Carlos', avatar: '🐆', title: 'Rastreador Jaguar', color: '#ec4899' },
      { id: 'camila', name: 'Camila', avatar: '🦥', title: 'Amiga Perezoso', color: '#14b8a6' }
    ];

    this.currentStudent = this.students[0];
    this.totalStars = 24;
    this.rank = 'Observador de Costas';

    // Regla de Progresión en Circuito Cerrado (1 ➔ 2 ➔ 3 ➔ 4)
    this.circuit = {
      order: [1, 2, 3, 4],
      unlocked: [1], // Inicialmente solo el Minijuego 1 está desbloqueado
      completed: false // Solo tras completar los 4 se abre la libre elección
    };

    // Historial de métricas de la sesión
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
        photos: []
      }
    };

    this.loadPersistedState();
  }

  loadPersistedState() {
    try {
      const saved = localStorage.getItem('neuroaventura_session_state');
      if (saved) {
        const data = JSON.parse(saved);
        if (data.currentStudent) this.currentStudent = data.currentStudent;
        if (data.totalStars !== undefined) this.totalStars = data.totalStars;
        if (data.circuit) this.circuit = data.circuit;
        if (data.metrics) this.metrics = data.metrics;
      }
    } catch (e) {
      console.warn('Error loading state:', e);
    }
  }

  savePersistedState() {
    try {
      const payload = {
        currentStudent: this.currentStudent,
        totalStars: this.totalStars,
        circuit: this.circuit,
        metrics: this.metrics,
        timestamp: new Date().toISOString()
      };
      localStorage.setItem('neuroaventura_session_state', JSON.stringify(payload));
    } catch (e) {
      console.warn('Error saving state:', e);
    }
  }

  setStudent(studentId) {
    const found = this.students.find(s => s.id === studentId);
    if (found) {
      this.currentStudent = found;
      this.savePersistedState();
    }
  }

  // Verifica si el niño puede ingresar a un minijuego específico
  canAccessGame(gameNumber) {
    if (this.circuit.completed) return true; // Modo libre tras la 1ª ronda completa
    return this.circuit.unlocked.includes(gameNumber);
  }

  // Completa un juego y avanza la cerradura del circuito al siguiente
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
      photos: results.photos || []
    };

    this.totalStars += results.starsWon || 3;

    // Desbloquea la siguiente estación (Minijuego 2)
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
    return !!(this.metrics && this.metrics.game1_cpt && 
             (this.metrics.game1_cpt.whaleAllLevelsCompleted || 
              (this.metrics.game1_cpt.levels && this.metrics.game1_cpt.levels[5])));
  }

  // Reinicia el circuito para pruebas
  resetCircuit() {
    this.circuit = {
      order: [1, 2, 3, 4],
      unlocked: [1],
      completed: false
    };
    this.metrics.game1_cpt.completed = false;
    this.savePersistedState();
  }

  // Desbloqueo forzado para modo supervisor docente
  unlockAllStations() {
    this.circuit.unlocked = [1, 2, 3, 4];
    this.circuit.completed = true;
    this.savePersistedState();
  }
}

const session = new SessionState();
window.sessionState = session;
