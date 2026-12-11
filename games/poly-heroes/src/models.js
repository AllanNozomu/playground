// Low-poly model factories. Every model faces +Z and stands on y = 0,
// centered on its tile (local origin = tile center).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------------------------------------------------------------- primitives

const matCache = new Map();
const geoCache = new Map();

export function mat(color) {
  const c = new THREE.Color(color);
  const key = c.getHexString();
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshLambertMaterial({ color: c, flatShading: true }));
  }
  return matCache.get(key);
}

function geo(key, make) {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
}

function mesh(geometry, color) {
  const m = new THREE.Mesh(geometry, mat(color));
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export const box = (w, h, d, color) =>
  mesh(geo(`box${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), color);
export const cyl = (rt, rb, h, seg, color) =>
  mesh(geo(`cyl${rt},${rb},${h},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), color);
export const cone = (r, h, seg, color) =>
  mesh(geo(`cone${r},${h},${seg}`, () => new THREE.ConeGeometry(r, h, seg)), color);
export const ico = (r, color, detail = 0) =>
  mesh(geo(`ico${r},${detail}`, () => new THREE.IcosahedronGeometry(r, detail)), color);

/** Position helper: at(mesh, x, y, z) -> mesh */
export function at(obj, x, y, z) {
  obj.position.set(x, y, z);
  return obj;
}

/** Slight brightness variation, quantized so materials stay shareable. */
export function vary(color, rng = Math.random, amount = 0.06) {
  const c = new THREE.Color(color);
  const step = (Math.floor(rng() * 5) - 2) * (amount / 2);
  c.offsetHSL(0, 0, step);
  return c;
}

/** A pivot group (for limbs) at (x, y, z) holding a box hanging downwards. */
function limb(x, y, z, w, h, d, color) {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  p.add(at(box(w, h, d, color), 0, -h / 2, 0));
  return p;
}

// --------------------------------------------------------------------- nature

export function createPineTree(rng = Math.random) {
  const g = new THREE.Group();
  g.add(at(cyl(0.1, 0.14, 0.6, 5, 0x6b4a2b), 0, 0.3, 0));
  const green = vary(0x2f6b3a, rng);
  g.add(at(cone(0.75, 1.0, 6, green), 0, 0.9, 0));
  g.add(at(cone(0.58, 0.85, 6, green), 0, 1.4, 0));
  g.add(at(cone(0.4, 0.7, 6, green), 0, 1.85, 0));
  return g;
}

export function createOakTree(rng = Math.random) {
  const g = new THREE.Group();
  g.add(at(cyl(0.12, 0.17, 1.0, 5, 0x6b4a2b), 0, 0.5, 0));
  const green = vary(0x4f8f3a, rng);
  g.add(at(ico(0.75, green), 0, 1.45, 0));
  g.add(at(ico(0.5, vary(0x4f8f3a, rng)), 0.35, 1.25, 0.2));
  g.add(at(ico(0.45, green), -0.3, 1.75, -0.1));
  return g;
}

export function createRock(rng = Math.random) {
  const g = new THREE.Group();
  const r = at(ico(0.38, vary(0x8a8a86, rng, 0.1)), 0, 0.12, 0);
  r.scale.set(1 + rng() * 0.4, 0.6 + rng() * 0.3, 1 + rng() * 0.3);
  r.rotation.set(rng(), rng() * 3, rng());
  g.add(r);
  return g;
}

export function createBush(rng = Math.random) {
  const g = new THREE.Group();
  const c = vary(0x4c8a35, rng);
  g.add(at(ico(0.28, c), 0, 0.18, 0));
  g.add(at(ico(0.2, c), 0.22, 0.12, 0.08));
  return g;
}

export function createFlowers(rng = Math.random) {
  const g = new THREE.Group();
  const colors = [0xf2e85c, 0xe85c8a, 0xffffff, 0xb07cf2, 0xf29a3c];
  for (let i = 0; i < 3; i++) {
    const x = (rng() - 0.5) * 0.6, z = (rng() - 0.5) * 0.6;
    g.add(at(box(0.03, 0.18, 0.03, 0x3f7a2a), x, 0.09, z));
    g.add(at(box(0.09, 0.06, 0.09, colors[Math.floor(rng() * colors.length)]), x, 0.2, z));
  }
  return g;
}

export function createReeds(rng = Math.random) {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const h = 0.4 + rng() * 0.3;
    const r = at(box(0.04, h, 0.04, 0x6f8f3a), (rng() - 0.5) * 0.6, h / 2, (rng() - 0.5) * 0.6);
    r.rotation.z = (rng() - 0.5) * 0.3;
    g.add(r);
  }
  return g;
}

