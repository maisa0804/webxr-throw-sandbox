export async function startSession({ mode, renderer, scene, camera, cube, statusEl, updateStatus }) {
  if (!navigator.xr) return;

  try {
    const supported = await navigator.xr.isSessionSupported(mode);
    if (!supported) {
      updateStatus(statusEl, `${mode} はこの環境では使えません`);
      return;
    }

    const session = await navigator.xr.requestSession(mode, {
      optionalFeatures: ['local-floor'],
    });

    updateStatus(statusEl, `セッション開始: ${mode}`);

    await renderer.xr.setSession(session);

    const referenceSpace = await session.requestReferenceSpace('local-floor');
    renderer.xr.setReferenceSpace(referenceSpace);

    session.addEventListener('end', () => {
      updateStatus(statusEl, 'セッション終了');
      renderer.setAnimationLoop(null);
    });

    renderer.setAnimationLoop((time, frame) => {
      if (!frame) return;
      cube.rotation.y = time * 0.001;
      renderer.render(scene, camera);
    });
  } catch (error) {
    console.error(error);
    updateStatus(statusEl, 'エラー: ' + error.message);
  }
}
