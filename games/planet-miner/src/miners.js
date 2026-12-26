// Little mining machines on the planet, one per Auto Miner level. Only for show.
// Each one rides along with the turning ground while it works, then drives back
// to its home, so all of them stay in view. Everything is instanced: one mesh
// per machine kind, body and tool, plus its ink outline.
import * as THREE from 'three';
import { MINERS } from './config.js';
import { toon, outline } from './models.js';
import { ball, box, join, rod } from './shapes.js';

const SIZE = 0.16;
const WORK = 2.6, DRIVE = 1.1, CYCLE = WORK + DRIVE; // seconds
const POP = 0.5;
const PUFFS = 4; // dust balls per machine
const DEG = Math.PI / 180;

// Home of each machine in order of purchase: latitude, longitude (0 faces the
// viewer) and how far it turns while working, in degrees. Mostly near
// the rim, where they show from the side. The top is left free: on a small screen
// the counter covers it.
const HOMES = [
  [8, 52, 15], [35, -62, -10], [-49, -39, 15], [13, -72, 10], [-13, 53, -15],
  [23, -28, 10], [-34, -2, 15], [-31, -63, -10], [-32, 34, 15], [-10, -68, 15],
];

// --- shapes: a machine is about 1.5 units long, stands on y = 0 and faces +z ---

const METAL = 0xdfe6ee, DARK = 0x5a4a6e, GLASS = 0x9be8ff, GOLD = 0xffd23f;

// A disc with a rounded tread.
export function wheel(r, width) {
  const edge = width * 0.35, points = [new THREE.Vector2(0, -width / 2)];
  for (let i = -2; i <= 2; i++) {
    const a = (i / 2) * (Math.PI / 2), flat = Math.sign(i) * (width / 2 - edge);
    points.push(new THREE.Vector2(r - edge + Math.cos(a) * edge, flat + Math.sin(a) * edge));
  }
  points.push(new THREE.Vector2(0, width / 2));
  return new THREE.LatheGeometry(points, 16).rotateZ(-Math.PI / 2);
}

// A cone pointing down with a spiral ridge.
function screw(r, length) {
  const geo = new THREE.ConeGeometry(r, length, 16, 10).rotateX(Math.PI);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const ridge = 1 + 0.16 * Math.sin(Math.atan2(x, z) * 2 + (y / length) * 16);
    pos.setXYZ(i, x * ridge, y, z * ridge);
  }
  return geo;
}

const wheels = (r = 0.24) => [-1, 1].flatMap((x) => [-0.36, 0.36].flatMap((z) => [
  [wheel(r, 0.22), DARK, x * 0.42, r, z], [ball(0.1), GOLD, x * 0.5, r, z],
]));
const eyes = (y, z, x = 0.17) => [-x, x].flatMap((at) => [
  [ball(0.15), 0xffffff, at, y, z], [ball(0.08), 0x2a1430, at * 1.05, y, z + 0.1],
]);

