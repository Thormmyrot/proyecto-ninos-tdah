/**
 * Neuroaventura: Platform Adapter (Capacitor Native <-> Web Browser Fallback)
 * 
 * Modulo ES desacoplado para integracion con plataforma (Tarea A-203):
 * 1. Back button: Gestion del boton fisico/gestual Back de Android con pila de prioridad y fallback web.
 * 2. Pause / Resume / Lifecycle: appStateChange (Capacitor) con fallback a visibilitychange, pagehide y pageshow.
 * 3. Screen Orientation: Consulta, bloqueo sensorLandscape/landscape y coordinacion de orientacion.
 * 4. Process Recreation: Persistencia y restauracion de estado transitorio de proceso ante recreacion por Android.
 * 5. Insets / Safe Area: Lectura y aplicacion de insets de barras de sistema en variables CSS.
 * 
 * Regla de arquitectura: CERO llamadas directas a Capacitor desde motores de juego o minijuegos.
 */

const PROCESS_STATE_STORAGE_KEY = 'neuroaventura_process_state_v1';
const MAX_PROCESS_STATE_AGE_MS = 24 * 60 * 60 * 1000; // 24 horas

/**
 * DPR efectivo para canvas: el WebView nativo evita buffers excesivos, pero
 * el navegador conserva su densidad completa para la matriz responsive.
 */
export function getEffectiveCanvasDpr(devicePixelRatio = 1, isNative = false, nativeCap = 1.5) {
  const dpr = Number.isFinite(Number(devicePixelRatio)) && Number(devicePixelRatio) > 0
    ? Number(devicePixelRatio)
    : 1;
  const cap = Number.isFinite(Number(nativeCap)) && Number(nativeCap) > 0
    ? Number(nativeCap)
    : 1.5;
  return isNative ? Math.min(dpr, cap) : dpr;
}

/**
 * Clase que encapsula los servicios de plataforma desacoplados.
 * Admite inyeccion de dependencias para pruebas unitarias deterministas en Node.js.
 */
export class PlatformAdapter {
  constructor(options = {}) {
    this._window = Object.prototype.hasOwnProperty.call(options, 'window')
      ? options.window
      : (typeof window !== 'undefined' ? window : null);
    this._document = Object.prototype.hasOwnProperty.call(options, 'document')
      ? options.document
      : (typeof document !== 'undefined' ? document : null);
    this._storage = Object.prototype.hasOwnProperty.call(options, 'storage')
      ? options.storage
      : (typeof sessionStorage !== 'undefined' ? sessionStorage : null);
    this._fallbackStorage = Object.prototype.hasOwnProperty.call(options, 'fallbackStorage')
      ? options.fallbackStorage
      : (typeof localStorage !== 'undefined' ? localStorage : null);
    this._capacitorApp = options.capacitorApp || (this._window?.Capacitor?.Plugins?.App) || null;

    this._backActionStack = []; // Array<{ id, handler, priority }>
    this._lifecycleListeners = new Set();
    this._orientationListeners = new Set();
    this._insetsListeners = new Set();

    this._isAppActive = true;
    this._isInitialized = false;

    this._boundOnVisibilityChange = null;
    this._boundOnPageHide = null;
    this._boundOnPageShow = null;
    this._boundOnResize = null;
    this._boundOnOrientationChange = null;
    this._boundCapacitorBack = null;
    this._boundCapacitorState = null;
    this._boundWebKeydown = null;
    this._boundAndroidBack = null;
  }

  /**
   * Determina si la ejecucion actual se realiza en contenedor nativo Capacitor (Android/iOS).
   * @returns {boolean}
   */
  isNativePlatform() {
    if (!this._window) return false;
    if (this._window.Capacitor && typeof this._window.Capacitor.isNativePlatform === 'function') {
      return this._window.Capacitor.isNativePlatform();
    }
    const loc = this._window.location;
    if (loc && (loc.protocol === 'capacitor:' || loc.protocol === 'ionic:')) {
      return true;
    }
    return false;
  }

