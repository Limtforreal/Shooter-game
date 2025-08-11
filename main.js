import * as THREE from 'https://unpkg.com/three@0.152.2/build/three.module.js';
import { PointerLockControls } from 'https://unpkg.com/three@0.152.2/examples/jsm/controls/PointerLockControls.js';

const canvas = document.getElementById('glcanvas');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x101216);

const camera = new THREE.PerspectiveCamera(90, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 1.6, 5);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);

// Lights
const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.8);
hemi.position.set(0, 20, 0);
scene.add(hemi);
const dir = new THREE.DirectionalLight(0xffffff, 0.6);
dir.position.set(-5, 10, 5);
scene.add(dir);

// Floor
const floorGeo = new THREE.PlaneGeometry(200, 200);
const floorMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.9 });
const floor = new THREE.Mesh(floorGeo, floorMat);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// Simple arena walls (visual)
const wallMat = new THREE.MeshStandardMaterial({ color: 0x1f1f2a });
const box = new THREE.Mesh(new THREE.BoxGeometry(200, 4, 2), wallMat);
box.position.set(0,2,-100);
scene.add(box);

// Controls
const controls = new PointerLockControls(camera, renderer.domElement);
document.addEventListener('click', () => {
  if (!controls.isLocked) controls.lock();
});

controls.addEventListener('lock', () => { document.getElementById('instructions').style.display = 'none'; });
controls.addEventListener('unlock', () => { document.getElementById('instructions').style.display = ''; });

const move = { forward:false, backward:false, left:false, right:false };
let velocity = new THREE.Vector3();
const speed = 6; // m/s
document.addEventListener('keydown', (e) => {
  if (e.code === 'KeyW') move.forward = true;
  if (e.code === 'KeyS') move.backward = true;
  if (e.code === 'KeyA') move.left = true;
  if (e.code === 'KeyD') move.right = true;
});
document.addEventListener('keyup', (e) => {
  if (e.code === 'KeyW') move.forward = false;
  if (e.code === 'KeyS') move.backward = false;
  if (e.code === 'KeyA') move.left = false;
  if (e.code === 'KeyD') move.right = false;
});

// Enemies
const enemies = [];
const enemyGroup = new THREE.Group();
scene.add(enemyGroup);

function spawnEnemy(pos){
  const g = new THREE.BoxGeometry(0.9, 0.9, 0.9);
  const m = new THREE.MeshStandardMaterial({ color: 0xff5555 });
  const e = new THREE.Mesh(g, m);
  e.position.copy(pos);
  e.userData = { hp: 1, speed: 1.0 + Math.random() * 0.9 };
  enemyGroup.add(e);
  enemies.push(e);
  updateEnemyCount();
}

function updateEnemyCount(){
  document.getElementById('enCount').textContent = enemies.length;
}

for (let i=0;i<14;i++){
  const angle = Math.random() * Math.PI*2;
  const r = 6 + Math.random()*18;
  const x = Math.cos(angle)*r;
  const z = Math.sin(angle)*r - 10;
  spawnEnemy(new THREE.Vector3(x, 0.45, z));
}

let score = 0;
function updateScore(){ document.getElementById('score').textContent = score; }

// Shooting
const raycaster = new THREE.Raycaster();
window.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  shoot();
});

function shoot(){
  raycaster.setFromCamera( new THREE.Vector2(0,0), camera );
  const hits = raycaster.intersectObjects(enemies, false);
  if (hits.length > 0){
    const target = hits[0].object;
    const idx = enemies.indexOf(target);
    if (idx !== -1) {
      enemies.splice(idx,1);
      enemyGroup.remove(target);
      score += 10;
      updateScore();
      updateEnemyCount();
      // small hit effect
      const s = new THREE.SphereGeometry(0.25, 8, 8);
      const mat = new THREE.MeshBasicMaterial({ color: 0xffff66 });
      const p = new THREE.Mesh(s, mat);
      p.position.copy(hits[0].point);
      scene.add(p);
      setTimeout(()=> scene.remove(p), 150);
    }
  } else {
    // bullet trace
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const start = camera.position.clone();
    const end = start.clone().add(dir.multiplyScalar(120));
    const geom = new THREE.BufferGeometry().setFromPoints([start, end]);
    const mat = new THREE.LineBasicMaterial({ color: 0xffff66 });
    const line = new THREE.Line(geom, mat);
    scene.add(line);
    setTimeout(()=> scene.remove(line), 80);
  }
}

// FOV slider
const fovSlider = document.getElementById('fov');
const fovVal = document.getElementById('fovVal');
fovSlider.addEventListener('input', () => {
  const v = Number(fovSlider.value);
  camera.fov = v;
  camera.updateProjectionMatrix();
  fovVal.textContent = v;
});

// Resize
window.addEventListener('resize', onWindowResize);
function onWindowResize(){
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

// Simple AI
function updateEnemies(dt){
  const playerPos = controls.getObject().position;
  for (let i = enemies.length-1; i>=0; i--){
    const e = enemies[i];
    const dir = playerPos.clone().sub(e.position);
    dir.y = 0;
    const dist = dir.length();
    if (dist > 0.6) {
      dir.normalize();
      e.position.addScaledVector(dir, e.userData.speed * dt);
      e.lookAt(playerPos.x, e.position.y, playerPos.z);
    } else {
      // reached player: respawn
      e.position.set((Math.random()-0.5)*40, 0.45, -30 - Math.random()*80);
    }
  }
}

// FPS limiter
const targetFPS = 120;
const minFrameTime = 1000 / targetFPS;
document.getElementById('fpsTarget').textContent = targetFPS;

let lastTime = performance.now();
let fpsCounter = 0;
let fpsTimer = 0;
let lastRenderTime = performance.now();

function animate(now){
  requestAnimationFrame(animate);

  const deltaMs = now - lastTime;
  lastTime = now;
  fpsTimer += deltaMs;
  fpsCounter++;
  if (fpsTimer >= 500) {
    const actualFps = Math.round((fpsCounter / fpsTimer) * 1000);
    document.getElementById('fpsNow').textContent = actualFps;
    fpsCounter = 0;
    fpsTimer = 0;
  }

  const sinceLastRender = now - lastRenderTime;
  if (sinceLastRender < minFrameTime) {
    return;
  }
  lastRenderTime = now;

  const dt = deltaMs / 1000;

  if (controls.isLocked) {
    velocity.x -= velocity.x * 10.0 * dt;
    velocity.z -= velocity.z * 10.0 * dt;

    const dir = new THREE.Vector3();
    if (move.forward) dir.z -= 1;
    if (move.backward) dir.z += 1;
    if (move.left) dir.x -= 1;
    if (move.right) dir.x += 1;
    if (dir.length() > 0) {
      dir.normalize();
      const euler = new THREE.Euler(0, camera.rotation.y, 0, 'YXZ');
      dir.applyEuler(euler);
      velocity.addScaledVector(dir, speed * dt);
    }

    controls.moveRight(velocity.x * dt);
    controls.moveForward(velocity.z * dt);
  }

  updateEnemies(dt);

  renderer.render(scene, camera);
}

requestAnimationFrame(animate);

// initial UI
document.getElementById('fovVal').textContent = camera.fov;
document.getElementById('score').textContent = score;
document.getElementById('enCount').textContent = enemies.length;
