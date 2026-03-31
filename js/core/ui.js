export function getUIElements() {
  return {
    canvas: document.getElementById('canvas'),
    statusEl: document.getElementById('status'),
    btnVR: document.getElementById('btnVR'),
    btnAR: document.getElementById('btnAR'),
  };
}

export function updateStatus(statusEl, message) {
  statusEl.textContent = message;
}
