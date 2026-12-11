// Item definitions + their low-poly models.
//
// Every item has a `category` that decides which equipment slot accepts it:
//   head, chest, legs, feet  -> worn armor/clothes
//   weapon                   -> right hand (or right side of the back)
//   shield                   -> left hand (or left side of the back)
//
// Wearables define `wear()` returning parts in the player's local spaces:
//   body: player body space (feet at y = 0, facing +Z)
//   legR / legL: leg pivot space (hip at origin, leg hangs down -Y)
// Held items define `model()`: grip at the origin, pointing up +Y.
import * as THREE from 'three';
import { box, cyl, at } from './models.js';

const STEEL = 0xbfc5cc;
const DARK_STEEL = 0x7d838c;
const HANDLE = 0x6b4628;
const LEATHER = 0x8a5a2b;
const GOLD = 0xe3c35a;

const group = (...children) => {
  const g = new THREE.Group();
  g.add(...children);
  return g;
};

export const CATEGORY_LABEL = {
  head: 'Head', chest: 'Chest', legs: 'Legs', feet: 'Feet', weapon: 'Weapon', shield: 'Shield',
};

export const ITEMS = {
  // ------------------------------------------------------------------- head
  iron_helmet: {
    name: 'Iron Helmet', category: 'head',
    stats: { defense: 2 },
    wear: () => ({
      body: group(
        at(box(0.38, 0.2, 0.38, STEEL), 0, 1.44, 0),
        at(box(0.4, 0.05, 0.4, DARK_STEEL), 0, 1.35, 0),
        at(box(0.05, 0.14, 0.03, DARK_STEEL), 0, 1.27, 0.19),
        at(box(0.04, 0.08, 0.3, GOLD), 0, 1.57, 0),
      ),
    }),
  },
  straw_hat: {
    name: 'Straw Hat', category: 'head',
    stats: { defense: 0 },
    wear: () => ({
      body: group(
        at(cyl(0.38, 0.38, 0.03, 10, 0xe0c070), 0, 1.41, 0),
        at(cyl(0.18, 0.21, 0.18, 10, 0xe6c878), 0, 1.51, 0),
        at(cyl(0.215, 0.215, 0.04, 10, 0xb03a3a), 0, 1.45, 0),
      ),
    }),
  },

  // ------------------------------------------------------------------ chest
  iron_armor: {
    name: 'Iron Armor', category: 'chest',
    stats: { defense: 4 },
    wear: () => ({
      body: group(
        at(box(0.5, 0.54, 0.32, STEEL), 0, 0.82, 0),
        at(box(0.2, 0.1, 0.22, DARK_STEEL), -0.31, 1.05, 0),
        at(box(0.2, 0.1, 0.22, DARK_STEEL), 0.31, 1.05, 0),
        at(box(0.06, 0.4, 0.02, DARK_STEEL), 0, 0.84, 0.165),
      ),
    }),
  },
  apron: {
    name: 'Leather Apron', category: 'chest',
    stats: { defense: 1 },
    wear: () => ({
      body: group(
        at(box(0.42, 0.62, 0.03, 0xa0703f), 0, 0.68, 0.155),
        at(box(0.18, 0.1, 0.02, 0x7a5230), 0, 0.6, 0.175),
        at(box(0.5, 0.05, 0.32, 0x7a5230), 0, 0.92, 0),
      ),
    }),
  },

  // ------------------------------------------------------------------- legs
  iron_greaves: {
    name: 'Iron Greaves', category: 'legs',
    stats: { defense: 3 },
    wear: () => {
      const leg = () => group(
        at(box(0.2, 0.3, 0.23, STEEL), 0, -0.17, 0),
        at(box(0.12, 0.08, 0.05, DARK_STEEL), 0, -0.28, 0.12),
      );
      return {
        body: group(at(box(0.5, 0.12, 0.32, DARK_STEEL), 0, 0.6, 0)),
        legR: leg(),
        legL: leg(),
      };
    },
  },
  skirt: {
    name: 'Cloth Skirt', category: 'legs',
    stats: { defense: 0 },
    wear: () => ({
      body: group(
        at(cyl(0.25, 0.33, 0.36, 8, 0x6a8f3a), 0, 0.42, 0),
        at(cyl(0.26, 0.26, 0.05, 8, 0x4a6a28), 0, 0.58, 0),
      ),
    }),
  },

  // ------------------------------------------------------------------- feet
  leather_boots: {
    name: 'Leather Boots', category: 'feet',
    stats: { defense: 1 },
    wear: () => {
      const boot = () => group(
        at(box(0.21, 0.24, 0.27, LEATHER), 0, -0.44, 0.02),
        at(box(0.22, 0.04, 0.24, 0x5a3a1e), 0, -0.32, 0),
      );
      return { legR: boot(), legL: boot() };
    },
  },

  // ---------------------------------------------------------------- weapons
  sword: {
    name: 'Sword', category: 'weapon',
    stats: { attack: 4, damage: 1, speed: 1.6 },
    model: () => group(
      at(box(0.05, 0.16, 0.05, HANDLE), 0, 0, 0),
      at(box(0.07, 0.07, 0.07, GOLD), 0, -0.1, 0),
      at(box(0.24, 0.04, 0.07, GOLD), 0, 0.1, 0),
      at(box(0.07, 0.6, 0.025, STEEL), 0, 0.42, 0),
    ),
  },
  axe: {
    name: 'Axe', category: 'weapon',
    stats: { attack: 3, damage: 2, speed: 2.0 },
    model: () => group(
      at(box(0.05, 0.75, 0.05, HANDLE), 0, 0.22, 0),
      at(box(0.04, 0.24, 0.22, STEEL), 0, 0.5, 0.12),
      at(box(0.05, 0.1, 0.06, DARK_STEEL), 0, 0.5, -0.03),
    ),
  },
  knife: {
    name: 'Knife', category: 'weapon',
    stats: { attack: 2, damage: 0, speed: 1.2 },
    model: () => group(
      at(box(0.045, 0.13, 0.045, HANDLE), 0, 0, 0),
      at(box(0.09, 0.03, 0.05, DARK_STEEL), 0, 0.075, 0),
      at(box(0.05, 0.24, 0.018, STEEL), 0, 0.2, 0),
    ),
  },
  hammer: {
    name: 'Hammer', category: 'weapon',
    stats: { attack: 2, damage: 2, speed: 2.2 },
    model: () => group(
      at(box(0.05, 0.6, 0.05, HANDLE), 0, 0.18, 0),
      at(box(0.13, 0.13, 0.28, DARK_STEEL), 0, 0.48, 0),
    ),
  },

  // ---------------------------------------------------------------- shields
  // Shield face points along +X (outwards from the left arm).
  wooden_shield: {
    name: 'Wooden Shield', category: 'shield',
    stats: { defense: 2 },
    model: () => {
      const disc = cyl(0.27, 0.27, 0.05, 8, 0x9a6b3f);
      disc.rotation.z = Math.PI / 2;
      const rim = cyl(0.29, 0.29, 0.03, 8, DARK_STEEL);
      rim.rotation.z = Math.PI / 2;
      const boss = at(cyl(0.07, 0.07, 0.05, 6, STEEL), 0.04, 0, 0);
      boss.rotation.z = Math.PI / 2;
      return group(disc, rim, boss);
    },
  },
  iron_shield: {
    name: 'Iron Shield', category: 'shield',
    stats: { defense: 4 },
    model: () => group(
      at(box(0.05, 0.5, 0.4, STEEL), 0, 0, 0),
      at(box(0.06, 0.52, 0.06, 0x3b6fb6), 0, 0, 0),
      at(box(0.06, 0.06, 0.42, 0x3b6fb6), 0, 0.06, 0),
    ),
  },
};

