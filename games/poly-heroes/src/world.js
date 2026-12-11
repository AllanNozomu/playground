// Builds the 3D world from a generated layout (see mapgen.js):
// terrain, village, monster zones, scenery and creatures.
import * as THREE from 'three';
import { MAP_W, MAP_H } from './config.js';
import { mulberry32, randInt, clamp } from './utils.js';
import { generateLayout, T } from './mapgen.js';
import * as M from './models.js';
import { Building } from './buildings.js';
import { Creature } from './creatures.js';

const GROUND_COLORS = {
  [T.GRASS]: 0x6fae4a,
  [T.PATH]: 0xc2a06b,
  [T.WATER]: 0x4a90c8,
  [T.FLOOR]: 0x9a7a52,
  [T.FIELD]: 0x7a5a36,
  [T.FENCE]: 0x6fae4a,
  [T.OPEN]: 0x6fae4a,
  [T.DIRT]: 0x9c8257,
  [T.GRAVE]: 0x557a3e,
  [T.STONE]: 0x9a968c,
};

export function buildWorld(scene, grid, seed) {
  const layout = generateLayout(seed, MAP_W, MAP_H);
  const rng = mulberry32(seed ^ 0x9e3779b9);
  const types = layout.types;
  const getT = (x, z) => (grid.inBounds(x, z) ? types[z * MAP_W + x] : -1);
  const setT = (x, z, t) => { if (grid.inBounds(x, z)) types[z * MAP_W + x] = t; };

  // Everything static goes here and is merged into a few meshes at the end.
  const statics = new THREE.Group();
  const ctx = {
    scene, grid, statics, rng, getT, setT,
    buildings: [],
    spawns: [], // { kind, area, count }
    rect(x0, z0, x1, z1, t) {
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) setT(x, z, t);
    },
    place(obj, x, z, rot = 0) {
      obj.position.set(x + 0.5, 0, z + 0.5);
      obj.rotation.y = rot;
      statics.add(obj);
      return obj;
    },
    fenceRect(x0, z0, x1, z1, gate) {
      const isFence = (x, z) => getT(x, z) === T.FENCE;
      for (let z = z0; z <= z1; z++) {
        for (let x = x0; x <= x1; x++) {
          if (x !== x0 && x !== x1 && z !== z0 && z !== z1) continue;
          if (x === gate.x && z === gate.z) { setT(x, z, T.PATH); continue; }
          setT(x, z, T.FENCE);
          grid.block(x, z);
        }
      }
      for (let z = z0; z <= z1; z++) {
        for (let x = x0; x <= x1; x++) {
          if (!isFence(x, z)) continue;
          const nextToGate = Math.abs(x - gate.x) + Math.abs(z - gate.z) === 1;
          ctx.place(M.createFencePost(nextToGate), x, z);
          if (isFence(x + 1, z)) { const r = M.createFenceRail('x'); r.position.set(x + 1, 0, z + 0.5); statics.add(r); }
          if (isFence(x, z + 1)) { const r = M.createFenceRail('z'); r.position.set(x + 0.5, 0, z + 1); statics.add(r); }
        }
      }
    },
  };

  // Water is never walkable (roads that cross it were already turned into fords).
  for (let z = 0; z < MAP_H; z++) for (let x = 0; x < MAP_W; x++) if (getT(x, z) === T.WATER) grid.block(x, z);

  buildVillage(stamp(ctx, layout.village.dx, layout.village.dz), ctx);
  for (const zone of layout.zones) ZONE_BUILDERS[zone.kind](stamp(ctx, zone.x0, zone.z0), zone);

  scatterScenery(ctx, layout);

  // ---------------------------------------------------------------- ground
  scene.add(buildGround(getT, rng));
  const outer = new THREE.Mesh(
    new THREE.PlaneGeometry(500, 500).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: 0x5f9a40 }),
  );
  outer.position.set(MAP_W / 2, -0.02, MAP_H / 2);
  outer.receiveShadow = true;
  scene.add(outer);

  scene.add(M.mergeStatic(statics));

  // ------------------------------------------------------------- creatures
  const creatures = [];
  for (const { kind, area, count } of ctx.spawns) {
    for (let i = 0; i < count; i++) {
      for (let tries = 0; tries < 30; tries++) {
        const x = randInt(rng, area.x0, area.x1), z = randInt(rng, area.z0, area.z1);
        if (!grid.isWalkable(x, z)) continue;
        creatures.push(new Creature(scene, grid, kind, area, { x, z }, rng));
        break;
      }
    }
  }

  // ------------------------------------------------------- sanity check
  const spawn = layout.village.spawn;
  for (const zone of layout.zones) {
    const e = zone.entrance;
    if (!grid.findPath(spawn.x, spawn.z, e.x, e.z)) {
      console.warn(`[world] ${zone.label} at ${e.x},${e.z} is not reachable from spawn (seed ${seed})`);
    }
  }

  const inRect = (r, t) => t.x >= r.x0 && t.x <= r.x1 && t.z >= r.z0 && t.z <= r.z1;
  const zoneAt = (t) => {
    const b = ctx.buildings.find((bb) => bb.contains(t));
    if (b) return b.name;
    const zone = layout.zones.find((zz) => inRect(zz, t));
    if (zone) return zone.label;
    return inRect(layout.village, t) ? 'Village' : 'Wilderness';
  };

  return { buildings: ctx.buildings, creatures, spawn: { ...spawn }, seed, zoneAt };
}