export function createLilyPad(rng = Math.random) {
  const g = new THREE.Group();
  const p = at(cyl(0.2, 0.2, 0.02, 6, 0x3f8a3a), (rng() - 0.5) * 0.4, 0.02, (rng() - 0.5) * 0.4);
  p.castShadow = false;
  g.add(p);
  return g;
}

// ---------------------------------------------------------------- farm stuff

export function createWheat(rng = Math.random) {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const x = (rng() - 0.5) * 0.7, z = (rng() - 0.5) * 0.7;
    g.add(at(box(0.04, 0.45, 0.04, 0xc9a640), x, 0.22, z));
    g.add(at(box(0.08, 0.14, 0.08, 0xe3c35a), x, 0.5, z));
  }
  return g;
}

export function createCabbage(rng = Math.random) {
  const g = new THREE.Group();
  g.add(at(ico(0.18, vary(0x7fb34a, rng)), -0.15, 0.13, 0.1));
  g.add(at(ico(0.16, vary(0x6aa63e, rng)), 0.17, 0.12, -0.12));
  return g;
}

export function createFencePost(tall = false) {
  const g = new THREE.Group();
  const h = tall ? 0.95 : 0.7;
  g.add(at(box(0.12, h, 0.12, 0x7a5432), 0, h / 2, 0));
  return g;
}

/** Rail between two adjacent fence tile centers; axis 'x' or 'z'. */
export function createFenceRail(axis) {
  const g = new THREE.Group();
  for (const y of [0.3, 0.55]) {
    g.add(at(axis === 'x' ? box(1, 0.07, 0.05, 0x8a6240) : box(0.05, 0.07, 1, 0x8a6240), 0, y, 0));
  }
  return g;
}

export function createWell() {
  const g = new THREE.Group();
  g.add(at(cyl(0.45, 0.5, 0.55, 8, 0x8f8a80), 0, 0.275, 0));
  const water = at(cyl(0.38, 0.38, 0.02, 8, 0x3d7fb8), 0, 0.56, 0);
  water.castShadow = false;
  g.add(water);
  g.add(at(box(0.08, 1.0, 0.08, 0x6b4a2b), 0.4, 1.0, 0));
  g.add(at(box(0.08, 1.0, 0.08, 0x6b4a2b), -0.4, 1.0, 0));
  g.add(at(box(0.9, 0.06, 0.06, 0x6b4a2b), 0, 1.25, 0));
  const roof = at(cone(0.75, 0.45, 4, 0xa8443a), 0, 1.7, 0);
  roof.rotation.y = Math.PI / 4;
  g.add(roof);
  return g;
}

export function createCoop() {
  const g = new THREE.Group();
  g.add(at(box(1.7, 0.8, 1.5, 0xa0703f), 0, 0.4, 0));
  g.add(at(box(0.35, 0.35, 0.05, 0x2a1d12), 0, 0.3, 0.76));
  const roof = at(cone(1.3, 0.6, 4, 0x8c3b30), 0, 1.1, 0);
  roof.rotation.y = Math.PI / 4;
  g.add(roof);
  return g;
}

// ------------------------------------------------------------- wilderness

export function createTent(rng = Math.random) {
  const g = new THREE.Group();
  const hide = vary(0x8a6a4a, rng, 0.08);
  const tent = at(cone(1.15, 1.7, 4, hide), 0, 0.85, 0);
  tent.rotation.y = Math.PI / 4;
  g.add(tent);
  g.add(at(box(0.5, 0.7, 0.05, 0x2a1d12), 0, 0.35, 0.8));
  g.add(at(box(0.06, 0.35, 0.06, 0x5a3a1e), 0, 1.8, 0));
  return g;
}

