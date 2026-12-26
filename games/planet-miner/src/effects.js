// Crit effects: a cartoon lightning bolt, a small spark for auto mining and the shake.
// Everything is built once and reused, so crits never add up or allocate meshes.
import * as THREE from 'three';
import { CRIT_FX } from './config.js';

const LAYERS = [[0x2a1430, 1], [0xffd23f, 0], [0xfff6cf, -0.55]]; // color, grow: ink, body, core
// The zigzag from the top to the tip: distance from the tip and sideways offset, both × length.
const ZIGZAG = [[1, 0.03], [0.66, -0.1], [0.58, 0.09], [0.3, -0.07], [0.23, 0.06], [0, 0]];
const RAYS = 8;

const clamp01 = (t) => Math.min(1, Math.max(0, t));

function starShape() {
  const shape = new THREE.Shape();
  for (let i = 0; i < RAYS * 2; i++) {
    const a = (i * Math.PI) / RAYS, r = i % 2 ? 0.5 : i % 4 ? 0.8 : 1;
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ShapeGeometry(shape);
}
const STAR = starShape();

function ribbon() {
  const geo = new THREE.BufferGeometry(), index = [];
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ZIGZAG.length * 6), 3));
  for (let i = 0; i < ZIGZAG.length - 1; i++) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3);
  geo.setIndex(index);
  return geo;
}

// A bolt with a star where it hits. `size` is { length, width, star, ink, seconds }.
class Bolt {
  constructor(size) {
    this.size = size;
    this.age = Infinity;
    this.group = new THREE.Group();
    this.group.visible = false;
    this.star = new THREE.Group();
    this.points = ZIGZAG.map(() => new THREE.Vector2());
    this.parts = LAYERS.map(([color, grow], i) => {
      // No depth test: flat drawings on top of the scene, in layer order.
      const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false });
      const line = new THREE.Mesh(ribbon(), mat), star = new THREE.Mesh(STAR, mat);
      line.renderOrder = 100 + i;
      star.renderOrder = 110 + i;
      line.frustumCulled = false;
      star.scale.setScalar(size.star + (grow > 0 ? size.ink * 2 : size.star * grow));
      this.star.add(star);
      this.group.add(line);
      return { line, mat, grow };
    });
    this.group.add(this.star);
  }

  // Strikes at a point of the scene, coming from the side: 1 = right, -1 = left.
  start(x, y, side) {
    const { length } = this.size, angle = side * (0.5 + Math.random() * 0.25);
    const dx = Math.sin(angle), dy = Math.cos(angle), flip = Math.random() < 0.5 ? -1 : 1;
    ZIGZAG.forEach(([along, across], i) => {
      const a = along * length, b = across * length * flip * (0.8 + Math.random() * 0.5);
      this.points[i].set(dx * a + dy * b, dy * a - dx * b);
    });
    this.group.position.set(x, y, 0);
    this.star.rotation.z = Math.random() * Math.PI;
    this.age = 0;
  }

  // Writes the ribbons, as wide as `thick` (0 to 1); sharp corners are cut at `reach`.
  shape(thick) {
    const { width, ink } = this.size, p = this.points, last = p.length - 1, reach = 1.8;
    for (const { line, grow } of this.parts) {
      const pos = line.geometry.attributes.position;
      for (let i = 0; i <= last; i++) {
        const a = p[Math.max(0, i - 1)], b = p[i], c = p[Math.min(last, i + 1)];
        const inA = i ? Math.atan2(b.y - a.y, b.x - a.x) : Math.atan2(c.y - b.y, c.x - b.x);
        const outA = i < last ? Math.atan2(c.y - b.y, c.x - b.x) : inA;
        const turn = Math.atan2(Math.sin(outA - inA), Math.cos(outA - inA)) / 2, normal = inA + turn + Math.PI / 2;
        const body = width * (1 - (i / last) * 0.75);
        const half = thick * (grow > 0 ? body + ink : body * (1 + grow)) * Math.min(reach, 1 / Math.cos(turn));
        // The ink also sticks out past the top end.
        const cap = i === 0 && grow > 0 ? -ink * thick : 0, ox = Math.cos(inA) * cap, oy = Math.sin(inA) * cap;
        const nx = Math.cos(normal) * half, ny = Math.sin(normal) * half;
        pos.setXYZ(2 * i, b.x + nx + ox, b.y + ny + oy, 0);
        pos.setXYZ(2 * i + 1, b.x - nx + ox, b.y - ny + oy, 0);
      }
      pos.needsUpdate = true;
    }
  }

  update(dt, calm) {
    if (this.age === Infinity) return;
    const t = this.age / this.size.seconds; // 0 to 1
    this.age += dt;
    this.group.visible = t < 1;
    if (t >= 1) { this.age = Infinity; return; }
    // Shoots down, stays, then gets thin. Calm: only fades in and out.
    const out = clamp01((t - 0.55) / 0.45);
    this.shape(calm ? 1 : 1 - out * out);
    this.star.scale.setScalar(calm ? 1 : t < 0.25 ? 0.4 + 0.8 * (t / 0.25) : 1.2 * (1 - out * out));
    this.star.visible = calm || t > 0.08;
    const joints = calm ? ZIGZAG.length - 1 : Math.ceil(clamp01((t + 0.06) / 0.2) * (ZIGZAG.length - 1));
    for (const { line, mat } of this.parts) {
      line.geometry.setDrawRange(0, joints * 6);
      mat.opacity = calm ? Math.min(1, t / 0.3, (1 - t) / 0.4) : 1;
    }
  }
}

export class CritEffects {
  // `still` is the media query for reduced motion.
  constructor(scene, camera, still) {
    this.camera = camera;
    this.still = still;
    this.bolt = new Bolt(CRIT_FX.bolt);
    this.spark = new Bolt(CRIT_FX.spark);
    scene.add(this.bolt.group, this.spark.group);
    this.sinceBolt = Infinity;
    this.shakeAge = Infinity;
    this.shakeSize = 0;
  }

  // A crit click. Too soon after the last bolt it does nothing: no flicker, no constant shaking.
  // Without `shake` while holding: with crit after crit, the shaking looks like the game stutters.
  strike(x, y, shake = true) {
    if (this.sinceBolt < (this.still.matches ? CRIT_FX.calmGap : CRIT_FX.gap)) return;
    // Crits in quick succession shake less.
    const { size, rest, least } = CRIT_FX.shake;
    this.shakeSize = size * Math.max(least, Math.min(1, this.sinceBolt / rest));
    this.sinceBolt = 0;
    this.shakeAge = shake ? 0 : Infinity;
    this.bolt.start(x, y, x < 0 ? -1 : 1);
  }

  // An auto-mining crit: small, on a random spot of the planet, no shake.
  autoSpark() {
    const a = Math.random() * Math.PI * 2, r = 0.25 + Math.random() * 0.5;
    this.spark.start(Math.cos(a) * r, Math.sin(a) * r, Math.random() < 0.5 ? -1 : 1);
  }

  update(dt) {
    const calm = this.still.matches;
    this.sinceBolt += dt;
    this.bolt.update(dt, calm);
    this.spark.update(dt, calm);
    // The shake moves the camera, so the page, the counters and the click button stay put.
    this.shakeAge += dt;
    const left = calm ? 0 : clamp01(1 - this.shakeAge / CRIT_FX.shake.seconds);
    const swing = this.shakeSize * left * left, t = this.shakeAge * CRIT_FX.shake.speed;
    this.camera.position.x = left && swing * Math.cos(t);
    this.camera.position.y = left && swing * 0.7 * Math.sin(t * 1.3 + 1);
  }
}