// `tool` turns or moves around `pivot`; `pose(tool, t, on)` sets it at `t`
// seconds of work, with `on` going from 0 (driving) to 1 (working).
// `rate` is hits per second, for the dust, and `reach` where they land.
const KINDS = [
  { // drill
    body: [...wheels(), [box(0.72, 0.5, 1.05), 0x2ec4b6, 0, 0.5, -0.05], [box(0.6, 0.5, 0.5, 0.16), GLASS, 0, 0.92, -0.2],
      [ball(0.09), 0xff5a4d, 0, 1.24, -0.2], [box(0.3, 0.2, 0.6, 0.08), GOLD, 0, 0.98, 0.42], ...eyes(0.6, 0.45, 0.2)],
    tool: [[rod(0.09, 0.5), METAL, 0, 0.1], [box(0.46, 0.2, 0.46, 0.09), GOLD, 0, -0.18], [screw(0.24, 0.62), METAL, 0, -0.55]],
    pivot: [0, 0.98, 0.82], reach: 0.82, rate: 3,
    pose(tool, t, on) {
      tool.position.y += 0.12 - on * (0.26 + 0.05 * Math.sin(t * 19));
      tool.rotation.y = t * 11;
    },
  },
  { // hammer
    body: [...wheels(), [box(0.72, 0.42, 1.05), 0xff5a7a, 0, 0.46, 0], [box(0.62, 0.56, 0.56, 0.2), 0xfff4dc, 0, 0.88, -0.12],
      ...eyes(0.95, 0.1), [rod(0.03, 0.2), DARK, -0.2, 1.22, -0.2], [ball(0.08), GOLD, -0.2, 1.4, -0.2]],
    tool: [[ball(0.13), GOLD], [rod(0.07, 0.8).rotateX(Math.PI / 2), 0xb9773f, 0, 0, 0.45],
      [box(0.36, 0.72, 0.4, 0.1), METAL, 0, 0, 0.92]],
    pivot: [0.52, 0.62, 0.1], reach: 0.95, rate: 1.55,
    pose(tool, t, on) {
      const s = (t * this.rate) % 1; // lift slowly, strike fast, rest a moment
      const lift = s < 0.12 ? 0 : s < 0.8 ? THREE.MathUtils.smoothstep(s, 0.12, 0.8) : 1 - ((s - 0.8) / 0.2) ** 2;
      tool.rotation.x = 0.28 - 1.35 * (on * lift + (1 - on) * 0.6);
    },
  },
  { // digger
    body: [...wheels(), [box(0.72, 0.46, 1.05), 0x8b6cf0, 0, 0.48, -0.1], [box(0.56, 0.5, 0.5, 0.16), GLASS, 0, 0.9, -0.25],
      [rod(0.09, 0.22), DARK, 0.24, 1.0, -0.55], ...eyes(0.66, 0.38, 0.18),
      ...[-0.25, 0.25].map((x) => [rod(0.06, 0.5).rotateX(Math.PI / 2), GOLD, x, 0.46, 0.75])],
    tool: [[wheel(0.4, 0.2), METAL], [ball(0.13), 0xff5a4d, 0.08], [ball(0.13), 0xff5a4d, -0.08],
      ...[...Array(6).keys()].map((i) => [ball(0.13), GOLD, 0, Math.cos(i * 60 * DEG) * 0.42, Math.sin(i * 60 * DEG) * 0.42])],
    pivot: [0, 0.46, 1.1], reach: 1.25, rate: 3,
    pose(tool, t, on) {
      tool.position.y += 0.1 * (1 - on);
      tool.rotation.x = t * 5;
    },
  },
];

