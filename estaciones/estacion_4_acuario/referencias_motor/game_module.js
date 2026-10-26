/**
 * Neuroaventura: GameModule Core Seams
 * Define el contrato base GameModule y las abstracciones inyectables de
 * reloj (SystemClock), generador pseudoaleatorio (SystemRNG) y
 * planificador de cuadros/temporizadores (SystemScheduler).
 *
 * Seam arquitectónico incremental (Tarea A-102):
 * - Permite pruebas deterministas de spawn, onset, hit-testing y outcomes.
 * - Desacopla dependencias globales directas (Math.random, performance.now, requestAnimationFrame).
 * - Garantiza un ciclo de vida seguro e idempotente (start, pause, resume, stop, resize, destroy).
 */

export class SystemClock {
  /**
   * Retorna la marca de tiempo actual en milisegundos con alta precisión.
   * @returns {number}
   */
  now() {
    if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
      return performance.now();
    }
    return Date.now();
  }
}

export class SystemRNG {
  /**
   * Genera un número pseudoaleatorio en el intervalo [0, 1).
   * @returns {number}
   */
  random() {
    return Math.random();
  }
}

export class SystemScheduler {
  /**
   * Solicita la ejecución de una función en el siguiente cuadro de animación.
   * @param {FrameRequestCallback} callback
   * @returns {number|*}
   */
  requestFrame(callback) {
    if (typeof requestAnimationFrame === 'function') {
      return requestAnimationFrame(callback);
    }
    if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
      return setTimeout(() => callback(performance.now()), 16);
    }
    return setTimeout(() => callback(Date.now()), 16);
  }

  /**
   * Cancela una solicitud de cuadro previamente programada.
   * @param {number|*} id
   */
  cancelFrame(id) {
    if (typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(id);
    } else {
      clearTimeout(id);
    }
  }

  setTimeout(callback, ms) {
    return setTimeout(callback, ms);
  }

  clearTimeout(id) {
    return clearTimeout(id);
  }

  setInterval(callback, ms) {
    return setInterval(callback, ms);
  }

  clearInterval(id) {
    return clearInterval(id);
  }
}

/**
 * Contrato base para todos los módulos de juego de Neuroaventura.
 * Estandariza el ciclo de vida y la inyección de dependencias de tiempo y aleatoriedad.
 */
export class GameModule {
  /**
   * @param {Object} [options]
   * @param {SystemClock} [options.clock]
   * @param {SystemRNG} [options.rng]
   * @param {SystemScheduler} [options.scheduler]
   */
  constructor(options = {}) {
    this.options = options || {};
    this.clock = options.clock || new SystemClock();
    this.rng = options.rng || new SystemRNG();
    this.scheduler = options.scheduler || new SystemScheduler();

    this.isRunning = false;
    this.isPaused = false;
    this.isDestroyed = false;
  }

  /**
   * Helper para obtener tiempo actual a través del reloj inyectado.
   * @returns {number}
   */
  now() {
    return this.clock.now();
  }

  /**
   * Helper para obtener número aleatorio a través del RNG inyectado.
   * @returns {number}
   */
  random() {
    return this.rng.random();
  }

  /**
   * Inicia el bucle de juego y la simulación.
   */
  start() {
    if (this.isDestroyed) return;
    this.isRunning = true;
    this.isPaused = false;
  }

  /**
   * Detiene el bucle de juego de forma limpia.
   */
  stop() {
    this.isRunning = false;
  }

  /**
   * Pausa la simulación de juego.
   * @param {Object} [options]
   */
  pause(options = {}) {
    if (!this.isRunning || this.isDestroyed) return;
    this.isPaused = true;
  }

  /**
   * Reanuda la simulación de juego tras una pausa.
   * @param {Object} [options]
   */
  resume(options = {}) {
    if (!this.isRunning || this.isDestroyed) return;
    this.isPaused = false;
  }

  /**
   * Ajusta dimensiones internas del juego ante cambios de viewport.
   * @param {number} width
   * @param {number} height
   */
  resize(width, height) {}

  /**
   * Destruye el módulo liberando listeners, timers y referencias.
   */
  destroy() {
    this.stop();
    this.isDestroyed = true;
  }
}

// Exposición dual global para entornos clásicos de navegador y pruebas Node
if (typeof globalThis !== 'undefined') {
  globalThis.GameModule = GameModule;
  globalThis.SystemClock = SystemClock;
  globalThis.SystemRNG = SystemRNG;
  globalThis.SystemScheduler = SystemScheduler;
}
if (typeof window !== 'undefined') {
  window.GameModule = GameModule;
  window.SystemClock = SystemClock;
  window.SystemRNG = SystemRNG;
  window.SystemScheduler = SystemScheduler;
}
