// Three.js view of the city: fixed isometric camera with four 90° views,
// zoom and pan, instanced terrain/roads/trees, and buildings merged per chunk.

import * as THREE from 'three';
import { N, G_FIELD, G_PARK, G_PLAZA } from './growth.js';
import { hash01 } from './rng.js';
import { kindsWith } from './kinds/index.js';
import { fieldLots, pastureAnimals, ORCHARD, PASTURE } from './kinds/fields.js';
import { makeMaterials, getModel, modelKey, modelHeight, GLYPHS, SITE, pixelText } from './models.js';
import * as F from './figures.js';
import { SHIRTS, SKIN } from './figures.js';

const PITCH = THREE.MathUtils.degToRad(32);
export const MAX_ZOOM = 16;      // how close you can get
const VIEW_H = 30;            // world units visible vertically at zoom 1
const CHUNK = 16;
const NC = Math.ceil(N / CHUNK);
const CHUNK_BUDGET = 8;
const GC = 8, NGC = Math.ceil(N / GC);                // ground pieces: smaller than building chunks, they cost no draw calls
const GROUND_LAYERS = ['tiles', 'water', 'shores', 'roads', 'marks', 'bridges', 'rails', 'props', 'crowns', 'pines', 'trunks'];                               // ms of chunk rebuilding per frame
const COS4 = [1, 0, -1, 0], SIN4 = [0, 1, 0, -1];   // quarter turns about y (three.js rotateY)
const ANIM_MS = 420;
const MAX_ANIMATED = 160;     // beyond this, big jumps just snap into place
const HALF = N / 2;

// Road levels (growth.js): 1 dirt, 2 paved, 3 avenue, 4 boulevard. The highway is
// drawn separately (drawHighway).
// Dirt next to fields is drawn as a gravel farm lane, paved streets in the old
// town as cobblestones.
const ROAD_COL = [null, '#c9a874', '#5d6168', '#4a4e55', '#50545b'];
const ROAD_W = [0, 0.42, 0.62, 0.74, 0.96];
// Boats on the water, and umbrellas and people on the beach, come with the town, a few at a time: the share of boat spots
// in use grows smoothly (on a log scale) from 100 to 200,000 people, in 48 small steps.
// Road bridges get better as the town grows: 0 wood, 1 stone, 2 concrete with lamps,
// 3 steel truss (avenues, and some others in a big city).
const bridgeStage = (pop) => (pop < 4000 ? 0 : pop < 15000 ? 1 : pop < 60000 ? 2 : 3);
const boatShare = (pop) => Math.round(Math.min(1, Math.max(0, Math.log(pop / 100) / Math.log(2000))) ** 1.3 * 48) / 48;
const GRAVEL = '#b8b2a5', COBBLE = '#9c9a94', OLD_TOWN_R = 10, OLD_TOWN_PAVED = 30000; // stone streets until the city paves them
const pick3 = (arr, n) => arr[((n % arr.length) + arr.length) % arr.length];
// Street life colours, and the one person size used everywhere (about 0.1 tall).
// The drawer figures.js figures draw into here: boxes in an instanced layer. Balls,
// cylinders and bars become boxes too.
function drawer(w) {
  let ox = 0, oz = 0, r = 0, c = 1, s = 0;
  const D = {
    box(wd, h, d, x, y, z, col, rot = 0) { w.put(ox + x * c + z * s, y + h / 2, oz - x * s + z * c, wd, h, d, col, r + rot); },
    cyl(rt, rb, h, x, y, z, col) { D.box(rt + rb, h, rt + rb, x, y, z, col); },
    sphere(rad, x, y, z, col) { D.box(rad * 1.6, rad * 1.6, rad * 1.6, x, y - rad * 0.8, z, col); },
    beam(x1, y1, z1, x2, y2, z2, rad, col) {
      const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1, mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
      const ex = dx * c + dz * s, ez = -dx * s + dz * c;
      w.put(ox + mx * c + mz * s, (y1 + y2) / 2, oz - mx * s + mz * c, Math.hypot(dx, dy, dz), rad * 2, rad * 2, col, Math.atan2(-ez, ex), 0, Math.atan2(dy, Math.hypot(dx, dz)));
    },
    at(x, z, rot, fn) {
      const saved = [ox, oz, r];
      [ox, oz] = [ox + x * c + z * s, oz - x * s + z * c];
      r += rot; c = Math.cos(r); s = Math.sin(r);
      try { fn(); } finally { [ox, oz, r] = saved; c = Math.cos(r); s = Math.sin(r); }
    },
  };
  return D;
}
const PAVED_LOT = new Set(kindsWith('lot', 'paved')), INDUSTRIAL_LOT = new Set(kindsWith('lot', 'industrial')); // src/kinds/: `lot`

// The top part of a tower model, in its own coordinates: the highest roof that is
// more than a spire, and the area within half a tile of that height. Towers come in
// pairs, setbacks and terraces, so the bounding box alone puts ads beside them, in
// the air. Cached per model (models are shared by modelKey).
const TOP_CACHE = new WeakMap();
const UP_RAY = new THREE.Raycaster(), RAY_DOWN = new THREE.Vector3(0, -1, 0), RAY_FROM = new THREE.Vector3(), RAY_MAT = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
function roofProbe(m) {
  const meshes = ['plain', 'wall', 'glass'].filter((k) => m[k]).map((k) => new THREE.Mesh(m[k], RAY_MAT)), hits = [];
  return (lx, lz, from) => {
    UP_RAY.set(RAY_FROM.set(lx, from, lz), RAY_DOWN);
    hits.length = 0;
    for (const me of meshes) UP_RAY.intersectObject(me, false, hits);
    return hits.length ? Math.max(...hits.map((h) => h.point.y)) : null;
  };
}
function towerTop(m, box) {
  if (TOP_CACHE.has(m)) return TOP_CACHE.get(m);
  const probe = roofProbe(m), S = 0.08, cells = [];
  for (let lx = box.min.x + S / 2; lx < box.max.x; lx += S) for (let lz = box.min.z + S / 2; lz < box.max.z; lz += S) {
    const y = probe(lx, lz, box.max.y + 1);
    if (y !== null) cells.push([lx, lz, y]);
  }
  const levels = [...new Set(cells.map((c) => Math.round(c[2] * 20) / 20))].sort((a, b) => b - a);
  const roof = levels.find((L) => cells.filter((c) => Math.abs(c[2] - L) < 0.06).length >= 6) ?? box.max.y;
  const part = cells.filter((c) => c[2] >= roof - 0.5);
  const top = part.length
    ? { x0: Math.min(...part.map((c) => c[0])) - S / 2, x1: Math.max(...part.map((c) => c[0])) + S / 2, z0: Math.min(...part.map((c) => c[1])) - S / 2, z1: Math.max(...part.map((c) => c[1])) + S / 2, roof }
    : { x0: box.min.x, x1: box.max.x, z0: box.min.z, z1: box.max.z, roof: box.max.y };
  TOP_CACHE.set(m, top);
  return top;
}

const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const easeOutBack = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;

const START_CAPACITY = 1024;  // instance slots per layer at first; layers grow to fit the city

function instanced(geo, mat, { cast = false, receive = true } = {}, count = START_CAPACITY) {
  const m = new THREE.InstancedMesh(geo, mat, count);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.castShadow = cast;
  m.receiveShadow = receive;
  m.count = 0;
  m.frustumCulled = false;
  return m;
}

// Fills one InstancedMesh per sync. Instances go into plain arrays first, so the
// mesh can be swapped for a bigger one when the city outgrows it.
class Writer {
  constructor(mesh) { this.mesh = mesh; this.mats = []; this.cols = []; this.m = new THREE.Matrix4(); this.c = new THREE.Color(); this.s = new THREE.Vector3(); this.e = new THREE.Euler(); }
  // rotX / rotZ tilt the piece (highway ramps); rotY turns it.
  put(x, y, z, sx, sy, sz, color, rotY = 0, rotX = 0, rotZ = 0) {
    if (rotX || rotZ) this.m.makeRotationFromEuler(this.e.set(rotX, rotY, rotZ, 'YXZ'));
    else this.m.makeRotationY(rotY);
    this.m.scale(this.s.set(sx, sy, sz)).setPosition(x, y, z);
    this.mats.push(...this.m.elements);
    this.c.set(color);
    this.cols.push(this.c.r, this.c.g, this.c.b);
  }
  // Returns the mesh to use from now on: the same one, or a bigger replacement.
  done() {
    const n = this.mats.length / 16;
    let mesh = this.mesh;
    if (n > mesh.instanceMatrix.count) {
      const bigger = instanced(mesh.geometry, mesh.material, { cast: mesh.castShadow, receive: mesh.receiveShadow }, Math.ceil(n * 1.25));
      mesh.parent.add(bigger);
      mesh.removeFromParent();
      mesh.dispose(); // frees the old instance buffers; geometry and material are shared with the new mesh
      mesh = bigger;
    }
    mesh.instanceMatrix.array.set(this.mats);
    if (n) {
      mesh.setColorAt(0, this.c); // creates instanceColor at the mesh's capacity
      mesh.instanceColor.array.set(this.cols);
      mesh.instanceColor.needsUpdate = true;
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    return mesh;
  }
}

// True if a field touches tile (x, y), counting diagonals.
function nearField(st, x, y) {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const nx = x + dx, ny = y + dy;
    if (nx >= 0 && ny >= 0 && nx < N && ny < N && st.ground[nx + ny * N] === G_FIELD) return true;
  }
  return false;
}