export function createCampfire() {
  const g = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    g.add(at(ico(0.1, 0x7a7a76), Math.cos(a) * 0.35, 0.06, Math.sin(a) * 0.35));
  }
  const l1 = at(box(0.55, 0.08, 0.08, 0x5a3a1e), 0, 0.08, 0);
  l1.rotation.y = 0.6;
  const l2 = at(box(0.55, 0.08, 0.08, 0x5a3a1e), 0, 0.12, 0);
  l2.rotation.y = -0.6;
  const f1 = at(cone(0.2, 0.5, 5, 0xf28c28), 0, 0.35, 0);
  const f2 = at(cone(0.11, 0.35, 5, 0xf2d23c), 0.04, 0.32, 0.03);
  f1.castShadow = f2.castShadow = false;
  g.add(l1, l2, f1, f2);
  return g;
}

export function createTombstone(rng = Math.random) {
  const g = new THREE.Group();
  const stone = vary(0x8f8c86, rng, 0.08);
  if (rng() < 0.3) {
    g.add(at(box(0.08, 0.7, 0.08, 0x4a3626), 0, 0.35, -0.2));
    g.add(at(box(0.4, 0.08, 0.08, 0x4a3626), 0, 0.5, -0.2));
  } else {
    const t = at(box(0.5, 0.65, 0.14, stone), 0, 0.32, -0.2);
    t.rotation.z = (rng() - 0.5) * 0.25;
    g.add(t);
    g.add(at(box(0.3, 0.04, 0.02, 0x5a5854), 0, 0.45, -0.12));
  }
  const mound = at(box(0.5, 0.1, 0.7, 0x5c4a32), 0, 0.05, 0.15);
  mound.castShadow = false;
  g.add(mound);
  return g;
}

export function createPillar(broken, rng = Math.random) {
  const g = new THREE.Group();
  const stone = vary(0xbab4a6, rng, 0.06);
  const h = broken ? 0.5 + rng() * 0.8 : 2.4;
  g.add(at(box(0.8, 0.2, 0.8, 0xa8a294), 0, 0.1, 0));
  g.add(at(cyl(0.28, 0.32, h, 8, stone), 0, 0.2 + h / 2, 0));
  if (!broken) g.add(at(box(0.75, 0.18, 0.75, 0xa8a294), 0, 0.2 + h + 0.09, 0));
  return g;
}

// ----------------------------------------------------------------- furniture

const WOOD = 0x9a6b3f;
const DARK_WOOD = 0x6b4628;

export const FURNITURE = {
  table() {
    const g = new THREE.Group();
    g.add(at(box(0.9, 0.08, 0.9, WOOD), 0, 0.7, 0));
    for (const [x, z] of [[0.38, 0.38], [-0.38, 0.38], [0.38, -0.38], [-0.38, -0.38]]) {
      g.add(at(box(0.08, 0.66, 0.08, DARK_WOOD), x, 0.33, z));
    }
    return g;
  },
  stool() {
    const g = new THREE.Group();
    g.add(at(cyl(0.18, 0.18, 0.06, 6, WOOD), 0, 0.45, 0));
    g.add(at(cyl(0.05, 0.07, 0.42, 5, DARK_WOOD), 0, 0.21, 0));
    return g;
  },
  bed() {
    const g = new THREE.Group();
    g.add(at(box(0.8, 0.3, 0.95, DARK_WOOD), 0, 0.15, 0));
    g.add(at(box(0.82, 0.1, 0.62, 0xb03a3a), 0, 0.33, 0.15));
    g.add(at(box(0.6, 0.1, 0.25, 0xf2ead8), 0, 0.34, -0.3));
    g.add(at(box(0.8, 0.5, 0.08, DARK_WOOD), 0, 0.25, -0.45));
    return g;
  },
  chest() {
    const g = new THREE.Group();
    g.add(at(box(0.7, 0.4, 0.5, 0x8a5a2b), 0, 0.2, 0));
    g.add(at(box(0.72, 0.12, 0.52, 0x6b4224), 0, 0.46, 0));
    g.add(at(box(0.1, 0.12, 0.04, 0xe3c35a), 0, 0.38, 0.27));
    return g;
  },
  barrel() {
    const g = new THREE.Group();
    g.add(at(cyl(0.3, 0.3, 0.7, 8, 0x8b5a2b), 0, 0.35, 0));
    g.add(at(cyl(0.31, 0.31, 0.05, 8, 0x3a3a3a), 0, 0.15, 0));
    g.add(at(cyl(0.31, 0.31, 0.05, 8, 0x3a3a3a), 0, 0.55, 0));
    return g;
  },
  counter() {
    const g = new THREE.Group();
    g.add(at(box(1.0, 0.85, 0.7, DARK_WOOD), 0, 0.425, 0));
    g.add(at(box(1.0, 0.06, 0.78, WOOD), 0, 0.88, 0));
    return g;
  },
  hay() {
    const g = new THREE.Group();
    g.add(at(box(0.85, 0.5, 0.6, 0xd8b84a), 0, 0.25, 0));
    g.add(at(box(0.87, 0.05, 0.62, 0xa88a30), 0, 0.25, 0));
    return g;
  },
  trough() {
    const g = new THREE.Group();
    g.add(at(box(0.9, 0.3, 0.5, DARK_WOOD), 0, 0.15, 0));
    const w = at(box(0.8, 0.02, 0.4, 0x3d7fb8), 0, 0.3, 0);
    w.castShadow = false;
    g.add(w);
    return g;
  },
  shelf() {
    const g = new THREE.Group();
    g.add(at(box(0.9, 1.3, 0.35, DARK_WOOD), 0, 0.65, 0));
    for (const y of [0.45, 0.85]) g.add(at(box(0.8, 0.05, 0.3, WOOD), 0, y, 0.05));
    g.add(at(box(0.12, 0.2, 0.12, 0x5a8fc2), -0.2, 0.97, 0.05));
    g.add(at(box(0.12, 0.16, 0.12, 0xc25a5a), 0.15, 0.55, 0.05));
    return g;
  },
};

