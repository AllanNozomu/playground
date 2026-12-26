// Planets and constants. Upgrades and power-ups are in entries.js.

// The money, on every planet: ore is sold for it the moment it is mined.
export const CURRENCY = 'coins';
export const currencyFor = (n) => (n === 1 ? 'coin' : CURRENCY);

// The main planet: a spaceship terminal shares its balance. Its ore is priced in coins,
// every other planet's in the ore of the planet it names in `pricedIn`, so each chain of
// prices ends here. A planet's `value` (and Ore value level) counts in that ore.
export const BASE_PLANET = 'dirt';

export const PLANETS = {
  dirt: {
    name: 'Dirt Planet',
    ore: 'dirt',
    value: 1, // worth of one ore before upgrades: coins on BASE_PLANET, else ore of `pricedIn`
    colors: { low: 0xa3481f, mid: 0xdd7a30, high: 0xffb14d, rock: 0xd9c9b8 },
  },
  sand: {
    name: 'Sand Planet',
    ore: 'sand',
    value: 2,
    pricedIn: 'dirt', // the planet whose ore this one's price is counted in
    needs: 'satellite', // the upgrade whose next level discovers it; without `needs`, known from the start
    colors: { low: 0xd9a55c, mid: 0xf5da94, high: 0xfff0c2, rock: 0xd98a55 },
    // What the ground looks like. Left out = as on the dirt planet, or none for all but craters and rocks.
    shape: {
      // Direction from the center (x right, y up, z to the viewer) and radius in radians.
      craters: [[0.75, 0.2, -0.65, 0.17], [-0.6, 0.12, 0.8, 0.13]],
      rocks: [[0.5, -0.12, 0.85, 0.075], [0.62, -0.2, 0.78, 0.045], [-1, 0.25, 0.1, 0.09], [-0.2, 0.3, -1, 0.07], [0.3, -0.75, -0.6, 0.085], [0.95, 0.5, 0.2, 0.07]],
      dunes: [
        [0.15, 0.3, 1, 0.36], [-0.35, -0.38, 0.85, 0.34], [0.95, 0.05, 0.4, 0.33], [0.45, -0.75, 0.55, 0.3], [-0.95, -0.25, 0.1, 0.32],
        [-0.75, 0.45, -0.35, 0.33], [0.1, -0.15, -1, 0.38], [0.8, -0.5, -0.4, 0.3], [-0.6, -0.55, -0.65, 0.3], [0.35, 0.65, -0.65, 0.28],
      ],
      ripples: 0.9, // how thick the wind ripples are, 0 = none
      // Used further down: `shine` is a white gleam on ground, rocks and props. `plates` cuts the ground in `count` pieces with a
      // `seam` between them (a color; with `width` and `wobble`). Options: `glow` (seams are glowing cracks), `tones` (each piece
      // has one of the three colors), `facets` (each piece is flat to the light), `rivets` (on the pieces in the `high` color).
      // [kind in props.js, latitude, longitude, size]. Keep them off the latitudes of HOMES and the places of HEAVY in miners.js.
      props: [
        ['pyramid', 57, 20, 0.23], ['cactus', 52, -35, 0.24], ['cactus', 52, 95, 0.22], ['cactus', 56, 165, 0.25], ['cactus', 51, -115, 0.22],
        ['cactus', -22, 35, 0.2], ['cactus', -22, -80, 0.23], ['cactus', -22, 155, 0.22], ['cactus', -60, 5, 0.2], ['cactus', -62, 120, 0.22], ['cactus', -61, -120, 0.23],
      ],
    },
  },
  grass: {
    name: 'Grass Planet',
    ore: 'grass',
    value: 2,
    pricedIn: 'sand',
    needs: 'satellite',
    prices: { terminal: 1e9 },
    colors: { low: 0x3f9f45, mid: 0x74cf4e, high: 0xb4ea68, rock: 0xc9c4b4 },
    shape: {
      craters: [],
      rocks: [[0.5, -0.12, 0.85, 0.075], [0.61, -0.2, 0.78, 0.045], [-1, 0.25, 0.1, 0.08], [-0.2, 0.3, -1, 0.07], [0.95, 0.4, 0.2, 0.065]],
      // Low hills.
      dunes: [[-0.3, 0.22, 0.95, 0.3], [0.95, -0.15, -0.1, 0.3], [0.25, -0.68, 0.72, 0.28], [-0.95, -0.35, 0.25, 0.28], [0.35, 0.1, -0.95, 0.32]],
      props: [
        ['tree', 55, 20, 0.31], ['flower', 53, -35, 0.25], ['mushroom', 53, 95, 0.23], ['tree', 55, 165, 0.31], ['flower', 53, -115, 0.25],
        ['flower', -22, 35, 0.18], ['mushroom', -22, -80, 0.17], ['flower', -22, 155, 0.18],
        ['tree', -61, 0, 0.27], ['mushroom', -61, 60, 0.22], ['tree', -62, 120, 0.27], ['flower', -61, -120, 0.24], ['mushroom', -62, -60, 0.21],
      ],
    },
  },
  ice: {
    name: 'Ice Planet',
    ore: 'ice',
    value: 2,
    pricedIn: 'grass',
    needs: 'satellite',
    prices: { terminal: 1e12 },
    colors: { low: 0x5aa6ee, mid: 0xa9dcff, high: 0xffffff, rock: 0xf4fbff },
    shape: {
      craters: [[-0.7, -0.1, -0.75, 0.14], [0.2, -0.6, -0.8, 0.13]],
      rocks: [[0.5, -0.12, 0.85, 0.085], [0.61, -0.2, 0.78, 0.05], [-1, 0.25, 0.1, 0.09], [-0.2, 0.3, -1, 0.08], [-0.1, 0.22, -1, 0.05], [0.95, 0.35, 0.2, 0.08], [-0.45, -0.35, 0.85, 0.06]],
      // Snow drifts.
      dunes: [[-0.3, 0.22, 0.95, 0.3], [0.95, -0.15, -0.1, 0.3], [0.25, -0.68, 0.72, 0.28], [-0.95, -0.35, 0.25, 0.28], [0.35, 0.1, -0.95, 0.32]],
      plates: { count: 24, width: 0.012, wobble: 0.03, seam: 0x3d86d8 },
      shine: true,
      props: [
        ['snowman', 55, 20, 0.27], ['iceberg', 53, -35, 0.23], ['igloo', 53, 95, 0.24], ['snowman', 55, 165, 0.27], ['iceberg', 53, -115, 0.24],
        ['iceberg', -22, 35, 0.16], ['iceberg', -22, -80, 0.17], ['iceberg', -22, 155, 0.16],
        ['igloo', -61, 0, 0.22], ['snowman', -61, 60, 0.24], ['iceberg', -62, 120, 0.22], ['snowman', -61, -120, 0.24],
      ],
    },
  },
  coal: {
    name: 'Coal Planet',
    ore: 'coal',
    value: 2,
    pricedIn: 'ice',
    needs: 'satellite',
    prices: { terminal: 1e15 },
    colors: { low: 0x3a3447, mid: 0x565066, high: 0x797289, rock: 0x3d374a },
    shape: {
      craters: [[0.8, 0.3, 0.55, 0.13], [-0.7, -0.1, -0.75, 0.16], [0.2, -0.6, -0.8, 0.14]],
      rocks: [
        [-0.45, 0.2, 0.9, 0.095], [-0.33, 0.12, 0.95, 0.055], [0.5, -0.12, 0.85, 0.08], [0.1, -0.45, 0.9, 0.06], [1, 0.05, -0.1, 0.1], [0.92, -0.08, 0.1, 0.06],
        [-1, 0.25, -0.1, 0.09], [0.1, 0.3, -1, 0.1], [-0.05, 0.18, -1, 0.06], [-0.6, -0.65, -0.35, 0.085], [0.65, -0.65, 0.2, 0.075],
      ],
      plates: { count: 34, width: 0.024, wobble: 0.028, seam: 0xff7a1f, glow: true },
      shine: true,
      props: [
        ['vent', 56, 20, 0.27], ['coals', 53, -35, 0.2], ['coals', 53, 95, 0.21], ['vent', 55, 165, 0.25], ['coals', 53, -115, 0.2],
        ['coals', -22, 35, 0.15], ['coals', -22, -100, 0.15], ['coals', -22, 155, 0.15], ['vent', -61, 0, 0.23], ['coals', -62, 120, 0.2], ['vent', -61, -120, 0.23],
      ],
    },
  },
  iron: {
    name: 'Iron Planet',
    ore: 'iron',
    value: 2,
    pricedIn: 'coal',
    needs: 'satellite',
    prices: { terminal: 1e18 },
    colors: { low: 0x8c3a34, mid: 0xc0573f, high: 0xaab4c3, rock: 0x8d98ab },
    shape: {
      craters: [[0.75, 0.2, 0.6, 0.12], [-0.5, -0.1, -0.85, 0.15], [-0.75, -0.3, 0.6, 0.1]],
      rocks: [
        [0.45, -0.1, 0.9, 0.085], [0.56, -0.18, 0.82, 0.05], [-0.9, 0.3, 0.3, 0.09], [0.6, 0.1, -0.8, 0.095],
        [0.7, 0.02, -0.72, 0.055], [-0.95, -0.1, -0.3, 0.08], [0.1, -0.8, -0.55, 0.085], [-0.15, -0.45, 0.9, 0.055],
      ],
      plates: { count: 26, width: 0.009, tones: true, rivets: true },
      shine: true,
      props: [
        ['magnet', 56, 20, 0.26], ['bolt', 53, -35, 0.22], ['bolt', 53, 95, 0.22], ['magnet', 55, 165, 0.25], ['bolt', 53, -115, 0.22],
        ['bolt', -22, 35, 0.18], ['bolt', -22, -80, 0.18], ['bolt', -22, 155, 0.18], ['magnet', -61, 0, 0.22], ['bolt', -62, 120, 0.22], ['bolt', -61, -120, 0.22],
      ],
    },
  },
  silver: {
    name: 'Silver Planet',
    ore: 'silver',
    value: 2,
    pricedIn: 'iron',
    needs: 'satellite',
    prices: { terminal: 1e21 },
    colors: { low: 0x92a9cd, mid: 0xbccde4, high: 0xe8f1fc, rock: 0xb4c3da },
    shape: {
      craters: [],
      rocks: [[0.5, -0.12, 0.85, 0.07], [-1, 0.25, 0.1, 0.08], [-0.2, 0.3, -1, 0.07], [0.3, -0.75, -0.6, 0.08], [0.95, 0.4, 0.2, 0.065]],
      plates: { count: 44, width: 0.007, seam: 0xffffff, tones: true, facets: true },
      shine: true,
      props: [
        ['fork', 56, 20, 0.29], ['spoon', 53, -35, 0.27], ['knife', 53, 95, 0.26], ['spoon', 55, 165, 0.29], ['fork', 53, -115, 0.27],
        ['spoon', -61, 0, 0.27], ['fork', -62, 60, 0.26], ['knife', -61, 120, 0.26], ['spoon', -62, 180, 0.25], ['fork', -61, -120, 0.27], ['knife', -62, -60, 0.25],
      ],
    },
  },
  gold: {
    name: 'Gold Planet',
    ore: 'gold',
    value: 2,
    pricedIn: 'silver',
    needs: 'satellite',
    prices: { terminal: 1e24 },
    colors: { low: 0xe88b00, mid: 0xffc107, high: 0xffee7a, rock: 0xffcf33 },
    shape: {
      craters: [[0.1, 0.12, 1, 0.16], [0.85, -0.3, -0.4, 0.17], [-0.8, 0.2, -0.55, 0.15], [-0.75, -0.35, 0.6, 0.1]],
      rocks: [
        [0.5, -0.12, 0.85, 0.09], [0.61, -0.2, 0.78, 0.055], [0.56, -0.02, 0.83, 0.045], [-0.95, 0.25, 0.2, 0.09], [-0.2, 0.3, -1, 0.085],
        [-0.1, 0.22, -1, 0.05], [0.3, -0.75, -0.6, 0.085], [0.95, 0.35, 0.2, 0.08], [-0.25, -0.4, 0.9, 0.06],
      ],
      shine: true,
      props: [
        ['statue', 54, -38, 0.27], ['nugget', 55, -9, 0.21], ['trophy', 55, 22, 0.27], ['statue', 54, 95, 0.27], ['trophy', 55, 167, 0.27], ['bust', 53, -115, 0.27],
        ['medal', -22, 44, 0.21], ['medal', -22, -78, 0.21], ['nugget', -22, -118, 0.17], ['medal', -22, -160, 0.21], ['medal', -22, 140, 0.21],
        ['trophy', -61, 0, 0.23], ['nugget', -62, 65, 0.2], ['nugget', -61, 135, 0.22], ['trophy', -61, -125, 0.23],
      ],
    },
  },
  diamond: {
    name: 'Diamond Planet',
    ore: 'diamond',
    value: 2,
    pricedIn: 'gold',
    needs: 'satellite',
    prices: { terminal: 1e27 },
    colors: { low: 0x00a5bd, mid: 0x2fdcdc, high: 0xc4fff4, rock: 0x7df0ea },
    shape: {
      craters: [],
      rocks: [[0.5, -0.12, 0.85, 0.07], [-1, 0.25, 0.1, 0.08], [-0.2, 0.3, -1, 0.07], [0.95, 0.4, 0.2, 0.065]],
      plates: { count: 60, width: 0.008, seam: 0xffffff, tones: true, facets: true },
      shine: true,
      props: [
        ['brilliant', 55, 20, 0.3], ['gems', 53, -35, 0.25], ['ring', 53, 95, 0.27], ['brilliant', 55, 165, 0.3], ['gems', 53, -115, 0.25],
        ['gems', -22, 35, 0.17], ['gems', -22, -80, 0.17], ['gems', -22, 155, 0.17],
        ['brilliant', -61, 0, 0.27], ['gems', -62, 60, 0.22], ['ring', -61, 120, 0.25], ['brilliant', -61, -120, 0.27], ['gems', -62, -60, 0.22],
      ],
    },
  },
};

