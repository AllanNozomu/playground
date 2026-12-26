// Mining machines on the planet: a little one per Auto Miner level, and big drill rigs with
// the Heavy Auto Miner. Only for show. A little one rides along with the turning ground
// while it works, then drives back to its home, so all of them stay in view. A heavy one
// stays where it stands on the ground and turns around with the planet. Everything is instanced: one mesh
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
const HOMES = [[8, 52, 15], [-10, -68, 15], [-34, -2, 15], [-31, -63, -10], [-32, 34, 15]];

// Where the heavy ones stand: the same, but longitudes on the ground (as of props in config.js), about
// opposite each other so that one is in view. Free of rocks and props on every planet, and of the landmarks.
const HEAVY = [[28, 117, 12], [28, 312, 25]];

// --- shapes: a machine is about 1.5 units long, stands on y = 0 and faces +z ---

const METAL = 0xdfe6ee, DARK = 0x5a4a6e, INK = 0x2a1430, GLASS = 0x9be8ff, GOLD = 0xffd23f;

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
const LITTLE = [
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
const ORANGE = 0xff8a3d, STEEL = 0x6b7a90;
// A drill rig on tracks, like the upgrade's icon.
const RIG = {
  size: 0.28, sink: 0.022, rate: 0.8, puff: 0.12, stays: true,
  body: [
    ...[-0.47, 0.47].flatMap((x) => [
      [box(0.36, 0.46, 1.36, 0.2), DARK, x, 0.23, -0.27],
      ...[-0.72, -0.27, 0.18].map((z) => [wheel(0.15, 0.12), GOLD, x * 1.36, 0.23, z]),
    ]),
    [box(0.96, 0.46, 1.2, 0.12), ORANGE, 0, 0.66, -0.3],
    // Hazard stripes across the back and down its sides.
    [box(1.02, 0.3, 0.62, 0.08), GOLD, 0, 0.82, -0.62],
    ...[-0.36, 0, 0.36].map((x) => [box(0.13, 0.32, 0.66, 0.04).rotateY(0.45), INK, x, 0.83, -0.62]),
    ...[-0.36, -0.16].map((x) => [rod(0.075, 0.26), STEEL, x, 1.06, -0.8]),
    [box(0.62, 0.5, 0.5, 0.14), GLASS, 0, 1.02, -0.12], [box(0.7, 0.14, 0.58, 0.06), ORANGE, 0, 1.3, -0.12], [ball(0.1), 0xff5a4d, 0, 1.42, -0.12],
    // The mast that holds the drill.
    ...[-0.3, 0.3].map((x) => [box(0.13, 1.5, 0.15, 0.05), GOLD, x, 0.95, 0.4]), [box(0.78, 0.2, 0.24, 0.07), ORANGE, 0, 1.66, 0.4],
  ],
  tool: [[rod(0.1, 0.5), STEEL, 0, 0.36], [box(0.5, 0.22, 0.5, 0.09), ORANGE, 0, 0.08], [screw(0.36, 0.95), METAL, 0, -0.48]],
  pivot: [0, 0.98, 0.7], reach: 0.7,
  pose(tool, t) { // presses down slowly and comes up again
    tool.position.y -= 0.12 * Math.cos(t * 1.5) + 0.1;
    tool.rotation.y = t * 3.5;
  },
};
const KINDS = [...LITTLE.map((k) => ({ size: SIZE, sink: 0.012, puff: 0.17, ...k })), RIG];

// Every machine there can be. `slot`: its number among those of its kind.
const SITES = [
  ...HOMES.slice(0, MINERS.max).map((at, i) => ({ at, kind: i % LITTLE.length, slot: Math.floor(i / LITTLE.length), shows: (levels) => levels.auto > i })),
  ...HEAVY.map((at, i) => ({ at, kind: KINDS.indexOf(RIG), slot: i, shows: (levels) => levels.heavyMiner > 0 })),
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
    this.kinds = KINDS.map((k, i) => {
      const each = SITES.filter((site) => site.kind === i).length;
      return { body: add(join(k.body), paint, each), tool: add(join(k.tool), paint, each) };
    });
    this.dust = add(new THREE.SphereGeometry(1, 8, 6), toon(0xffffff), SITES.length * PUFFS);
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
  // No machines until the next setLevels, which places them at once.
  setPlanet(planet, colors) {
    this.planet = planet;
    for (const { mesh, line } of [...this.kinds.flatMap((k) => [k.body, k.tool]), this.dust]) planet.add(mesh, line);
    this.dust.mesh.material.uniforms.mid.value.set(colors.high);
    this.setLevels({});
    this.ready = false;
  }

  // Machines for the levels (by upgrade id). The first call on a planet places them at once; later ones pop in.
  setLevels(levels) {
    const sites = SITES.filter((site) => site.shows(levels));
    if (sites.length === this.list.length && this.ready) return;
    this.list = sites.map((site) => this.list.find((m) => m.site === site) ?? {
      site, clock: (SITES.indexOf(site) * 0.618 * CYCLE) % WORK, age: this.ready ? 0 : POP, driving: false,
      lon: site.at[1] * DEG - (KINDS[site.kind].stays ? 0 : this.planet.rotation.y), from: 0, // on the planet, so it turns along
    });
    const show = ({ mesh, line }, n) => { mesh.count = line.count = n; };
    this.kinds.forEach((k, i) => {
      const n = sites.filter((site) => site.kind === i).length;
      show(k.body, n);
      show(k.tool, n);
    });
    show(this.dust, sites.length * PUFFS);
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
    const m = this.list[i], { slot, at: [lat, home, turn] } = m.site, kind = KINDS[m.site.kind];
    const { node, tool, puff, dir, east, side } = this;
    m.age = still ? POP : m.age + dt;
    m.clock += dt * this.speed;
    if (!kind.stays) m.clock %= CYCLE;
    const t = m.clock, driving = !kind.stays && t > WORK;
    if (driving && !m.driving) m.from = m.lon;
    m.driving = driving;
    if (driving) m.lon = THREE.MathUtils.lerp(m.from, home * DEG - this.planet.rotation.y, THREE.MathUtils.smoothstep(t, WORK, CYCLE));
    const on = still || kind.stays ? 1 : THREE.MathUtils.smoothstep(t, 0, 0.3) * (1 - THREE.MathUtils.smoothstep(t, WORK - 0.3, WORK));

    // Stand on the ground, facing west: that is the way back home.
    dir.setFromSphericalCoords(1, (90 - lat) * DEG, m.lon);
    east.set(-Math.cos(m.lon), 0, Math.sin(m.lon));
    this.basis.makeBasis(side.crossVectors(dir, east), dir, east);
    node.quaternion.setFromRotationMatrix(this.basis);
    node.rotateY(turn * DEG * on);
    if (!still) node.rotateX(driving ? Math.sin(t * 22) * 0.05 : Math.sin(t * 40) * 0.012 * on);
    const pop = m.age < POP ? popIn(m.age / POP) : 1;
    node.position.copy(dir).multiplyScalar(this.planet.userData.surface(dir) - kind.sink + (m.age < POP ? 0.25 * (1 - m.age / POP) ** 2 : 0));
    node.scale.setScalar(kind.size * Math.max(0.01, pop));

    tool.position.fromArray(kind.pivot);
    tool.rotation.set(0, 0, 0);
    kind.pose(tool, t, on);
    node.updateMatrixWorld(true);
    const { body, tool: toolMeshes } = this.kinds[m.site.kind];
    body.mesh.setMatrixAt(slot, node.matrixWorld);
    toolMeshes.mesh.setMatrixAt(slot, tool.matrixWorld);

    // Dust balls fly up from where the tool lands, spread over the time of a hit.
    for (let j = 0; j < PUFFS; j++) {
      const k = (t * kind.rate / 2 + j / PUFFS) % 1, a = j * 2.4 + i;
      puff.position.set(Math.cos(a) * k * 0.6, 0.05 + k * (1.5 - k) * 1.1, kind.reach + Math.sin(a) * k * 0.45);
      puff.scale.setScalar(still ? 0 : kind.puff * on * Math.sin(Math.PI * Math.sqrt(k)));
      puff.updateMatrixWorld();
      this.dust.mesh.setMatrixAt(i * PUFFS + j, puff.matrixWorld);
    }
  }
}