// ===================================================================== stamp

/** Same helpers as ctx, but in local coordinates offset by (ox, oz). */
function stamp(ctx, ox, oz) {
  return {
    rect: (x0, z0, x1, z1, t) => ctx.rect(x0 + ox, z0 + oz, x1 + ox, z1 + oz, t),
    setT: (x, z, t) => ctx.setT(x + ox, z + oz, t),
    block: (x, z) => ctx.grid.block(x + ox, z + oz),
    blockRect(x0, z0, x1, z1) {
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) ctx.grid.block(x + ox, z + oz);
    },
    place: (obj, x, z, rot = 0) => ctx.place(obj, x + ox, z + oz, rot),
    /** Place at a tile corner (for 2x2 objects). */
    placeCorner(obj, x, z, rot = 0) {
      obj.position.set(x + ox, 0, z + oz);
      obj.rotation.y = rot;
      ctx.statics.add(obj);
    },
    fenceRect: (x0, z0, x1, z1, gate) =>
      ctx.fenceRect(x0 + ox, z0 + oz, x1 + ox, z1 + oz, { x: gate.x + ox, z: gate.z + oz }),
    area: (x0, z0, x1, z1) => ({ x0: x0 + ox, z0: z0 + oz, x1: x1 + ox, z1: z1 + oz }),
    building(o) {
      const b = new Building({
        ...o,
        x0: o.x0 + ox, z0: o.z0 + oz, x1: o.x1 + ox, z1: o.z1 + oz,
        door: { x: o.door.x + ox, z: o.door.z + oz },
        furniture: (o.furniture ?? []).map((f) => ({ ...f, x: f.x + ox, z: f.z + oz })),
      });
      ctx.rect(b.x0, b.z0, b.x1, b.z1, T.FLOOR);
      b.build(ctx.statics, ctx.scene, ctx.grid);
      ctx.buildings.push(b);
      return b;
    },
    spawn: (kind, area, count) => ctx.spawns.push({ kind, area, count }),
  };
}

// =================================================================== village
// Coordinates are the village template's (see VILLAGE_TEMPLATE in mapgen.js).

