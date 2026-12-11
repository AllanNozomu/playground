// Low-poly creature models. Each returns { group, legs, head, ... }:
//   legs: pivot groups swung while walking (quadrupeds: [FR, FL, BR, BL])
//   head: pivot group tilted for grazing / pecking
//   arms: (humanoids) arm pivots, arms[0] is the weapon arm
//   wings + flyer: (bat) flapping wings and the hovering body
import * as THREE from 'three';
import { box, cyl, ico, at, vary } from './models.js';
import { ITEMS } from './items.js';

export { createCow, createSheep, createChicken } from './models.js';

function limb(x, y, z, w, h, d, color) {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  p.add(at(box(w, h, d, color), 0, -h / 2, 0));
  return p;
}

const pick = (rng, list) => list[Math.floor(rng() * list.length)];

/** Shared four-legged body: legs hang from y = legH so feet touch the ground. */
function quadruped({ size: [w, h, d], bodyY, legH, legW, legX, legZ, color, legColor = color }) {
  const group = new THREE.Group();
  group.add(at(box(w, h, d, color), 0, bodyY, 0));
  const legs = [[-legX, legZ], [legX, legZ], [-legX, -legZ], [legX, -legZ]].map(([x, z]) => {
    const p = limb(x, legH, z, legW, legH, legW, legColor);
    group.add(p);
    return p;
  });
  return { group, legs };
}

// ------------------------------------------------------------- passive animals

export function createHorse(rng = Math.random) {
  const color = pick(rng, [0x7a4a2a, 0x4a3226, 0xd8d0c0, 0x9a6b3f]);
  const dark = 0x2a1d15;
  const { group, legs } = quadruped({
    size: [0.45, 0.5, 1.15], bodyY: 0.98, legH: 0.75, legW: 0.13, legX: 0.15, legZ: 0.42, color,
  });
  const neck = at(box(0.22, 0.55, 0.3, color), 0, 1.28, 0.55);
  neck.rotation.x = 0.5;
  const mane = at(box(0.07, 0.55, 0.14, dark), 0, 1.36, 0.46);
  mane.rotation.x = 0.5;
  const tail = at(box(0.08, 0.55, 0.08, dark), 0, 0.85, -0.62);
  tail.rotation.x = 0.3;
  group.add(neck, mane, tail);

  const head = new THREE.Group();
  head.position.set(0, 1.5, 0.72);
  const skull = at(box(0.22, 0.24, 0.5, color), 0, -0.05, 0.15);
  skull.rotation.x = 0.6;
  head.add(skull);
  head.add(at(box(0.18, 0.14, 0.14, dark), 0, -0.22, 0.34));
  head.add(at(box(0.05, 0.12, 0.05, color), -0.07, 0.14, -0.02));
  head.add(at(box(0.05, 0.12, 0.05, color), 0.07, 0.14, -0.02));
  group.add(head);
  return { group, legs, head };
}

export function createDog(rng = Math.random) {
  const color = pick(rng, [0x9a6b3f, 0x2a2a2a, 0xd8c8a8, 0xc28a4a]);
  const { group, legs } = quadruped({
    size: [0.26, 0.26, 0.6], bodyY: 0.45, legH: 0.32, legW: 0.09, legX: 0.09, legZ: 0.2, color,
  });
  const tail = at(box(0.05, 0.25, 0.05, color), 0, 0.62, -0.32);
  tail.rotation.x = -0.6;
  group.add(tail);

  const head = new THREE.Group();
  head.position.set(0, 0.6, 0.3);
  head.add(at(box(0.24, 0.22, 0.24, color), 0, 0, 0.06));
  head.add(at(box(0.13, 0.11, 0.16, vary(color, rng, 0.1)), 0, -0.04, 0.24));
  head.add(at(box(0.05, 0.04, 0.03, 0x111111), 0, 0, 0.33));
  head.add(at(box(0.06, 0.12, 0.04, 0x3a2a1a), -0.09, 0.1, 0.0));
  head.add(at(box(0.06, 0.12, 0.04, 0x3a2a1a), 0.09, 0.1, 0.0));
  group.add(head);
  return { group, legs, head };
}