// The planets that the levels of an upgrade discover, in order: level 1 the first one, and so on.
export const discoveredBy = (upgrade) => Object.keys(PLANETS).filter((id) => PLANETS[id].needs === upgrade);

// A crit pays (100% + crit bonus) of a click, or of one second of auto mining.
// After a gap longer than `maxRolls` seconds, the average is paid instead of
// rolling every second.
export const CRIT = { maxRolls: 600 };

// Looks of a crit, see effects.js. The planet has radius 1; times are in seconds.
export const CRIT_FX = {
  bolt: { length: 1.3, width: 0.085, star: 0.2, ink: 0.03, seconds: 0.42 }, // a click
  spark: { length: 0.36, width: 0.034, star: 0.09, ink: 0.018, seconds: 0.36 }, // auto mining
  gap: 0.6, // least time between bolts
  calmGap: 1, // the same with reduced motion
  // Full strength after `rest` without a bolt, never below the share `least`.
  shake: { size: 0.045, seconds: 0.26, speed: 65, rest: 1.5, least: 0.35 },
};

// Machines on the planet, one per Auto Miner level up to `max`; the heavy ones (`HEAVY` in miners.js) all
// come with the first Heavy Auto Miner level. Only for show, and few, so the planet stays easy to see.
// An auto mining power-up of +50% makes them work 1 + 0.5 * `rush` times as fast, at most `topSpeed`.
export const MINERS = { max: 5, rush: 2, topSpeed: 4 };

// Flights of the ships on their pads, by upgrade id. Only for show; times in seconds. After `parked` a ship waits until
// its pad is in the `window`: degrees from the front, positive to the right (the planet turns that way, 7 a second).
// `ease`: higher = slower near the pad. `rise`: how far it goes straight up first, in ship heights.
export const FLIGHTS = {
  window: [-105, 35],
  ships: {
    launcher: { parked: 5, countdown: 1.8, launch: 3.2, away: 2.6, landing: 3.8, ease: 2.1, rise: 1 },
    terminal: { parked: 4.5, countdown: 2.2, launch: 4.4, away: 2.8, landing: 5, ease: 2.5, rise: 1.1 },
  },
};