function buildVillage(s, ctx) {
  const { rng } = ctx;

  // Streets, plaza and small paths to each door/gate.
  s.rect(7, 24, 46, 25, T.PATH); // east-west main street
  s.rect(24, 12, 25, 39, T.PATH); // north-south main street
  s.rect(21, 21, 28, 28, T.PATH); // plaza
  s.rect(17, 20, 17, 23, T.PATH); // to house
  s.rect(33, 21, 33, 23, T.PATH); // to tavern
  s.rect(32, 26, 32, 29, T.PATH); // to shed
  s.rect(13, 26, 13, 29, T.PATH); // to field
  s.rect(41, 26, 41, 27, T.PATH); // to pen

  s.place(M.createWell(), 22, 22);
  s.block(22, 22);

  const house = s.building({
    name: 'House',
    x0: 14, z0: 14, x1: 20, z1: 19, door: { x: 17, z: 19 },
    wallColor: 0xe8dcc0, roofColor: 0xb5473a,
    furniture: [
      { type: 'bed', x: 15, z: 15 },
      { type: 'chest', x: 16, z: 15 },
      { type: 'shelf', x: 19, z: 15 },
      { type: 'table', x: 18, z: 17 },
      { type: 'stool', x: 17, z: 17, block: false },
      { type: 'stool', x: 19, z: 17, block: false },
      { type: 'barrel', x: 15, z: 18 },
    ],
  });
  const tavern = s.building({
    name: 'Tavern',
    x0: 29, z0: 13, x1: 38, z1: 20, door: { x: 33, z: 20 },
    wallColor: 0xb5aa9c, roofColor: 0x4a6fa5, chimney: true, wallH: 2.0,
    floorColors: [0x8f6a45, 0x84603d],
    furniture: [
      { type: 'counter', x: 30, z: 16 },
      { type: 'counter', x: 31, z: 16 },
      { type: 'counter', x: 32, z: 16 },
      { type: 'barrel', x: 30, z: 14 },
      { type: 'barrel', x: 31, z: 14 },
      { type: 'barrel', x: 32, z: 14 },
      { type: 'shelf', x: 34, z: 14 },
      { type: 'chest', x: 37, z: 14 },
      { type: 'table', x: 35, z: 17 },
      { type: 'stool', x: 34, z: 17, block: false },
      { type: 'stool', x: 36, z: 17, block: false },
      { type: 'table', x: 31, z: 18 },
      { type: 'stool', x: 30, z: 18, block: false },
      { type: 'stool', x: 32, z: 18, block: false },
      { type: 'barrel', x: 37, z: 19 },
    ],
  });
  const shed = s.building({
    name: 'Shed',
    x0: 30, z0: 30, x1: 35, z1: 35, door: { x: 32, z: 30 },
    wallColor: 0x8a5d3b, roofColor: 0x7a5a3a, windowEvery: 4,
    furniture: [
      { type: 'hay', x: 31, z: 34 },
      { type: 'hay', x: 32, z: 34 },
      { type: 'hay', x: 34, z: 34 },
      { type: 'hay', x: 34, z: 33, rot: Math.PI / 2 },
      { type: 'barrel', x: 34, z: 31 },
    ],
  });

  // Barrels outside the tavern.
  s.place(M.FURNITURE.barrel(), 34, 21); s.block(34, 21);
  s.place(M.FURNITURE.barrel(), 35, 21); s.block(35, 21);

  // Crop field.
  s.fenceRect(8, 30, 18, 38, { x: 13, z: 30 });
  for (let z = 31; z <= 37; z++) {
    for (let x = 9; x <= 17; x++) {
      if (x === 13) { s.setT(x, z, T.PATH); continue; } // walkway
      s.setT(x, z, T.FIELD);
      s.place(z % 2 ? M.createWheat(rng) : M.createCabbage(rng), x, z);
    }
  }

  // Animal pen.
  const pen = s.area(39, 29, 44, 37);
  s.fenceRect(38, 28, 45, 38, { x: 41, z: 28 });
  s.rect(39, 29, 44, 37, T.OPEN);
  s.place(M.FURNITURE.trough(), 44, 32, Math.PI / 2); s.block(44, 32);
  s.place(M.FURNITURE.hay(), 39, 37); s.block(39, 37);

  // Chicken yard + coop.
  const yard = s.area(26, 30, 29, 35);
  s.rect(26, 30, 29, 37, T.OPEN);
  s.placeCorner(M.createCoop(), 29, 37);
  s.blockRect(28, 36, 29, 37);

  const interior = (b) => ({ x0: b.x0 + 1, z0: b.z0 + 1, x1: b.x1 - 1, z1: b.z1 - 1 });
  s.spawn('cow', pen, 3);
  s.spawn('sheep', pen, 3);
  s.spawn('horse', pen, 2);
  s.spawn('chicken', yard, 5);
  s.spawn('dog', s.area(18, 20, 30, 29), 2);
  s.spawn('cat', interior(house), 1);
  s.spawn('cat', interior(tavern), 1);
  s.spawn('cat', s.area(21, 21, 28, 28), 1);
  s.spawn('rat', interior(shed), 2);
}

// ===================================================================== zones
// Local coordinates: (0, 0) is the zone footprint's top-left tile.