  /**
   * Obtiene el nombre de la plataforma ('android', 'ios', 'web').
   * @returns {string}
   */
  getPlatformName() {
    if (!this._window) return 'web';
    if (this._window.Capacitor && typeof this._window.Capacitor.getPlatform === 'function') {
      return this._window.Capacitor.getPlatform();
    }
    if (this.isNativePlatform()) {
      return 'android'; // baseline principal del proyecto
    }
    return 'web';
  }

  /**
   * Inicializa los listeners globales de ciclo de vida, orientacion, insets y boton Back.
   */
  init() {
    if (this._isInitialized) return;
    this._isInitialized = true;

    this._setupLifecycleHandlers();
    this._setupOrientationHandlers();
    this._setupBackButton();
    this.applyInsetsToCSS();
  }

  /**
   * Destruye listeners globales y limpia estado (cleanup / teardown).
   */
  destroy() {
    if (!this._isInitialized) return;

    // Desregistrar listeners web
    if (this._document && typeof this._document.removeEventListener === 'function' && this._boundOnVisibilityChange) {
      this._document.removeEventListener('visibilitychange', this._boundOnVisibilityChange);
    }
    if (this._window && typeof this._window.removeEventListener === 'function') {
      if (this._boundOnPageHide) this._window.removeEventListener('pagehide', this._boundOnPageHide);
      if (this._boundOnPageShow) this._window.removeEventListener('pageshow', this._boundOnPageShow);
      if (this._boundOnResize) this._window.removeEventListener('resize', this._boundOnResize);
      if (this._boundOnOrientationChange) this._window.removeEventListener('orientationchange', this._boundOnOrientationChange);
      if (this._boundWebKeydown) this._window.removeEventListener('keydown', this._boundWebKeydown);
      if (this._boundAndroidBack) this._window.removeEventListener('neuroaventura:android-back', this._boundAndroidBack);
      if (this._window.__neuroHandleAndroidBack) {
        try { delete this._window.__neuroHandleAndroidBack; } catch (_) { this._window.__neuroHandleAndroidBack = undefined; }
      }
    }

    // Desregistrar listeners Capacitor
    if (this._boundCapacitorBack && typeof this._boundCapacitorBack.remove === 'function') {
      this._boundCapacitorBack.remove();
    }
    if (this._boundCapacitorState && typeof this._boundCapacitorState.remove === 'function') {
      this._boundCapacitorState.remove();
    }

    this._backActionStack = [];
    this._lifecycleListeners.clear();
    this._orientationListeners.clear();
    this._insetsListeners.clear();
    this._isInitialized = false;
  }

  // =========================================================================
  // 1. GESTION DEL BOTON BACK (HARDWARE / GESTUAL / FALLBACK WEB)
  // =========================================================================

  /**
   * Registra una accion en la pila del boton Back con prioridad.
   * Si el handler retorna true, se considera que consumio el evento.
   * @param {Function} handler () => boolean
   * @param {number} priority Mayor valor se evalua primero (ej: modales 100, navegacion 50)
   * @returns {Function} Funcion para desregistrar el handler
   */
  registerBackAction(handler, priority = 0) {
    if (typeof handler !== 'function') return () => {};
    const entry = { id: Math.random(), handler, priority };
    this._backActionStack.push(entry);
    this._backActionStack.sort((a, b) => b.priority - a.priority);

    return () => {
      const idx = this._backActionStack.findIndex(item => item.id === entry.id);
      if (idx !== -1) {
        this._backActionStack.splice(idx, 1);
      }
    };
  }

  /**
   * Dispara el flujo del boton Back recorriendo la pila de acciones por prioridad.
   * @returns {boolean} True si alguna accion consumio el evento; false si fue delegado al sistema.
   */
  triggerBack() {
    for (const entry of [...this._backActionStack]) {
      try {
        const handled = entry.handler();
        if (handled) {
          return true;
        }
      } catch (err) {
        console.error('[PlatformAdapter] Error en manejador de botón Back:', err);
      }
    }

    // Accion por defecto: salir de la app en Capacitor nativo si estamos en la raiz
    if (this.isNativePlatform()) {
      const appPlugin = this._capacitorApp || this._window?.Capacitor?.Plugins?.App;
      if (appPlugin && typeof appPlugin.exitApp === 'function') {
        appPlugin.exitApp();
        return true;
      }
    }
    return false;
  }

