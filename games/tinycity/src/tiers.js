// Population thresholds and what each stage of the city unlocks.

export const TIERS = [
  { min: 0,      name: 'Hamlet',     blurb: 'A handful of farms along a dirt road.' },
  { min: 100,    name: 'Village',    blurb: 'A paved main street, a church and two-storey houses.' },
  { min: 500,    name: 'Town',       blurb: 'Three-storey blocks, a town hall, a school and shops.' },
  { min: 2000,   name: 'Small city', blurb: 'Apartments, offices, a station and an industrial zone.' },
  { min: 10000,  name: 'City',       blurb: 'Avenues, a commercial core, a hospital and a stadium.' },
  { min: 50000,  name: 'Metropolis', blurb: 'Skyscrapers crowd a dense downtown.' },
];

export function tierIndex(pop) {
  let t = 0;
  for (let i = 0; i < TIERS.length; i++) if (pop >= TIERS[i].min) t = i;
  return t;
}

// Tallest building allowed anywhere in the city at this population.
export function tierMaxFloors(pop) {
  if (pop < 100) return 1;
  if (pop < 500) return 2;
  if (pop < 2000) return 3;
  if (pop < 10000) return 6;
  if (pop < 50000) return 15;
  const t = Math.min(1, (Math.log10(pop) - Math.log10(50000)) / (6 - Math.log10(50000)));
  return Math.round(15 + t * 65); // up to 80 floors at 1M
}

// Radius (in tiles) of the dense area: height falls off beyond the core.
export function coreRadius(pop) {
  return Math.min(40, 5 + Math.sqrt(pop) / 14);
}

// How far from the centre new buildings may go before the town densifies instead.
export function reach(pop) {
  return 6 + 0.13 * Math.sqrt(pop);
}

// Chance per step that growth upgrades an existing building instead of adding one.
export const UPGRADE_CHANCE = [0, 0.3, 0.45, 0.45, 0.4, 0.4];

