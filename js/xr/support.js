function isSecureRuntime() {
  return window.isSecureContext;
}

export async function checkSupport({ statusEl, btnVR, btnAR, updateStatus }) {
  if (!isSecureRuntime()) {
    updateStatus(statusEl, '⚠️ file:// では動きません。npx serve . で localhost から開いてください');
    return;
  }

  if (!navigator.xr) {
    updateStatus(statusEl, '⚠️ このブラウザは WebXR 非対応。Chrome または Edge で開いてください');
    return;
  }

  const vrSupported = await navigator.xr.isSessionSupported('immersive-vr');
  const arSupported = await navigator.xr.isSessionSupported('immersive-ar');

  btnVR.disabled = !vrSupported;
  btnAR.disabled = !arSupported;

  if (vrSupported && arSupported) {
    updateStatus(statusEl, 'VR / AR どちらも利用可');
  } else if (vrSupported) {
    updateStatus(statusEl, 'VR 利用可');
  } else if (arSupported) {
    updateStatus(statusEl, 'AR 利用可');
  }

  if (!vrSupported && !arSupported) {
    statusEl.innerHTML =
      'この環境では VR/AR 未対応。PCなら <a href="https://chromewebstore.google.com/detail/immersive-web-emulator/cgffilbpcibhmcfbgggfhfolhkfbhmik" target="_blank" rel="noopener">Immersive Web Emulator</a> を入れて<span style="text-decoration:underline">ページを再読み込み</span>';
  }
}