  exitApplication() {
    try {
      if (this._window && this._window.NeuroAndroidBridge && typeof this._window.NeuroAndroidBridge.exitApp === 'function') {
        this._window.NeuroAndroidBridge.exitApp();
        return true;
      }
      const appPlugin = this._capacitorApp || this._window?.Capacitor?.Plugins?.App;
      if (appPlugin && typeof appPlugin.exitApp === 'function') {
        appPlugin.exitApp();
        return true;
      }
    } catch (_) {}
    return false;
  }

  _setupBackButton() {
    // 1. Capacitor native app listener & bridge nativo Android
    if (this._window && typeof this._window.addEventListener === 'function') {
      this._boundAndroidBack = () => {
        this.triggerBack();
      };
      this._window.addEventListener('neuroaventura:android-back', this._boundAndroidBack);
      this._window.__neuroHandleAndroidBack = () => this.triggerBack();
    }

    const appPlugin = this._capacitorApp || this._window?.Capacitor?.Plugins?.App;
    if (appPlugin && typeof appPlugin.addListener === 'function') {
      try {
        const handle = appPlugin.addListener('backButton', () => {
          this.triggerBack();
        });
        if (handle && typeof handle.then === 'function') {
          handle.then((sub) => { this._boundCapacitorBack = sub; });
        } else {
          this._boundCapacitorBack = handle;
        }
      } catch (e) {
        console.warn('[PlatformAdapter] No se pudo registrar addListener(backButton) de Capacitor:', e);
      }
    }

    // 2. Web fallback: Tecla Escape o evento popstate
    if (this._window && typeof this._window.addEventListener === 'function') {
      this._boundWebKeydown = (e) => {
        if (e && e.key === 'Escape') {
          this.triggerBack();
        }
      };
      this._window.addEventListener('keydown', this._boundWebKeydown);
    }
  }

  // =========================================================================
  // 2. CICLO DE VIDA (PAUSE / RESUME / VISIBILITY)
  // =========================================================================

  /**
   * Suscribe un listener a cambios de estado de la aplicacion (active / background).
   * @param {Function} listener ({ isActive: boolean, state: 'active'|'background', timestamp: number }) => void
   * @returns {Function} Funcion de desuscripcion
   */
  subscribeAppState(listener) {
    if (typeof listener !== 'function') return () => {};
    this._lifecycleListeners.add(listener);
    return () => {
      this._lifecycleListeners.delete(listener);
    };
  }

  /**
   * Consulta el estado de visibilidad/actividad actual de la aplicacion.
   * @returns {boolean}
   */
  isAppActive() {
    if (this._document && typeof this._document.hidden === 'boolean') {
      return !this._document.hidden && this._isAppActive;
    }
    return this._isAppActive;
  }

  _notifyAppStateChange(isActive) {
    if (this._isAppActive === isActive) return;
    this._isAppActive = isActive;
    const payload = {
      isActive,
      state: isActive ? 'active' : 'background',
      timestamp: Date.now()
    };
    for (const listener of this._lifecycleListeners) {
      try {
        listener(payload);
      } catch (e) {
        console.error('[PlatformAdapter] Error en listener de appState:', e);
      }
    }
  }

