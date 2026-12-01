/**
 * Neuroaventura: Control de Acceso Unificado para "Panel de ajuste"
 * Protege todas las opciones de configuración de las 4 estaciones con la contraseña
 * numérica administrativa "1243" y provee acceso directo a la exportación/sincronización.
 */

export const PANEL_AJUSTE_PASSWORD = '1243';

let pendingSuccessCallback = null;
let gateModalInitialized = false;

export function verifyPanelAjustePassword(input) {
  if (typeof input !== 'string') return false;
  return input.trim() === PANEL_AJUSTE_PASSWORD;
}

export function ensurePanelAjustePasswordModal() {
  if (typeof document === 'undefined' || !document.body) return null;
  let modal = document.getElementById('modalAdminPasswordGate');
  if (modal && gateModalInitialized) return modal;

  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'modalAdminPasswordGate';
    modal.className = 'modal-backdrop';
    modal.style.cssText = 'display: none; position: fixed; inset: 0; z-index: 9999; background: rgba(15, 23, 42, 0.68); align-items: center; justify-content: center;';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-hidden', 'true');
    modal.setAttribute('aria-labelledby', 'modalAdminPasswordTitle');
    modal.innerHTML = `
      <div class="modal-card" style="max-width: 300px; width: 90%; max-height: 94vh; overflow: hidden; padding: 10px 12px; border: 3px solid #0284c7; background: linear-gradient(180deg, #ffffff 0%, #f0f9ff 100%);">
        <div style="display: flex; align-items: center; gap: 6px; justify-content: center; margin-bottom: 2px;">
          <span style="font-size: 1.15rem;">🔐</span>
          <h3 class="font-fun" id="modalAdminPasswordTitle" style="color: #0f172a; font-size: 1.05rem; margin: 0;">Panel de ajuste</h3>
        </div>
        <p id="modalAdminPasswordStationLabel" style="font-size: 0.74rem; color: #475569; margin: 0 0 6px 0; line-height: 1.2;">
          Ingresa la clave numérica con el teclado de la app.
        </p>
        <div style="text-align: center; margin-bottom: 6px;">
          <div style="position: relative; display: flex; align-items: center;">
            <input
              type="password"
              id="inputAdminPasswordGate"
              readonly
              inputmode="none"
              autocomplete="off"
              placeholder="Clave numérica..."
              style="width: 100%; padding: 6px 38px 6px 10px; border-radius: 9px; border: 2px solid #93c5fd; font-size: 1rem; font-weight: 800; letter-spacing: 0.25em; text-align: center; color: #0f172a; background: #fff; box-sizing: border-box;"
            />
            <button
              type="button"
              id="btnToggleAdminPasswordVisibility"
              aria-label="Mostrar u ocultar contraseña"
              aria-pressed="false"
              title="Mostrar contraseña"
              style="position: absolute; right: 5px; width: 28px; height: 28px; border: none; border-radius: 7px; background: #e0f2fe; color: #0369a1; font-size: 0.92rem; cursor: pointer; display: inline-flex; align-items: center; justify-content: center;"
            >👁️</button>
          </div>
          <div id="msgAdminPasswordError" style="display: none; margin-top: 3px; font-size: 0.74rem; font-weight: 700; color: #dc2626;">
            ⚠️ Clave incorrecta. Intenta nuevamente.
          </div>
        </div>
        <div id="adminPasswordKeyboard" class="onscreen-keyboard" style="max-width: 260px; margin: 0 auto 6px; padding: 4px; gap: 3px;" role="group" aria-label="Teclado numérico en pantalla para contraseña"></div>
        <div style="display: flex; gap: 8px; justify-content: center;">
          <button class="btn-secondary" id="btnCancelAdminPasswordGate" type="button" style="flex: 1; max-width: 180px; min-height: 32px; padding: 5px 12px; font-size: 0.85rem; justify-content: center;">
            Cancelar
          </button>
        </div>
      </div>
    `;
    const viewport = document.getElementById('app-viewport') || document.body;
    viewport.appendChild(modal);
  }

  const inputEl = modal.querySelector('#inputAdminPasswordGate');
  const toggleVisBtn = modal.querySelector('#btnToggleAdminPasswordVisibility');
  const keyboardEl = modal.querySelector('#adminPasswordKeyboard');
  const errEl = modal.querySelector('#msgAdminPasswordError');
  const btnCancel = modal.querySelector('#btnCancelAdminPasswordGate');
  const btnSync = modal.querySelector('#btnSyncDashboardPackageFromGate');
  const syncStatus = modal.querySelector('#msgDashboardSyncGateStatus');

  const resetPasswordVisibility = () => {
    if (inputEl) inputEl.type = 'password';
    if (toggleVisBtn) {
      toggleVisBtn.textContent = '👁️';
      toggleVisBtn.setAttribute('aria-pressed', 'false');
      toggleVisBtn.title = 'Mostrar contraseña';
    }
  };

  if (toggleVisBtn && !toggleVisBtn._boundVis) {
    toggleVisBtn._boundVis = true;
    toggleVisBtn.addEventListener('click', () => {
      if (!inputEl) return;
      const showText = inputEl.type === 'password';
      inputEl.type = showText ? 'text' : 'password';
      toggleVisBtn.textContent = showText ? '🙈' : '👁️';
      toggleVisBtn.setAttribute('aria-pressed', showText ? 'true' : 'false');
      toggleVisBtn.title = showText ? 'Ocultar contraseña' : 'Mostrar contraseña';
    });
  }

  if (keyboardEl && !keyboardEl._boundGateKeys) {
    keyboardEl._boundGateKeys = true;
    const rows = [
      ['1', '2', '3'],
      ['4', '5', '6'],
      ['7', '8', '9'],
      ['Limpiar', '0', '⌫']
    ];
    rows.forEach((keys) => {
      const rowEl = document.createElement('div');
      rowEl.className = 'osk-row';
      keys.forEach((key) => {
        const keyBtn = document.createElement('button');
        keyBtn.type = 'button';
        const isAction = key === '⌫' || key === 'Limpiar';
        keyBtn.className = 'osk-key' + (isAction ? ' osk-action' : '');
        keyBtn.style.setProperty('max-width', 'none');
        keyBtn.style.setProperty('min-height', '0', 'important');
        keyBtn.style.setProperty('height', 'clamp(30px, 8vh, 38px)', 'important');
        keyBtn.style.fontSize = isAction ? '0.76rem' : '1rem';
        keyBtn.textContent = key;
        keyBtn.addEventListener('click', () => {
          if (!inputEl) return;
          if (errEl) errEl.style.display = 'none';
          const cur = inputEl.value || '';
          if (key === '⌫') {
            inputEl.value = cur.slice(0, -1);
          } else if (key === 'Limpiar') {
            inputEl.value = '';
          } else if (cur.length < PANEL_AJUSTE_PASSWORD.length) {
            inputEl.value = cur + key;
            if (verifyPanelAjustePassword(inputEl.value)) {
              submitGate();
            } else if (inputEl.value.length === PANEL_AJUSTE_PASSWORD.length) {
              if (window.audioEngine && typeof window.audioEngine.playMildAlert === 'function') {
                window.audioEngine.playMildAlert();
              }
              if (errEl) errEl.style.display = 'block';
            }
          }
        });
        rowEl.appendChild(keyBtn);
      });
      keyboardEl.appendChild(rowEl);
    });
  }

  const closeGate = () => {
    modal.classList.remove('active', 'show');
    modal.style.display = 'none';
    modal.setAttribute('aria-hidden', 'true');
    if (inputEl) inputEl.value = '';
    resetPasswordVisibility();
    if (errEl) errEl.style.display = 'none';
    if (syncStatus) syncStatus.style.display = 'none';
    pendingSuccessCallback = null;
  };

  const submitGate = () => {
    const val = inputEl ? inputEl.value : '';
    if (verifyPanelAjustePassword(val)) {
      if (window.audioEngine) window.audioEngine.playButtonTap();
      const cb = pendingSuccessCallback;
      closeGate();
      if (typeof cb === 'function') {
        cb();
      }
    } else {
      if (window.audioEngine && typeof window.audioEngine.playMildAlert === 'function') {
        window.audioEngine.playMildAlert();
      }
      if (errEl) {
        errEl.style.display = 'block';
      }
      if (inputEl && typeof inputEl.focus === 'function') {
        inputEl.focus();
      }
    }
  };

  if (btnCancel && !btnCancel._boundGate) {
    btnCancel._boundGate = true;
    btnCancel.addEventListener('click', closeGate);
  }

  if (inputEl && !inputEl._boundGate) {
    inputEl._boundGate = true;
    inputEl.addEventListener('input', () => {
      if (errEl) errEl.style.display = 'none';
      if (verifyPanelAjustePassword(inputEl.value)) {
        submitGate();
      }
    });
    inputEl.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        submitGate();
      } else if (ev.key === 'Escape') {
        ev.preventDefault();
        closeGate();
      }
    });
  }

  if (btnSync && !btnSync._boundGate) {
    btnSync._boundGate = true;
    btnSync.addEventListener('click', async () => {
      const val = inputEl ? inputEl.value : '';
      if (!verifyPanelAjustePassword(val)) {
        if (errEl) {
          errEl.textContent = '⚠️ Ingresa la contraseña (1243) antes de exportar/sincronizar la base de datos.';
          errEl.style.display = 'block';
        }
        return;
      }
      if (errEl) errEl.style.display = 'none';
      if (window.storageRepo && typeof window.storageRepo.shareOrDownloadDashboardSyncPackage === 'function') {
        const result = await window.storageRepo.shareOrDownloadDashboardSyncPackage();
        if (syncStatus) {
          syncStatus.textContent = result?.shared
            ? '✅ Paquete enviado al otro dispositivo correctamente.'
            : `✅ Paquete listo (${result?.totalSessions || 0} sesiones, ${result?.totalProfiles || 6} niños) descargado para Dashboard.`;
          syncStatus.style.display = 'block';
        }
      }
    });
  }

  gateModalInitialized = true;
  return modal;
}

