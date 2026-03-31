/**
 * AR で「投げる」最小デモ
 * 1. タップで Hit Test → 的（ゴミ箱位置）を設置
 * 2. もう一度タップで、弧を描いてボールを飛ばす
 */

import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';

const canvas = document.getElementById('canvas');
const hint = document.getElementById('hint');
const btnAR = document.getElementById('btnAR');
const selectionPanel = document.getElementById('selectionPanel');
const choicesEl = document.getElementById('choices');
const selectedLabelEl = document.getElementById('selectedLabel');

// 捨てるもの一覧（ラベル + 色）
const THROWABLE_ITEMS = [
  { id: 'moyamoya', label: 'モヤモヤ', color: 0x94a3b8 },
  { id: 'iraira', label: 'イライラ', color: 0xf87171 },
  { id: 'fuan', label: '不安', color: 0x7c3aed },
  { id: 'kanashimi', label: '悲しみ', color: 0x6366f1 },
  { id: 'kuyokuyo', label: 'くよくよ', color: 0x64748b },
  { id: 'tsukare', label: '疲れ', color: 0xfbbf24 },
  { id: 'haji', label: '恥ずかしさ', color: 0xfb923c },
  { id: 'sonota', label: 'その他', color: 0x4ade80 },
];

let selectedItem = null;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.01, 20);
camera.matrixAutoUpdate = false;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.xr.enabled = true;

scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 1));

// 的（置いた場所に表示する円）
const targetMesh = new THREE.Mesh(
  new THREE.RingGeometry(0.05, 0.12, 32),
  new THREE.MeshBasicMaterial({ color: 0xff6666, side: THREE.DoubleSide })
);
targetMesh.rotation.x = -Math.PI / 2;
targetMesh.visible = false;
scene.add(targetMesh);

// 飛ばすボール（タップのたびにクローンして使う）
const ballGeometry = new THREE.SphereGeometry(0.06, 16, 16);
const flyingBalls = [];

let refSpaceViewer = null;
let refSpaceLocal = null;
let hitTestSource = null;
let targetPosition = null;
let controller = null;
let isThrowing = false;
let xrSession = null;  // クリックで onSelect を呼ぶために保持

// 放物線: t は 0→1。高さは弧を描く
function parabolaPosition(start, end, t, arcHeight = 0.5) {
  const x = start.x + (end.x - start.x) * t;
  const y = start.y + (end.y - start.y) * t + arcHeight * 4 * t * (1 - t);
  const z = start.z + (end.z - start.z) * t;
  return new THREE.Vector3(x, y, z);
}

function createFlyingBall(item) {
  const color = (item && item.color) != null ? item.color : 0x4ade80;
  const mat = new THREE.MeshStandardMaterial({ color });
  const ball = new THREE.Mesh(ballGeometry, mat);
  scene.add(ball);
  return ball;
}

function getUnsupportedReason() {
  if (!window.isSecureContext) return 'file:// では動きません。npx serve . で localhost から開いてください';
  if (!navigator.xr) return 'このブラウザは WebXR 非対応。Chrome または Edge で開いてください';
  return null;
}

async function startAR() {
  const reason = getUnsupportedReason();
  if (reason) {
    hint.textContent = '⚠️ ' + reason;
    return;
  }
  const supported = await navigator.xr.isSessionSupported('immersive-ar');
  if (!supported) {
    hint.innerHTML = 'この環境では AR 未対応。<a href="https://chromewebstore.google.com/detail/immersive-web-emulator/cgffilbpcibhmcfbgggfhfolhkfbhmik" target="_blank" rel="noopener" style="color:#6ee7b7">Immersive Web Emulator</a> を入れて再読み込み';
    return;
  }

  try {
    const session = await navigator.xr.requestSession('immersive-ar', {
      optionalFeatures: ['hit-test', 'local-floor'],
    });

    await renderer.xr.setSession(session);
    refSpaceViewer = await session.requestReferenceSpace('viewer');
    refSpaceLocal = await session.requestReferenceSpace('local-floor');
    renderer.xr.setReferenceSpace(refSpaceLocal);
    hitTestSource = await session.requestHitTestSource({ space: refSpaceViewer });

    controller = renderer.xr.getController(0);
    controller.addEventListener('select', onSelect);
    scene.add(controller);

    xrSession = session;
    session.addEventListener('end', () => {
      xrSession = null;
      hint.textContent = 'AR 終了';
      renderer.setAnimationLoop(null);
    });

    selectionPanel.style.display = 'none';
    hint.textContent = '的を置きたい場所でタップ（or クリック）→ もう一度で投げる';

    renderer.setAnimationLoop(loop);
  } catch (e) {
    console.error(e);
    hint.textContent = 'AR 開始エラー: ' + e.message;
  }
}