// One-off landmarks, each unlocked at a population (`at`), w x h tiles.
// place: centre of town, mid-town, the edge of town, or the industrial quarter.
// big: may span future road lines. water: must sit on the river and faces it.
// rotatable: may be turned 90 degrees to fit. ground: paving or lawn under it.
const SHOP_SIZE = {
  1: { w: 1, h: 1, place: 'mid', ground: 'plaza', spread: true },
  2: { w: 2, h: 1, place: 'mid', ground: 'plaza', rotatable: true, faceRoad: true, spread: true },
  4: { w: 2, h: 2, place: 'mid', ground: 'plaza', spread: true },
};
export const SPECIALS = [
  { kind: 'well',        at: 25,     w: 1, h: 1, place: 'center' },
  { kind: 'church',      at: 130,    w: 2, h: 1, place: 'center', rotatable: true, faceRoad: true },
  { kind: 'store',       at: 180,    w: 1, h: 1, place: 'center' },
  { kind: 'plaza',       at: 350,    w: 1, h: 1, place: 'center', ground: 'plaza' },
  { kind: 'townhall',    at: 650,    w: 2, h: 1, place: 'center', rotatable: true, faceRoad: true },
  // The town hall grows with the city: a city hall, then a palace by the central park.
  { kind: 'townhall',    at: 12000,  w: 2, h: 2, place: 'park', ground: 'plaza', replaces: 'townhall' },
  { kind: 'townhall',    at: 100000, w: 3, h: 3, place: 'park', ground: 'plaza', replaces: 'townhall' },
  { kind: 'firestation', at: 750,    w: 2, h: 1, place: 'mid', rotatable: true, faceRoad: true },
  { kind: 'school',      at: 650,    w: 2, h: 1, place: 'mid', rotatable: true, faceRoad: true },
  { kind: 'police',      at: 1300,   w: 2, h: 1, place: 'mid', rotatable: true, faceRoad: true },
  { kind: 'centralpark', at: 800,    w: 7, h: 7, reserved: true },
  { kind: 'park',        at: 1400,   w: 2, h: 2, place: 'mid', ground: 'park', spread: 'rec', replaces: 'rec-none' },
  { kind: 'clinic',      at: 2200,   w: 2, h: 1, place: 'mid', rotatable: true, faceRoad: true },
  // Railway stations (at most three), the first on the line near the centre, the others further out.
  { kind: 'station',     at: 3000,   rail: true },
  { kind: 'station',     at: 30000,  rail: true },
  { kind: 'station',     at: 150000, rail: true },
  { kind: 'mall',        at: 7000,   w: 3, h: 3, place: 'mid', ground: 'plaza', big: true }, // may span an unbuilt road line
  { kind: 'park',        at: 8000,   w: 2, h: 2, place: 'mid', ground: 'park', spread: 'rec', replaces: 'rec-none' },
  // The dockyard opens 2x2 on a reserved 4x3 riverside site and later fills it (3x4).
  // The port: a 7x3 site on the river, a 2x2 dockyard on it first (opens), the whole
  // site at 70k (dockGrow takes the site's size).
  { kind: 'port',        at: 9000,   w: 7, h: 3, opens: 2, place: 'mid', water: true, dock: true, big: true, rotatable: true },
  { kind: 'port',        at: 70000,  w: 7, h: 3, dockGrow: true },
  { kind: 'firestation', at: 12000,  w: 2, h: 1, place: 'mid', rotatable: true, faceRoad: true },
  { kind: 'hospital',    at: 13000,  w: 2, h: 2, place: 'mid' },
  { kind: 'police',      at: 16000,  w: 2, h: 1, place: 'mid', rotatable: true, faceRoad: true },
  { kind: 'bigpark',     at: 20000,  w: 3, h: 3, place: 'mid', ground: 'park', trees: 'corners', spread: 'rec', replaces: 'rec-none' },
  // The airport grows in its reserved 7x7 site: airfield, airport, international airport.
  { kind: 'airport',     at: 24000,  w: 7, h: 3, airport: true, big: true },
  { kind: 'airport',     at: 120000, w: 7, h: 7, airport: true, big: true },
  { kind: 'airport',     at: 350000, w: 7, h: 11, airport: true, big: true },
  { kind: 'stadium',     at: 28000,  w: 3, h: 3, place: 'edge' },
  { kind: 'stadium',     at: 200000, w: 3, h: 3, place: 'edge' },
  { kind: 'tvtower',     at: 32000,  w: 1, h: 1, place: 'center' },
  // The power plant stands on the power line just outside town, moving out as the city grows.
  { kind: 'powerplant',  at: 45000,  w: 3, h: 3, place: 'power', replaces: 'powerplant', big: true },
  { kind: 'powerplant',  at: 200000, w: 7, h: 3, place: 'power', replaces: 'powerplant', big: true, rotatable: true },
  { kind: 'powerplant',  at: 500000, w: 7, h: 7, place: 'power', replaces: 'powerplant', big: true },
  { kind: 'park',        at: 60000,  w: 2, h: 2, place: 'mid', ground: 'park', spread: 'rec', replaces: 'rec-none' },
  // Signature towers: one of each, the city's skyline icons.
  { kind: 'needle',       at: 90000,  w: 2, h: 2, place: 'mid', ground: 'plaza' },
  { kind: 'latticetower', at: 160000, w: 2, h: 2, place: 'mid', ground: 'plaza' },
  { kind: 'skyspire',     at: 400000, w: 2, h: 2, place: 'mid', ground: 'plaza' },
  { kind: 'university',  at: 70000,  w: 3, h: 3, place: 'mid', ground: 'lawn' },
  { kind: 'mall',        at: 90000,  w: 7, h: 3, place: 'mid', ground: 'plaza', big: true, rotatable: true }, // mega mall
  { kind: 'mall',        at: 300000, w: 7, h: 7, place: 'mid', ground: 'plaza', big: true }, // shopping centre
  { kind: 'firestation', at: 120000, w: 2, h: 1, place: 'mid', rotatable: true, faceRoad: true },
  { kind: 'police',      at: 150000, w: 2, h: 1, place: 'mid', rotatable: true, faceRoad: true },
  { kind: 'hospital',    at: 250000, w: 2, h: 2, place: 'mid' },
  // Added later. Kept at the end so the landmarks above keep their placement.
  { kind: 'windmill',      at: 60,     w: 1, h: 1, place: 'edge' },
  { kind: 'cemetery',      at: 250,    w: 2, h: 2, place: 'edge', ground: 'lawn' },
  // The cemetery grows and moves out to the edge of town as the city grows.
  { kind: 'cemetery',      at: 15000,  w: 3, h: 3, place: 'edge', ground: 'lawn', big: true, replaces: 'cemetery' },
  { kind: 'cemetery',      at: 120000, w: 7, h: 3, place: 'edge', ground: 'lawn', big: true, rotatable: true, faceRoad: true, replaces: 'cemetery' },
  { kind: 'playground',    at: 300,    w: 1, h: 1, place: 'mid', ground: 'lawn', spread: 'rec', replaces: 'rec-none' },
  // Water towers, spread out across the town as it grows (not landmarks).
  { kind: 'watertower',    at: 400,    w: 1, h: 1, place: 'mid', spread: true },
  { kind: 'watertower',    at: 3000,   w: 1, h: 1, place: 'mid', spread: true },
  { kind: 'watertower',    at: 8000,   w: 1, h: 1, place: 'mid', spread: true },
  { kind: 'watertower',    at: 15000,  w: 1, h: 1, place: 'mid', spread: true },
  { kind: 'watertower',    at: 25000,  w: 1, h: 1, place: 'mid', spread: true },
  { kind: 'watertower',    at: 40000,  w: 1, h: 1, place: 'mid', spread: true },
  { kind: 'watertower',    at: 60000,  w: 1, h: 1, place: 'mid', spread: true },
  { kind: 'watertower',    at: 90000,  w: 1, h: 1, place: 'mid', spread: true },
  { kind: 'watertower',    at: 130000, w: 1, h: 1, place: 'mid', spread: true },
  { kind: 'watertower',    at: 180000, w: 1, h: 1, place: 'mid', spread: true },
  { kind: 'watertower',    at: 250000, w: 1, h: 1, place: 'mid', spread: true },
  { kind: 'watertower',    at: 350000, w: 1, h: 1, place: 'mid', spread: true },
  { kind: 'watertower',    at: 500000, w: 1, h: 1, place: 'mid', spread: true },
  { kind: 'watertower',    at: 700000, w: 1, h: 1, place: 'mid', spread: true },
  { kind: 'library',       at: 600,    w: 2, h: 1, place: 'center', rotatable: true, faceRoad: true },
  { kind: 'market',        at: 500,    w: 2, h: 1, place: 'center', ground: 'plaza', rotatable: true, growsIn: true },
  { kind: 'playground',    at: 4000,   w: 1, h: 1, place: 'mid', ground: 'lawn', spread: 'rec', replaces: 'rec-none' },
  { kind: 'lighthouse',    at: 5000,   w: 1, h: 1, place: 'mid', water: true, needsRoad: false },
  { kind: 'parkinglot',    at: 5000,   w: 2, h: 1, place: 'mid', ground: 'plaza', rotatable: true },
  { kind: 'museum',        at: 15000,  w: 2, h: 2, place: 'mid', ground: 'plaza' },
  { kind: 'playground',    at: 25000,  w: 1, h: 1, place: 'mid', ground: 'lawn', spread: 'rec', replaces: 'rec-none' },
  { kind: 'parkinglot',    at: 30000,  w: 2, h: 2, place: 'mid', ground: 'plaza' },
  { kind: 'theatre',       at: 40000,  w: 2, h: 2, place: 'mid', ground: 'plaza' },
  { kind: 'ferriswheel',   at: 55000,  w: 3, h: 1, place: 'mid', ground: 'plaza', rotatable: true },
  { kind: 'amusementpark', at: 80000,  w: 7, h: 7, place: 'edge', ground: 'plaza', big: true },
  { kind: 'parkinglot',    at: 120000, w: 3, h: 2, place: 'mid', ground: 'plaza', rotatable: true },
  { kind: 'cathedral',     at: 25000,  w: 7, h: 3, place: 'center', clearsCore: true, ground: 'plaza', big: true, rotatable: true, faceRoad: true },
  { kind: 'zoo',           at: 35000,  w: 7, h: 7, place: 'edge', ground: 'lawn', big: true },
  { kind: 'racecourse',    at: 70000,  w: 7, h: 3, place: 'edge', ground: 'lawn', big: true, rotatable: true, faceRoad: true },
  // Two big parks the size of the central park (7x7), one of each per city.
  { kind: 'forestpark',    at: 30000,  w: 7, h: 7, place: 'edge', ground: 'park', trees: 'none', big: true },
  { kind: 'botanicgarden', at: 60000,  w: 7, h: 7, place: 'edge', ground: 'park', trees: 'none', big: true },
  { kind: 'railterminal',  at: 250000, terminal: true },
  // One or two major factories in the industrial quarter (not landmarks).
  { kind: 'carplant',        at: 120000, w: 7, h: 3, place: 'industry', angle: 0.1, big: true, rotatable: true, faceRoad: true, clears: true },
  { kind: 'aircraftfactory', at: 300000, w: 7, h: 3, place: 'industry', angle: -0.1, big: true, rotatable: true, faceRoad: true, clears: true },
  // Space launch site and observatory: at the same time, side by side in the industrial quarter.
  { kind: 'launchsite',    at: 400000, w: 7, h: 7, place: 'industry', angle: 0.12, ground: 'lawn', big: true },
  { kind: 'observatory',   at: 400000, w: 7, h: 7, place: 'industry', angle: -0.12, ground: 'lawn', big: true },
  { kind: 'lakepark',      at: 90000,  w: 7, h: 7, place: 'edge', ground: 'park', trees: 'none', big: true },
  { kind: 'circus',        at: 10000,  w: 3, h: 2, place: 'mid', ground: 'plaza', rotatable: true },
  { kind: 'club',          at: 20000,  w: 3, h: 3, place: 'mid', ground: 'lawn', big: true },
  { kind: 'karttrack',     at: 50000,  w: 7, h: 3, place: 'edge', ground: 'lawn', big: true, rotatable: true, faceRoad: true },
  { kind: 'bigstadium',    at: 150000, w: 7, h: 7, place: 'edge', big: true },
  { kind: 'ballpark',      at: 220000, w: 7, h: 7, place: 'edge', big: true },
  { kind: 'circuit',       at: 250000, w: 7, h: 7, place: 'edge', ground: 'lawn', big: true },
  { kind: 'waterpark',     at: 120000, w: 7, h: 7, place: 'edge', ground: 'plaza', big: true },
  { kind: 'spahotel',      at: 45000,  w: 7, h: 3, place: 'edge', ground: 'lawn', big: true, rotatable: true, faceRoad: true },
  { kind: 'athletics',     at: 70000,  w: 7, h: 3, place: 'edge', ground: 'plaza', big: true, rotatable: true, faceRoad: true },
  // High-street shops spread over town (not landmarks), in 1x1, 2x1 and 2x2 sizes.
  ...[[800, 1], [3000, 1], [6000, 2], [12000, 1], [25000, 2], [40000, 1], [50000, 4], [80000, 2], [100000, 1], [200000, 4]]
    .map(([at, a]) => ({ kind: 'restaurant', at, ...SHOP_SIZE[a] })),
  ...[[1200, 1], [5000, 1], [15000, 2], [20000, 1], [60000, 1], [70000, 2], [120000, 2], [150000, 1]]
    .map(([at, a]) => ({ kind: 'bar', at, ...SHOP_SIZE[a] })),
  ...[[2000, 1], [8000, 1], [10000, 2], [30000, 1], [45000, 2], [70000, 2], [90000, 1], [150000, 2], [250000, 2]]
    .map(([at, a]) => ({ kind: 'clothes', at, ...SHOP_SIZE[a] })),
  ...[[4000, 2], [10000, 1], [20000, 4], [30000, 2], [80000, 4], [120000, 2], [300000, 4]]
    .map(([at, a]) => ({ kind: 'cardealer', at, ...SHOP_SIZE[a] })),
  // Supermarkets spread over town (not landmarks): corner shops, stores and hypermarkets.
  ...[2500, 9000, 30000, 70000].map((at) => ({ kind: 'supermarket', at, w: 2, h: 1, place: 'mid', ground: 'plaza', rotatable: true, faceRoad: true, spread: true })),
  ...[15000, 50000, 180000].map((at) => ({ kind: 'supermarket', at, w: 3, h: 3, place: 'mid', ground: 'plaza', big: true, spread: true })),
  ...[120000, 450000].map((at) => ({ kind: 'supermarket', at, w: 7, h: 3, place: 'mid', ground: 'plaza', big: true, rotatable: true, faceRoad: true, spread: true })),
  // Sports fields: common, so not in the landmarks list.
  { kind: 'soccer',        at: 1500,   w: 2, h: 1, place: 'mid', ground: 'lawn', rotatable: true, spread: 'rec', replaces: 'rec-none' },
  { kind: 'baseball',      at: 3000,   w: 2, h: 2, place: 'mid', ground: 'lawn', spread: 'rec', replaces: 'rec-none' },
  { kind: 'soccer',        at: 6000,   w: 2, h: 1, place: 'mid', ground: 'lawn', rotatable: true, spread: 'rec', replaces: 'rec-none' },
  { kind: 'baseball',      at: 15000,  w: 2, h: 2, place: 'mid', ground: 'lawn', spread: 'rec', replaces: 'rec-none' },
  { kind: 'soccer',        at: 20000,  w: 2, h: 1, place: 'mid', ground: 'lawn', rotatable: true, spread: 'rec', replaces: 'rec-none' },
  { kind: 'soccer',        at: 50000,  w: 2, h: 1, place: 'mid', ground: 'lawn', rotatable: true, spread: 'rec', replaces: 'rec-none' },
  { kind: 'baseball',      at: 60000,  w: 2, h: 2, place: 'mid', ground: 'lawn', spread: 'rec', replaces: 'rec-none' },
  { kind: 'soccer',        at: 150000, w: 2, h: 1, place: 'mid', ground: 'lawn', rotatable: true, spread: 'rec', replaces: 'rec-none' },
  // Bus stations (at most two).
  // One bus station, growing in place: a 2x1 bus depot, a 3x3 station, a 7x3 bus terminal.
  { kind: 'busstation',    at: 1500,   w: 2, h: 1, place: 'mid', ground: 'plaza', rotatable: true, faceRoad: true, grows: true, replaces: 'busstation' },
  { kind: 'busstation',    at: 6000,   w: 3, h: 3, place: 'mid', ground: 'plaza', big: true, grows: true, replaces: 'busstation' },
  { kind: 'busstation',    at: 60000,  w: 7, h: 3, place: 'mid', ground: 'plaza', big: true, rotatable: true, grows: true, replaces: 'busstation' },
];