// Overshoots a little before it settles at 1.
export const popIn = (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;

export class Miners {
  constructor() {
    this.list = [];
    const paint = toon(0xffffff, null, true), ink = outline(0.0095);
    const add = (geo, mat, count) => {
      const mesh = new THREE.InstancedMesh(geo, mat, count);
      const line = new THREE.InstancedMesh(geo, ink, 0);
      line.instanceMatrix = mesh.instanceMatrix; // both read the same matrices
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = line.frustumCulled = false; // the machines move
      mesh.count = 0;
      return { mesh, line };
    };
    const each = Math.ceil(MINERS.max / KINDS.length);
    this.kinds = KINDS.map((k) => ({ body: add(join(k.body), paint, each), tool: add(join(k.tool), paint, each) }));
    this.dust = add(new THREE.SphereGeometry(1, 8, 6), toon(0xffffff), MINERS.max * PUFFS);
    this.node = new THREE.Object3D(); // one machine, reused for all
    this.tool = new THREE.Object3D();
    this.puff = new THREE.Object3D();
    this.node.add(this.tool, this.puff);
    this.speed = 1; // see setBoost
    this.dir = new THREE.Vector3();
    this.east = new THREE.Vector3();
    this.side = new THREE.Vector3();
    this.basis = new THREE.Matrix4();
  }

  // Moves to another planet: `planet` is its mesh, which turns around its y axis; `colors` are its palette.
  // No machines until the next setLevel, which places them at once.
  setPlanet(planet, colors) {
    this.planet = planet;
    for (const { mesh, line } of [...this.kinds.flatMap((k) => [k.body, k.tool]), this.dust]) planet.add(mesh, line);
    this.dust.mesh.material.uniforms.mid.value.set(colors.high);
    this.ready = false;
    this.list.length = 0;
    this.setLevel(0);
    this.ready = false;
  }

  // Machines for an Auto Miner level. The first call on a planet places them at once; later ones pop in.
  setLevel(level) {
    const count = Math.min(level, MINERS.max, HOMES.length);
    if (count === this.list.length && this.ready) return;
    this.list.length = Math.min(this.list.length, count);
    while (this.list.length < count) {
      const i = this.list.length;
      this.list.push({
        clock: (i * 0.618 * CYCLE) % WORK, age: this.ready ? 0 : POP, driving: false,
        lon: HOMES[i][1] * DEG - this.planet.rotation.y, from: 0, // on the planet, so it turns along
      });
    }
    const show = ({ mesh, line }, n) => { mesh.count = line.count = n; };
    this.kinds.forEach((k, i) => {
      const n = Math.ceil(Math.max(0, count - i) / KINDS.length);
      show(k.body, n);
      show(k.tool, n);
    });
    show(this.dust, count * PUFFS);
    this.ready = true;
    this.dirty = true;
  }

  // `percent` is the running power-up boost of auto mining.
  setBoost(percent) { this.speed = Math.min(MINERS.topSpeed, 1 + (percent / 100) * MINERS.rush); }

  // `still`: no movement at all, for people who prefer reduced motion.
  frame(dt, still) {
    if (!this.list.length || (still && this.frozen && !this.dirty)) return;
    this.frozen = still;
    this.dirty = false;
    for (let i = 0; i < this.list.length; i++) this.place(i, still ? 0 : dt, still);
    for (const { body, tool } of this.kinds) body.mesh.instanceMatrix.needsUpdate = tool.mesh.instanceMatrix.needsUpdate = true;
    this.dust.mesh.instanceMatrix.needsUpdate = true;
  }

  place(i, dt, still) {
    const m = this.list[i], kind = KINDS[i % KINDS.length], slot = Math.floor(i / KINDS.length);
    const [lat, home, turn] = HOMES[i];
    const { node, tool, puff, dir, east, side } = this;
    m.age = still ? POP : m.age + dt;
    m.clock = (m.clock + dt * this.speed) % CYCLE;
    const t = m.clock, driving = t > WORK;
    if (driving && !m.driving) m.from = m.lon;
    m.driving = driving;
    if (driving) m.lon = THREE.MathUtils.lerp(m.from, home * DEG - this.planet.rotation.y, THREE.MathUtils.smoothstep(t, WORK, CYCLE));
    const on = still ? 1 : THREE.MathUtils.smoothstep(t, 0, 0.3) * (1 - THREE.MathUtils.smoothstep(t, WORK - 0.3, WORK));

    // Stand on the ground, facing west: that is the way back home.
    dir.setFromSphericalCoords(1, (90 - lat) * DEG, m.lon);
    east.set(-Math.cos(m.lon), 0, Math.sin(m.lon));
    this.basis.makeBasis(side.crossVectors(dir, east), dir, east);
    node.quaternion.setFromRotationMatrix(this.basis);
    node.rotateY(turn * DEG * on);
    if (!still) node.rotateX(driving ? Math.sin(t * 22) * 0.05 : Math.sin(t * 40) * 0.012 * on);
    const pop = m.age < POP ? popIn(m.age / POP) : 1;
    node.position.copy(dir).multiplyScalar(this.planet.userData.surface(dir) - 0.012 + (m.age < POP ? 0.25 * (1 - m.age / POP) ** 2 : 0));
    node.scale.setScalar(SIZE * Math.max(0.01, pop));

    tool.position.fromArray(kind.pivot);
    tool.rotation.set(0, 0, 0);
    kind.pose(tool, t, on);
    node.updateMatrixWorld(true);
    const { body, tool: toolMeshes } = this.kinds[i % KINDS.length];
    body.mesh.setMatrixAt(slot, node.matrixWorld);
    toolMeshes.mesh.setMatrixAt(slot, tool.matrixWorld);

    // Dust balls fly up from where the tool lands, spread over the time of a hit.
    for (let j = 0; j < PUFFS; j++) {
      const k = (t * kind.rate / 2 + j / PUFFS) % 1, a = j * 2.4 + i;
      puff.position.set(Math.cos(a) * k * 0.6, 0.05 + k * (1.5 - k) * 1.1, kind.reach + Math.sin(a) * k * 0.45);
      puff.scale.setScalar(still ? 0 : 0.17 * on * Math.sin(Math.PI * Math.sqrt(k)));
      puff.updateMatrixWorld();
      this.dust.mesh.setMatrixAt(i * PUFFS + j, puff.matrixWorld);
    }
  }
}
