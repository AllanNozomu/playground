// The 3D view: scene, squash on click and flying ore chunks.
import * as THREE from 'three';
import { buildPlanet, buildStars, chunkMaker } from './models.js';
import { Miners } from './miners.js';
import { Landmarks } from './landmarks.js';
import { CritEffects } from './effects.js';

export const PLANET_FILL = 0.68; // planet diameter / shorter side of the stage
const MAX_CHUNKS = 120;
const AUTO_GAP = 300; // ms between chunks of auto mining, at least: more would clutter the planet
const still = matchMedia('(prefers-reduced-motion: reduce)');

export class PlanetView {
  constructor(canvas, planet) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
    this.camera.position.z = 5;

    this.tilt = new THREE.Group();
    this.tilt.rotation.z = 0.3;
    this.miners = new Miners();
    this.landmarks = new Landmarks(this.scene);
    this.scene.add(this.tilt, ...buildStars());
    this.chunks = [];
    this.looks = new Map(); // what was built for each planet, kept for the next visit
    this.setPlanet(planet);
    this.ray = new THREE.Raycaster();
    this.effects = new CritEffects(this.scene, this.camera, still);

    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.resize();
    let last = performance.now();
    this.renderer.setAnimationLoop(() => {
      const now = performance.now();
      this.frame(Math.min(0.05, (now - last) / 1000));
      last = now;
    });
  }

  // Shows another entry of PLANETS. Call setLevels after it: a new planet starts without machines and landmarks.
  setPlanet(planet) {
    if (planet === this.shown) return;
    this.shown = planet;
    if (!this.looks.has(planet)) this.looks.set(planet, { mesh: buildPlanet(planet), makeChunk: chunkMaker(planet.colors) });
    const { mesh, makeChunk } = this.looks.get(planet);
    this.tilt.clear();
    this.tilt.add(mesh);
    this.planet = mesh;
    this.makeChunk = makeChunk;
    this.miners.setPlanet(mesh, planet.colors);
    this.landmarks.setPlanet(mesh);
    for (const { mesh: chunk } of this.chunks) this.scene.remove(chunk);
    this.chunks = [];
    this.squash = 0;
  }

  // Shows what the levels (by upgrade id) put on the planet. New things pop in, except on the first call after setPlanet.
  setLevels(levels) {
    this.miners.setLevels(levels);
    this.landmarks.setLevels(levels);
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    const unit = 2 / (PLANET_FILL * Math.min(w, h)); // world units per CSS pixel
    this.camera.right = (w / 2) * unit;
    this.camera.left = -this.camera.right;
    this.camera.top = (h / 2) * unit;
    this.camera.bottom = -this.camera.top;
    this.camera.updateProjectionMatrix();
  }

  // A click at a position in the window: squash and throw chunks from there; a crit adds a bolt.
  // `held`: one of many a second.
  hit(clientX, clientY, amount, crit, held) {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, 1 - ((clientY - r.top) / r.height) * 2);
    this.ray.setFromCamera(ndc, this.camera);
    const point = this.ray.intersectObject(this.planet, false)[0]?.point;
    if (!held || this.squash < 0.2) this.squash = 1; // held clicks come faster than it swings back
    // The button is a circle but the planet is bumpy, so its rim can miss.
    this.burst(point || new THREE.Vector3(ndc.x * this.camera.right, ndc.y * this.camera.top, 0), amount);
    if (crit) this.effects.strike(ndc.x * this.camera.right, ndc.y * this.camera.top, !held);
  }

  // An auto-click: chunks from a random spot on the visible side.
  autoHit() {
    const now = performance.now();
    if (now - (this.autoAt ?? -Infinity) < AUTO_GAP) return;
    this.autoAt = now;
    const dir = new THREE.Vector3().randomDirection();
    dir.z = Math.abs(dir.z);
    this.burst(dir, 2);
  }

  burst(point, amount) {
    if (still.matches) return;
    const out = point.clone().normalize();
    for (let i = 0; i < amount && this.chunks.length < MAX_CHUNKS; i++) {
      const mesh = this.makeChunk(i);
      mesh.position.copy(point);
      mesh.rotation.set(Math.random() * 6, Math.random() * 6, 0);
      const velocity = out.clone().multiplyScalar(0.9 + Math.random() * 0.8);
      velocity.x += (Math.random() - 0.5) * 1.4;
      velocity.y += 0.5 + Math.random() * 0.8;
      this.chunks.push({ mesh, velocity, size: 0.03 + Math.random() * 0.04, life: 1 });
      this.scene.add(mesh);
    }
  }

  frame(dt) {
    if (!still.matches) {
      this.planet.rotation.y += dt * 0.12;
      this.squash = Math.max(0, this.squash - dt * 6);
    } else this.squash = 0;
    this.miners.frame(dt, still.matches);
    this.tilt.scale.set(1 + this.squash * 0.035, 1 - this.squash * 0.07, 1);
    this.landmarks.frame(dt, still.matches);

    this.chunks = this.chunks.filter((c) => {
      c.life -= dt * 1.3;
      if (c.life <= 0) { this.scene.remove(c.mesh); return false; }
      c.velocity.y -= dt * 3.5;
      c.mesh.position.addScaledVector(c.velocity, dt);
      c.mesh.rotation.x += dt * 6;
      c.mesh.rotation.y += dt * 4;
      c.mesh.scale.setScalar(c.size * Math.min(1, c.life * 2));
      return true;
    });
    this.effects.update(dt);
    this.renderer.render(this.scene, this.camera);
  }
}