  _setupLifecycleHandlers() {
    // 1. Capacitor native App state listener
    const appPlugin = this._capacitorApp || this._window?.Capacitor?.Plugins?.App;
    if (appPlugin && typeof appPlugin.addListener === 'function') {
      try {
        const handle = appPlugin.addListener('appStateChange', (state) => {
          this._notifyAppStateChange(Boolean(state && state.isActive));
        });
        if (handle && typeof handle.then === 'function') {
          handle.then((sub) => { this._boundCapacitorState = sub; });
        } else {
          this._boundCapacitorState = handle;
        }
      } catch (e) {
        console.warn('[PlatformAdapter] No se pudo registrar addListener(appStateChange) de Capacitor:', e);
      }
    }

    // 2. Web fallback: visibilitychange, pagehide, pageshow
    if (this._document && typeof this._document.addEventListener === 'function') {
      this._boundOnVisibilityChange = () => {
        this._notifyAppStateChange(!this._document.hidden);
      };
      this._document.addEventListener('visibilitychange', this._boundOnVisibilityChange);
    }

    if (this._window && typeof this._window.addEventListener === 'function') {
      this._boundOnPageHide = () => {
        this._notifyAppStateChange(false);
      };
      this._boundOnPageShow = () => {
        this._notifyAppStateChange(true);
      };
      this._window.addEventListener('pagehide', this._boundOnPageHide);
      this._window.addEventListener('pageshow', this._boundOnPageShow);
    }
  }

  // =========================================================================
  // 3. ORIENTACION DE PANTALLA
  // =========================================================================

  /**
   * Obtiene la orientacion actual ('landscape' | 'portrait').
   * @returns {'landscape' | 'portrait'}
   */
  getOrientation() {
    if (this._window) {
      if (this._window.screen?.orientation?.type) {
        return this._window.screen.orientation.type.startsWith('portrait') ? 'portrait' : 'landscape';
      }
      if (typeof this._window.innerWidth === 'number' && typeof this._window.innerHeight === 'number') {
        return this._window.innerHeight > this._window.innerWidth ? 'portrait' : 'landscape';
      }
    }
    return 'landscape';
  }

  /**
   * Intenta bloquear la orientacion a modo horizontal (sensorLandscape).
   * Tolera entornos de navegador donde lock() requiere pantalla completa o falla.
   * @returns {Promise<boolean>} True si el bloqueo fue exitoso o aceptado; false si no esta disponible.
   */
  async lockLandscape() {
    if (!this._window) return false;

    // Capacitor ScreenOrientation plugin si estuviese cargado
    const capOrientation = this._window.Capacitor?.Plugins?.ScreenOrientation;
    if (capOrientation && typeof capOrientation.lock === 'function') {
      try {
        await capOrientation.lock({ orientation: 'sensorLandscape' });
        return true;
      } catch (_e) {
        // Fallback silencioso a Screen Orientation API web
      }
    }

    // Screen Orientation API estandar
    const screenOrient = this._window.screen?.orientation;
    if (screenOrient && typeof screenOrient.lock === 'function') {
      try {
        await screenOrient.lock('sensor-landscape');
        return true;
      } catch (_err) {
        try {
          await screenOrient.lock('landscape');
          return true;
        } catch (_err2) {
          // Normal en navegadores donde lock() exige modo fullscreen
          return false;
        }
      }
    }
    return false;
  }

  /**
   * Registra un observador de cambios de orientacion.
   * @param {Function} listener ('landscape' | 'portrait') => void
   * @returns {Function} Desuscripcion
   */
  onOrientationChange(listener) {
    if (typeof listener !== 'function') return () => {};
    this._orientationListeners.add(listener);
    return () => {
      this._orientationListeners.delete(listener);
    };
  }

  _setupOrientationHandlers() {
    const notifyOrientation = () => {
      const orient = this.getOrientation();
      for (const listener of this._orientationListeners) {
        try {
          listener(orient);
        } catch (e) {
          console.error('[PlatformAdapter] Error en listener de orientacion:', e);
        }
      }
    };

    if (this._window && typeof this._window.addEventListener === 'function') {
      if (this._window.screen?.orientation?.addEventListener) {
        this._window.screen.orientation.addEventListener('change', notifyOrientation);
      }
      this._boundOnResize = () => {
        notifyOrientation();
        this.applyInsetsToCSS();
      };
      this._boundOnOrientationChange = () => {
        notifyOrientation();
        this.applyInsetsToCSS();
      };
      this._window.addEventListener('resize', this._boundOnResize);
      this._window.addEventListener('orientationchange', this._boundOnOrientationChange);
    }
  }