// ------------------------------------------------------------------- characters

export function createPlayer() {
  const group = new THREE.Group();
  const body = new THREE.Group(); // bobs while walking
  group.add(body);

  const skin = 0xf1c27d, tunic = 0x3b6fb6, pants = 0x5b4630, hair = 0x5a3a1e, boot = 0x3a2a1a;

  const legs = [-0.11, 0.11].map((x) => {
    const p = limb(x, 0.55, 0, 0.17, 0.43, 0.2, pants);
    p.add(at(box(0.19, 0.12, 0.24, boot), 0, -0.49, 0.02));
    body.add(p);
    return p;
  });

  body.add(at(box(0.46, 0.5, 0.28, tunic), 0, 0.8, 0));
  body.add(at(box(0.48, 0.07, 0.3, 0x2b1d12), 0, 0.6, 0));
  body.add(at(box(0.08, 0.08, 0.02, 0xe3c35a), 0, 0.6, 0.16));

  const arms = [-0.31, 0.31].map((x) => {
    const p = limb(x, 1.0, 0, 0.14, 0.36, 0.16, tunic);
    p.add(at(box(0.12, 0.12, 0.12, skin), 0, -0.42, 0));
    body.add(p);
    return p;
  });

  body.add(at(box(0.32, 0.32, 0.32, skin), 0, 1.23, 0));
  body.add(at(box(0.34, 0.1, 0.34, hair), 0, 1.42, 0));
  body.add(at(box(0.34, 0.22, 0.08, hair), 0, 1.3, -0.14));
  body.add(at(box(0.05, 0.06, 0.02, 0x222222), -0.08, 1.25, 0.165));
  body.add(at(box(0.05, 0.06, 0.02, 0x222222), 0.08, 1.25, 0.165));

  // legs[0] / arms[0] are the character's RIGHT side (-X when facing +Z).
  return { group, body, legs, arms };
}

