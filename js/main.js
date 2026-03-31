import { getUIElements, updateStatus } from './core/ui.js';
import { createSceneApp } from './core/scene.js';
import { checkSupport } from './xr/support.js';
import { startSession } from './xr/session.js';

const { canvas, statusEl, btnVR, btnAR } = getUIElements();
const { scene, camera, renderer, cube } = createSceneApp(canvas);

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function render2D(time) {
  cube.rotation.y = time * 0.001;
  renderer.render(scene, camera);
  requestAnimationFrame(render2D);
}

btnVR.addEventListener('click', () =>
  startSession({
    mode: 'immersive-vr',
    renderer,
    scene,
    camera,
    cube,
    statusEl,
    updateStatus,
  })
);

btnAR.addEventListener('click', () =>
  startSession({
    mode: 'immersive-ar',
    renderer,
    scene,
    camera,
    cube,
    statusEl,
    updateStatus,
  })
);

window.addEventListener('resize', onResize);

checkSupport({ statusEl, btnVR, btnAR, updateStatus });
requestAnimationFrame(render2D);