// Neighbourhood parks, playgrounds and sports fields (at most 2x2), added as the
// town grows and spread out over the area where people live: each one as far as
// it can get from the others. 'rec' marks them for that placement.
{
  const kinds = [
    { kind: 'playground', w: 1, h: 1, ground: 'lawn' },
    { kind: 'park',       w: 2, h: 2, ground: 'park' },
    { kind: 'soccer',     w: 2, h: 1, ground: 'lawn', rotatable: true },
    { kind: 'tennis',     w: 2, h: 1, ground: 'lawn', rotatable: true },
    { kind: 'playground', w: 1, h: 1, ground: 'lawn' },
    { kind: 'baseball',   w: 2, h: 2, ground: 'lawn' },
  ];
  // Every 17% more people while small; past 100,000, one every 15,000 people (the area grows with them).
  for (let i = 0, at = 2000; at <= 1000000; i++, at = at < 100000 ? Math.round(at * 1.17) : at + 15000) {
    SPECIALS.push({ ...kinds[i % kinds.length], at, place: 'mid', spread: 'rec', replaces: 'rec-none' });
  }
}

// Map types (plains, desert, snow, beach): buildings only some maps have, and
// ones that make no sense on some. Added last, so plains maps grow as before.
for (const sp of SPECIALS) {
  if (sp.kind === 'forestpark') sp.not = ['desert'];
  if (sp.kind === 'waterpark') sp.not = ['snow'];
}
SPECIALS.push(
  // Desert: nodding-donkey oil pumps spread over the outskirts, and an oil refinery.
  ...[800, 2500, 6000, 12000, 25000, 45000, 70000, 100000, 150000, 220000, 300000, 420000, 600000]
    .map((at) => ({ kind: 'pumpjack', at, w: 1, h: 1, place: 'edge', spread: true, only: ['desert'] })),
  { kind: 'oilrefinery', at: 120000, w: 7, h: 7, place: 'industry', angle: 0.5, big: true, ground: 'plaza', only: ['desert'] },
  // Snow: a ski resort on the edge of town.
  { kind: 'skiresort',   at: 50000,  w: 7, h: 7, place: 'edge', big: true, ground: 'lawn', only: ['snow'] },
  // Beach: oil platforms out at sea, a marina and a seaport on the coast.
  { kind: 'oilrig',      at: 20000,  w: 2, h: 2, offshore: true, only: ['beach'] },
  { kind: 'oilrig',      at: 150000, w: 2, h: 2, offshore: true, only: ['beach'] },
  { kind: 'oilrig',      at: 450000, w: 2, h: 2, offshore: true, only: ['beach'] },
  // Ships at sea as the port town grows: container ships and oil tankers in turn.
  ...[30000, 60000, 100000, 160000, 250000, 350000, 500000, 700000]
    .map((at, i) => ({ kind: 'ship', at, w: 3, h: 1, offshore: true, ship: true, tanker: i % 2 === 1, only: ['beach'] })),
  // Cruise ships calling at the beach town, 4x1, out at sea.
  ...[120000, 400000, 800000].map((at) => ({ kind: 'cruise', at, w: 4, h: 1, offshore: true, ship: true, only: ['beach'] })),
  { kind: 'marina',      at: 12000,  w: 3, h: 3, place: 'mid', water: true, sea: true, big: true, only: ['beach'] },
  { kind: 'seaport',     at: 80000,  w: 7, h: 3, place: 'mid', water: true, sea: true, big: true, rotatable: true, only: ['beach'] },
);