export function createCat(rng = Math.random) {
  const color = pick(rng, [0xe08a3a, 0x6a6a6a, 0xf2efe6, 0x2a2a2a]);
  const { group, legs } = quadruped({
    size: [0.18, 0.18, 0.42], bodyY: 0.3, legH: 0.21, legW: 0.06, legX: 0.06, legZ: 0.14, color,
  });
  const tail = at(box(0.04, 0.35, 0.04, color), 0, 0.48, -0.22);
  tail.rotation.x = -0.3;
  group.add(tail);

  const head = new THREE.Group();
  head.position.set(0, 0.42, 0.22);
  head.add(at(box(0.18, 0.16, 0.16, color), 0, 0, 0.05));
  head.add(at(box(0.05, 0.07, 0.03, color), -0.06, 0.1, 0.03));
  head.add(at(box(0.05, 0.07, 0.03, color), 0.06, 0.1, 0.03));
  head.add(at(box(0.04, 0.03, 0.02, 0x7ad84a), -0.045, 0.02, 0.135));
  head.add(at(box(0.04, 0.03, 0.02, 0x7ad84a), 0.045, 0.02, 0.135));
  group.add(head);
  return { group, legs, head };
}

// -------------------------------------------------------------- aggressive

export function createRat() {
  const color = 0x7a7068;
  const { group, legs } = quadruped({
    size: [0.16, 0.14, 0.32], bodyY: 0.13, legH: 0.07, legW: 0.04, legX: 0.06, legZ: 0.1, color,
  });
  group.add(at(box(0.025, 0.025, 0.42, 0xd89a9a), 0, 0.09, -0.36));

  const head = new THREE.Group();
  head.position.set(0, 0.15, 0.16);
  head.add(at(box(0.11, 0.1, 0.15, color), 0, 0, 0.06));
  head.add(at(box(0.04, 0.04, 0.03, 0xd89a9a), 0, -0.01, 0.15));
  head.add(at(box(0.05, 0.05, 0.02, 0xc08080), -0.045, 0.07, 0.01));
  head.add(at(box(0.05, 0.05, 0.02, 0xc08080), 0.045, 0.07, 0.01));
  head.add(at(box(0.02, 0.02, 0.02, 0xd8342c), -0.035, 0.03, 0.13));
  head.add(at(box(0.02, 0.02, 0.02, 0xd8342c), 0.035, 0.03, 0.13));
  group.add(head);
  return { group, legs, head };
}

export function createBat() {
  const group = new THREE.Group();
  const flyer = new THREE.Group(); // bobs up and down
  flyer.position.y = 1.0;
  group.add(flyer);
  const color = 0x3a2f3a;

  flyer.add(at(ico(0.13, color), 0, 0, 0));
  const head = new THREE.Group();
  head.position.set(0, 0.08, 0.1);
  head.add(at(box(0.12, 0.11, 0.11, color), 0, 0, 0));
  head.add(at(box(0.04, 0.08, 0.02, color), -0.04, 0.09, 0));
  head.add(at(box(0.04, 0.08, 0.02, color), 0.04, 0.09, 0));
  head.add(at(box(0.025, 0.025, 0.02, 0xd8342c), -0.03, 0.01, 0.06));
  head.add(at(box(0.025, 0.025, 0.02, 0xd8342c), 0.03, 0.01, 0.06));
  flyer.add(head);

  const wings = [-1, 1].map((side) => {
    const p = new THREE.Group();
    p.position.set(side * 0.08, 0.02, 0);
    p.add(at(box(0.38, 0.02, 0.24, 0x2a222a), side * 0.2, 0, 0));
    p.add(at(box(0.16, 0.02, 0.14, 0x2a222a), side * 0.42, 0, -0.04));
    flyer.add(p);
    return p;
  });
  return { group, legs: [], head, wings, flyer };
}

/**
 * Player-like body. Everything hangs off `body`, which is scaled.
 * buildHead(head) fills the head group (origin at the neck).
 */
function humanoid({
  skin, shirt, pants, feet = pants, arm = shirt,
  legW = 0.17, armW = 0.14, torso = [0.46, 0.5, 0.28],
  scale = 1, buildHead, weapon, shield, extras,
}) {
  const group = new THREE.Group();
  const body = new THREE.Group();
  body.scale.setScalar(scale);
  group.add(body);

  const legs = [-0.11, 0.11].map((x) => {
    const p = limb(x, 0.55, 0, legW, 0.43, legW + 0.03, pants);
    p.add(at(box(legW + 0.02, 0.12, legW + 0.07, feet), 0, -0.49, 0.02));
    body.add(p);
    return p;
  });

  body.add(at(box(torso[0], torso[1], torso[2], shirt), 0, 0.8, 0));

  const arms = [-1, 1].map((side) => {
    const p = limb(side * (torso[0] / 2 + armW / 2 + 0.01), 1.0, 0, armW, 0.36, armW + 0.02, arm);
    p.add(at(box(0.12, 0.12, 0.12, skin), 0, -0.42, 0));
    body.add(p);
    return p;
  });

  const head = new THREE.Group();
  head.position.set(0, 1.07, 0);
  buildHead(head);
  body.add(head);

  if (weapon) {
    const m = ITEMS[weapon].model();
    m.position.set(0, -0.42, 0.03);
    m.rotation.x = 1.0;
    arms[0].add(m);
  }
  if (shield) {
    const m = ITEMS[shield].model();
    m.position.set(0.1, -0.33, 0.05);
    arms[1].add(m);
  }
  extras?.(body);
  return { group, body, legs, arms, head };
}

