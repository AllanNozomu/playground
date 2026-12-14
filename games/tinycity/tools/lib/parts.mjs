// Reusable parts: the figures and building pieces that many models share. Listed by
// hand (what is worth reusing is a judgement), each with a sample call that draws
// it for the catalogue picture. In the calls, B is a models.js Builder, D its figure
// drawer (figD), F the figures.js module, M the models.js module (which re-exports
// the parts from parts.js).
// Used by tools/previews.mjs (pictures) and tools/catalog.mjs (the table).
export const PARTS = [
  // People and vehicles (figures.js: drawn in models and in the street life)
  { name: 'person', group: 'People and vehicles', file: 'figures.js', draw: 'for (let i = 0; i < 5; i++) F.person(D, (i - 2) * 0.05, 0, i * 7)' },
  { name: 'seated', group: 'People and vehicles', file: 'figures.js', draw: 'for (let i = 0; i < 3; i++) F.seated(D, (i - 1) * 0.05, 0, i * 5, 0)' },
  { name: 'car', group: 'People and vehicles', file: 'figures.js', draw: "F.car(D, 0, 0, '#e2574c', Math.PI / 2, 0)" },
  { name: 'van', group: 'People and vehicles', file: 'figures.js', draw: "F.van(D, 0, 0, '#3d8fd1', Math.PI / 2, 0)" },
  { name: 'bus', group: 'People and vehicles', file: 'figures.js', draw: "F.bus(D, 0, 0, '#f2c43d', Math.PI / 2, 0)" },
  { name: 'truck', group: 'People and vehicles', file: 'figures.js', draw: "F.truck(D, 0, 0, Math.PI / 2, '#3b82c4')" },
  { name: 'fireEngine', group: 'People and vehicles', file: 'figures.js', draw: 'F.fireEngine(D, 0, 0, Math.PI / 2, true, 0)' },
  { name: 'tractor', group: 'People and vehicles', file: 'figures.js', draw: 'F.tractor(D, 0, 0, Math.PI / 2)' },
  { name: 'motorbike', group: 'People and vehicles', file: 'figures.js', draw: "F.motorbike(D, 0, 0, Math.PI / 2, '#d9302a', 3)" },
  { name: 'raceCar', group: 'People and vehicles', file: 'figures.js', draw: "F.raceCar(D, 0, 0, Math.PI / 2, '#d9302a', 0)" },
  { name: 'kart', group: 'People and vehicles', file: 'figures.js', draw: "F.kart(D, 0, 0, Math.PI / 2, '#f2c43d', '#3a78c2')" },
  { name: 'trainCar', group: 'People and vehicles', file: 'figures.js', draw: "F.trainCar(D, -0.5, 0, Math.PI / 2, F.TRAINS[0], 'loco', 0); F.trainCar(D, 0.5, 0, Math.PI / 2, F.TRAINS[0], 'car', 0)" },
  // Street furniture (figures.js: placed in parks and stadiums, on the beach, at bus stops)
  { name: 'kiosk', group: 'Street and park furniture', file: 'figures.js', draw: 'F.kiosk(D, -0.12, 0, 0, 1); F.kiosk(D, 0.12, 0, 0, 2)' },
  { name: 'outdoorGym', group: 'Street and park furniture', file: 'figures.js', draw: 'F.outdoorGym(D, 0, 0, 0, 1)' },
  { name: 'forklift', group: 'People and vehicles', file: 'figures.js', draw: "F.forklift(D, -0.06, 0, 0, '#e0b13c', '#a07a4a'); F.forklift(D, 0.06, 0, 0, '#d65a3a')" },
  { name: 'foodCart', group: 'Street and park furniture', file: 'figures.js', draw: 'F.foodCart(D, -0.09, 0, 0, 1); F.foodCart(D, 0.09, 0, 0, 2)' },
  { name: 'scarecrow', group: 'People and vehicles', file: 'figures.js', draw: 'F.scarecrow(D, 0, 0, 0)' },
  // On the water (figures.js: the renderer floats them on the sea and the river; y is the surface)
  { name: 'swimmer', group: 'On the water', file: 'figures.js', draw: "for (let i = 0; i < 3; i++) F.swimmer(D, (i - 1) * 0.05, 0, i, 0, F.SKIN[i], i === 1 ? '#e2574c' : F.SKIN[i])" },
  { name: 'jetSki', group: 'On the water', file: 'figures.js', draw: "F.jetSki(D, 0, 0, 0, 0, '#f2c43d', 3)" },
  { name: 'sailBoat', group: 'On the water', file: 'figures.js', draw: 'F.sailBoat(D, 0, 0, 0, 0, 2)' },
  { name: 'fishingBoat', group: 'On the water', file: 'figures.js', draw: "F.fishingBoat(D, 0, 0, 0, 0, '#c23b2f', 4)" },
  { name: 'motorYacht', group: 'On the water', file: 'figures.js', draw: "F.motorYacht(D, 0, 0, 0, 0, '#2f6db5', 5)" },
  { name: 'smallFerry', group: 'On the water', file: 'figures.js', draw: 'F.smallFerry(D, 0, 0, 0, 0)' },
  { name: 'rowingBoat', group: 'On the water', file: 'figures.js', draw: 'F.rowingBoat(D, 0, 0, 0, 0, 1)' },
  { name: 'motorBoat', group: 'On the water', file: 'figures.js', draw: 'F.motorBoat(D, 0, 0, 0, 0, 6)' },
  // Animals (figures.js)
  ...['cow', 'horse', 'dog', 'cat', 'elephant', 'giraffe', 'zebra', 'lion', 'rhino', 'leopard', 'gorilla', 'seaLion'].map((n) => ({
    name: n, group: 'Animals', file: 'figures.js',
    draw: n === 'cow' ? "F.cow(D, 0, 0, 0, '#f2f2ee')" : n === 'horse' ? "F.horse(D, 0, 0, 0, '#6b4a33', true)" : `F.${n}(D, 0, 0, 0)`,
  })),
  { name: 'monkey', group: 'Animals', file: 'figures.js', draw: 'F.monkey(D, 0, 0)' },
  { name: 'penguin', group: 'Animals', file: 'figures.js', draw: 'for (let i = 0; i < 3; i++) F.penguin(D, (i - 1) * 0.04, 0)' },
  { name: 'alligator', group: 'Animals', file: 'figures.js', draw: 'F.alligator(D, 0, 0, 0, 0)' },
  // Plants (parts.js)
  { name: 'parkTree', group: 'Plants', file: 'parts.js', draw: 'M.parkTree(B, -0.15, 0, 0.3, 1, false); M.parkTree(B, 0.15, 0, 0.6, 1, true)' },
  { name: 'palmTree', group: 'Plants', file: 'parts.js', draw: 'M.palmTree(B, 0, 0, 0.35)' },
  { name: 'zooTree', group: 'Plants', file: 'parts.js', draw: "['acacia', 'conifer', 'dark', 'palm'].forEach((k, i) => M.zooTree(B, k, (i - 1.5) * 0.22, 0))" },
  { name: 'bush', group: 'Plants', file: 'parts.js', draw: 'for (let i = 0; i < 3; i++) M.bush(B, (i - 1) * 0.1, 0)' },
  { name: 'flowerBed', group: 'Plants', file: 'parts.js', draw: 'M.flowerBed(B, 0, 0, 0.18, 7)' },
  { name: 'flowerPot', group: 'Plants', file: 'parts.js', draw: "M.flowerPot(B, -0.03, 0, '#e2574c'); M.flowerPot(B, 0.03, 0, '#f2c43d')" },
  // Street and park furniture (parts.js)
  { name: 'bench', group: 'Street and park furniture', file: 'parts.js', draw: 'M.bench(B, 0, 0, 0)' },
  { name: 'cafeTable', group: 'Street and park furniture', file: 'parts.js', draw: 'M.cafeTable(B, 0, 0, 3, 2, true)' },
  { name: 'parasol', group: 'Street and park furniture', file: 'parts.js', draw: "M.parasol(B, 0, 0, '#e2574c')" },
  { name: 'lounger', group: 'Street and park furniture', file: 'parts.js', draw: 'M.lounger(B, -0.06, 0, 0, 1, 0); M.lounger(B, 0.06, 0, 0, 2, 1)' },
  { name: 'crowd', group: 'Street and park furniture', file: 'parts.js', draw: 'M.crowd(B, 14, 5, 0, 0, 0.5, 0.3)' },
  { name: 'carPark', group: 'Street and park furniture', file: 'parts.js', draw: 'M.carPark(B, 0, 0, 1, 0.8, 3)' },
  { name: 'windTurbine', group: 'Street and park furniture', file: 'parts.js', draw: 'M.windTurbine(B, 0, 0, 0.6, 0.3, 0.4)' },
  // Fences and enclosures (parts.js)
  { name: 'lowFence', group: 'Fences', file: 'parts.js', draw: 'M.lowFence(B, -0.3, 0, 0.3, 0)' },
  { name: 'meshFence', group: 'Fences', file: 'parts.js', draw: 'M.meshFence(B, -0.3, 0, 0.3, 0)' },
  { name: 'perimeterFence', group: 'Fences', file: 'parts.js', draw: 'M.perimeterFence(B, 2, 2, { gate: 0.6 })' },
  // Building pieces (parts.js)
  { name: 'shopFront', group: 'Building pieces', file: 'parts.js', draw: "M.shopFront(B, 0, 0, 0.8, 0.6, 0.35, '#e8d9c0', '#d9302a')" },
];