export function createCow(rng = Math.random) {
  const group = new THREE.Group();
  const brown = rng() < 0.4;
  const base = brown ? 0x8b5a2b : 0xf2efe6;
  const spot = brown ? 0xf2efe6 : 0x2a2a2a;

  group.add(at(box(0.55, 0.5, 1.0, base), 0, 0.68, 0));
  group.add(at(box(0.57, 0.22, 0.28, spot), 0, 0.75, 0.12));
  group.add(at(box(0.57, 0.18, 0.2, spot), 0, 0.62, -0.28));
  group.add(at(box(0.18, 0.12, 0.12, 0xf0a8b0), 0, 0.44, -0.2)); // udder
  const tail = at(box(0.05, 0.4, 0.05, base), 0, 0.6, -0.52);
  tail.rotation.x = 0.2;
  group.add(tail);

  const legs = [[-0.18, 0.35], [0.18, 0.35], [-0.18, -0.35], [0.18, -0.35]].map(([x, z]) => {
    const p = limb(x, 0.45, z, 0.13, 0.45, 0.13, base);
    group.add(p);
    return p;
  });

  const head = new THREE.Group();
  head.position.set(0, 0.85, 0.48);
  head.add(at(box(0.32, 0.32, 0.4, base), 0, 0, 0.18));
  head.add(at(box(0.28, 0.16, 0.08, 0xf0a8b0), 0, -0.08, 0.4));
  head.add(at(box(0.06, 0.12, 0.06, 0xeee2c0), -0.13, 0.2, 0.08));
  head.add(at(box(0.06, 0.12, 0.06, 0xeee2c0), 0.13, 0.2, 0.08));
  head.add(at(box(0.12, 0.06, 0.08, base), -0.22, 0.08, 0.1));
  head.add(at(box(0.12, 0.06, 0.08, base), 0.22, 0.08, 0.1));
  group.add(head);

  return { group, legs, head };
}

export function createSheep(rng = Math.random) {
  const group = new THREE.Group();
  const wool = vary(0xf4f1ea, rng, 0.04);
  const face = 0x3a3330;

  const body = at(ico(0.42, wool), 0, 0.62, 0);
  body.scale.set(0.9, 0.8, 1.2);
  group.add(body);
  group.add(at(ico(0.2, wool), 0, 0.85, 0.15));

  const legs = [[-0.15, 0.25], [0.15, 0.25], [-0.15, -0.25], [0.15, -0.25]].map(([x, z]) => {
    const p = limb(x, 0.4, z, 0.1, 0.4, 0.1, face);
    group.add(p);
    return p;
  });

  const head = new THREE.Group();
  head.position.set(0, 0.72, 0.42);
  head.add(at(box(0.24, 0.26, 0.3, face), 0, 0, 0.12));
  head.add(at(box(0.26, 0.12, 0.16, wool), 0, 0.15, 0.06));
  head.add(at(box(0.12, 0.05, 0.08, face), -0.17, 0.04, 0.04));
  head.add(at(box(0.12, 0.05, 0.08, face), 0.17, 0.04, 0.04));
  group.add(head);

  return { group, legs, head };
}

export function createChicken(rng = Math.random) {
  const group = new THREE.Group();
  const feathers = rng() < 0.3 ? 0xb5743a : 0xf7f3ea;

  group.add(at(box(0.24, 0.22, 0.3, feathers), 0, 0.27, 0));
  const tail = at(box(0.14, 0.16, 0.08, feathers), 0, 0.38, -0.16);
  tail.rotation.x = -0.4;
  group.add(tail);

  const legs = [-0.06, 0.06].map((x) => {
    const p = limb(x, 0.17, 0, 0.03, 0.17, 0.03, 0xe8a33a);
    group.add(p);
    return p;
  });

  const head = new THREE.Group();
  head.position.set(0, 0.38, 0.12);
  head.add(at(box(0.14, 0.16, 0.14, feathers), 0, 0.06, 0.03));
  head.add(at(box(0.06, 0.05, 0.08, 0xe8a33a), 0, 0.05, 0.13));
  head.add(at(box(0.04, 0.07, 0.1, 0xd8342c), 0, 0.17, 0.03));
  head.add(at(box(0.04, 0.06, 0.03, 0xd8342c), 0, -0.01, 0.11));
  group.add(head);

  return { group, legs, head };
}

// --------------------------------------------------------------- batching

/**
 * Bake every mesh in `group` into one mesh per material. Static scenery is
 * hundreds of tiny meshes; merging them keeps draw calls low.
 */
export function mergeStatic(group) {
  group.updateMatrixWorld(true);
  const byMaterial = new Map();
  group.traverse((o) => {
    if (!o.isMesh) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    }
    const key = o.material.uuid;
    if (!byMaterial.has(key)) byMaterial.set(key, { material: o.material, geos: [], shadow: o.castShadow });
    byMaterial.get(key).geos.push(g);
  });

  const out = new THREE.Group();
  for (const { material, geos, shadow } of byMaterial.values()) {
    const merged = new THREE.Mesh(mergeGeometries(geos), material);
    merged.castShadow = shadow;
    merged.receiveShadow = true;
    out.add(merged);
    geos.forEach((g) => g.dispose());
  }
  return out;
}
