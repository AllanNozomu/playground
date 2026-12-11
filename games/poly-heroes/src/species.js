// Creature definitions: combat stats, behavior and animation tuning.
//
//   hp, attack (accuracy), defense, maxHit, attackSpeed (s between hits)
//   aggressive: attacks the player on sight (within aggroRange tiles);
//               passive ones only fight back after being attacked
//   speed / chaseSpeed: tiles per second while wandering / chasing
//   xp: attack XP awarded on kill, respawn: seconds until it comes back
//   height: nameplate height above the ground
import * as M from './creatureModels.js';

const quadAnim = { legSwing: 0.5, stride: 1.3, graze: 'slow' };

export const SPECIES = {
  // ------------------------------------------------------------------ passive
  chicken: {
    name: 'Chicken', model: M.createChicken, aggressive: false,
    hp: 3, attack: 1, defense: 1, maxHit: 1, attackSpeed: 2.0,
    speed: 1.8, chaseSpeed: 2.2, xp: 4, respawn: 20, height: 0.8,
    legSwing: 0.8, stride: 2.5, graze: 'peck', idle: [1, 4],
  },
  sheep: {
    name: 'Sheep', model: M.createSheep, aggressive: false,
    hp: 5, attack: 1, defense: 2, maxHit: 1, attackSpeed: 2.2,
    speed: 1.3, chaseSpeed: 1.8, xp: 6, respawn: 25, height: 1.2,
    ...quadAnim, idle: [2, 6],
  },
  cow: {
    name: 'Cow', model: M.createCow, aggressive: false,
    hp: 8, attack: 2, defense: 2, maxHit: 1, attackSpeed: 2.4,
    speed: 1.1, chaseSpeed: 1.6, xp: 10, respawn: 25, height: 1.4,
    ...quadAnim, legSwing: 0.45, stride: 1.0, idle: [2, 7],
  },
  horse: {
    name: 'Horse', model: M.createHorse, aggressive: false,
    hp: 12, attack: 3, defense: 3, maxHit: 2, attackSpeed: 2.2,
    speed: 1.6, chaseSpeed: 2.6, xp: 15, respawn: 30, height: 2.0,
    ...quadAnim, legSwing: 0.55, stride: 1.0, idle: [2, 6],
  },
  dog: {
    name: 'Dog', model: M.createDog, aggressive: false,
    hp: 7, attack: 3, defense: 2, maxHit: 2, attackSpeed: 1.8,
    speed: 2.0, chaseSpeed: 2.8, xp: 9, respawn: 25, height: 0.95,
    legSwing: 0.7, stride: 2.0, graze: 'slow', idle: [1, 5],
  },
  cat: {
    name: 'Cat', model: M.createCat, aggressive: false,
    hp: 4, attack: 2, defense: 2, maxHit: 1, attackSpeed: 1.6,
    speed: 1.6, chaseSpeed: 2.6, xp: 5, respawn: 20, height: 0.75,
    legSwing: 0.7, stride: 2.2, graze: 'none', idle: [2, 7],
  },

  // --------------------------------------------------------------- aggressive
  rat: {
    name: 'Rat', model: M.createRat, aggressive: true, aggroRange: 3,
    hp: 4, attack: 2, defense: 1, maxHit: 1, attackSpeed: 1.8,
    speed: 1.6, chaseSpeed: 2.2, xp: 6, respawn: 20, height: 0.5,
    legSwing: 0.9, stride: 3.0, graze: 'peck', idle: [1, 4],
  },
  bat: {
    name: 'Bat', model: M.createBat, aggressive: true, aggroRange: 4,
    hp: 5, attack: 3, defense: 2, maxHit: 1, attackSpeed: 1.6,
    speed: 2.0, chaseSpeed: 2.6, xp: 8, respawn: 25, height: 1.45,
    legSwing: 0, stride: 1, graze: 'none', idle: [0.5, 2],
  },
  skeleton: {
    name: 'Skeleton', model: M.createSkeleton, aggressive: true, aggroRange: 4,
    hp: 14, attack: 5, defense: 5, maxHit: 2, attackSpeed: 2.0,
    speed: 1.2, chaseSpeed: 2.0, xp: 25, respawn: 40, height: 1.85,
    legSwing: 0.6, stride: 1.0, graze: 'none', idle: [2, 6],
  },
  orc: {
    name: 'Orc', model: M.createOrc, aggressive: true, aggroRange: 5,
    hp: 20, attack: 7, defense: 6, maxHit: 3, attackSpeed: 2.0,
    speed: 1.3, chaseSpeed: 2.2, xp: 40, respawn: 45, height: 2.0,
    legSwing: 0.6, stride: 1.0, graze: 'none', idle: [2, 6],
  },
  minotaur: {
    name: 'Minotaur', model: M.createMinotaur, aggressive: true, aggroRange: 5,
    hp: 45, attack: 12, defense: 10, maxHit: 5, attackSpeed: 2.4,
    speed: 1.0, chaseSpeed: 2.0, xp: 120, respawn: 90, height: 2.55,
    legSwing: 0.5, stride: 0.8, graze: 'none', idle: [3, 8],
  },
};
