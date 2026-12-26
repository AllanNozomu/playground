// What some upgrades put on or around the planet: launch pad, satellites, cargo ship, pirates. Only for show.
// The ships fly off and come back: flights.js says when, `fly` below draws it.
import * as THREE from 'three';
import { toon, outline } from './models.js';
import { popIn, wheel } from './miners.js';
import { ball, box, join, rod } from './shapes.js';
import { FLIGHTS } from './config.js';
import { Flight, inWindow } from './flights.js';

// Where the cargo ship's pad stands, on every planet with a spaceship terminal: latitude and possible
// longitudes, in degrees. Rocks and props of a planet must leave 12 degrees free around each.
const CARGO_PAD = { lat: 57, lons: [-75, 58, 130, 205] };

// Which model shows for which upgrade, on the planet where it was bought.
// On the ground: latitude, size and free longitudes; it takes the one that shows best at that
// moment. Keep them clear of HOMES and HEAVY in miners.js and of the rocks and props of the planet.
// In orbit: one satellite or pirate ship per level, each on the next of `orbits`.
const LANDMARKS = {
  launcher: { model: 'launchPad', lat: 57, size: 0.37, lons: [-55, 5, 80, 165, 245] },
  terminal: { model: 'cargoPad', size: 0.33, ...CARGO_PAD },
  satellite: {
    model: 'satellite', size: 0.25, seconds: 24, // for one turn; the same for all, so they stay apart
    // [radius, how far the front passes below the center, how far the right end is raised, start]: in degrees.
    // At the start (0 = right end, 90 = front) all of them show, for reduced motion.
    orbits: [[1.27, 17, 14, 130], [1.29, -22, 6, 11], [1.25, 31, 15, 101], [1.3, 8, 4, 210], [1.26, -30, 28, -11], [1.31, -4, 28, 56], [1.28, -40, -20, -32]],
  },
  // Pirates: one after the other on a wider orbit, the other way round. Exactly two turns of the satellites for one
  // of theirs, and these starts, keep them from flying through a satellite. `ahead`: the nose points along the orbit.
  piracy: {
    model: 'battleship', size: 0.44, seconds: -48, ahead: true,
    orbits: [[1.48, 15, 32, 125], [1.48, 15, 32, 210], [1.48, 15, 32, 30]],
  },
};

const DEG = Math.PI / 180;
const UP = new THREE.Vector3(0, 1, 0);
const POP = 0.5; // seconds
const LINE = 0.0105; // ink line
const FRONT = -35 * DEG; // where a new one on the ground shows best: the planet turns to the right
const WHITE = 0xffffff, RED = 0xff5a4d, GOLD = 0xffc52e, BLUE = 0x58bdf2, SKY = 0x9be8ff;
const SLATE = 0x9a8fc0, NAVY = 0x3f6fe0, GREEN = 0x6fdc5a, DARK = 0x5a4a6e, PURPLE = 0x6a4a9c;
// Where a flight ends, left and right of the counter and above the satellites. Then the bend before it.
const EXITS = { left: [[-0.92, 1.6, 0], [-0.98, 1.22, 0]], right: [[1.02, 1.5, 0], [0.72, 1.24, 0]] };
const SHOT = { every: 7, seconds: 0.3 }; // a pirate cannon flashes, the ships in turn; never often, as flashes can harm
const PUFFS = 48, SMOKE = 1.1; // most smoke puffs at once, and seconds that one lasts
const INK = 0x2a1430; // the plate below a pad: its line on the ground

const disc = (r, h) => wheel(r, h).rotateZ(Math.PI / 2);
const turned = (points) => new THREE.LatheGeometry(new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(14), 18);
const around = (n, part, from = 0) => [...Array(n).keys()].flatMap((i) => part(from + (i / n) * Math.PI * 2));

// Shared by the two pads: the round base and the tower that holds the ship, `z` from the middle.
const pad = (r) => [[disc(r + 0.05, 0.3), INK, 0, -0.15], [disc(r, 0.36), SLATE, 0, -0.09], [disc(r * 0.74, 0.1), GOLD, 0, 0.07]];
const tower = (z) => [[box(0.13, 0.95, 0.13, 0.04), RED, 0, 0.5, z], ...[0.38, 0.72].map((y) => [box(0.08, 0.08, 0.24, 0.03), DARK, 0, y, z + 0.12])];