  // =========================================================================
  // 4. PROCESO RECREADO (STATE PERSISTENCE ANTE MUERTE POR MEMORIA EN ANDROID)
  // =========================================================================

  /**
   * Guarda un snapshot minimo y determinista del estado transitorio de la aplicacion
   * para recuperarlo en caso de que Android destruya la Activity en segundo plano.
   * @param {Object} state
   * @param {string} state.screenId Pantalla activa actual
   * @param {string} [state.studentId] Identificador de estudiante activo
   * @param {number} [state.level] Nivel activo de juego
   * @param {boolean} [state.isGameActive] Si habia una sesion de juego en curso
   * @returns {boolean} True si se guardo exitosamente
   */
  saveProcessState(state = {}) {
    const payload = {
      version: 1,
      timestamp: Date.now(),
      screenId: state.screenId || 'screen-splash',
      studentId: state.studentId || null,
      level: Number.isInteger(state.level) ? state.level : 1,
      isGameActive: Boolean(state.isGameActive)
    };

    const serialized = JSON.stringify(payload);
    let success = false;

    // Priorizar sessionStorage (vive durante el ciclo de vida de la sesion WebView)
    if (this._storage && typeof this._storage.setItem === 'function') {
      try {
        this._storage.setItem(PROCESS_STATE_STORAGE_KEY, serialized);
        success = true;
      } catch (e) {
        // Cuota excedida o almacenamiento deshabilitado
      }
    }

    // Fallback a localStorage
    if (!success && this._fallbackStorage && typeof this._fallbackStorage.setItem === 'function') {
      try {
        this._fallbackStorage.setItem(PROCESS_STATE_STORAGE_KEY, serialized);
        success = true;
      } catch (e) {
        // storage deshabilitado
      }
    }

    return success;
  }