export function requestPanelAjusteAccess(stationLabel, onAuthorized) {
  const modal = ensurePanelAjustePasswordModal();
  if (!modal) {
    if (typeof onAuthorized === 'function') onAuthorized();
    return;
  }
  const labelEl = modal.querySelector('#modalAdminPasswordStationLabel');
  if (labelEl) {
    labelEl.textContent = stationLabel
      ? `Ingresa la contraseña de administrador para abrir el Panel de ajuste (${stationLabel}).`
      : 'Ingresa la contraseña de administrador para abrir el Panel de ajuste.';
  }
  const inputEl = modal.querySelector('#inputAdminPasswordGate');
  const toggleVisBtn = modal.querySelector('#btnToggleAdminPasswordVisibility');
  const errEl = modal.querySelector('#msgAdminPasswordError');
  const syncStatus = modal.querySelector('#msgDashboardSyncGateStatus');
  if (inputEl) {
    inputEl.value = '';
    inputEl.type = 'password';
  }
  if (toggleVisBtn) {
    toggleVisBtn.textContent = '👁️';
    toggleVisBtn.setAttribute('aria-pressed', 'false');
    toggleVisBtn.title = 'Mostrar contraseña';
  }
  if (errEl) {
    errEl.textContent = '⚠️ Contraseña incorrecta. Intenta nuevamente.';
    errEl.style.display = 'none';
  }
  if (syncStatus) syncStatus.style.display = 'none';

  pendingSuccessCallback = onAuthorized;
  modal.style.display = 'flex';
  modal.classList.add('active', 'show');
  modal.setAttribute('aria-hidden', 'false');
  setTimeout(() => {
    if (inputEl && typeof inputEl.focus === 'function') {
      inputEl.focus();
    }
  }, 40);
}

if (typeof window !== 'undefined') {
  window.verifyPanelAjustePassword = verifyPanelAjustePassword;
  window.requestPanelAjusteAccess = requestPanelAjusteAccess;
  window.PANEL_AJUSTE_PASSWORD = PANEL_AJUSTE_PASSWORD;
}
if (typeof globalThis !== 'undefined') {
  globalThis.verifyPanelAjustePassword = verifyPanelAjustePassword;
  globalThis.requestPanelAjusteAccess = requestPanelAjusteAccess;
  globalThis.PANEL_AJUSTE_PASSWORD = PANEL_AJUSTE_PASSWORD;
}