// About 1 unit high on y = 0, front to +z. `body` stands still, `mover` sways a little
// around `pivot`, `light` is where the red light blinks. A mover with `engines` ([x, z, radius of the
// flame]) flies; `load` is what it takes along and comes back without.
const MODELS = {
  launchPad: {
    body: () => [
      ...pad(0.5), ...tower(-0.36),
    ],
    mover: () => [
      [disc(0.12, 0.14), DARK, 0, 0.05],
      [turned([[0.11, 0.08], [0.19, 0.26], [0.2, 0.48], [0.13, 0.74], [0.001, 0.95]]), WHITE],
      [turned([[0.142, 0.74], [0.1, 0.84], [0.05, 0.94], [0.001, 1]]), RED],
      ...around(4, (a) => [[box(0.06, 0.26, 0.2, 0.03).rotateX(0.35).translate(0, 0.17, 0.2).rotateY(a), RED]], Math.PI / 4),
      ...around(4, (a) => [[ball(0.085).scale(1, 1, 0.5).translate(0, 0.52, 0.18).rotateY(a), BLUE]]),
    ],
    engines: [[0, 0, 0.13]],
    pivot: [0, 0.1, 0.07],
    light: [0, 1.04, -0.36],
  },
  cargoPad: {
    body: () => [
      ...pad(0.6), ...tower(-0.46),
      ...[-0.32, 0.3].flatMap((x, i) => [0, 1, 2].slice(i).map((n) => [disc(0.1, 0.07), GOLD, x, 0.14 + n * 0.065, 0.44])),
    ],
    mover: () => [
      ...[-0.17, 0.17].map((x) => [disc(0.13, 0.18), DARK, x, 0.08]),
      [box(0.58, 0.42, 0.48, 0.12), NAVY, 0, 0.36], [disc(0.14, 0.08).rotateX(Math.PI / 2), GOLD, 0, 0.36, 0.25],
      [box(0.24, 0.4, 0.42, 0.05), RED, -0.4, 0.37], [box(0.24, 0.4, 0.42, 0.05), GREEN, 0.4, 0.37],
      [ball(0.23).scale(1, 1.15, 0.9), WHITE, 0, 0.66, -0.08], [ball(0.16), SKY, 0, 0.72, 0.03],
    ],
    load: () => [
      ...[[-0.2, 0.6, 0.14], [0.2, 0.6, 0.14], [0.02, 0.59, 0.19], [-0.4, 0.6, 0.06], [0.4, 0.6, 0.06]].map(([x, y, z]) => [disc(0.09, 0.07), GOLD, x, y, z]),
    ],
    engines: [[-0.17, 0, 0.13], [0.17, 0, 0.13]],
    pivot: [0, 0.1, -0.02],
    light: [0, 1.04, -0.46],
  },
  satellite: {
    body: () => [
      [box(0.36, 0.46, 0.34, 0.09), GOLD], [rod(0.035, 0.7).rotateZ(Math.PI / 2), DARK],
      ...[-1, 1].flatMap((x) => [[box(0.36, 0.36, 0.06, 0.03), BLUE, x * 0.44], [box(0.035, 0.36, 0.09, 0.015), DARK, x * 0.44]]),
      [turned([[0.03, -0.25], [0.12, -0.28], [0.19, -0.37], [0.15, -0.35], [0.001, -0.31]]), WHITE],
      [ball(0.07).scale(1, 1, 0.5), WHITE, -0.07, 0.08, 0.17],
    ],
    light: [0, 0.3, 0],
  },
  // Its nose points to +x. The same from both sides.
  battleship: {
    body: () => [
      [turned([[0.001, -0.42], [0.17, -0.4], [0.23, -0.2], [0.22, 0.1], [0.13, 0.36], [0.001, 0.46]]).rotateZ(-Math.PI / 2), PURPLE],
      [turned([[0.15, 0.31], [0.1, 0.42], [0.001, 0.52]]).rotateZ(-Math.PI / 2), RED],
      [disc(0.17, 0.12).rotateZ(Math.PI / 2), SLATE, -0.43], // engine
      [box(0.3, 0.1, 0.26, 0.04), RED, -0.12, 0.23], [box(0.07, 0.3, 0.07, 0.03), GOLD, -0.12, 0.4], // deck and mast
      [box(0.36, 0.22, 0.05, 0.02).rotateZ(0.08), INK, -0.32, 0.43], // flag
      ...[-1, 1].flatMap((z) => [
        [box(0.26, 0.07, 0.24, 0.03).rotateY(z * 0.5), RED, -0.34, -0.1, z * 0.25], // wing
        ...skull(0.14).map(([geo, color, x, y, d]) => [geo.translate(x, y, d + 0.21).rotateY(z < 0 ? Math.PI : 0), color, -0.02]),
      ]),
      ...[[0.26, 0.24], [0.2, -0.24]].flatMap(([x, y]) => [ // cannons
        [rod(0.06, 0.26).rotateZ(Math.PI / 2), DARK, x, y], [disc(0.085, 0.07).rotateZ(Math.PI / 2), GOLD, x + 0.17, y],
      ]),
    ],
    fire: () => [[flame([0, 0, 0.13])[0].rotateZ(-Math.PI / 2), WHITE, -0.47]],
    muzzle: [0.55, 0.24, 0],
    light: [-0.12, 0.57, 0],
  },
};

