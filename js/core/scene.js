import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';

export function createSceneApp(canvas) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1a1a2e);

  const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 1.6, 3);
  camera.matrixAutoUpdate = false;

  const gl = canvas.getContext('webgl', {
    antialias: true,
    alpha: true,
    xrCompatible: true,
  });

  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.xr.enabled = true;

  scene.add(new THREE.AmbientLight(0xffffff, 0.6));
  const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
  directionalLight.position.set(1, 2, 1);
  scene.add(directionalLight);

  const cube = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.3, 0.3),
    new THREE.MeshStandardMaterial({ color: 0xe63946 })
  );
  cube.position.set(0, 1.5, -2);
  scene.add(cube);

  return { scene, camera, renderer, cube };
}