/** Default attack speed (seconds between hits) with no weapon. */
export const UNARMED_SPEED = 1.8;

/** Short human-readable stat line, e.g. "Atk +4 · Dmg +1 · 1.6s". */
export function statText(id) {
  const s = ITEMS[id].stats ?? {};
  const parts = [];
  if (s.attack) parts.push(`Atk +${s.attack}`);
  if (s.damage) parts.push(`Dmg +${s.damage}`);
  if (s.speed) parts.push(`${s.speed}s`);
  if (s.defense) parts.push(`Def +${s.defense}`);
  return parts.join(' · ') || 'No bonuses';
}

/** Standalone object for an item (used for inventory icons). */
export function itemPreview(id) {
  const def = ITEMS[id];
  if (def.model) {
    const g = group(def.model());
    if (def.category === 'weapon') g.rotation.z = -Math.PI / 4;
    if (def.category === 'shield') g.rotation.y = -Math.PI / 2 + 0.4;
    return group(g);
  }
  // Wearables: put leg parts where the player's legs are.
  const parts = def.wear();
  const g = new THREE.Group();
  if (parts.body) g.add(parts.body);
  if (parts.legR) { parts.legR.position.set(-0.11, 0.55, 0); g.add(parts.legR); }
  if (parts.legL) { parts.legL.position.set(0.11, 0.55, 0); g.add(parts.legL); }
  return g;
}