// A skull that looks to +z.
function skull(r) {
  return [
    [ball(r).scale(1, 0.9, 0.5), WHITE, 0, r * 0.2, 0], [box(r * 1.1, r * 0.8, r * 0.6, r * 0.2), WHITE, 0, -r * 0.7, 0],
    ...[-1, 1].map((x) => [ball(r * 0.3).scale(1, 1.1, 0.5), INK, x * r * 0.4, r * 0.1, r * 0.42]),
  ];
}
const flame = ([x, z, r]) => [turned([[0.001, -5 * r], [0.45 * r, -3.2 * r], [r, -1.3 * r], [0.7 * r, 0]]), WHITE, x, 0, z];

// Two flat colors, with the bright one in the middle from every side.
const fire = () => new THREE.ShaderMaterial({
  uniforms: { hot: { value: new THREE.Color(0xfff07a) }, edge: { value: new THREE.Color(0xff8a1f) } },
  vertexShader: `
    varying vec3 n;
    void main() { n = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform vec3 hot, edge;
    varying vec3 n;
    void main() {
      gl_FragColor = vec4(mix(edge, hot, step(0.75, normalize(n).z)), 1.0);
      #include <colorspace_fragment>
    }`,
});

const isOn = (phase, t) => (t * 0.8 + phase) % 1 < 0.55;

export class Landmarks {
  constructor(scene) {
    this.scene = scene;
    this.paint = toon(0xffffff, null, true);
    this.ink = outline(LINE);
    this.lit = toon(0xff4538);
    this.dim = toon(0x9c3a4a);
    this.bulb = ball(0.075);
    this.shapes = {}; // geometry of each model, made when first needed
    this.sets = new Map(); // what stands on each planet, kept for the next visit
    this.clock = 0;
    this.fire = fire();
    this.smoke = new Smoke(scene, this.ink);
    this.at = new THREE.Vector3(); // scratch, for `fly`
    this.way = new THREE.CubicBezierCurve3();
    this.nose = new THREE.Vector3();
    this.basis = new THREE.Matrix4(); // the same, for `sail`
  }

  // Moves to another planet, given as its mesh. Nothing shows until the next setLevels, which places things at once.
  setPlanet(planet) {
    for (const item of this.items ?? []) if (item.orbit) this.scene.remove(item.node);
    this.planet = planet;
    if (!this.sets.has(planet)) this.sets.set(planet, []);
    this.items = this.sets.get(planet);
    for (const item of this.items) {
      item.age = POP;
      item.flight?.park();
      if (item.orbit) this.scene.add(item.node);
    }
    this.smoke.clear();
    this.aloft = false; // whether a ship is off its pad
    this.ready = false;
  }

  // Levels by upgrade id. The first call on a planet places things at once; later ones pop in.
  setLevels(levels) {
    for (const [id, mark] of Object.entries(LANDMARKS)) {
      const count = Math.min(levels[id] || 0, mark.orbits?.length ?? 1);
      for (let i = this.items.filter((item) => item.id === id).length; i < count; i++) this.add(id, mark, i);
    }
    this.ready = true;
  }