export function createOrc(rng = Math.random) {
  const skin = vary(0x6b8f3a, rng, 0.08);
  return humanoid({
    skin, shirt: 0x6b4a2b, pants: 0x4a3a2a, feet: 0x2a1d12, arm: skin, scale: 1.15, weapon: 'axe',
    buildHead(h) {
      h.add(at(box(0.36, 0.34, 0.34, skin), 0, 0.16, 0));
      h.add(at(box(0.3, 0.1, 0.1, skin), 0, 0.03, 0.16));
      h.add(at(box(0.04, 0.09, 0.04, 0xf2ead8), -0.09, 0.1, 0.21));
      h.add(at(box(0.04, 0.09, 0.04, 0xf2ead8), 0.09, 0.1, 0.21));
      h.add(at(box(0.07, 0.04, 0.02, 0xd8342c), -0.08, 0.2, 0.175));
      h.add(at(box(0.07, 0.04, 0.02, 0xd8342c), 0.08, 0.2, 0.175));
      h.add(at(box(0.32, 0.05, 0.05, 0x2a3a1a), 0, 0.25, 0.165));
      h.add(at(box(0.1, 0.14, 0.1, 0x1a1a1a), 0, 0.38, -0.06));
      h.add(at(box(0.1, 0.06, 0.04, skin), -0.22, 0.18, 0));
      h.add(at(box(0.1, 0.06, 0.04, skin), 0.22, 0.18, 0));
    },
    extras(body) {
      body.add(at(box(0.48, 0.08, 0.3, 0x3a2a1a), 0, 0.6, 0));
      body.add(at(box(0.16, 0.08, 0.2, 0x8a8a86), -0.3, 1.05, 0));
    },
  });
}

export function createSkeleton() {
  const bone = 0xe6e1cf;
  return humanoid({
    skin: bone, shirt: bone, pants: bone, legW: 0.09, armW: 0.08, torso: [0.32, 0.5, 0.18],
    weapon: 'sword', shield: 'wooden_shield',
    buildHead(h) {
      h.add(at(box(0.3, 0.3, 0.3, bone), 0, 0.17, 0));
      h.add(at(box(0.08, 0.08, 0.02, 0x111111), -0.07, 0.2, 0.155));
      h.add(at(box(0.08, 0.08, 0.02, 0x111111), 0.07, 0.2, 0.155));
      h.add(at(box(0.22, 0.07, 0.22, bone), 0, 0.0, 0.03));
      h.add(at(box(0.16, 0.02, 0.02, 0x111111), 0, 0.06, 0.155));
    },
    extras(body) {
      for (const y of [0.7, 0.8, 0.9]) body.add(at(box(0.34, 0.03, 0.2, 0x3a3630), 0, y, 0));
      body.add(at(box(0.36, 0.1, 0.2, bone), 0, 0.58, 0));
    },
  });
}

export function createMinotaur() {
  const fur = 0x6b4226;
  return humanoid({
    skin: fur, shirt: fur, pants: 0x3a2414, feet: 0x2a1a0e, arm: fur, scale: 1.45, weapon: 'axe',
    torso: [0.52, 0.52, 0.32],
    buildHead(h) {
      h.add(at(box(0.36, 0.36, 0.4, fur), 0, 0.18, 0.02));
      h.add(at(box(0.26, 0.18, 0.16, 0xc9a27a), 0, 0.1, 0.26));
      h.add(at(box(0.12, 0.03, 0.03, 0xe3c35a), 0, 0.01, 0.35));
      h.add(at(box(0.07, 0.04, 0.02, 0xd8342c), -0.1, 0.25, 0.22));
      h.add(at(box(0.07, 0.04, 0.02, 0xd8342c), 0.1, 0.25, 0.22));
      for (const s of [-1, 1]) {
        const horn = at(box(0.3, 0.07, 0.07, 0xeee2c0), s * 0.3, 0.32, 0);
        horn.rotation.z = s * 0.4;
        h.add(horn);
        h.add(at(box(0.07, 0.16, 0.07, 0xeee2c0), s * 0.44, 0.44, 0));
      }
    },
    extras(body) {
      body.add(at(box(0.54, 0.14, 0.34, 0x5a3a1e), 0, 0.6, 0));
      body.add(at(box(0.3, 0.22, 0.04, 0x5a3a1e), 0, 0.45, 0.16));
    },
  });
}