const ZONE_BUILDERS = {
  /** 13x11: tents around a campfire. */
  orcCamp(s) {
    s.rect(0, 0, 12, 10, T.DIRT);
    for (const [x, z] of [[3, 2], [10, 2], [3, 9], [10, 9]]) {
      s.placeCorner(M.createTent(), x, z, Math.atan2(6.5 - x, 5.5 - z)); // face the fire
      s.blockRect(x - 1, z - 1, x, z);
    }
    s.place(M.createCampfire(), 6, 5);
    s.block(6, 5);
    s.spawn('orc', s.area(0, 0, 12, 10), 4);
  },

  /** 13x11: fenced, rows of graves, gate facing the village. */
  graveyard(s, zone) {
    const gate = { x: zone.gate.x - zone.x0, z: zone.gate.z - zone.z0 };
    s.fenceRect(0, 0, 12, 10, gate);
    s.rect(1, 1, 11, 9, T.GRAVE);
    if (zone.side === 'n' || zone.side === 's') s.rect(6, 1, 6, 9, T.PATH);
    else s.rect(1, 5, 11, 5, T.PATH);
    for (const x of [2, 4, 8, 10]) {
      for (const z of [2, 4, 7, 9]) {
        s.place(M.createTombstone(), x, z);
        s.block(x, z);
      }
    }
    s.spawn('skeleton', s.area(1, 1, 11, 9), 4);
  },

  /** 9x13: broken pillars, home of the minotaur and bats. */
  ruins(s) {
    s.rect(0, 0, 8, 12, T.STONE);
    const pillars = [[1, 1, 0], [7, 1, 0], [1, 6, 1], [7, 6, 0], [1, 11, 1], [7, 11, 1], [3, 4, 1], [6, 9, 1]];
    for (const [x, z, broken] of pillars) {
      s.place(M.createPillar(!!broken), x, z);
      s.block(x, z);
    }
    for (const [x, z] of [[2, 8], [5, 3]]) { s.place(M.createRock(), x, z); s.block(x, z); }
    s.spawn('bat', s.area(1, 1, 7, 11), 3);
    s.spawn('minotaur', s.area(1, 1, 7, 11), 1);
  },

  /** 5x7: an open meadow full of rats. */
  ratMeadow(s) {
    s.rect(0, 0, 4, 6, T.OPEN);
    s.spawn('rat', s.area(0, 0, 4, 6), 4);
  },
};

// =================================================================== scenery

function scatterScenery(ctx, layout) {
  const { getT, rng, grid, statics } = ctx;
  const isGrass = (x, z) => { const t = getT(x, z); return t === T.GRASS || t === -1; };
  const nearWater = (x, z) => {
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (getT(x + dx, z + dz) === T.WATER) return true;
    return false;
  };
  const clearAround = (x, z) => {
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (!isGrass(x + dx, z + dz)) return false;
    return true;
  };
  const tree = () => (rng() < 0.55 ? M.createPineTree(rng) : M.createOakTree(rng));
  const scaled = (obj, min, max) => { obj.scale.setScalar(min + rng() * (max - min)); return obj; };

  for (let z = 0; z < MAP_H; z++) {
    for (let x = 0; x < MAP_W; x++) {
      const t = getT(x, z);
      if (t === T.WATER) {
        if (rng() < 0.08) ctx.place(M.createLilyPad(rng), x, z);
        continue;
      }
      if (t !== T.GRASS) continue;
      if (nearWater(x, z)) {
        if (rng() < 0.35) ctx.place(M.createReeds(rng), x, z);
        continue;
      }
      if (!clearAround(x, z)) continue;

      const tc = layout.treeChance(x, z);
      const r = rng();
      if (r < tc) {
        ctx.place(scaled(tree(), 0.85, 1.3), x, z, rng() * Math.PI * 2);
        grid.block(x, z);
      } else if (r < tc + 0.015) {
        ctx.place(M.createRock(rng), x, z);
        grid.block(x, z);
      } else if (r < tc + 0.06) {
        ctx.place(M.createBush(rng), x, z, rng() * 6);
      } else if (r < tc + 0.11) {
        ctx.place(M.createFlowers(rng), x, z);
      }
    }
  }

  // Dense forest outside the playable area so the map doesn't end abruptly,
  // leaving gaps where roads leave the map.
  for (let z = -8; z < MAP_H + 8; z++) {
    for (let x = -8; x < MAP_W + 8; x++) {
      if (grid.inBounds(x, z)) continue;
      if (getT(clamp(x, 0, MAP_W - 1), clamp(z, 0, MAP_H - 1)) === T.PATH) continue;
      if (rng() > 0.5) continue;
      const tr = scaled(tree(), 0.9, 1.5);
      tr.position.set(x + 0.5 + (rng() - 0.5) * 0.4, 0, z + 0.5 + (rng() - 0.5) * 0.4);
      tr.rotation.y = rng() * Math.PI * 2;
      statics.add(tr);
    }
  }
}

/** One quad per tile, each triangle with a slightly varied color: classic low-poly ground. */
function buildGround(getT, rng) {
  const geo = new THREE.PlaneGeometry(MAP_W, MAP_H, MAP_W, MAP_H).toNonIndexed();
  geo.rotateX(-Math.PI / 2);
  geo.translate(MAP_W / 2, 0, MAP_H / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i += 3) {
    const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    const t = getT(Math.floor(cx), Math.floor(cz));
    c.set(GROUND_COLORS[t] ?? GROUND_COLORS[T.GRASS]);
    c.offsetHSL(0, 0, (rng() - 0.5) * 0.04);
    for (let k = 0; k < 3; k++) c.toArray(colors, (i + k) * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const ground = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  ground.receiveShadow = true;
  return ground;
}