  add(id, mark, i) {
    const model = MODELS[mark.model];
    const shape = (this.shapes[mark.model] ??= {
      body: join(model.body()), mover: model.mover && join(model.mover()), load: model.load && join(model.load()),
      flame: model.engines && join(model.engines.map(flame)), fire: model.fire && join(model.fire()),
    });
    const inked = (geo, mat) => new THREE.Mesh(geo, mat).add(new THREE.Mesh(geo, this.ink));
    const node = inked(shape.body, this.paint), light = inked(this.bulb, this.lit);
    node.add(light.translateX(model.light[0]).translateY(model.light[1]).translateZ(model.light[2]));
    const item = { id, node, light, size: mark.size, phase: i * 0.37, age: this.ready ? 0 : POP };
    if (shape.fire) node.add(item.glow = inked(shape.fire, this.fire));
    if (model.muzzle) {
      node.add(item.shot = inked(this.bulb, this.fire));
      item.shot.position.fromArray(model.muzzle);
      item.shot.visible = false;
    }
    if (shape.mover) {
      const ink = outline(LINE); // its own: the line gets thinner with the ship
      const part = (geo, mat) => new THREE.Mesh(geo, mat).add(new THREE.Mesh(geo, ink));
      item.mover = part(shape.mover, this.paint);
      item.mover.position.fromArray(model.pivot);
      node.add(item.mover);
      if (shape.load) item.mover.add(item.load = part(shape.load, this.paint));
      if (shape.flame) {
        item.mover.add(item.flame = part(shape.flame, this.fire));
        item.flame.visible = false;
        Object.assign(item, { flight: new Flight(FLIGHTS.ships[id]), pivot: model.pivot, ink, burn: 0, puffs: 0, exit: EXITS.left });
      }
    }
    if (mark.orbits) {
      const speed = (Math.PI * 2) / mark.seconds;
      if (!this.items.some((other) => other.orbit)) this.clock = 0; // the first one starts in view
      // A new pirate takes the free place nearest to the front. All on one orbit, so only the starts differ.
      const slots = mark.orbits.map((_, n) => n).filter((n) => !this.items.some((other) => other.id === id && other.slot === n));
      const facing = (n) => Math.sin(mark.orbits[n][3] * DEG - this.clock * speed);
      item.slot = mark.ahead && this.ready ? slots.reduce((best, n) => (facing(n) > facing(best) ? n : best)) : slots[0];
      const [radius, below, raised, start] = mark.orbits[item.slot], roll = new THREE.Vector3(0, 0, 1);
      const right = new THREE.Vector3(radius, 0, 0).applyAxisAngle(roll, raised * DEG);
      const front = new THREE.Vector3(0, -Math.sin(below * DEG), Math.cos(below * DEG)).multiplyScalar(radius).applyAxisAngle(roll, raised * DEG);
      const up = mark.ahead && new THREE.Vector3().crossVectors(front, right).normalize();
      item.orbit = { right, front, up, start: start * DEG, speed };
      this.scene.add(node);
    } else item.lon = this.stand(node, mark);
    this.items.push(item);
  }