export class CityView {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1));
    // Shadows start off (lighter on memory); the toolbar button turns them on.
    this.renderer.shadowMap.enabled = false;
    this.shadows = false;
    // The sun never moves, so shadows are only redrawn when the city changes.
    this.renderer.shadowMap.autoUpdate = false;
    this.needsRender = true;   // camera moved: redraw the view
    this.sceneChanged = true;  // city changed: redraw the view and the shadows
    this.ready = false;        // no drawing until shaders are compiled (see warmup)
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.0;

    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 1000);
    this.target = new THREE.Vector3(0, 0, 0);
    this.yaw = Math.PI / 4;
    this.yawTo = this.yaw;
    this.view = 0;
    this.zoom = 1.25;

    this.mats = makeMaterials();
    this.keys = new Map();       // building id -> model key currently shown
    this.shown = new Map();      // building id -> building copy currently shown
    this.anims = new Map();      // building id -> {group, t0, s0, remove}
    this.dirty = new Set();
    this.urgent = new Set();     // dirty chunks to rebuild this frame: a building in them starts or ends its animation
    this.chunks = [];
    this.byChunk = Array.from({ length: NC * NC }, () => new Map()); // chunk -> (building id -> building shown)
    this.fields = new Map();     // field pseudo-building id ('f' + tile) -> [model key, the one shown]
    this.fieldTally = { cows: 0, horses: 0 };

    this.setupLights();
    this.setupStatic();
    this.setupInput();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.renderer.setAnimationLoop((t) => this.frame(t));
  }

  setupLights() {
    this.scene.add(new THREE.HemisphereLight('#dff1ff', '#7a6a4f', 0.75));
    const sun = new THREE.DirectionalLight('#fff1d6', 2.2);
    sun.position.set(-60, 110, 45);
    sun.castShadow = false;
    this.sun = sun;
    sun.shadow.mapSize.set(2048, 2048);
    const s = sun.shadow.camera;
    s.left = s.bottom = -N * 0.72; s.right = s.top = N * 0.72; s.near = 1; s.far = 320;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun, sun.target);
  }

  setupStatic() {
    const plain = new THREE.MeshLambertMaterial({ flatShading: true });
    // The diorama slab the city sits on.
    const slab = new THREE.Mesh(new THREE.BoxGeometry(N, 3, N), [
      plain.clone(), plain.clone(), plain.clone(), plain.clone(), plain.clone(), plain.clone(),
    ]);
    slab.material.forEach((m, i) => m.color.set(i === 2 ? '#6f5a3f' : i === 3 ? '#3e3122' : '#7d6345'));
    slab.position.y = -0.25 - 1.5;
    slab.receiveShadow = true;
    this.scene.add(slab);

    // One shared material for every instanced layer, so they share one shader program.
    const flat = new THREE.MeshLambertMaterial({ flatShading: true });
    const tileMat = flat;
    this.tiles = instanced(new THREE.BoxGeometry(1, 1, 1), tileMat);
    // The land half of a diagonal shore tile: a triangular prism, land in the
    // -x/+z corner when not turned (water to the north and east).
    const tri = new THREE.BufferGeometry();
    const P = [[-0.5, 0.5], [-0.5, -0.5], [0.5, 0.5]], v = [];
    const tp = (i, y) => [P[i][0], y, P[i][1]];
    v.push(...tp(0, 0.5), ...tp(2, 0.5), ...tp(1, 0.5));                           // top
    v.push(...tp(0, -0.5), ...tp(1, -0.5), ...tp(2, -0.5));                        // bottom
    for (let i = 0; i < 3; i++) {                                                   // sides
      const j = (i + 1) % 3;
      v.push(...tp(j, -0.5), ...tp(i, -0.5), ...tp(i, 0.5), ...tp(j, -0.5), ...tp(i, 0.5), ...tp(j, 0.5));
    }
    tri.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    tri.computeVertexNormals();
    this.shores = instanced(tri, flat);
    this.scene.add(this.shores);
    this.water = instanced(new THREE.BoxGeometry(1, 0.04, 1),
      new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.88 }));
    this.roads = instanced(new THREE.BoxGeometry(1, 1, 1), flat);
    this.marks = instanced(new THREE.BoxGeometry(1, 1, 1), flat);
    this.bridges = instanced(new THREE.BoxGeometry(1, 1, 1), flat, { cast: true });
    const leaf = flat;
    this.crowns = instanced(new THREE.IcosahedronGeometry(0.2, 0), leaf, { cast: true });
    this.pines = instanced(new THREE.ConeGeometry(0.17, 0.5, 6), leaf, { cast: true });
    this.trunks = instanced(new THREE.CylinderGeometry(0.03, 0.04, 0.2, 5), flat);
    this.rails = instanced(new THREE.BoxGeometry(1, 1, 1), flat, { cast: true });
    this.props = instanced(new THREE.BoxGeometry(1, 1, 1), flat, { cast: true }); // street lamps, bus stops, barriers
    this.scene.add(this.rails, this.props);
    this.scene.add(this.tiles, this.water, this.roads, this.marks, this.bridges, this.crowns, this.pines, this.trunks);

    for (let i = 0; i < NC * NC; i++) {
      const g = new THREE.Group();
      this.scene.add(g);
      this.chunks.push(g);
    }
    this.animGroup = new THREE.Group();
    this.scene.add(this.animGroup);
  }

  // Turns shadows on or off. Off frees the shadow map's GPU memory and skips the
  // extra shadow pass; three.js rebuilds the map when they come back on.
  setShadows(on) {
    this.shadows = on;
    this.renderer.shadowMap.enabled = on;
    this.sun.castShadow = on;
    if (!on) {
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    // Shadow code is compiled into the shaders, so every material needs rebuilding.
    const mats = new Set(Object.values(this.mats));
    this.scene.traverse((o) => { for (const m of [o.material].flat()) if (m) mats.add(m); });
    for (const m of mats) m.needsUpdate = true;
    this.sceneChanged = true;
  }

  // Highlights one building: a glowing copy over it and an outline that shows
  // through other buildings, and moves the view to it. null removes it.
  setHighlight(b) {
    if (this.highlight) {
      this.scene.remove(this.highlight);
      this.highlight.traverse((o) => { if (o.isLineSegments) { o.geometry.dispose(); o.material.dispose(); } });
      this.highlight = null;
    }
    this.needsRender = true;
    if (!b) return;
    this.hlMat ??= new THREE.MeshBasicMaterial({
      color: '#ffd23f', transparent: true, opacity: 0.55, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, // drawn over the building itself
    });
    const model = getModel(b);
    const g = new THREE.Group();
    const box = new THREE.Box3();
    for (const k of ['plain', 'wall', 'glass']) {
      if (!model[k]) continue;
      model[k].computeBoundingBox();
      box.union(model[k].boundingBox);
      g.add(new THREE.Mesh(model[k], this.hlMat));
    }
    const size = box.getSize(new THREE.Vector3()).addScalar(0.15);
    const outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(size.x, size.y, size.z)),
      new THREE.LineBasicMaterial({ color: '#ff9f1c', depthTest: false, transparent: true }),
    );
    box.getCenter(outline.position);
    outline.renderOrder = 10;
    g.add(outline);
    this.placeMatrix(b, g);
    this.scene.add(g);
    this.highlight = g;
    this.target.set(g.position.x, 0, g.position.z);
  }

  // Marks a set of buildings (a statistics row): each glows, with an outline and a
  // pin above it that show through other buildings. The view stays where it is.
  // null or [] removes them.
  // Statistics picks: highlights, outlines and pins (not this.marks, the road markings).
  setMarks(list) {
    if (this.statMarks) {
      this.scene.remove(this.statMarks);
      this.statMarks.traverse((o) => { if (o.isLineSegments) o.geometry.dispose(); else if (o.isInstancedMesh) o.dispose(); }); // model geometry is shared: kept
      this.statMarks = null;
    }
    this.needsRender = true;
    if (!list?.length) return;
    this.hlMat ??= new THREE.MeshBasicMaterial({
      color: '#ffd23f', transparent: true, opacity: 0.55, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    });
    this.markLine ??= new THREE.LineBasicMaterial({ color: '#ff9f1c', depthTest: false, transparent: true });
    // Any number of buildings in a few draw calls: the glow is one InstancedMesh per
    // shared model geometry (getModel caches them), and every outline and pin is in
    // one merged line geometry, in world coordinates.
    const all = new THREE.Group(), byGeo = new Map(), lines = [], o = new THREE.Object3D();
    const box = new THREE.Box3(), size = new THREE.Vector3(), c = new THREE.Vector3(), p = new THREE.Vector3();
    const push = (x, y, z) => { p.set(x, y, z).applyMatrix4(o.matrix); lines.push(p.x, p.y, p.z); };
    for (const b of list) {
      const model = getModel(b);
      this.placeMatrix(b, o);
      o.updateMatrix();
      box.makeEmpty();
      for (const k of ['plain', 'wall', 'glass']) {
        const geo = model[k];
        if (!geo) continue;
        if (!geo.boundingBox) geo.computeBoundingBox();
        box.union(geo.boundingBox);
        (byGeo.get(geo) || byGeo.set(geo, []).get(geo)).push(o.matrix.clone());
      }
      box.getSize(size).addScalar(0.1).multiplyScalar(0.5);
      box.getCenter(c);
      const X = [c.x - size.x, c.x + size.x], Y = [c.y - size.y, c.y + size.y], Z = [c.z - size.z, c.z + size.z];
      for (const i of [0, 1]) for (const j of [0, 1]) {                   // the outline's 12 edges
        push(X[0], Y[i], Z[j]); push(X[1], Y[i], Z[j]);
        push(X[i], Y[0], Z[j]); push(X[i], Y[1], Z[j]);
        push(X[i], Y[j], Z[0]); push(X[i], Y[j], Z[1]);
      }
      const top = box.max.y + 0.05;                                        // a pin to find it from afar
      push(c.x, top, c.z); push(c.x, top + 2.5, c.z);
      push(c.x - 0.25, top + 2.5, c.z); push(c.x + 0.25, top + 2.5, c.z);
      push(c.x, top + 2.25, c.z); push(c.x, top + 2.75, c.z);
    }
    for (const [geo, ms] of byGeo) {
      const m = new THREE.InstancedMesh(geo, this.hlMat, ms.length);
      ms.forEach((mat, i) => m.setMatrixAt(i, mat));
      m.computeBoundingSphere();                                           // for culling: the instances' spread, not one model
      all.add(m);
    }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
    const outlines = new THREE.LineSegments(lg, this.markLine);
    outlines.renderOrder = 10;
    all.add(outlines);
    this.scene.add(all);
    this.statMarks = all;
  }

  // ------------------------------------------------------------ camera & input

  resize() {
    this.needsRender = true;
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    this.renderer.setSize(w, h, false);
    const a = w / Math.max(1, h);
    Object.assign(this.camera, { left: (-VIEW_H * a) / 2, right: (VIEW_H * a) / 2, top: VIEW_H / 2, bottom: -VIEW_H / 2 });
    this.camera.updateProjectionMatrix();
  }

  rotate(dir) {
    this.view = (this.view + dir + 4) % 4;
    this.needsRender = true;
    this.yawTo += (dir * Math.PI) / 2;
    this.yawFrom = this.yaw;
    this.yawT0 = performance.now();
  }

  zoomBy(f) {
    this.needsRender = true;
    this.zoom = THREE.MathUtils.clamp(this.zoom * f, 0.3, MAX_ZOOM);
  }

  pan(dxPx, dyPx) {
    this.needsRender = true;
    const u = VIEW_H / this.zoom / this.canvas.clientHeight;
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this.target.addScaledVector(right, -dxPx * u).addScaledVector(fwd, (dyPx * u) / Math.sin(PITCH));
    this.target.x = THREE.MathUtils.clamp(this.target.x, -HALF, HALF);
    this.target.z = THREE.MathUtils.clamp(this.target.z, -HALF, HALF);
  }

  setupInput() {
    const c = this.canvas;
    const pts = new Map();
    let pinch = 0;
    c.addEventListener('pointerdown', (e) => {
      c.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      c.classList.add('dragging');
    });
    c.addEventListener('pointermove', (e) => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      if (pts.size === 1) this.pan(e.clientX - p.x, e.clientY - p.y);
      p.x = e.clientX; p.y = e.clientY;
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) this.zoomBy(d / pinch);
        pinch = d;
      }
    });
    const up = (e) => {
      pts.delete(e.pointerId);
      pinch = 0;
      if (!pts.size) c.classList.remove('dragging');
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoomBy(Math.exp(-e.deltaY * 0.0015));
    }, { passive: false });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  updateCamera(now) {
    if (this.yaw !== this.yawTo) {
      const t = Math.min(1, (now - this.yawT0) / 450);
      this.yaw = this.yawFrom + (this.yawTo - this.yawFrom) * easeInOut(t);
      if (t >= 1) this.yaw = this.yawTo;
    }
    const D = 150;
    this.camera.position.set(
      this.target.x + Math.sin(this.yaw) * Math.cos(PITCH) * D,
      this.target.y + Math.sin(PITCH) * D,
      this.target.z + Math.cos(this.yaw) * Math.cos(PITCH) * D,
    );
    this.camera.zoom += (this.zoom - this.camera.zoom) * 0.2;
    if (Math.abs(this.zoom - this.camera.zoom) < 1e-3) this.camera.zoom = this.zoom;
    this.camera.lookAt(this.target);
    this.camera.updateProjectionMatrix();
  }

  // ------------------------------------------------------------ city sync

  reset() {
    for (const a of this.anims.values()) this.animGroup.remove(a.group);
    this.anims.clear();
    this.keys.clear();
    this.shown.clear();
    this.byChunk.forEach((m) => m.clear());
    this.fields.clear();
    this.groundSig = null;                              // redraw all the ground for the new city
    for (let i = 0; i < this.chunks.length; i++) this.dirty.add(i);
  }

  sync(st) {
    this.sceneChanged = true;
    this.st = st;
    this.syncGround(st);
    this.syncBuildings(st);
    this.syncFields(st);
  }

  // Desert maps: land within two tiles of the river stays green.
  oasisMap(st) {
    if (this.oasisFor === st.water) return this.oasis;
    const m = new Uint8Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (!st.water[x + y * N]) continue;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < N && ny < N) m[nx + ny * N] = 1;
      }
    }
    this.oasisFor = st.water;
    this.oasis = m;
    return m;
  }

  syncGround(st) {
    // The ground is drawn in GC x GC pieces, each kept until something it shows
    // changes (see groundDirty); the power line, highway and river decks are drawn whole.
    let tiles, water, shores, roads, marks, bridges, rails, props, crowns, pines, trunks;
    const use = (w) => ({ tiles, water, shores, roads, marks, bridges, rails, props, crowns, pines, trunks } = w);
    const fresh = () => Object.fromEntries(GROUND_LAYERS.map((k) => [k, new Writer(null)]));
    const open = (x, y) => x >= 0 && y >= 0 && x < N && y < N && st.water[x + y * N] === 1;
    const railH = st.railAxis === 'h';
    // Track pieces: lengths run along the line, widths across it.
    const rpiece = (wx, y, wz, len, hgt, wid, color, off = 0) => {
      if (railH) rails.put(wx, y, wz + off, len, hgt, wid, color);
      else rails.put(wx + off, y, wz, wid, hgt, len, color);
    };
    const along = (wx, y, wz, pos, len, hgt, wid, color) => {
      if (railH) rails.put(wx + pos, y, wz, len, hgt, wid, color);
      else rails.put(wx, y, wz + pos, wid, hgt, len, color);
    };
    const B = st.buildings;
    const col = new THREE.Color();
    const at = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? 0 : st.road[x + y * N]);
    const biome = st.biome || 'plains';
    const oasis = biome === 'desert' ? this.oasisMap(st) : null;     // green banks along the desert river
    // Open land: grass, desert sand (green by the river), snow, or beach sand by the sea.
    const landCol = (x, y, t, h) => {
      if (biome === 'desert' && !oasis[t]) return col.setHSL(0.11 + (h - 0.5) * 0.02, 0.42, 0.68 + ((x + y) % 2) * 0.01 + h * 0.025);
      if (biome === 'snow') return col.setHSL(0.58, 0.2, 0.9 + ((x + y) % 2) * 0.008 + h * 0.02);
      if (biome === 'beach' && st.beach[t]) return col.setHSL(0.12, 0.55, 0.8 + h * 0.03);
      return col.setHSL(0.24 + (h - 0.5) * 0.03, 0.5, 0.5 + ((x + y) % 2) * 0.012 + h * 0.025);
    };
    // Trees: cacti in the desert (palms by the river), palms on the beach, snowy pines.
    const cactus = (px, pz, s) => {
      trunks.put(px, 0.2 * s, pz, 1.7 * s, 2.0 * s, 1.7 * s, '#4f8f4a');
      props.put(px + 0.07 * s, 0.2 * s, pz, 0.09 * s, 0.035 * s, 0.035 * s, '#4f8f4a');
      props.put(px + 0.11 * s, 0.26 * s, pz, 0.035 * s, 0.13 * s, 0.035 * s, '#4f8f4a');
      props.put(px - 0.06 * s, 0.14 * s, pz, 0.07 * s, 0.03 * s, 0.03 * s, '#4f8f4a');
      props.put(px - 0.09 * s, 0.19 * s, pz, 0.03 * s, 0.1 * s, 0.03 * s, '#4f8f4a');
    };
    const palm = (px, pz, s, hs) => {
      trunks.put(px, 0.27 * s, pz, 0.7 * s, 2.7 * s, 0.7 * s, '#8a6a48', 0, 0, 0.08);
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3 + hs * 3;
        props.put(px + 0.02 * s + Math.cos(a) * 0.1 * s, 0.53 * s, pz - Math.sin(a) * 0.1 * s, 0.24 * s, 0.014, 0.065 * s, i % 2 ? '#4f9a3e' : '#5aa845', a, 0, -0.35);
      }
    };

    // Life on the water, standing still: swimmers off the beach, jet skis and small
    // sailing boats near the coast, fishing boats, yachts and small ferries further
    // out; rowing and motor boats on the river. To scale with a person (0.09 tall).
    const WS = -0.06;                                                   // the water surface
    let tally = null;                                                   // what the chunk being drawn shows, for the statistics
    const wet = (x, y) => x < 0 || y < 0 || x >= N || y >= N || st.water[x + y * N] > 0;
    const landWithin = (x, y, r) => {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (!wet(x + dx, y + dy)) return true;
      return false;
    };
    const boats = boatShare(st.pop);
    const waterLife = (x, y, t, wx, wz) => {
      if (st.owner[t] >= 0 || st.road[t] || (st.rail && st.rail[t]) || (st.highway && st.highway[t])) return; // ships, rigs, bridges
      const afloat = hash01(x, y, 409) < boats;                         // this spot's boat has come yet
      const hb = hash01(x, y, 401), px = wx + (hash01(x, y, 403) - 0.5) * 0.3, pz = wz + (hash01(x, y, 404) - 0.5) * 0.3;
      let r = hash01(x, y, 402) * Math.PI * 2;
      const D = drawer(props);
      if (st.sea[t]) {
        if (landWithin(x, y, 1)) {                                       // swimmers off the shore
          const n = biome === 'beach' ? (hb < 0.4 ? 1 : hb < 0.6 ? 2 : 0) : 0;
          tally.people += n;
          for (let k = 0; k < n; k++) {
            const sx = wx + (hash01(x, y, 410 + k) - 0.5) * 0.8, sz = wz + (hash01(x, y, 412 + k) - 0.5) * 0.8, skin = pick3(SKIN, x * 3 + y + k);
            F.swimmer(D, sx, sz, r, WS, skin, hash01(x, y, 414 + k) < 0.3 ? pick3(SHIRTS, x + y + k) : skin);
          }
          return;
        }
        if (landWithin(x, y, 3)) {
          if (!afloat) return;
          if (hb < 0.05) {                                               // jet ski with its rider and wake
          tally.boats++;
            F.jetSki(D, px, pz, r, WS, pick3(['#f2c43d', '#d9302a', '#3a78c2', '#f2f2ee'], x + y), x * 5 + y);
          } else if (hb < 0.09) {                                        // small sailing boat
          tally.boats++;
            F.sailBoat(D, px, pz, r, WS, x + y * 3);
          }
          return;
        }
        if (!afloat) return;
        if (hb < 0.025) {                                                // fishing boat with a fisherman
          tally.boats++;
          F.fishingBoat(D, px, pz, r, WS, pick3(['#c23b2f', '#2f6db5', '#2e7d5a', '#e0a52a'], x + y), x * 7 + y);
        } else if (hb < 0.04) {                                          // motor yacht
          tally.boats++;
          F.motorYacht(D, px, pz, r, WS, pick3(['#2f6db5', '#1b2a44', '#c22f2f'], x + y), x + y * 5);
        } else if (hb < 0.05) {                                          // small ferry
          tally.boats++;
          F.smallFerry(D, px, pz, r, WS);
        }
      } else if (afloat && biome !== 'snow' && hb < 0.05 && !landWithin(x, y, 0)) { // the river (frozen on snow maps)
        r = wet(x + 1, y) && wet(x - 1, y) ? (hash01(x, y, 405) < 0.5 ? 0 : Math.PI) : (hash01(x, y, 405) < 0.5 ? Math.PI / 2 : -Math.PI / 2);
        if (hash01(x, y, 406) < 0.5) {                                   // rowing boat
          tally.boats++;
          F.rowingBoat(D, px, pz, r, WS, x + y);
        } else {                                                         // small motor boat
          tally.boats++;
          F.motorBoat(D, px, pz, r, WS, x * 3 + y);
        }
      }
    };
    // Trains standing on the line: the model of the day (see figures.js TRAINS), one
    // car per tile, about one train per 45 tiles of track, kept off each other.
    const trainAt = new Map(), T = F.trainFor(st.pop);
    this.trains = { n: 0, type: T.type };
    if (st.rail) {
      const railT = (a) => (st.railAxis === 'h' ? a + st.railLine * N : st.railLine + a * N);
      for (let a = 0; a < N;) {
        if (!st.rail[railT(a)]) { a++; continue; }
        let b = a;
        while (b < N && st.rail[railT(b)]) b++;
        const len = b - a, n = Math.floor(len / 45) + (len >= T.cars + 4 ? 1 : 0), seg = len / Math.max(1, n);
        for (let k = 0; k < n; k++) {
          const s0 = a + Math.floor(k * seg) + 2, room = Math.floor(seg) - T.cars - 4;
          if (room < 0) continue;
          const start = s0 + Math.floor(hash01(k, a, 811) * (room + 1)), fwd = hash01(k, a, 812) < 0.5;
          this.trains.n++;
          for (let c = 0; c < T.cars; c++) {                                // head at the +a end going forward; turned round, at the -a end
            const front = fwd ? c === T.cars - 1 : c === 0, back = fwd ? c === 0 : c === T.cars - 1;
            trainAt.set(start + c, { role: front ? 'head' : back ? 'tail' : 'car', flip: !fwd });
          }
        }
        a = b;
      }
    }
    const suspended = new Set();                                   // road tiles under the suspension bridge
    for (const b of st.buildings) if (b.kind === 'suspensionbridge')
      for (let dy = 0; dy < b.h; dy++) for (let dx = 0; dx < b.w; dx++) suspended.add(b.x + dx + (b.y + dy) * N);
    for (const ci of this.groundDirty(st)) {
      tally = { cars: 0, buses: 0, motorbikes: 0, boats: 0, cows: 0, horses: 0, people: 0 };
      const w = fresh();
      use(w);
      const x0 = (ci % NGC) * GC, y0 = Math.floor(ci / NGC) * GC;
      for (let y = y0; y < Math.min(N, y0 + GC); y++) for (let x = x0; x < Math.min(N, x0 + GC); x++) {
        const t = x + y * N;
        const wx = x - HALF + 0.5, wz = y - HALF + 0.5;
        const h = hash01(x, y, 11);
        const rl = st.road[t];

        if (st.water[t]) {
          tiles.put(wx, -0.25 + 0.04, wz, 1, 0.08, 1, '#c9b98f');
          water.put(wx, -0.08, wz, 1, 1, 1, st.sea[t] ? (h < 0.5 ? '#2f8fd6' : '#2d8bd2') : biome === 'snow' ? (h < 0.5 ? '#a9d9ef' : '#b4def2') : h < 0.5 ? '#4aa3df' : '#47a0dc');
          if (st.water[t] === 2) {                       // diagonal shore: grass on the dry half
            const n = open(x, y - 1), e = open(x + 1, y);
            const turn = n ? (e ? 0 : 1) : (e ? 3 : 2);  // which corner is dry (see the prism)
            landCol(x, y, t, h);
            shores.put(wx, -0.125, wz, 1, 0.25, 1, col.getHex(), (turn * Math.PI) / 2);
          }
          waterLife(x, y, t, wx, wz);
        } else {
          const g = st.ground[t];
          const o = st.owner[t] >= 0 ? B[st.owner[t]] : null;
          if (rl >= 2) col.set('#cfcbc3');
          else if (g === G_FIELD && st.crop[t] === PASTURE) col.setHSL(0.25, 0.55, 0.56 + h * 0.03);
          else if (g === G_FIELD && st.crop[t] === ORCHARD) col.setHSL(0.24, 0.45, 0.44 + h * 0.03);
          else if (g === G_FIELD) col.set(biome === 'snow' ? (h < 0.5 ? '#e4ded3' : '#ded8cc') : h < 0.5 ? '#a47a4c' : '#9c7347');
          else if (g === G_PARK) { if (biome === 'snow') col.setHSL(0.58, 0.18, 0.86 + h * 0.03); else col.setHSL(0.27, 0.5, 0.5 + h * 0.04); }
          else if (g === G_PLAZA || (o && (PAVED_LOT.has(o.kind) || (o.kind === 'house' && (o.floors >= 3 || o.comm))))) col.set(h < 0.5 ? '#d8d1c3' : '#d3ccbd');
          else if (o && INDUSTRIAL_LOT.has(o.kind)) col.set(h < 0.5 ? '#b8b3a8' : '#b3aea3');
          else landCol(x, y, t, h);
          tiles.put(wx, -0.125, wz, 1, 0.25, 1, col.getHex());
        }

        if (rl) {
          const wet = st.water[t];
          const y0 = wet ? 0.12 : 0.012;
          const nE = at(x + 1, y), nW = at(x - 1, y), nS = at(x, y + 1), nN = at(x, y - 1);
          const horiz = (nE || nW) && !nN && !nS, vert = (nN || nS) && !nE && !nW;
          const farm = rl === 1 && nearField(st, x, y);
          const cobble = rl === 2 && st.pop < OLD_TOWN_PAVED && Math.hypot(x + 0.5 - HALF, y + 0.5 - HALF) <= OLD_TOWN_R;
          const c = farm ? GRAVEL : cobble ? COBBLE : ROAD_COL[rl];
          const wRoad = ROAD_W[rl];
          roads.put(wx, y0, wz, wRoad, 0.024, wRoad, c);
          const arm = (1 - wRoad) / 2;
          const off = wRoad / 2 + arm / 2;
          if (nE) roads.put(wx + off, y0, wz, arm, 0.024, wRoad, c);
          if (nW) roads.put(wx - off, y0, wz, arm, 0.024, wRoad, c);
          if (nS) roads.put(wx, y0, wz + off, wRoad, 0.024, arm, c);
          if (nN) roads.put(wx, y0, wz - off, wRoad, 0.024, arm, c);
          const straight = horiz || vert;
          // Pieces in road coordinates: `al` along the road, `ac` across it.
          const piece = (w, al, ac, py, lAl, hgt, lAc, color) => {
            if (horiz) w.put(wx + al, py, wz + ac, lAl, hgt, lAc, color);
            else w.put(wx + ac, py, wz + al, lAc, hgt, lAl, color);
          };
          const top = y0 + 0.015;
          if (straight) {
            if (farm) piece(marks, 0, 0, top, 1, 0.01, 0.06, '#8fb35a');                 // grass between the ruts
            else if (cobble) for (const p of [-0.25, 0.25]) piece(marks, p, 0, top - 0.003, 0.5 * 0.92, 0.006, wRoad * 0.92, '#a6a39c'); // paving stones
            else if (rl === 2 || rl === 3) piece(marks, 0, 0, top, 0.32, 0.01, 0.05, rl === 3 ? '#f0c75a' : '#f2f2ee');
            else if (rl >= 4) for (const s of [-1, 1]) piece(marks, 0, s * 0.25, top, 0.32, 0.01, 0.04, '#f2f2ee');
          }
          if (wet) {
            const al = horiz || (!vert && (nE || nW));
            const deck = rl >= 4 ? 1 : 0.8, side = deck / 2 - 0.02;
            // Pieces in bridge coordinates (along, across), tilted along the road.
            const P = (a, c, py, lA, hgt, lC, color, tilt = 0) => (al
              ? bridges.put(wx + a, py, wz + c, lA, hgt, lC, color, 0, 0, tilt)
              : bridges.put(wx + c, py, wz + a, lC, hgt, lA, color, 0, tilt, 0));
            const jit = hash01(al ? y : x, al ? 1 : 2, 451);                 // each bridge a little ahead or behind
            let style = Math.max(0, bridgeStage(st.pop) - (jit < 0.35 ? 1 : 0));
            if (style === 3 && rl < 3 && jit < 0.7) style = 2;               // trusses mostly on the avenues
            if (rl >= 3) style = Math.max(style, 2);
            if (suspended.has(t)) style = 2;                                 // the suspension bridge carries the deck
            if (style === 0) {                                               // wooden bridge on piles
              P(0, 0, 0.05, 1, 0.08, deck, '#8a6a48');
              for (let k = 0; k < 4; k++) P(-0.375 + k * 0.25, 0, 0.092, 0.04, 0.004, deck, '#6b4a33');   // plank joints
              for (const s of [-1, 1]) {
                P(0, s * side, 0.19, 1, 0.025, 0.025, '#6b4a33');                                        // hand rail
                for (const a of [-0.25, 0.25]) P(a, s * side, 0.14, 0.03, 0.1, 0.03, '#6b4a33');
                P(0, s * (side - 0.05), -0.15, 0.06, 0.32, 0.06, '#5a3e28');                              // piles
              }
            } else if (style === 1) {                                        // stone bridge with parapets and a pier
              P(0, 0, 0.05, 1, 0.1, deck, '#b5aa96');
              for (const s of [-1, 1]) P(0, s * side, 0.17, 1, 0.1, 0.06, '#a39886');
              P(0, 0, -0.2, 0.22, 0.4, deck, '#a39886');
              P(0, 0, -0.01, 0.6, 0.06, deck * 0.96, '#8f8676');                                            // arch shadow
            } else {                                                         // concrete deck, lamps; a steel truss on top
              P(0, 0, 0.05, 1, 0.1, deck, '#9a8f84');
              for (const s of [-1, 1]) P(0, s * side, 0.17, 1, 0.08, 0.04, '#e7e1d6');
              P(0, 0, -0.2, 0.16, 0.4, deck * 0.7, '#8d949b');                                              // pier
              const ls = (al ? x : y) % 2 ? 1 : -1;                          // a lamp every tile, sides taking turns
              P(0, ls * side, 0.33, 0.02, 0.32, 0.02, '#5d646b');
              P(0, ls * (side - 0.06), 0.49, 0.02, 0.02, 0.12, '#5d646b');
              P(0, ls * (side - 0.1), 0.475, 0.05, 0.02, 0.05, '#fff1b8');
              if (style === 3) {
                const sc = '#4a7a9a', H = 0.45, tilt = Math.atan2(H, 1), dl = Math.hypot(1, H);
                for (const s of [-1, 1]) {
                  P(0, s * side, 0.1 + H, 1, 0.04, 0.04, sc);                                              // top chord
                  P(-0.5, s * side, 0.1 + H / 2, 0.04, H, 0.04, sc);                                         // posts
                  P(0, s * side, 0.1 + H / 2, dl, 0.03, 0.03, sc, tilt);                                     // an X in each panel
                  P(0, s * side, 0.1 + H / 2, dl, 0.03, 0.03, sc, -tilt);
                }
                P(-0.5, 0, 0.1 + H, 0.04, 0.04, deck, sc);                                                 // portal beams
              }
            }
          }
          if (!wet && !(st.rail && st.rail[t]) && !(st.highway && st.highway[t])) {
            // A ramp up to the bridge deck where a bridge lands on this road.
            for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
              const n = x + dx + (y + dz) * N;
              if (x + dx < 0 || y + dz < 0 || x + dx >= N || y + dz >= N || !st.water[n] || !st.road[n]) continue;
              const rise = 0.132 - 0.024, tilt = Math.atan(rise), len = Math.hypot(1, rise);
              const rx = dz ? -dz * tilt : 0, rz = dx ? dx * tilt : 0;
              const lx = dx ? len : wRoad, lz = dz ? len : wRoad;
              bridges.put(wx, 0.078 - 0.065, wz, lx, 0.13, lz, '#9a8f84', 0, rx, rz);    // embankment
              roads.put(wx, 0.078 + 0.002, wz, lx * (dx ? 1 : 1.001), 0.012, lz, c, 0, rx, rz); // road surface
              for (const sd of [-1, 1]) bridges.put(wx + (dz ? sd * (wRoad / 2 - 0.02) : 0), 0.078 + 0.04, wz + (dx ? sd * (wRoad / 2 - 0.02) : 0),
                dx ? len : 0.04, 0.07, dz ? len : 0.04, '#e7e1d6', 0, rx, rz);              // parapets
            }
          }
          if (straight && !wet && !(st.rail && st.rail[t]) && !(st.highway && st.highway[t])) {
            const k = horiz ? x : y;                       // position along the road
            if (rl === 4) {                                 // boulevard: planted median with trees
              piece(props, 0, 0, top + 0.01, 1, 0.03, 0.12, '#7fae4f');
              trunks.put(wx, 0.07, wz, 0.7, 0.7, 0.7, '#7a5634');
              crowns.put(wx, 0.22, wz, 0.75, 0.85, 0.75, k % 2 ? '#4f8f3e' : '#5a9a44', k);
            } else if (rl >= 2) {                           // streets: lamps, trees, bus stops
              const side = (k >> 1) % 2 ? 1 : -1;
              const walk = (wRoad / 2 + 0.5) / 2;           // middle of the sidewalk
              if (st.pop >= 3000 && hash01(x, y, 71) < 1 / 28) {
                const s = hash01(x, y, 73) < 0.5 ? 1 : -1, b = s * walk;
                piece(props, 0, b, top + 0.2, 0.32, 0.02, 0.13, '#2f6db5');               // roof
                piece(props, 0, b + s * 0.05, top + 0.1, 0.3, 0.17, 0.012, '#bfe0ef');    // glass back
                for (const p of [-0.15, 0.15]) piece(props, p, b - s * 0.05, top + 0.1, 0.015, 0.19, 0.015, '#5d6b78');
                piece(props, 0, b + s * 0.02, top + 0.05, 0.2, 0.02, 0.04, '#8a6a48');     // bench
                piece(props, 0.24, b - s * 0.04, top + 0.13, 0.012, 0.26, 0.012, '#5d6b78'); // sign pole
                piece(props, 0.24, b - s * 0.04, top + 0.27, 0.07, 0.06, 0.012, '#2f6db5');
              } else {
                if (k % 2 === 0) {                          // street lamp
                  piece(props, 0, side * walk, top + 0.16, 0.022, 0.32, 0.022, '#3d434a');
                  piece(props, 0, side * (walk - 0.04), top + 0.32, 0.02, 0.015, 0.1, '#3d434a');
                  piece(props, 0, side * (walk - 0.08), top + 0.305, 0.05, 0.025, 0.05, '#fff1b8');
                }
                const tree = rl === 3 ? k % 2 === 1 : st.pop >= 2000 && k % 2 === 1 && hash01(x, y, 77) < 0.25;
                if (tree) for (const s of rl === 3 ? [-1, 1] : [hash01(x, y, 79) < 0.5 ? 1 : -1]) {
                  const px = horiz ? wx : wx + s * walk, pz = horiz ? wz + s * walk : wz;
                  trunks.put(px, 0.07, pz, 0.7, 0.7, 0.7, '#7a5634');
                  crowns.put(px, 0.22, pz, 0.7, 0.8, 0.7, (x + y) % 3 ? '#4f8f3e' : '#5f9a3a', x + y);
                }
              }
            }
            // Street life, standing still: cars, buses and motorcycles in the lanes,
            // people on the sidewalks. Busier on bigger roads; not one per inhabitant.
            const busy = rl === 1 ? 0.05 : rl === 2 ? 0.2 : 0.32;
            if (hash01(x, y, 301) < busy) {
              const lane = hash01(x, y, 302) < 0.5 ? 1 : -1, ac = lane * wRoad * 0.24, kind = hash01(x, y, 304);
              const al = (hash01(x, y, 303) - 0.5) * 0.45;
              const D = drawer(props), heading = (horiz ? Math.PI / 2 : 0) + (lane > 0 ? 0 : Math.PI);
              const at = (a) => (horiz ? [wx + a, wz + ac] : [wx + ac, wz + a]);
              if (rl >= 2 && kind < 0.08) { F.bus(D, ...at(al * 0.3), pick3(F.BUS_COLS, x + y), heading, top); tally.buses++; }
              else if (kind < 0.22) { F.motorbike(D, ...at(al), heading, '#2b2b2b', x * 3 + y * 5, top); tally.motorbikes++; }
              else { F.car(D, ...at(al), pick3(F.CAR_COLS, x * 5 + y), heading, top); tally.cars++; }
            }
            if (rl >= 2) {
              const walk = (wRoad / 2 + 0.5) / 2, n = hash01(x, y, 305) < (rl >= 3 ? 0.45 : 0.25) ? 1 + (hash01(x, y, 306) < 0.4) : 0;
              for (let i = 0; i < n; i++) {
                const sd = hash01(x, y, 307 + i) < 0.5 ? 1 : -1;
                const a = (hash01(x, y, 309 + i) - 0.5) * 0.8, c = sd * walk + (hash01(x, y, 311 + i) - 0.5) * 0.08;
                F.person(drawer(props), horiz ? wx + a : wx + c, horiz ? wz + c : wz + a, x * 7 + y * 3 + i, top - 0.012);
                tally.people++;
              }
            }
          }
        }

        if (st.rail && st.rail[t]) {
          const wet = st.water[t], lift = wet ? 0.1 : 0;
          if (wet) {
            rpiece(wx, 0.07, wz, 1, 0.06, 0.56, '#8a8f95');
            rpiece(wx, 0.16, wz, 1, 0.14, 0.04, '#6e7780', 0.28);
            rpiece(wx, 0.16, wz, 1, 0.14, 0.04, '#6e7780', -0.28);
          } else if (!rl) {
            rpiece(wx, 0.018, wz, 1, 0.036, 0.5, '#a49c90');
          }
          for (const p of [-0.33, 0, 0.33]) along(wx, 0.045 + lift, wz, p, 0.08, 0.025, 0.42, '#6b4f3a');
          rpiece(wx, 0.065 + lift, wz, 1, 0.03, 0.035, '#9aa0a6', 0.12);
          rpiece(wx, 0.065 + lift, wz, 1, 0.03, 0.035, '#9aa0a6', -0.12);
          const car = trainAt.get(st.railAxis === 'h' ? x : y);
          if (car) F.trainCar(drawer(props), wx, wz, (st.railAxis === 'h' ? Math.PI / 2 : 0) + (car.flip ? Math.PI : 0), T, car.role, 0.075 + lift);
        }

        // Field tiles (crops, orchards, pastures) are drawn as models: syncFields.

        const nt = st.trees[t];
        const ownTrees = st.owner[t] >= 0 && st.buildings[st.owner[t]].kind === 'park';   // the park model plants its own
        for (let k = 0; k < (ownTrees ? 0 : nt); k++) {
          const hx = hash01(x, y, 31 + k), hz = hash01(x, y, 57 + k), hs = hash01(x, y, 83 + k);
          const px = wx + (nt === 1 ? (hx - 0.5) * 0.4 : (hx - 0.5) * 0.75);
          const pz = wz + (nt === 1 ? (hz - 0.5) * 0.4 : (hz - 0.5) * 0.75);
          const s = 0.8 + hs * 0.6;
          const park = st.ground[t] === G_PARK;
          if (biome === 'desert' && !oasis[t] && !park) { if (k === 0 && hs < 0.55) cactus(px, pz, s); continue; }
          if ((biome === 'desert' && hs < 0.6) || (biome === 'beach' && (st.beach[t] || hs < 0.3))) { palm(px, pz, s, hs); continue; }
          if (biome === 'snow') {
            trunks.put(px, 0.1 * s, pz, s, s, s, '#6a4a30');
            pines.put(px, 0.45 * s, pz, s, s, s, hs < 0.5 ? '#2f5d3a' : '#35663f');
            pines.put(px, 0.6 * s, pz, 0.62 * s, 0.4 * s, 0.62 * s, '#f4f8fb');
            continue;
          }
          trunks.put(px, 0.1 * s, pz, s, s, s, '#7a5634');
          if (!park && hs < 0.35) {
            pines.put(px, 0.2 * s + 0.25 * s, pz, s, s, s, hs < 0.17 ? '#2f6b3a' : '#3b7a44');
          } else {
            col.setHSL(0.26 + (hx - 0.5) * 0.08, 0.5, 0.32 + hz * 0.1);
            crowns.put(px, 0.2 * s + 0.16 * s, pz, s, s * 1.1, s, col.getHex(), hx * 6);
          }
        }
        const free = !st.water[t] && !rl && !nt;
      const sunny = hash01(x, y, 218) < boatShare(st.pop);                // this spot on the sand is in use yet
      if (sunny && free && biome === 'beach' && st.beach[t] && st.owner[t] < 0 && hash01(x, y, 207) >= 0.45 && hash01(x, y, 215) < 0.5) // people walking on the sand
        for (let k = 0; k < 1 + (hash01(x, y, 216) < 0.4); k++)
          { F.person(drawer(props), wx + (hash01(x, y, 217 + k) - 0.5) * 0.7, wz + (hash01(x, y, 219 + k) - 0.5) * 0.7, x * 13 + y + k); tally.people++; }
        // Empty sand: now and then a kiosk or an outdoor gym.
        if (sunny && free && biome === 'beach' && st.beach[t] && st.owner[t] < 0 && hash01(x, y, 207) >= 0.45 && hash01(x, y, 215) >= 0.5) {
          const ha = hash01(x, y, 241), r = Math.floor(hash01(x, y, 232) * 4) * Math.PI / 2;
          if (ha < 0.22) {
            F.kiosk(drawer(props), wx, wz, r, x * 5 + y);
            if (hash01(x, y, 233) < 0.6) { F.person(drawer(props), wx + Math.sin(r) * 0.16, wz + Math.cos(r) * 0.16, x * 3 + y); tally.people++; } // a customer
          } else if (ha < 0.34) {
            F.outdoorGym(drawer(props), wx, wz, r, x + y * 5);
            if (hash01(x, y, 234) < 0.7) { F.person(drawer(props), wx + 0.05, wz - 0.06, x * 11 + y); tally.people++; }
          }
        }
        if (sunny && free && biome === 'beach' && st.beach[t] && st.owner[t] < 0 && hash01(x, y, 207) < 0.45) { // a spot on the sand
          const px = wx + (hash01(x, y, 208) - 0.5) * 0.4, pz = wz + (hash01(x, y, 209) - 0.5) * 0.4, r = hash01(x, y, 210) * 6;
          const c = pick3(['#e2574c', '#f2c43d', '#3a78c2', '#3aa776', '#f08a3c', '#f4f4f4'], x * 7 + y);
          props.put(px, 0.13, pz, 0.014, 0.26, 0.014, '#e8e8e8');                              // umbrella
          pines.put(px, 0.29, pz, 1.45, 0.16, 1.45, c);
          props.put(px + Math.cos(r) * 0.14, 0.004, pz - Math.sin(r) * 0.14, 0.2, 0.006, 0.1, pick3(['#e2574c', '#3a78c2', '#f2c43d', '#9b6fd1'], x + y * 3), r); // towel
          if (hash01(x, y, 212) < 0.5) {                                                    // someone on the beach
            const qx = px + Math.cos(r + 1.5) * 0.16, qz = pz - Math.sin(r + 1.5) * 0.16;
            if (hash01(x, y, 213) < 0.5) F.person(drawer(props), qx, qz, x + y * 11);
            else { props.put(qx, 0.01, qz, 0.026, 0.016, 0.075, pick3(SHIRTS, x + y), r); props.put(qx + Math.sin(r) * 0.045, 0.012, qz + Math.cos(r) * 0.045, 0.017, 0.017, 0.017, pick3(SKIN, x * 3 + y), r); } // sunbathing
          }
          if (hash01(x, y, 211) < 0.6) props.put(px - Math.cos(r) * 0.12, 0.04, pz + Math.sin(r) * 0.12, 0.18, 0.014, 0.08, '#f4f4f4', r, 0, 0.3); // deck chair
        }
      }
      this.groundCache[ci] = Object.fromEntries(GROUND_LAYERS.map((k) => [k, { m: Float32Array.from(w[k].mats), c: Float32Array.from(w[k].cols) }]));
      this.groundCache[ci].tally = tally;
    }
    const whole = fresh();
    use(whole);
    let skyTop = 5;                                                       // aircraft fly above the tallest roof
    // Giant ads for allannozomu.com.br, readable from far away: a banner down the side of
    // each of the four tallest towers, one facing each way (S, N, E, W), and a huge
    // board on the roof of the tallest.
    {
      const tall = B.filter((b) => (b.kind === 'house' && b.floors >= 9) || b.kind === 'big').sort((a, b) => b.floors - a.floors || a.x - b.x || a.y - b.y).slice(0, 4);
      const ADC = [['#d9302a', '#f2f2ee'], ['#1f4fa8', '#f2c43d'], ['#2b3440', '#f2c43d'], ['#f2c43d', '#2b3440']];
      const word = SITE.join('');
      tall.forEach((b, i) => {
        const m = getModel(b), box = new THREE.Box3();
        for (const k of ['plain', 'wall', 'glass']) if (m[k]) { m[k].computeBoundingBox(); box.union(m[k].boundingBox); }
        const a = (b.rot * Math.PI) / 2, cx = b.x + b.w / 2 - HALF, cz = b.y + b.h / 2 - HALF;
        const tp = towerTop(m, box);                                                // ads go on the tallest part, not the whole lot
        let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
        for (const [lx, lz] of [[tp.x0, tp.z0], [tp.x1, tp.z0], [tp.x0, tp.z1], [tp.x1, tp.z1]]) {
          const wx = cx + lx * Math.cos(a) + lz * Math.sin(a), wz = cz - lx * Math.sin(a) + lz * Math.cos(a);
          x0 = Math.min(x0, wx); x1 = Math.max(x1, wx); z0 = Math.min(z0, wz); z1 = Math.max(z1, wz);
        }
        const [dx, dz] = [[0, 1], [0, -1], [1, 0], [-1, 0]][i], rot = Math.atan2(dx, dz), rx = dz, rz = -dx;
        const [bg, fg] = ADC[i % ADC.length], top = tp.roof;
        const fx = dx ? (dx > 0 ? x1 : x0) : (x0 + x1) / 2, fz = dz ? (dz > 0 ? z1 : z0) : (z0 + z1) / 2;
        const at = (off, y, out, sx, sy, c) => props.put(fx + rx * off + dx * out, y, fz + rz * off + dz * out, sx, sy, 0.012, c, rot);
        // The banner: the address in letters stacked from the top down.
        const face = dx ? z1 - z0 : x1 - x0;                                       // the width of the side it hangs on
        const px = Math.min((top * 0.85) / (word.length * 6), (face * 0.85) / 7), Hb = word.length * 6 * px + px, Wb = 7 * px, yTop = top - 0.15;
        at(0, yTop - Hb / 2, 0.01, Wb + 0.06, Hb + 0.06, '#e8e6e1');
        at(0, yTop - Hb / 2, 0.02, Wb, Hb, bg);
        [...word].forEach((ch, k) => GLYPHS[ch].forEach((row, r) => {
          for (let s = 0; s < row.length;) {
            if (row[s] !== '#') { s++; continue; }
            let e = s; while (row[e] === '#') e++;
            at(((s + e) / 2 - row.length / 2) * px, yTop - px - (k * 6 + r + 0.5) * px, 0.03, (e - s) * px, px, fg);
            s = e;
          }
        }));
        skyTop = Math.max(skyTop, box.max.y + 0.5);
        if (i) return;
        // The tallest also carries a huge board on its roof: centred on its top part,
        // on legs that reach down to whatever is under each of them, so it never floats.
        const probe = roofProbe(m), roofAt = (wx, wz) => probe((wx - cx) * Math.cos(a) - (wz - cz) * Math.sin(a), (wx - cx) * Math.sin(a) + (wz - cz) * Math.cos(a), box.max.y + 1);
        const across = dz ? x1 - x0 : z1 - z0, deep = dz ? z1 - z0 : x1 - x0;
        const W = Math.min(5, Math.max(2.4, across * 1.6)), H = W * 0.38;
        const bx = (x0 + x1) / 2, bz = (z0 + z1) / 2, reach = Math.max(0, across / 2 - 0.1);
        const legs = [];
        for (const s of [-1, 0, 1]) for (const f of [-0.2, 0.2]) {
          const lx = bx + rx * s * reach + dx * f * deep, lz = bz + rz * s * reach + dz * f * deep, y = roofAt(lx, lz);
          if (y !== null && y > top - 0.6) legs.push([lx, lz, y]);
        }
        if (!legs.length) legs.push([bx, bz, top]);
        const yb = Math.max(...legs.map((l) => l[2])) + 0.5;
        for (const [lx, lz, y] of legs) props.put(lx, (y + yb) / 2, lz, 0.07, yb - y, 0.07, '#5d646b');
        props.put(bx, yb + H / 2, bz, W + 0.06, H + 0.06, 0.03, '#e8e6e1', rot);
        for (const f of [1, -1]) {                                                   // lettered on both faces, each reading the right way round
          props.put(bx + f * dx * 0.02, yb + H / 2, bz + f * dz * 0.02, W, H, 0.012, bg, rot);
          pixelText(SITE, W, H, (ox2, oy, pw, ph) => props.put(bx + f * (rx * ox2 + dx * 0.03), yb + oy + ph / 2, bz + f * (rz * ox2 + dz * 0.03), pw, ph, 0.012, fg, rot));
        }
        skyTop = Math.max(skyTop, yb + H + 0.4);
      });
    }
    // Aircraft standing still in the sky, more as the city grows: airliners and
    // light planes, helicopters (air ambulances over the hospitals, police over the
    // police stations, then news and sightseeing ones), and from 3,000 people a
    // small plane towing a banner for allannozomu.com.br.
    {
      const share = Math.min(1, Math.max(0, Math.log(st.pop / 2000) / Math.log(500)));
      // Places and heights in a few fixed steps, not per population, so a craft
      // doesn't shift a little on every step of the slider.
      const rawR = Math.min(HALF - 6, 8 + Math.sqrt(st.pop) * 0.1);
      const R = [12, 18, 26, 38, HALF - 6].find((r) => r >= rawR) ?? HALF - 6;
      skyTop = [8, 14, 22, 32, 48].find((h) => h >= skyTop) ?? Math.ceil(skyTop / 16) * 16;   // a few flight levels
      const spot = (k, salt) => [(hash01(k, salt, 601) - 0.5) * 2 * R, (hash01(k, salt, 602) - 0.5) * 2 * R, hash01(k, salt, 603) * Math.PI * 2];
      const craft = (x, y, z, r, fn) => {                                // fn(P): P(lx, ly, lz, sx, sy, sz, color), nose along local +x
        const c = Math.cos(r), sn = Math.sin(r);
        fn((lx, ly, lz, sx, sy, sz, col) => props.put(x + lx * c + lz * sn, y + ly, z - lx * sn + lz * c, sx, sy, sz, col, r));
      };
      const plane = (x, y, z, r, big, livery) => craft(x, y, z, r, (P) => {
        const L = big ? 2.4 : 0.9, Wd = big ? 0.28 : 0.13;
        P(0, 0, 0, L, Wd, Wd, '#f4f5f6');                                                    // fuselage
        P(L / 2 + 0.05, -0.01, 0, 0.12, Wd * 0.7, Wd * 0.7, livery);                          // nose
        P(big ? 0.1 : 0.12, -Wd * 0.2, 0, big ? 0.5 : 0.2, 0.04, big ? 2.6 : 1.2, '#e3e6ea'); // wings
        P(-L / 2 + 0.1, Wd * 0.9, 0, 0.26, Wd * 1.6, 0.04, livery);                           // tail fin
        P(-L / 2 + 0.1, 0, 0, 0.2, 0.03, big ? 0.95 : 0.45, '#e3e6ea');                      // tailplane
        P(0, Wd * 0.25, 0, L * 0.8, 0.02, Wd + 0.004, '#3a4a5a');                             // windows
        if (big) for (const s of [-1, 1]) P(0.2, -Wd * 0.6, s * 0.65, 0.38, 0.15, 0.15, '#c9ced4'); // engines
        else P(L / 2 + 0.12, 0, 0, 0.015, 0.28, 0.03, '#2b2b2b');                            // propeller
      });
      const LIVERIES = ['#d9302a', '#1f4fa8', '#2e8b57', '#f2c43d', '#7a3aa8'];
      const nPlanes = Math.round(share * 6);
      for (let k = 0; k < nPlanes; k++) {
        const [x, z, r] = spot(k, 1);
        plane(x, skyTop + 1.5 + hash01(k, 1, 604) * 2.5, z, r, k % 3 !== 2, LIVERIES[k % LIVERIES.length]);
      }
      // Each helicopter has a job: hovering over its base, or anywhere for the others.
      const bases = [
        ...B.filter((b) => b.kind === 'hospital' || b.kind === 'clinic').slice(0, 2).map((b) => ({ b, job: 'medic' })),
        ...B.filter((b) => b.kind === 'police').slice(0, 2).map((b) => ({ b, job: 'police' })),
      ];
      const nHeli = Math.round(share * 8);
      // Just above the tallest roof within 4 tiles, so towers never hide them.
      const roofNear = (x, z) => B.reduce((m, b) => (Math.abs(b.x + b.w / 2 - HALF - x) < 4 && Math.abs(b.y + b.h / 2 - HALF - z) < 4 ? Math.max(m, modelHeight(b)) : m), 0);
      for (let k = 0; k < nHeli; k++) {
        const base = bases[k], h = base?.b, job = base?.job || (k % 2 ? 'news' : 'tour');
        const [x, z, r] = h ? [h.x + h.w / 2 - HALF + 0.4, h.y + h.h / 2 - HALF, k * 1.3] : spot(k, 2);
        const y = Math.max(2.6, roofNear(x, z) + 1.2) + (h ? (k % 3) * 0.3 : hash01(k, 2, 604) * 1.5);
        const col = { medic: '#f2f2ee', police: '#f2f2ee', news: '#f2c43d', tour: '#d9302a' }[job];
        craft(x, y, z, r, (P) => {
          P(0, 0, 0, 0.4, 0.22, 0.2, col);                                                   // cabin
          P(0.14, 0.03, 0, 0.12, 0.13, 0.202, '#3a4a5a');                                     // windscreen
          P(-0.4, 0.04, 0, 0.45, 0.06, 0.06, col);                                            // tail boom
          P(-0.6, 0.1, 0, 0.09, 0.15, 0.02, col);                                             // tail fin
          P(0, 0.16, 0, 0.04, 0.08, 0.04, '#3a3f45');                                         // mast
          P(0, 0.21, 0, 1.3, 0.012, 0.05, '#2b2b2b');                                        // rotor blades
          P(0, 0.21, 0, 0.05, 0.012, 1.3, '#2b2b2b');
          for (const s of [-1, 1]) P(0, -0.16, s * 0.1, 0.45, 0.018, 0.018, '#3a3f45');      // skids
          if (job === 'medic') P(0, 0, 0.101, 0.09, 0.09, 0.004, '#d9302a');                 // a red cross
          if (job === 'police') P(0, -0.04, 0, 0.402, 0.05, 0.202, '#2f5fa8');               // a blue band
        });
      }
      if (st.pop >= 3000) {                                                // the banner plane
        const [x, z, h] = spot(0, 3), y = skyTop + 0.8, BW = 5.5, BH = 1.2, gap = 0.7;
        const r = Math.floor(h / (Math.PI / 2)) * (Math.PI / 2);         // along a map axis: every view sees the banner at 45 degrees
        plane(x, y, z, r, false, '#d9302a');
        craft(x, y, z, r, (P) => {
          const bx = -0.45 - gap - BW / 2;                                  // banner centre, trailing behind
          P(-0.45 - gap / 2, 0, 0, gap, 0.01, 0.01, '#5d646b');             // tow line
          P(bx, 0, 0, BW, BH, 0.01, '#f2f2ee');
          for (const f of [1, -1]) pixelText(SITE, BW * 0.94, BH * 0.86, (ox, oy, pw, ph) =>  // both faces read the right way round
            P(bx + f * ox, -BH * 0.43 + oy + ph / 2, f * 0.008, pw, ph, 0.004, '#d9302a'));
        });
      }
    }
    // Riverside houses: some have a wooden deck over the water, a few a rowing boat.
    for (const b of B) {
      if (b.kind !== 'house' || b.w !== 1 || b.h !== 1) continue;
      for (let r = 0; r < 4; r++) {
        const [dx, dy] = [[0, 1], [1, 0], [0, -1], [-1, 0]][r], nx = b.x + dx, ny = b.y + dy;
        if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
        const n = nx + ny * N;
        if (st.water[n] !== 1 || st.road[n]) continue;
        const h = hash01(b.x, b.y, 91 + r);
        if (h > 0.4) continue;
        const cx = b.x - HALF + 0.5 + dx * 0.72, cz = b.y - HALF + 0.5 + dy * 0.72;
        const along = dx !== 0, len = 0.44, wid = 0.4 + h * 0.3;
        props.put(cx, -0.01, cz, along ? len : wid, 0.035, along ? wid : len, '#9b7b5a');          // deck
        for (const s of [-1, 1]) {
          const px = cx + (along ? dx * 0.18 : s * wid * 0.42), pz = cz + (along ? s * wid * 0.42 : dy * 0.18);
          props.put(px, -0.12, pz, 0.035, 0.22, 0.035, '#6b4a33');                                 // posts
          props.put(px, 0.07, pz, 0.02, 0.12, 0.02, '#6b4a33');                                    // railing posts
        }
        props.put(cx + dx * 0.2, 0.12, cz + dy * 0.2, along ? 0.02 : wid, 0.015, along ? wid : 0.02, '#6b4a33'); // rail
        if (h < 0.15) {                                                                          // a boat tied up alongside
          const bx = cx + (along ? 0 : wid * 0.5 + 0.12), bz = cz + (along ? wid * 0.5 + 0.12 : 0);
          props.put(bx, -0.05, bz, along ? 0.34 : 0.12, 0.06, along ? 0.12 : 0.34, ['#d9534a', '#f4f4f4', '#3a78c2'][(h * 100 | 0) % 3]);
        }
        break;
      }
    }
    // Transmission line: a pylon every third tile of the power corridor (not on
    // roads or water), four wires strung between neighbours.
    if (st.power && st.powerLine !== undefined) {
      const alongX = st.railAxis === 'h';
      const pylons = [];
      for (let k = 0; k < N; k++) {
        const x = alongX ? k : st.powerLine, y = alongX ? st.powerLine : k, t = x + y * N;
        if (!st.power[t] || st.water[t] || st.road[t] || (st.highway && st.highway[t]) || k % 3 !== 1) continue;
        pylons.push(k);
      }
      const at3 = (k, al, ac, py, lAl, hgt, lAc, color) => {
        const c = k - HALF + 0.5 + al, o = st.powerLine - HALF + 0.5 + ac;
        if (alongX) props.put(c, py, o, lAl, hgt, lAc, color);
        else props.put(o, py, c, lAc, hgt, lAl, color);
      };
      const steel = '#8d949b', wire = '#3a3f45';
      for (const k of pylons) {
        for (const s of [-1, 1]) for (const d of [-1, 1]) at3(k, s * 0.1, d * 0.1, 0.2, 0.03, 0.4, 0.03, steel); // legs
        at3(k, 0, 0, 0.4, 0.14, 0.03, 0.22, steel);
        at3(k, 0, 0, 0.66, 0.05, 0.52, 0.05, steel);                                // mast
        at3(k, 0, 0, 0.76, 0.04, 0.03, 0.62, steel);                                // lower arm
        at3(k, 0, 0, 0.9, 0.04, 0.03, 0.42, steel);                                 // upper arm
        at3(k, 0, 0, 0.97, 0.03, 0.08, 0.03, steel);
      }
      for (let i = 0; i + 1 < pylons.length; i++) {
        const k1 = pylons[i], k2 = pylons[i + 1];
        if (k2 - k1 > 9) continue;                                                  // a gap in the line
        const mid = (k1 + k2) / 2 - k1, len = k2 - k1;
        for (const [ac, py] of [[-0.29, 0.745], [0.29, 0.745], [-0.19, 0.885], [0.19, 0.885]]) at3(k1, mid, ac, py, len, 0.008, 0.008, wire);
      }
    }
    this.hwTally = null;
    if (st.highway && st.hwLine !== undefined) this.drawHighway(st, props, trunks);
    for (const k of GROUND_LAYERS) {                    // all pieces into the instanced meshes
      let nm = whole[k].mats.length, nc = whole[k].cols.length;
      for (const c of this.groundCache) if (c) { nm += c[k].m.length; nc += c[k].c.length; }
      const out = new Writer(this[k]);
      out.mats = new Float32Array(nm);
      out.cols = new Float32Array(nc);
      let om = 0, oc = 0;
      for (const c of this.groundCache) if (c) { out.mats.set(c[k].m, om); om += c[k].m.length; out.cols.set(c[k].c, oc); oc += c[k].c.length; }
      out.mats.set(whole[k].mats, om);
      out.cols.set(whole[k].cols, oc);
      this[k] = out.done();
    }
  }

  // Which ground chunks to redraw: those within two tiles (roads, shores and fields
  // look at their neighbours) of a tile whose look changed since the last sync.
  // Everything, for a new city or when the street furniture thresholds are crossed.
  groundDirty(st) {
    const B = st.buildings, sig = new Int32Array(N * N);
    for (let t = 0; t < N * N; t++) {
      const o = st.owner[t], b = o >= 0 ? B[o] : null;
      const lot = !b ? 0 : PAVED_LOT.has(b.kind) || (b.kind === 'house' && (b.floors >= 3 || b.comm)) ? 1 : INDUSTRIAL_LOT.has(b.kind) ? 2 : 3;
      sig[t] = st.road[t] | (st.ground[t] << 4) | (st.crop[t] << 8) | (st.trees[t] << 12) | (lot << 16) |
        ((st.highway && st.highway[t] ? 1 : 0) << 18) | ((st.rail && st.rail[t] ? 1 : 0) << 19) | ((st.beach && st.beach[t] ? 1 : 0) << 20);
    }
    const key = `${st.biome}|${st.pop >= 2000}|${st.pop >= 3000}|${st.pop >= OLD_TOWN_PAVED}|${F.trainFor(st.pop).type}|${boatShare(st.pop)}|${bridgeStage(st.pop)}|${B.some((b) => b.kind === 'suspensionbridge')}`, prev = this.groundSig;
    this.groundSig = sig;
    if (!prev || this.groundKey !== key || this.groundWater !== st.water) {
      this.groundKey = key;
      this.groundWater = st.water;
      this.groundCache = new Array(NGC * NGC).fill(null);
      return [...Array(NGC * NGC).keys()];
    }
    const dirty = new Set();
    for (let t = 0; t < N * N; t++) {
      if (sig[t] === prev[t]) continue;
      const x = t % N, y = (t - x) / N;
      const cy0 = Math.floor(Math.max(0, y - 2) / GC), cy1 = Math.floor(Math.min(N - 1, y + 2) / GC);
      const cx0 = Math.floor(Math.max(0, x - 2) / GC), cx1 = Math.floor(Math.min(N - 1, x + 2) / GC);
      for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) dirty.add(cx + cy * NGC);
    }
    return [...dirty];
  }

  // Highway: a carriageway of two lanes on each side of a grass median (three tiles:
  // hwLine - 1 .. hwLine + 1). It rises on ramps to bridge the railway, the cross
  // streets and the river, with piers, railings and lamps.
  drawHighway(st, props) {
    const alongZ = st.railAxis === 'h';                 // the corridor runs across the railway
    const L = st.hwLine, H = 0.34, cross = new Map();   // along index -> deck height it must clear
    const tileAt = (k, o) => (alongZ ? L + o + k * N : k + (L + o) * N);
    const built = (k) => k >= 0 && k < N && st.highway[tileAt(k, -1)];
    for (let k = 0; k < N; k++) {
      if (!built(k)) continue;
      const ts = [-1, 0, 1].map((o) => tileAt(k, o));
      if (ts.some((t) => st.rail[t] || st.road[t])) cross.set(k, H);
      else if (ts.some((t) => st.water[t])) cross.set(k, Math.max(cross.get(k) || 0, 0.18));
    }
    const hc = new Float32Array(N);                      // deck height at each tile centre
    for (let k = 0; k < N; k++) {
      let h = 0;
      for (const [c, hh] of cross) {
        const d = Math.abs(k - c);
        h = Math.max(h, d <= 1 ? hh : hh * Math.max(0, 1 - (d - 1) / 3));
      }
      hc[k] = h;
    }
    const mid = L + 0.5 - HALF;                          // the middle of the median
    // A piece of the deck between tile centres k and k + 1, offset `ac` across.
    const seg = (k, ac, lift, wAc, hgt, color, fromT = 0, toT = 1) => {
      const h1 = hc[k] + (hc[k + 1] - hc[k]) * fromT, h2 = hc[k] + (hc[k + 1] - hc[k]) * toT;
      const len = toT - fromT, dh = h2 - h1, l = Math.hypot(len, dh);
      const c = k + 0.5 + (fromT + toT) / 2 - HALF, y = 0.03 + (h1 + h2) / 2 + lift;
      if (alongZ) props.put(mid + ac, y, c, wAc, hgt, l, color, 0, -Math.atan2(dh, len), 0);
      else props.put(c, y, mid + ac, l, hgt, wAc, color, 0, 0, Math.atan2(dh, len));
    };
    const at = (k, ac, y, wAl, hgt, wAc, color) => {
      const c = k + 0.5 - HALF;
      if (alongZ) props.put(mid + ac, y, c, wAc, hgt, wAl, color);
      else props.put(c, y, mid + ac, wAl, hgt, wAc, color);
    };
    // World position of a point `al` along (from tile centre k0) and `ac` across.
    const wpos = (al, ac) => (alongZ ? [mid + ac, al] : [al, mid + ac]);
    const heading = (dir) => (alongZ ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? Math.PI / 2 : -Math.PI / 2));
    const D = drawer(props), hw = this.hwTally = { cars: 0, buses: 0, trucks: 0 };
    for (let k = 0; k + 1 < N; k++) {
      if (!built(k) || !built(k + 1)) continue;
      for (const s of [-1, 1]) {                                                    // a carriageway each side of the median
        seg(k, s, 0, 0.98, 0.05, '#3f434a');                                         // deck
        for (const e of [-1, 1]) seg(k, s + e * 0.42, 0.028, 0.035, 0.006, '#f2f2ee'); // edge lines
        for (const f of [0.1, 0.6]) seg(k, s, 0.028, 0.03, 0.006, '#f2f2ee', f, f + 0.28); // lane line: two lanes
        if (hc[k] > 0.04 || hc[k + 1] > 0.04) for (const e of [-1, 1]) seg(k, s + e * 0.48, 0.06, 0.03, 0.07, '#d8d4cc'); // railings
        else seg(k, s - s * 0.48, 0.05, 0.03, 0.05, '#c9c5bc');                     // guard rail on the median side
      }
      if (Math.abs(hc[k] - hc[k + 1]) > 1e-6) continue;                            // traffic on the level stretches
      for (const s of [-1, 1]) for (const lane of [0.78, 1.22]) {                  // traffic keeps to its side: +along on s > 0
        const h = hash01(k, s * 3 + (lane > 1 ? 1 : 0), 521);
        if (h > 0.3) continue;
        const [x, z] = wpos(k + 1 - HALF + (hash01(k, s, 522) - 0.5) * 0.4, s * lane), y = 0.055 + hc[k], rot = heading(s);
        const kind = hash01(k, s + lane, 523);
        if (kind < 0.12 && lane > 1) { F.bus(D, x, z, pick3(F.BUS_COLS, k), rot, y); hw.buses++; }
        else if (kind < 0.35 && lane > 1) { F.truck(D, x, z, rot, pick3(['#d65a3a', '#3b82c4', '#e0b13c', '#4c9a6a', '#f2f2f2'], k * 3), y); hw.trucks++; }
        else { F.car(D, x, z, pick3(F.CAR_COLS, k * 5 + s), rot, y); hw.cars++; }
      }
    }
    // Sign gantries over both carriageways every 12 tiles, facing the traffic.
    const gantry = (k, exit) => {
      const y0 = 0.055 + hc[k], c = k + 0.5 - HALF;
      for (const s of [-1, 1]) { const [x, z] = wpos(c, s * 1.52); props.put(x, y0 + 0.27, z, 0.03, 0.54, 0.03, '#6b737b'); }
      const [bx, bz] = wpos(c, 0);
      props.put(bx, y0 + 0.52, bz, alongZ ? 3.1 : 0.03, 0.03, alongZ ? 0.03 : 3.1, '#6b737b');
      for (const s of [-1, 1]) {
        const [x, z] = wpos(c - s * 0.02, s), col = exit && s * (k - st.hwJunction) < 0 ? '#2f6db5' : '#2e7d4f';
        props.put(x, y0 + 0.55, z, alongZ ? 0.8 : 0.02, 0.2, alongZ ? 0.02 : 0.8, col);
        for (const [dy, w] of [[0.06, 0.5], [0.0, 0.36], [-0.05, 0.44]]) {
          const [tx, tz] = wpos(c - s * 0.032, s);
          props.put(tx, y0 + 0.55 + dy, tz, alongZ ? w : 0.004, 0.025, alongZ ? 0.004 : w, '#f2f2ee');
        }
      }
    };
    for (let k = 6; k < N - 6; k += 12) if (built(k) && built(k + 1) && Math.abs(hc[k] - hc[k + 1]) < 1e-6 && Math.abs(k - st.hwJunction) > 8) gantry(k, false);
    // The interchange: a roundabout round the cross street under the highway, and a
    // slip road from it to each carriageway, joining where the highway is back down.
    const J = st.hwJunction;
    if (J >= 0 && built(J - 6) && built(J + 6)) {
      const c0 = J + 0.5 - HALF, [cx, cz] = wpos(c0, 0), RW = 0.5;
      const strip = (al1, ac1, al2, ac2, w, y, col) => {                          // a flat strip between two points
        const [x1, z1] = wpos(c0 + al1, ac1), [x2, z2] = wpos(c0 + al2, ac2), dx = x2 - x1, dz = z2 - z1;
        props.put((x1 + x2) / 2, y, (z1 + z2) / 2, Math.hypot(dx, dz) + 0.02, 0.03, w, col, Math.atan2(-dz, dx));
      };
      // A hexagonal roundabout: flat sides along the highway (the cross street meets
      // them square on), corners where the highway passes over. A = apothem, R = corner.
      const A = 2.5, R = A / Math.cos(Math.PI / 6);
      const hex = [0, 1, 2, 3, 4, 5].map((i) => [R * Math.cos(i * Math.PI / 3), R * Math.sin(i * Math.PI / 3)]); // [along, across]
      for (let i = 0; i < 6; i++) {
        const [a1, c1] = hex[i], [a2, c2] = hex[(i + 1) % 6], l = Math.hypot(a2 - a1, c2 - c1), ex = RW * 0.3 / l;
        strip(a1 - (a2 - a1) * ex, c1 - (c2 - c1) * ex, a2 + (a2 - a1) * ex, c2 + (c2 - c1) * ex, RW, 0.02, '#3f434a');
        for (const f of [0.3, 0.6]) strip(a1 + (a2 - a1) * f, c1 + (c2 - c1) * f, a1 + (a2 - a1) * (f + 0.12), c1 + (c2 - c1) * (f + 0.12), 0.03, 0.026, '#f2f2ee');
      }
      const ia = A - RW / 2 + 0.06, ir = ia / Math.cos(Math.PI / 6), n = 20;      // the island: a hexagon of strips across,
      for (let i = 0; i < n; i++) {                                                // reaching under the ring
        const v0 = -ia + i * (2 * ia / n), v1 = v0 + 2 * ia / n, vi = v0 * v1 < 0 ? 0 : Math.min(Math.abs(v0), Math.abs(v1));
        const half = ir - vi / Math.sqrt(3), [ix, iz] = wpos(c0, (v0 + v1) / 2);
        props.put(ix, 0.018, iz, alongZ ? 2 * ia / n + 0.002 : 2 * half, 0.03, alongZ ? 2 * half : 2 * ia / n + 0.002, '#7fae4f');
      }
      for (const sa of [-1, 1]) for (const sc of [-1, 1]) {
        // The access: a street beside the carriageway from the hexagon's slanted side,
        // then one diagonal onto the highway where it is back down.
        const SL = 1.9, a0 = R - (SL / A) * (R / 2) - 0.1;
        strip(sa * a0, sc * SL, sa * 4.3, sc * SL, RW, 0.02, '#3f434a');
        strip(sa * 4.3, sc * SL, sa * 5.5, sc * 1.15, RW, 0.021, '#3f434a');
        for (let f = 0; f < 3; f++) strip(sa * (a0 + 0.35 + f * 0.7), sc * SL, sa * (a0 + 0.67 + f * 0.7), sc * SL, 0.03, 0.026, '#f2f2ee'); // centre dashes
        const [px, pz] = wpos(c0 + sa * 3.6, sc * 2.5);                            // exit sign by the access street
        props.put(px, 0.15, pz, 0.025, 0.3, 0.025, '#6b737b');
        props.put(px, 0.3, pz, alongZ ? 0.3 : 0.015, 0.14, alongZ ? 0.015 : 0.3, '#2f6db5');
        props.put(px, 0.31, pz, alongZ ? 0.2 : 0.02, 0.025, alongZ ? 0.02 : 0.2, '#f2f2ee');
        const n = (J * 7 + sa * 3 + sc) >>> 0;                                      // a car on its way
        if (n % 2) { F.car(D, ...wpos(c0 + sa * 3.3, sc * SL), pick3(F.CAR_COLS, n), heading(sa * (n % 4 === 1 ? 1 : -1)), 0.035); hw.cars++; }
      }
      for (const sa of [-1, 1]) if (built(J + sa * 8) && built(J + sa * 8 + 1)) gantry(J + sa * 8, true);
    }
    for (let k = 0; k < N; k++) {
      if (!built(k)) continue;
      const crossing = cross.get(k) === H;
      if (hc[k] > 0.1 && !crossing) for (const s of [-1, 1]) at(k, s, (0.03 + hc[k]) / 2, 0.14, 0.03 + hc[k], 0.5, '#a9a59c'); // piers
      if (k % 4 === 2 && !crossing) {                                               // lamps in the median, an arm over each side
        const top = 0.03 + hc[k] + 0.62;
        at(k, 0, top / 2, 0.035, top, 0.035, '#6b737b');
        at(k, 0, top, 0.03, 0.02, 1.4, '#6b737b');
        for (const s of [-1, 1]) at(k, s * 0.68, top - 0.02, 0.06, 0.025, 0.06, '#fff1b8');
      }
    }
  }

  // What the street life shows right now (traffic, boats, animals, people outdoors,
  // trains), summed over the ground pieces, for the statistics panel.
  streetCounts() {
    const c = { cars: 0, buses: 0, motorbikes: 0, trucks: 0, boats: 0, cows: 0, horses: 0, people: 0 };
    for (const g of this.groundCache || []) if (g && g.tally) for (const k in g.tally) c[k] += g.tally[k];
    if (this.hwTally) for (const k in this.hwTally) c[k] += this.hwTally[k];
    for (const k in this.fieldTally) c[k] += this.fieldTally[k];
    return { ...c, trains: this.trains ? this.trains.n : 0, trainType: this.trains ? this.trains.type : '' };
  }

  placeMatrix(b, obj) {
    obj.position.set(b.x + b.w / 2 - HALF, 0, b.y + b.h / 2 - HALF);
    obj.rotation.set(0, (b.rot * Math.PI) / 2, 0);
  }

  meshesFor(b) {
    const m = getModel(b);
    const g = new THREE.Group();
    for (const k of ['plain', 'wall', 'glass']) {
      if (!m[k]) continue;
      const mesh = new THREE.Mesh(m[k], this.mats[k]);
      mesh.castShadow = mesh.receiveShadow = true;
      g.add(mesh);
    }
    this.placeMatrix(b, g);
    return g;
  }

  chunkOf(b) {
    return Math.floor(b.x / CHUNK) + Math.floor(b.y / CHUNK) * NC;
  }

  syncBuildings(st) {
    const now = performance.now();
    const changes = [];
    const B = st.buildings;
    for (const b of B) {
      const key = modelKey(b);
      if (this.keys.get(b.id) !== key) changes.push({ b, prev: this.shown.get(b.id) });
    }
    const removed = [];
    for (const [id, old] of this.shown) if (id >= B.length) removed.push(old);

    const animate = changes.length + removed.length <= MAX_ANIMATED && this.keys.size > 0;
    for (const { b, prev } of changes) {
      this.keys.set(b.id, modelKey(b));
      const was = this.shown.get(b.id), copy = { ...b };
      if (was) this.byChunk[this.chunkOf(was)].delete(b.id);
      this.shown.set(b.id, copy);
      this.byChunk[this.chunkOf(copy)].set(b.id, copy);
      this.dirty.add(this.chunkOf(b));
      this.stopAnim(b.id);
      if (animate) {
        this.urgent.add(this.chunkOf(b));
        const g = this.meshesFor(b);
        const s0 = prev ? modelHeight(prev) / modelHeight(b) : 0.01;
        this.animGroup.add(g);
        this.anims.set(b.id, { group: g, t0: now, s0, fresh: !prev });
      }
    }
    for (const old of removed) {
      this.keys.delete(old.id);
      this.shown.delete(old.id);
      this.byChunk[this.chunkOf(old)].delete(old.id);
      this.dirty.add(this.chunkOf(old));
      this.stopAnim(old.id);
      if (animate) {
        this.urgent.add(this.chunkOf(old));
        const g = this.meshesFor(old);
        this.animGroup.add(g);
        this.anims.set(old.id, { group: g, t0: now, s0: 1, remove: true });
      }
    }
  }

  // Field tiles as pseudo-buildings (src/kinds/fields.js), merged into the chunks
  // with the buildings; they change in place, without the grow-in animation.
  syncFields(st) {
    const seen = new Set();
    let cows = 0, horses = 0;
    for (const b of fieldLots(st, G_FIELD)) {
      seen.add(b.id);
      if (b.crop === PASTURE) { const a = pastureAnimals(b.x, b.y); if (a.horses) horses += a.count; else cows += a.count; }
      const key = modelKey(b), was = this.fields.get(b.id);
      if (was && was[0] === key) continue;
      this.fields.set(b.id, [key, b]);
      this.byChunk[this.chunkOf(b)].set(b.id, b);
      this.dirty.add(this.chunkOf(b));
    }
    for (const [id, [, b]] of this.fields) {
      if (seen.has(id)) continue;
      this.fields.delete(id);
      this.byChunk[this.chunkOf(b)].delete(id);
      this.dirty.add(this.chunkOf(b));
    }
    this.fieldTally = { cows, horses };
  }

  stopAnim(id) {
    const a = this.anims.get(id);
    if (!a) return;
    this.animGroup.remove(a.group);
    this.anims.delete(id);
    if (!a.remove && this.shown.has(id)) { const ci = this.chunkOf(this.shown.get(id)); this.dirty.add(ci); this.urgent.add(ci); }
  }

  rebuildChunk(ci) {
    const group = this.chunks[ci];
    for (const m of group.children) m.geometry.dispose();
    group.clear();
    // Copy each building's cached model straight into one buffer per material,
    // moved to its lot and turned by a quarter turn (b.rot), as placeMatrix does.
    const parts = { plain: [], wall: [], glass: [] }, count = { plain: 0, wall: 0, glass: 0 };
    for (const b of this.byChunk[ci].values()) {
      if (this.anims.has(b.id)) continue;
      const m = getModel(b);
      for (const k in parts) if (m[k]) { parts[k].push(m[k], b); count[k] += m[k].attributes.position.count; }
    }
    for (const k in parts) {
      const n = count[k];
      if (!n) continue;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), uv = new Float32Array(n * 2);
      let o = 0;
      for (let i = 0; i < parts[k].length; i += 2) {
        const g = parts[k][i], b = parts[k][i + 1], A = g.attributes, c = A.position.count;
        const p = A.position.array, q = A.normal.array, r = ((b.rot % 4) + 4) % 4;
        const cs = COS4[r], sn = SIN4[r], cx = b.x + b.w / 2 - HALF, cz = b.y + b.h / 2 - HALF;
        for (let v = 0, j = 0, J = o * 3; v < c; v++, j += 3, J += 3) {
          const x = p[j], z = p[j + 2], nx = q[j], nz = q[j + 2];
          pos[J] = x * cs + z * sn + cx; pos[J + 1] = p[j + 1]; pos[J + 2] = z * cs - x * sn + cz;
          nor[J] = nx * cs + nz * sn; nor[J + 1] = q[j + 1]; nor[J + 2] = nz * cs - nx * sn;
        }
        col.set(A.color.array, o * 3);
        uv.set(A.uv.array, o * 2);
        o += c;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, this.mats[k]);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
  }

  // Compile every shader off the main thread before the first draw, so the page
  // doesn't freeze while the GPU driver works.
  async warmup() {
    this.frame(performance.now()); // build the merged buildings first, so they get compiled too
    try { await this.renderer.compileAsync(this.scene, this.camera); } catch { /* older drivers: compile on draw */ }
    this.ready = true;
    this.sceneChanged = true;
    this.frame(performance.now());
  }

  // Rebuilds changed chunks, nearest the view first, for at most CHUNK_BUDGET ms a
  // frame once the city is on screen, so dragging the slider stays smooth; the
  // rest follow in the next frames. Before the first draw everything is built.
  rebuildDirty() {
    if (!this.dirty.size) return;
    if (!this.ready) { for (const ci of this.dirty) this.rebuildChunk(ci); this.dirty.clear(); this.urgent.clear(); return; }
    // Chunks where an animation starts or ends now, at once: the static copy must go
    // as the animated one appears (or the old building hides the growing one).
    for (const ci of this.urgent) if (this.dirty.delete(ci)) this.rebuildChunk(ci);
    this.urgent.clear();
    if (!this.dirty.size) return;
    const tx = this.target.x + HALF, tz = this.target.z + HALF;
    const far = (ci) => Math.hypot(((ci % NC) + 0.5) * CHUNK - tx, (Math.floor(ci / NC) + 0.5) * CHUNK - tz);
    const order = [...this.dirty].sort((a, b) => far(a) - far(b));
    const t0 = performance.now();
    for (const ci of order) {
      this.rebuildChunk(ci);
      this.dirty.delete(ci);
      if (performance.now() - t0 > CHUNK_BUDGET) break;
    }
  }

  // Draws only when something changed; an idle city costs nothing.
  frame(now) {
    if (this.anims.size || this.dirty.size) this.sceneChanged = true;
    for (const [id, a] of this.anims) {
      const t = Math.min(1, (now - a.t0) / ANIM_MS);
      if (a.remove) {
        const s = 1 - easeInOut(t);
        a.group.scale.set(1, Math.max(0.001, s), 1);
      } else {
        const sy = a.s0 + (1 - a.s0) * easeOutBack(t);
        const sx = a.fresh ? 0.6 + 0.4 * easeOutBack(t) : 1;
        a.group.scale.set(sx, Math.max(0.001, sy), sx);
      }
      if (t >= 1) {
        this.animGroup.remove(a.group);
        this.anims.delete(id);
        if (!a.remove) { const ci = this.chunkOf(this.shown.get(id) || { x: 0, y: 0 }); this.dirty.add(ci); this.urgent.add(ci); }
      }
    }
    this.rebuildDirty();
    if (!this.ready) return;
    const cameraMoving = this.yaw !== this.yawTo || this.zoom !== this.camera.zoom;
    if (!this.sceneChanged && !this.needsRender && !cameraMoving) return;
    this.updateCamera(now);
    if (this.sceneChanged) this.renderer.shadowMap.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
    this.sceneChanged = this.needsRender = false;
  }
}
