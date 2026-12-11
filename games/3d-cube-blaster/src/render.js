// Three.js rendering: instanced cubes, beams from slot cards, particle bursts.
// Built to cope with ~10K cubes and hundreds of shots per second.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PALETTE } from './shapes.js';
import { NUM_SLOTS } from './game.js';

const MAX_PARTICLES = 4000;
const PARTICLE_BUDGET_PER_FRAME = 90; // caps particle spawns when firing very fast
const POP_TIME = 0.16;
const ROUNDED_LIMIT = 4000; // above this many cubes use a plain box (cheaper)
const _m = new THREE.Matrix4();
const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 1000);

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x444455, 1.25));
    const sun = new THREE.DirectionalLight(0xffffff, 1.5);
    sun.position.set(6, 12, 8);
    this.scene.add(sun);
    const rim = new THREE.DirectionalLight(0xffffff, 0.5);
    rim.position.set(-8, -2, -6);
    this.scene.add(rim);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enablePan = false;
    this.controls.enableDamping = true;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.8;

    this.objectGroup = new THREE.Group();
    this.scene.add(this.objectGroup);
    this.roundedGeo = new RoundedBoxGeometry(0.92, 0.92, 0.92, 2, 0.12);
    this.boxGeo = new THREE.BoxGeometry(0.92, 0.92, 0.92);
    this.cubeMat = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0 });
    this.mesh = null;

    // One persistent beam per slot; each shot re-aims it and resets its fade.
    this.beams = [];
    for (let i = 0; i < NUM_SLOTS; i++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ transparent: true, opacity: 0 }));
      line.frustumCulled = false;
      line.visible = false;
      this.scene.add(line);
      this.beams.push({ line, life: 0 });
    }

    this.pops = [];
    this.particleBudget = PARTICLE_BUDGET_PER_FRAME;
    this.initParticles();
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas);
  }

  initParticles() {
    const geo = new THREE.BufferGeometry();
    this.pPos = new Float32Array(MAX_PARTICLES * 3);
    this.pCol = new Float32Array(MAX_PARTICLES * 3);
    this.pVel = new Float32Array(MAX_PARTICLES * 3);
    this.pLife = new Float32Array(MAX_PARTICLES);
    this.pNext = 0;
    geo.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.pCol, 3));
    this.particleMat = new THREE.PointsMaterial({
      size: 0.22, vertexColors: true, transparent: true, depthWrite: false,
    });
    this.particles = new THREE.Points(geo, this.particleMat);
    this.particles.frustumCulled = false;
    this.scene.add(this.particles);
    for (let i = 0; i < MAX_PARTICLES; i++) this.pPos[i * 3 + 1] = -9999;
  }

  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  loadGrid(grid) {
    if (this.mesh) {
      this.objectGroup.remove(this.mesh);
      this.mesh.dispose();
    }
    this.grid = grid;
    this.instanceOf = new Int32Array(grid.size).fill(-1);
    const filled = [];
    for (let i = 0; i < grid.size; i++) if (grid.cells[i] >= 0) filled.push(i);
    const geo = filled.length > ROUNDED_LIMIT ? this.boxGeo : this.roundedGeo;
    this.mesh = new THREE.InstancedMesh(geo, this.cubeMat, filled.length);
    this.offset = new THREE.Vector3((grid.nx - 1) / 2, (grid.ny - 1) / 2, (grid.nz - 1) / 2);
    const color = new THREE.Color();
    filled.forEach((cell, k) => {
      this.instanceOf[cell] = k;
      const [x, y, z] = grid.coords(cell);
      _m.makeTranslation(x - this.offset.x, y - this.offset.y, z - this.offset.z);
      this.mesh.setMatrixAt(k, _m);
      this.mesh.setColorAt(k, color.setHex(PALETTE[grid.cells[cell]].hex));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
    this.objectGroup.add(this.mesh);
    this.pops = [];
    for (const b of this.beams) { b.life = 0; b.line.visible = false; }
    this.pLife.fill(0);

    const maxDim = Math.max(grid.nx, grid.ny, grid.nz);
    this.particleMat.size = 0.22 * Math.max(1, maxDim / 12);
    const dist = maxDim * 2.4 + 4;
    this.camera.position.set(dist * 0.55, dist * 0.45, dist * 0.75);
    this.controls.target.set(0, maxDim * 0.06, 0);
    this.controls.minDistance = maxDim * 1.2;
    this.controls.maxDistance = maxDim * 5;
    this.controls.update();
  }

  cellWorld(cell, out) {
    const [x, y, z] = this.grid.coords(cell);
    out.set(x - this.offset.x, y - this.offset.y, z - this.offset.z);
    return this.objectGroup.localToWorld(out);
  }

  // A world-space point under a screen pixel (used as the beam origin).
  screenToWorld(px, py, depth) {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector3(((px - r.left) / r.width) * 2 - 1, -((py - r.top) / r.height) * 2 + 1, 0.5);
    ndc.unproject(this.camera);
    const dir = ndc.sub(this.camera.position).normalize();
    return this.camera.position.clone().addScaledVector(dir, depth);
  }

  shoot(slot, cell, colorIdx, fromScreen) {
    const target = this.cellWorld(cell, new THREE.Vector3());
    const dist = this.camera.position.distanceTo(target);
    const from = this.screenToWorld(fromScreen.x, fromScreen.y, Math.min(dist * 0.35, 10));
    const beam = this.beams[slot];
    const pos = beam.line.geometry.attributes.position;
    pos.setXYZ(0, from.x, from.y, from.z);
    pos.setXYZ(1, target.x, target.y, target.z);
    pos.needsUpdate = true;
    beam.line.material.color.setHex(PALETTE[colorIdx].hex);
    beam.line.visible = true;
    beam.life = 0.12;
    this.pops.push({ cell, t: 0 });
    this.burst(target, PALETTE[colorIdx].hex);
  }

  burst(pos, hex) {
    const n = Math.min(5, this.particleBudget);
    if (n <= 0) return;
    this.particleBudget -= n;
    const c = new THREE.Color(hex);
    const speed = this.particleMat.size / 0.22;
    for (let k = 0; k < n; k++) {
      const i = this.pNext;
      this.pNext = (this.pNext + 1) % MAX_PARTICLES;
      this.pPos.set([pos.x, pos.y, pos.z], i * 3);
      this.pCol.set([c.r, c.g, c.b], i * 3);
      this.pVel.set([
        (Math.random() - 0.5) * 6 * speed, Math.random() * 5 * speed, (Math.random() - 0.5) * 6 * speed,
      ], i * 3);
      this.pLife[i] = 0.5 + Math.random() * 0.3;
    }
  }

  update(dt) {
    this.controls.update();
    this.particleBudget = PARTICLE_BUDGET_PER_FRAME;

    for (const b of this.beams) {
      if (!b.line.visible) continue;
      b.life -= dt;
      b.line.material.opacity = Math.max(0, b.life / 0.12);
      if (b.life <= 0) b.line.visible = false;
    }

    if (this.mesh && this.pops.length) {
      let w = 0;
      for (let k = 0; k < this.pops.length; k++) {
        const p = this.pops[k];
        p.t += dt;
        const inst = this.instanceOf[p.cell];
        const [x, y, z] = this.grid.coords(p.cell);
        const u = p.t / POP_TIME;
        const scale = u >= 1 ? 0 : u < 0.35 ? 1 + u * 0.8 : (1.28 * (1 - u)) / 0.65;
        _v.set(x - this.offset.x, y - this.offset.y, z - this.offset.z);
        _s.setScalar(Math.max(scale, 0));
        _m.compose(_v, _q.identity(), _s);
        this.mesh.setMatrixAt(inst, _m);
        if (u < 1) this.pops[w++] = p;
      }
      this.pops.length = w;
      this.mesh.instanceMatrix.needsUpdate = true;
    }

    let any = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (this.pLife[i] <= 0) continue;
      any = true;
      this.pLife[i] -= dt;
      this.pVel[i * 3 + 1] -= 14 * dt;
      for (let a = 0; a < 3; a++) this.pPos[i * 3 + a] += this.pVel[i * 3 + a] * dt;
      if (this.pLife[i] <= 0) this.pPos[i * 3 + 1] = -9999;
    }
    if (any) {
      this.particles.geometry.attributes.position.needsUpdate = true;
      this.particles.geometry.attributes.color.needsUpdate = true;
    }

    this.renderer.render(this.scene, this.camera);
  }
}