function onSelect() {
  if (isThrowing) return;

  // 的がまだなければ置く（Hit Test の位置 or フォールバックでカメラ前方）
  if (!targetPosition) {
    if (lastHitPosition) {
      targetPosition = lastHitPosition.clone();
    } else {
      // Hit Test が当たらないとき：カメラの 2m 先・床くらいの高さに置く
      const camPos = new THREE.Vector3();
      camera.getWorldPosition(camPos);
      const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(
        new THREE.Quaternion().setFromRotationMatrix(camera.matrix)
      );
      targetPosition = camPos.clone().add(forward.multiplyScalar(2));
      targetPosition.y = Math.max(0, camPos.y - 0.5);
    }
    targetMesh.position.copy(targetPosition);
    targetMesh.visible = true;
    hint.textContent = '的を置いた！ もう一度タップ（クリック）で投げる';
    return;
  }

  if (targetPosition) {
    throwBall();
  }
}

let lastHitPosition = null;

function loop(time, frame) {
  if (!frame) return;

  lastHitPosition = null;
  const hitTestResults = frame.getHitTestResults(hitTestSource);
  if (hitTestResults.length > 0) {
    const pose = hitTestResults[0].getPose(refSpaceLocal);
    if (pose) {
      lastHitPosition = new THREE.Vector3(
        pose.transform.position.x,
        pose.transform.position.y,
        pose.transform.position.z
      );
      if (!targetPosition) {
        targetMesh.position.copy(lastHitPosition);
        targetMesh.visible = true;
      }
    }
  } else if (!targetPosition) {
    targetMesh.visible = false;
  }

  // 飛行中のボールを更新
  const toRemove = [];
  flyingBalls.forEach(({ ball, start, end, startTime, duration, item }) => {
    const t = Math.min((time - startTime) / duration, 1);
    ball.position.copy(parabolaPosition(start, end, t, 0.4));
    if (t >= 1) toRemove.push(ball);
  });
  toRemove.forEach(ball => {
    scene.remove(ball);
    const i = flyingBalls.findIndex(o => o.ball === ball);
    if (i >= 0) flyingBalls.splice(i, 1);
  });

  renderer.render(scene, camera);
}

function throwBall() {
  if (!targetPosition || !camera.position) return;
  if (!selectedItem) return;

  const ball = createFlyingBall(selectedItem);
  const camPos = new THREE.Vector3();
  camera.getWorldPosition(camPos);
  const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(
    new THREE.Quaternion().setFromRotationMatrix(camera.matrix)
  );
  const start = camPos.clone().add(forward.multiplyScalar(0.3));
  const end = targetPosition.clone();

  isThrowing = true;
  const duration = 600;
  const startTime = performance.now();
  flyingBalls.push({ ball, start, end, startTime, duration, item: selectedItem });

  setTimeout(() => {
    isThrowing = false;
    hint.textContent = 'もう一度タップで投げる';
  }, duration);
}

async function updateHintOnLoad() {
  const reason = getUnsupportedReason();
  if (reason) {
    hint.textContent = '⚠️ ' + reason;
    return;
  }
  const supported = await navigator.xr.isSessionSupported('immersive-ar');
  if (!supported) {
    hint.innerHTML = 'この環境では AR 未対応。<a href="https://chromewebstore.google.com/detail/immersive-web-emulator/cgffilbpcibhmcfbgggfhfolhkfbhmik" target="_blank" rel="noopener" style="color:#6ee7b7">Immersive Web Emulator</a> を入れて再読み込み';
  }
}

// 捨てるもの選択 UI
THROWABLE_ITEMS.forEach((item) => {
  const btn = document.createElement('button');
  btn.className = 'choiceBtn';
  btn.textContent = item.label;
  btn.dataset.id = item.id;
  btn.addEventListener('click', () => {
    selectedItem = item;
    choicesEl.querySelectorAll('.choiceBtn').forEach((b) => b.classList.remove('selected'));
    btn.classList.add('selected');
    selectedLabelEl.textContent = `「${item.label}」を捨てる →`;
    btnAR.disabled = false;
  });
  choicesEl.appendChild(btn);
});

// エミュレーターなどで select が届かないとき用：キャンバスをクリック／タップで同じ処理
function onCanvasPointer(e) {
  if (!xrSession) return;
  e.preventDefault();
  onSelect();
}
canvas.addEventListener('click', onCanvasPointer);
canvas.addEventListener('touchend', onCanvasPointer, { passive: false });

btnAR.addEventListener('click', startAR);
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

updateHintOnLoad();