// People housed per building.
export function capacity(b) {
  if (b.kind === 'farm') return 5;
  if (b.kind === 'mansion') return Math.max(6, b.rehoused || 0);
  if (b.kind === 'house2') return Math.max(8, b.rehoused || 0);   // family house with a yard, 2x1
  if (b.kind === 'lhouse') return Math.max(12, b.rehoused || 0);  // L-shaped family house on three tiles
  if (b.kind === 'big') return b.floors * 22 * b.w * b.h; // hotels, offices, business centres
  if (b.kind !== 'house') return b.kind === 'gone' ? 0 : b.rehoused || 0; // a town hall keeps the homes it replaced
  const f = b.floors;
  const perFloor = f <= 2 ? 4 : f <= 5 ? 8 : f <= 12 ? 14 : 26;
  return f * perFloor;
}

// Added later, at the end so the older landmarks keep their order (and so their places).
SPECIALS.push(
  // The market hall grows in place where it can: 2x1, then 2x2, then a 3x3 hall.
  { kind: 'market',     at: 25000,  w: 2, h: 2, place: 'center', ground: 'plaza', growsIn: true, replaces: 'market' },
  { kind: 'market',     at: 150000, w: 3, h: 3, place: 'center', ground: 'plaza', growsIn: true, replaces: 'market' },
  // Timber in the early days: a lumber camp in the woods, then a sawmill. Both stay.
  { kind: 'lumbercamp', at: 40,     w: 2, h: 1, place: 'edge', rotatable: true, woods: true, not: ['desert'] },
  { kind: 'sawmill',    at: 300,    w: 2, h: 1, place: 'edge', rotatable: true, woods: true, not: ['desert'] },
  // Gyms spread over town, 1x1 and 2x1.
  ...[[2500, 1], [8000, 2], [18000, 1], [35000, 2], [60000, 1], [100000, 2], [180000, 1], [300000, 2]]
    .map(([at, a]) => ({ kind: 'gym', at, ...SHOP_SIZE[a] })),
  // The river crossing the city is proudest of becomes a suspension bridge.
  { kind: 'suspensionbridge', at: 120000, bridge: true },
  // Bigger playgrounds (2x1) among the homes.
  ...[5000, 16000, 40000, 90000, 200000].map((at) => ({ kind: 'playground', at, w: 2, h: 1, place: 'mid', ground: 'lawn', rotatable: true, spread: 'rec', replaces: 'rec-none' })),
  // A post office in town; fire and police headquarters (2x2) for the big city, next
  // to the 2x1 stations it already has.
  { kind: 'postoffice',  at: 900,    w: 2, h: 1, place: 'center', rotatable: true, faceRoad: true },
  { kind: 'firestation', at: 60000,  w: 2, h: 2, place: 'mid', rotatable: true, faceRoad: true },
  { kind: 'police',      at: 80000,  w: 2, h: 2, place: 'mid', rotatable: true, faceRoad: true },
  // Gas stations (1x1 and 2x1 with a car wash), kombini and drugstores, spread over town.
  ...[[1500, 1], [6000, 2], [14000, 1], [30000, 2], [60000, 1], [110000, 2], [220000, 1]]
    .map(([at, a]) => ({ kind: 'gasstation', at, ...SHOP_SIZE[a] })),
  ...[3500, 9000, 18000, 35000, 65000, 100000, 160000, 260000]
    .map((at) => ({ kind: 'kombini', at, ...SHOP_SIZE[1] })),
  ...[2800, 11000, 28000, 55000, 95000, 180000]
    .map((at) => ({ kind: 'drugstore', at, ...SHOP_SIZE[1] })),
  // Parish churches (the church model, not landmarks): 1 / 3 / 7 churches at 10k /
  // 100k / 1M with the landmark one, away from each other.
  ...[25000, 60000, 150000, 300000, 500000, 750000]
    .map((at) => ({ kind: 'parish', at, w: 2, h: 1, place: 'mid', rotatable: true, faceRoad: true, spread: true, clears: true })),
  // Hotels (spread, several floors from the variant): 2x1 from 3k, 2x2 from 20k.
  ...[3000, 12000, 40000, 120000, 300000].map((at) => ({ kind: 'hotel', at, ...SHOP_SIZE[2] })),
  ...[20000, 80000, 200000].map((at) => ({ kind: 'hotel', at, ...SHOP_SIZE[4], rotatable: true, faceRoad: true })),
  // The school grows in place to a 2x2 (or moves if it can't).
  { kind: 'school',      at: 20000,  w: 2, h: 2, place: 'mid', growsIn: true, replaces: 'school' },
  // The main train station grows along the line: 5 tiles, then a 7x3 terminal.
  { kind: 'station',     at: 30000,  stationGrow: 5 },
  { kind: 'station',     at: 150000, stationGrow: 7 },
  // More public buildings as the city grows. Neighbourhood schools (the school
  // model, not landmarks): with the landmark school, 3 at 100k and 14 at 1M.
  ...[5000, 40000, 130000, 200000, 270000, 340000, 420000, 500000, 580000, 660000, 740000, 820000, 900000]
    .map((at) => ({ kind: 'localschool', at, w: 2, h: 1, place: 'mid', rotatable: true, faceRoad: true, spread: true, clears: true })),
  // Second and third university campuses; a clinic per 100k people; branch
  // libraries and post offices (3 of each by 1M); a second museum and theatre.
  { kind: 'university',  at: 300000, w: 3, h: 3, place: 'mid', ground: 'lawn' },
  { kind: 'university',  at: 700000, w: 3, h: 3, place: 'mid', ground: 'lawn' },
  ...[100000, 200000, 300000, 400000, 500000, 600000, 700000, 800000, 900000]
    .map((at) => ({ kind: 'clinic', at, w: 2, h: 1, place: 'mid', rotatable: true, faceRoad: true })),
  { kind: 'library',     at: 150000, w: 2, h: 1, place: 'mid', rotatable: true, faceRoad: true },
  { kind: 'library',     at: 500000, w: 2, h: 1, place: 'mid', rotatable: true, faceRoad: true },
  { kind: 'postoffice',  at: 140000, w: 2, h: 1, place: 'mid', rotatable: true, faceRoad: true },
  { kind: 'postoffice',  at: 450000, w: 2, h: 1, place: 'mid', rotatable: true, faceRoad: true },
  { kind: 'museum',      at: 550000, w: 2, h: 2, place: 'mid', ground: 'plaza' },
  { kind: 'theatre',     at: 650000, w: 2, h: 2, place: 'mid', ground: 'plaza' },
  // Early industries the town outgrows: a coal mine and a stone quarry at the edge,
  // each retired later (houses take their tiles).
  { kind: 'coalmine',    at: 1000,   w: 2, h: 2, place: 'edge', rotatable: true, only: ['plains', 'snow'] },
  { kind: 'quarry',      at: 2500,   w: 2, h: 2, place: 'edge', rotatable: true, not: ['beach'] },
  { kind: 'coalmine',    at: 25000,  retire: true },
  { kind: 'quarry',      at: 40000,  retire: true },
);
// A golf course at the edge of town (not on snow maps: the ski resort is there).
SPECIALS.push(
  { kind: 'golf',        at: 40000,  w: 7, h: 7, place: 'edge', ground: 'lawn', big: true, not: ['snow'] },
);