  // Puts it upright on the ground, on the place nearest to the front, facing south. Returns the longitude.
  stand(node, { lat, lons }) {
    const off = (lon) => Math.abs(Math.atan2(Math.sin(lon * DEG + this.planet.rotation.y - FRONT), Math.cos(lon * DEG + this.planet.rotation.y - FRONT)));
    const lon = lons.reduce((best, l) => (off(l) < off(best) ? l : best)) * DEG;
    const up = new THREE.Vector3().setFromSphericalCoords(1, (90 - lat) * DEG, lon), east = new THREE.Vector3(Math.cos(lon), 0, -Math.sin(lon));
    node.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(east, up, new THREE.Vector3().crossVectors(east, up)));
    node.position.copy(up).multiplyScalar(this.planet.userData.surface(up));
    this.planet.add(node);
    return lon;
  }

  // Moves a ship along its flight. All in the space of its pad, which turns with the planet: so it lands right on it.
  fly(item, dt, still) {
    const { node, mover, load, flame, flight, pivot, ink } = item, { at, way, nose, smoke } = this;
    if (still) {
      flight.park();
      this.aloft = false;
    } else {
      const clear = item.age >= POP && inWindow((item.lon + this.planet.rotation.y) / DEG, FLIGHTS.window) && !this.aloft; // one at a time
      const began = flight.step(dt, clear);
      if (began) this.aloft = flight.busy;
      node.updateWorldMatrix(true, false);
      if (began && (flight.phase === 'launch' || flight.phase === 'landing')) item.exit = at.setFromMatrixPosition(node.matrixWorld).x > -0.15 ? EXITS.right : EXITS.left;
      if (began && flight.phase === 'parked') for (let i = 0; i < 9; i++) this.dust(item, i * 0.7, 1);
    }
    const { phase, t, k, size } = flight, flying = phase === 'launch' || phase === 'landing';
    mover.visible = phase !== 'away';
    mover.position.fromArray(pivot);
    mover.rotation.set(0, 0, still ? 0 : Math.sin(this.clock * 2.2 + item.phase) * 0.035 * flight.sway);
    mover.scale.setScalar(size);
    ink.uniforms.width.value = LINE * Math.min(1, size * 1.5);
    if (phase === 'countdown') mover.position.x += Math.sin(t * 70) * 0.018 * k;
    if (phase === 'parked' && flight.flown && t < 0.35) mover.scale.y = 1 - 0.1 * Math.sin((t / 0.35) * Math.PI); // touchdown
    if (flying) {
      way.v0.fromArray(pivot);
      way.v1.copy(way.v0).setY(pivot[1] + flight.times.rise);
      node.worldToLocal(way.v2.fromArray(item.exit[1]));
      node.worldToLocal(way.v3.fromArray(item.exit[0]));
      way.getPoint(flight.way, mover.position);
      // The nose points along the way out, also when landing: tail first. By hand, as getTangent makes new vectors.
      const s = flight.way, r = 1 - s;
      nose.set(0, 0, 0).addScaledVector(way.v0, -r * r).addScaledVector(way.v1, r * r - 2 * r * s).addScaledVector(way.v2, 2 * r * s - s * s).addScaledVector(way.v3, s * s);
      mover.quaternion.setFromUnitVectors(UP, nose.normalize());
    }
    if (load) { // lands empty, then the coins are loaded again
      const full = phase === 'landing' ? 0 : phase === 'parked' && flight.flown ? popIn(Math.min(1, Math.max(0, (t - 1.2) / POP))) : 1;
      load.visible = full > 0.01;
      load.scale.setScalar(Math.max(0.01, full));
    }

    item.burn = still ? 0 : item.burn + (flight.thrust - item.burn) * Math.min(1, dt * 12);
    flame.visible = item.burn > 0.03;
    flame.scale.set(0.6 + 0.4 * item.burn, Math.max(0.01, item.burn * (1 + 0.16 * Math.sin(this.clock * 47) + 0.08 * Math.sin(this.clock * 31))), 0.6 + 0.4 * item.burn);

    // Smoke: along the ground near the pad, and a trail on the way up. None high up on the way back: the ship would fly into it.
    const low = phase === 'countdown' || (flying && flight.way < 0.08);
    const rate = phase === 'countdown' ? 4 + 16 * k : low ? 18 : phase === 'launch' && size > 0.12 ? 13 : 0;
    item.puffs = rate && !still ? item.puffs + dt * rate : 0;
    for (; item.puffs >= 1; item.puffs--) {
      if (low) this.dust(item, Math.random() * Math.PI * 2, phase === 'countdown' ? 0.5 + 0.5 * k : 1);
      else {
        mover.updateMatrix();
        node.localToWorld(at.set((Math.random() - 0.5) * 0.2, -0.45, 0).applyMatrix4(mover.matrix));
        smoke.add(at, nose.set((Math.random() - 0.5) * 0.12, -0.05, 0), item.size * 0.2 * size);
      }
    }
  }

  // A pirate at angle `a` of its orbit: nose ahead, rocking a little, engine flickering, now and then a shot.
  sail({ node, orbit, glow, shot, slot, phase }, a, still) {
    const { at, nose, basis, clock } = this;
    nose.set(0, 0, 0).addScaledVector(orbit.right, Math.sin(a)).addScaledVector(orbit.front, -Math.cos(a)).multiplyScalar(Math.sign(orbit.speed)).normalize();
    node.quaternion.setFromRotationMatrix(basis.makeBasis(nose, orbit.up, at.crossVectors(nose, orbit.up)));
    if (!still) node.rotateX(Math.sin(clock * 0.8 + phase * 9) * 0.12);
    glow.scale.x = still ? 1 : 1 + 0.1 * Math.sin(clock * 9 + phase * 9);
    const k = (clock % SHOT.every) / SHOT.seconds;
    shot.visible = !still && k < 1 && Math.floor(clock / SHOT.every) % LANDMARKS.piracy.orbits.length === slot;
    if (shot.visible) shot.scale.setScalar(0.2 + 1.5 * Math.sin(Math.PI * k));
  }

  // A puff that rolls away from the pad in direction `a`.
  dust({ node, size }, a, strength) {
    const x = Math.cos(a), z = Math.sin(a), { at, nose } = this;
    node.localToWorld(at.set(x * 0.3, 0.16, z * 0.3));
    node.localToWorld(nose.set(x * 1.1, 0.45, z * 1.1)).sub(at).multiplyScalar(strength);
    this.smoke.add(at, nose, size * (0.12 + Math.random() * 0.08) * (0.5 + strength / 2));
  }

  // `still`: no movement at all, for people who prefer reduced motion.
  frame(dt, still) {
    if (!still) this.clock += dt;
    const t = this.clock;
    for (const item of this.items) {
      const { node, mover, orbit, phase } = item;
      item.age = still ? POP : Math.min(POP, item.age + dt);
      node.scale.setScalar(item.size * Math.max(0.01, popIn(item.age / POP)));
      item.light.material = still || isOn(phase, item.flight?.phase === 'countdown' ? t * 4 : t) ? this.lit : this.dim;
      if (mover) this.fly(item, dt, still);
      if (orbit) {
        const a = orbit.start - t * orbit.speed; // the front moves to the right, as the planet does
        node.position.set(0, 0, 0).addScaledVector(orbit.right, Math.cos(a)).addScaledVector(orbit.front, Math.sin(a));
        if (orbit.up) this.sail(item, a, still);
        else node.rotation.set(0.25, -0.35, 0.3 + (still ? 0 : Math.sin(t * 0.9 + phase * 9) * 0.12));
      }
    }
    if (still) this.smoke.clear();
    else this.smoke.frame(dt);
  }
}