  /**
   * Lee y valida el snapshot de estado transitorio si existe y no ha expirado.
   * @returns {Object|null} Estado recuperado o null
   */
  restoreProcessState() {
    let raw = null;
    if (this._storage && typeof this._storage.getItem === 'function') {
      try {
        raw = this._storage.getItem(PROCESS_STATE_STORAGE_KEY);
      } catch (e) {}
    }
    if (!raw && this._fallbackStorage && typeof this._fallbackStorage.getItem === 'function') {
      try {
        raw = this._fallbackStorage.getItem(PROCESS_STATE_STORAGE_KEY);
      } catch (e) {}
    }

    if (!raw) return null;

    try {
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== 1 || typeof parsed.timestamp !== 'number') {
        return null;
      }
      // Verificar que el estado no sea obsoleto (> 24h)
      if (Date.now() - parsed.timestamp > MAX_PROCESS_STATE_AGE_MS) {
        this.clearProcessState();
        return null;
      }
      return {
        screenId: parsed.screenId || 'screen-splash',
        studentId: parsed.studentId || null,
        level: Number.isInteger(parsed.level) ? parsed.level : 1,
        isGameActive: Boolean(parsed.isGameActive),
        timestamp: parsed.timestamp
      };
    } catch (e) {
      return null;
    }
  }

  /**
   * Limpia el snapshot de proceso recreado.
   */
  clearProcessState() {
    if (this._storage && typeof this._storage.removeItem === 'function') {
      try { this._storage.removeItem(PROCESS_STATE_STORAGE_KEY); } catch (e) {}
    }
    if (this._fallbackStorage && typeof this._fallbackStorage.removeItem === 'function') {
      try { this._fallbackStorage.removeItem(PROCESS_STATE_STORAGE_KEY); } catch (e) {}
    }
  }

  // =========================================================================
  // 5. INSETS Y SAFE AREA (SISTEMA DE BARRAS / CUTOUTS)
  // =========================================================================

  /**
   * Obtiene los insets de safe area actuales en pixeles CSS.
   * @returns {{ top: number, right: number, bottom: number, left: number }}
   */
  getInsets() {
    const insets = { top: 0, right: 0, bottom: 0, left: 0 };
    if (!this._document || !this._window) return insets;

    // Si existen variables CSS computadas en :root
    try {
      const rootStyles = this._window.getComputedStyle(this._document.documentElement);
      const parsePx = (val) => {
        if (!val) return 0;
        const num = parseFloat(val);
        return isNaN(num) ? 0 : num;
      };

      insets.top = parsePx(rootStyles.getPropertyValue('--safe-area-inset-top'));
      insets.right = parsePx(rootStyles.getPropertyValue('--safe-area-inset-right'));
      insets.bottom = parsePx(rootStyles.getPropertyValue('--safe-area-inset-bottom'));
      insets.left = parsePx(rootStyles.getPropertyValue('--safe-area-inset-left'));
    } catch (e) {
      // Ignorar en entornos simulados
    }

    return insets;
  }

  /**
   * Aplica los insets de safe area a las variables CSS de :root para asegurar
   * compatibilidad con dispositivos que soporten env() o requieran fallback.
   */
  applyInsetsToCSS() {
    if (!this._document || !this._document.documentElement) return;
    const root = this._document.documentElement;

    // Asegurar que las variables CSS esten definidas
    try {
      // Si el navegador no soporta env(safe-area-inset-*), definir valores por defecto
      const style = root.style;
      if (style) {
        if (!style.getPropertyValue('--safe-area-top')) {
          style.setProperty('--safe-area-top', 'env(safe-area-inset-top, 0px)');
        }
        if (!style.getPropertyValue('--safe-area-right')) {
          style.setProperty('--safe-area-right', 'env(safe-area-inset-right, 0px)');
        }
        if (!style.getPropertyValue('--safe-area-bottom')) {
          style.setProperty('--safe-area-bottom', 'env(safe-area-inset-bottom, 0px)');
        }
        if (!style.getPropertyValue('--safe-area-left')) {
          style.setProperty('--safe-area-left', 'env(safe-area-inset-left, 0px)');
        }
      }
    } catch (e) {}

    // Notificar observadores
    const currentInsets = this.getInsets();
    for (const listener of this._insetsListeners) {
      try {
        listener(currentInsets);
      } catch (e) {
        console.error('[PlatformAdapter] Error en listener de insets:', e);
      }
    }
  }

  /**
   * Registra un observador de cambios de insets.
   * @param {Function} listener (insets) => void
   * @returns {Function} Desuscripcion
   */
  onInsetsChange(listener) {
    if (typeof listener !== 'function') return () => {};
    this._insetsListeners.add(listener);
    return () => {
      this._insetsListeners.delete(listener);
    };
  }
}

// Singleton global predeterminado
let defaultPlatformAdapter = null;

/**
 * Inicializa y retorna el singleton global del PlatformAdapter.
 * @param {Object} [options] Opciones de inyeccion
 * @returns {PlatformAdapter}
 */
export function initPlatformAdapter(options = {}) {
  if (!defaultPlatformAdapter) {
    defaultPlatformAdapter = new PlatformAdapter(options);
    defaultPlatformAdapter.init();
  }
  return defaultPlatformAdapter;
}

/**
 * Obtiene la instancia activa del PlatformAdapter o la crea si no existe.
 * @returns {PlatformAdapter}
 */
export function getPlatformAdapter() {
  if (!defaultPlatformAdapter) {
    return initPlatformAdapter();
  }
  return defaultPlatformAdapter;
}

/**
 * Funcion de conveniencia compatible hacia atras para deteccion de Capacitor nativo.
 * @returns {boolean}
 */
export function isCapacitorNativePlatform() {
  // La detección debe reflejar el entorno actual; el singleton conserva
  // listeners y estado de sesión, pero no debe congelar el entorno global.
  return new PlatformAdapter().isNativePlatform();
}
