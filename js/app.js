/**
 * WebXR セッション開始の雛形
 * navigator.xr.requestSession() を明示的に使う最小構成
 */

import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';

// --- DOM ---
const canvas = document.getElementById('canvas');
const statusEl = document.getElementById('status');
const btnVR = document.getElementById('btnVR');
const btnAR = document.getElementById('btnAR');

// --- Three.js 基本セットアップ ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a2e);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 1.6, 3);
camera.matrixAutoUpdate = false; // WebXR がカメラ行列を更新するため

const gl = canvas.getContext('webgl', {
  antialias: true,
  alpha: true,
  xrCompatible: true,
});
const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.xr.enabled = true;

// ライト
scene.add(new THREE.AmbientLight(0xffffff, 0.6));
const dir = new THREE.DirectionalLight(0xffffff, 0.8);
dir.position.set(1, 2, 1);
scene.add(dir);

// 見えるオブジェクト（赤い立方体）
const cube = new THREE.Mesh(
  new THREE.BoxGeometry(0.3, 0.3, 0.3),
  new THREE.MeshStandardMaterial({ color: 0xe63946 })
);
cube.position.set(0, 1.5, -2);
scene.add(cube);

// --- WebXR 対応チェック ---
function updateStatus(msg) {
  statusEl.textContent = msg;
}

function isSecureContext() {
  return window.isSecureContext; // https または localhost
}

async function checkSupport() {
  if (!isSecureContext()) {
    updateStatus('⚠️ file:// では動きません。npx serve . で localhost から開いてください');
    return;
  }

  if (!navigator.xr) {
    updateStatus('⚠️ このブラウザは WebXR 非対応。Chrome または Edge で開いてください');
    return;
  }

  const vrSupported = await navigator.xr.isSessionSupported('immersive-vr');
  const arSupported = await navigator.xr.isSessionSupported('immersive-ar');

  btnVR.disabled = !vrSupported;
  btnAR.disabled = !arSupported;

  if (vrSupported) updateStatus('VR 利用可');
  else if (arSupported) updateStatus('AR 利用可');
  if (vrSupported && arSupported) updateStatus('VR / AR どちらも利用可');

  if (!vrSupported && !arSupported) {
    statusEl.innerHTML = 'この環境では VR/AR 未対応。PCなら <a href="https://chromewebstore.google.com/detail/immersive-web-emulator/cgffilbpcibhmcfbgggfhfolhkfbhmik" target="_blank" rel="noopener">Immersive Web Emulator</a> を入れて<span style="text-decoration:underline">ページを再読み込み</span>';
  }
}

// --- セッション開始（ここが requestSession の雛形）---
async function startSession(mode) {
  if (!navigator.xr) return;

  try {
    const supported = await navigator.xr.isSessionSupported(mode);
    if (!supported) {
      updateStatus(`${mode} はこの環境では使えません`);
      return;
    }

    // ★ ここが「VR/AR セッション開始」の核
    const session = await navigator.xr.requestSession(mode, {
      optionalFeatures: ['local-floor'], // 床基準の空間（VRで便利）
    });

    updateStatus(`セッション開始: ${mode}`);

    await renderer.xr.setSession(session);

    // 基準空間（ポーズの座標系）
    const refSpace = await session.requestReferenceSpace('local-floor');
    renderer.xr.setReferenceSpace(refSpace);

    session.addEventListener('end', () => {
      updateStatus('セッション終了');
      renderer.setAnimationLoop(null);
    });

    // XR 用レンダーループ（毎フレーム呼ばれる）
    renderer.setAnimationLoop((time, frame) => {
      if (frame) {
        cube.rotation.y = time * 0.001;
        renderer.render(scene, camera);
      }
    });
  } catch (err) {
    console.error(err);
    updateStatus('エラー: ' + err.message);
  }
}

// --- 通常表示（XR 未使用時）---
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

// --- ボタンと初期化 ---
btnVR.addEventListener('click', () => startSession('immersive-vr'));
btnAR.addEventListener('click', () => startSession('immersive-ar'));

window.addEventListener('resize', onResize);

checkSupport();
requestAnimationFrame(render2D);
