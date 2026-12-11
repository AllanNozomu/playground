import * as THREE from 'three';
import { MAP_W, MAP_H, SKY_COLOR, CAMERA } from './config.js';
import { Grid } from './grid.js';
import { buildWorld } from './world.js';
import { Player } from './player.js';
import { CameraRig } from './camera.js';
import { Input } from './input.js';
import { Gear } from './equipment.js';
import { IconRenderer } from './icons.js';
import { GearUI } from './ui.js';
import { Stats } from './stats.js';
import { StatsUI } from './statsui.js';
import { Overlay } from './overlay.js';
import { Combat } from './combat.js';

// ------------------------------------------------------------------ renderer
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(SKY_COLOR);
scene.fog = new THREE.Fog(SKY_COLOR, 40, 90);

const camera = new THREE.PerspectiveCamera(CAMERA.fov, window.innerWidth / window.innerHeight, 0.1, 200);

// -------------------------------------------------------------------- lights
scene.add(new THREE.HemisphereLight(0xdcefff, 0x5a7a3a, 1.4));

const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
const S = 22;
Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 80 });
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);
const SUN_OFFSET = new THREE.Vector3(14, 26, 8);

// --------------------------------------------------------------------- world
// Seed from the URL (?seed=123) so a map can be shared or reloaded; random otherwise.
const params = new URLSearchParams(location.search);
let seed = Number.parseInt(params.get('seed'), 10);
if (!Number.isFinite(seed)) {
  seed = Math.floor(Math.random() * 1e6);
  params.set('seed', seed);
  history.replaceState(null, '', `?${params}`);
}
document.getElementById('seed-label').textContent = `Seed ${seed}`;
document.getElementById('new-map').addEventListener('click', () => {
  location.search = `?seed=${Math.floor(Math.random() * 1e6)}`;
});

const grid = new Grid(MAP_W, MAP_H);
const world = buildWorld(scene, grid, seed);
const stats = new Stats();
const player = new Player(scene, grid, world.spawn, stats);
const rig = new CameraRig(camera, () => player.position);

// Shadow casting for the dynamic characters.
const enableShadows = (o) => o.traverse((c) => { if (c.isMesh) c.castShadow = true; });
enableShadows(player.model.group);
world.creatures.forEach((c) => enableShadows(c.model.group));

// ---------------------------------------------------------- gear + inventory
const gear = new Gear();
for (const id of [
  'iron_helmet', 'straw_hat', 'iron_armor', 'apron', 'iron_greaves', 'skirt', 'leather_boots',
  'sword', 'axe', 'knife', 'hammer', 'wooden_shield', 'iron_shield',
]) gear.add(id);
gear.addEventListener('change', () => {
  player.applyEquipment(gear);
  enableShadows(player.model.group);
});
new GearUI(document.getElementById('side-panel'), gear, new IconRenderer());
new StatsUI(document.getElementById('stats-panel'), stats, gear);

// Run / walk toggle (button + R key). Running is on by default.
const runButton = document.getElementById('run-toggle');
const setRunning = (on) => {
  player.setRunning(on);
  runButton.textContent = on ? 'Run: On' : 'Run: Off';
  runButton.classList.toggle('on', on);
};
runButton.addEventListener('click', (e) => { setRunning(!player.running); e.currentTarget.blur(); });

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyR' && !e.repeat) setRunning(!player.running);
  if (e.code === 'Digit1' || e.code === 'Numpad1') gear.setActiveSet(0);
  if (e.code === 'Digit2' || e.code === 'Numpad2') gear.setActiveSet(1);
});

// -------------------------------------------------------------------- combat
const overlay = new Overlay(document.getElementById('overlay'), camera);
overlay.track(player, 'You', 'self');
for (const c of world.creatures) overlay.track(c, c.name, c.aggressive ? 'hostile' : 'passive');

const combat = new Combat({
  scene, grid, player, stats, gear, overlay, spawn: world.spawn, creatures: world.creatures,
});
const creatureCtx = { player, combat, isFree: (x, z, self) => combat.isFree(x, z, self) };

const input = new Input({
  dom: renderer.domElement, camera, rig, player, grid, scene, creatures: world.creatures, combat,
});

const coords = document.getElementById('coords');
let lastCoords = '';

// ---------------------------------------------------------------------- loop
const clock = new THREE.Clock();

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);

  input.update(dt);
  combat.update(dt);
  player.update(dt);
  for (const c of world.creatures) c.update(dt, creatureCtx);
  stats.regen(dt);
  const tile = player.tile;
  for (const b of world.buildings) b.update(dt, tile);
  rig.update(dt);
  overlay.update(dt, player.position);

  // Keep the shadow frustum centered on the player.
  sun.position.copy(player.position).add(SUN_OFFSET);
  sun.target.position.copy(player.position);

  const zone = world.zoneAt(tile);
  const text = `x ${tile.x}  z ${tile.z}  · ${zone}`;
  if (text !== lastCoords) { coords.textContent = text; lastCoords = text; }

  renderer.render(scene, camera);
}
renderer.setAnimationLoop(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