// Round puffs in the scene, all in one mesh; a new one takes the place of the oldest.
class Smoke {
  constructor(scene, ink) {
    const geo = new THREE.SphereGeometry(1, 12, 9);
    this.mesh = new THREE.InstancedMesh(geo, toon(0xfff6e6), PUFFS);
    this.line = new THREE.InstancedMesh(geo, ink, 0);
    this.line.instanceMatrix = this.mesh.instanceMatrix; // both read the same matrices
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = this.line.frustumCulled = false;
    this.list = Array.from({ length: PUFFS }, () => ({ at: new THREE.Vector3(), velocity: new THREE.Vector3(), size: 0, age: SMOKE }));
    this.next = 0;
    this.matrix = new THREE.Matrix4();
    scene.add(this.mesh, this.line);
    this.clear();
  }

  add(at, velocity, size) {
    const puff = this.list[this.next];
    this.next = (this.next + 1) % PUFFS;
    puff.at.copy(at);
    puff.velocity.copy(velocity);
    puff.size = size;
    puff.age = 0;
  }

  clear() {
    for (const puff of this.list) puff.age = SMOKE;
    this.mesh.count = this.line.count = 0;
  }

  frame(dt) {
    let n = 0;
    for (const puff of this.list) {
      if (puff.age >= SMOKE) continue;
      puff.age += dt;
      const k = Math.min(1, puff.age / SMOKE), s = puff.size * Math.sin(Math.PI * Math.sqrt(k));
      if (s < 0.001) continue;
      puff.velocity.multiplyScalar(Math.max(0, 1 - dt * 2.2)); // slows down
      puff.at.addScaledVector(puff.velocity, dt);
      this.mesh.setMatrixAt(n++, this.matrix.makeScale(s, s, s).setPosition(puff.at));
    }
    this.mesh.count = this.line.count = n;
    if (n) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
