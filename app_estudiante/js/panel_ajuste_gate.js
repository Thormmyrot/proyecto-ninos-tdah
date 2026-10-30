/**
 * Neuroaventura: Control de Acceso Unificado para "Panel de ajuste"
 * Protege todas las opciones de configuración de las 4 estaciones con la contraseña
 * administrativa "admin1234" y provee acceso directo a la exportación/sincronización
 * de datos clínicos y tendencias para la futura app compañera (Dashboard Docente/Clínico).
 */

export const PANEL_AJUSTE_PASSWORD = 'admin1234';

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
      <div class="modal-card" style="max-width: 420px; width: 92%; padding: 24px 28px; border: 3px solid #0284c7; background: linear-gradient(180deg, #ffffff 0%, #f0f9ff 100%);">
        <div style="font-size: 2.2rem; margin-bottom: 4px;">🔐</div>
        <h3 class="font-fun" id="modalAdminPasswordTitle" style="color: #0f172a; font-size: 1.4rem; margin: 0 0 6px 0;">Panel de ajuste</h3>
        <p id="modalAdminPasswordStationLabel" style="font-size: 0.9rem; color: #475569; margin: 0 0 14px 0;">
          Ingresa la contraseña de administrador para acceder al Panel de ajuste.
        </p>
        <div style="text-align: left; margin-bottom: 14px;">
          <label for="inputAdminPasswordGate" style="display:block; font-size: 0.8rem; font-weight: 800; color: #0369a1; margin-bottom: 6px;">
            Contraseña de acceso
          </label>
          <input
            type="password"
            id="inputAdminPasswordGate"
            autocomplete="off"
            placeholder="Ingresa la contraseña..."
            style="width: 100%; padding: 11px 14px; border-radius: 12px; border: 2px solid #93c5fd; font-size: 1rem; font-weight: 700; color: #0f172a; background: #fff; box-sizing: border-box;"
          />
          <div id="msgAdminPasswordError" style="display: none; margin-top: 6px; font-size: 0.8rem; font-weight: 700; color: #dc2626;">
            ⚠️ Contraseña incorrecta. Intenta nuevamente.
          </div>
        </div>
        <div style="display: flex; gap: 10px; justify-content: flex-end; flex-wrap: wrap;">
          <button class="btn-secondary" id="btnCancelAdminPasswordGate" type="button" style="flex: 1; min-width: 120px; justify-content: center;">
            Cancelar
          </button>
          <button class="btn-primary" id="btnSubmitAdminPasswordGate" type="button" style="flex: 1; min-width: 140px; justify-content: center;">
            Desbloquear
          </button>
        </div>
      </div>
    `;
    const viewport = document.getElementById('app-viewport') || document.body;
    viewport.appendChild(modal);
  }

  const inputEl = modal.querySelector('#inputAdminPasswordGate');
  const errEl = modal.querySelector('#msgAdminPasswordError');
  const btnCancel = modal.querySelector('#btnCancelAdminPasswordGate');
  const btnSubmit = modal.querySelector('#btnSubmitAdminPasswordGate');
  const btnSync = modal.querySelector('#btnSyncDashboardPackageFromGate');
  const syncStatus = modal.querySelector('#msgDashboardSyncGateStatus');

  const closeGate = () => {
    modal.classList.remove('active', 'show');
    modal.style.display = 'none';
    modal.setAttribute('aria-hidden', 'true');
    if (inputEl) inputEl.value = '';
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

  if (btnSubmit && !btnSubmit._boundGate) {
    btnSubmit._boundGate = true;
    btnSubmit.addEventListener('click', submitGate);
  }

  if (inputEl && !inputEl._boundGate) {
    inputEl._boundGate = true;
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
          errEl.textContent = '⚠️ Ingresa la contraseña (admin1234) antes de exportar/sincronizar la base de datos.';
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
  const errEl = modal.querySelector('#msgAdminPasswordError');
  const syncStatus = modal.querySelector('#msgDashboardSyncGateStatus');
  if (inputEl) inputEl.value = '';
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

