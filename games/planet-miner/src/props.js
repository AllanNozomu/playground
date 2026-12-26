// Things that stand on a planet, by the name used in `shape.props` in config.js.
// Each stands on y = 0, its bottom a little below, and is about 1 unit high.
import * as THREE from 'three';
import { ball, box, flat, join, rod, rounded } from './shapes.js';

// `build` makes `body`, with vertex colors, and `hull`, the shape its ink outline is drawn around.
// `foot` is the radius where it meets the ground, for the ink line there; only for round ones.
const GREEN = 0x4fb85a, LIME = 0x8fdc6a, PINK = 0xff7fa8;
const STONE = 0xf0b56a, TIP = 0xfff0c2, INK = 0x2a1430;

const lathe = (points, ...turn) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), ...turn);
// Parts with flat faces: `body` for the eye, `hull` for the ink line.
const faceted = (parts) => ({
  body: join(parts().map(([geo, ...rest]) => [flat(geo), ...rest])),
  hull: join(parts().map(([geo, ...rest]) => [rounded(geo), ...rest])),
});
// Cutlery: bright silver for the working end, darker steel for the handle and the hollow parts.
const SILVER = 0xf6faff, SHADE = 0xa9bbd8, STEEL = 0x7488ae;
const handle = (top) => [[rod(0.1, top), STEEL, 0, top / 2 - 0.1], [ball(0.13).scale(1, 0.6, 1), SHADE, 0, top]];

// Gold in four tones, light to dark, and the dark stand of trophies and statues.
const PALE = 0xfff0a0, GOLD = 0xffd640, DEEP = 0xf0a000, BRONZE = 0xa85a10, STAND = 0x74405c;

// A star with its front to +z.
function star(r, depth) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2, d = i % 2 ? r * 0.5 : r;
    shape[i ? 'lineTo' : 'moveTo'](Math.sin(a) * d, Math.cos(a) * d);
  }
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
}
const coin = (r, h) => new THREE.CylinderGeometry(r, r, h, 20).rotateX(Math.PI / 2);
const pedestal = (w, h) => [[box(w + 0.12, 0.24, w + 0.12, 0.08), STAND, 0, 0.02], [box(w, h, w, 0.08), STAND, 0, h / 2], [box(w * 0.6, h * 0.4, w + 0.06, 0.02), GOLD, 0, h * 0.62]];
// A miner's head at height `y`, with a helmet and its lamp. It looks up a little, to the player.
const head = (r, y, more = []) => [
  [ball(r), PALE], [ball(r * 0.3), DEEP, 0, -r * 0.2, r], ...[-0.45, 0.45].map((x) => [ball(r * 0.2), INK, x * r, r * 0.08, r * 0.84]),
  [new THREE.SphereGeometry(r * 1.1, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2), DEEP, 0, r * 0.36], [new THREE.CylinderGeometry(r * 1.22, r * 1.22, r * 0.26, 14), DEEP, 0, r * 0.4],
  [ball(r * 0.32), PALE, 0, r * 0.85, r * 0.9], ...more,
].map(([geo, color, px = 0, py = 0, pz = 0]) => [geo.translate(px, py, pz).rotateX(-0.6), color, 0, y]);

// Something with flat faces all around: `rings` are [radius, height, colors in turns of the faces above it], from the bottom up.
// For `jewel`: the faces, each with its own color, and the whole shape for the ink line. `place` moves it.
const cut = (rings, sides, place = (geo) => geo) => {
  const turned = (part, ...turn) => place(lathe(part, ...turn));
  const faces = [...Array(sides).keys()].flatMap((i) => rings.slice(0, -1).map(([, , colors], n) => [
    flat(turned(rings.slice(n, n + 2), 1, (i / sides) * Math.PI * 2, (Math.PI * 2) / sides)), colors[i % colors.length],
  ]));
  return { faces, whole: [rounded(turned(rings, sides)), INK] };
};
const jewel = (cuts, more = () => []) => ({
  body: join([...cuts.flatMap(({ faces }) => faces), ...more()]),
  hull: join([...cuts.map(({ whole }) => whole), ...more()]),
});
// A cut diamond with its point down in the ground, and a peak of ice.
const stone = (size, [light, dark, top], place) => cut([[0.001, -0.12, [dark, light]], [0.5, 0.5, [light, dark]], [0.32, 0.74, [top]], [0.001, 0.75]].map(([r, y, c]) => [r * size, y * size, c]), 8, place);
const CLEAR = [0xffffff, 0x9defff, 0xffffff], AQUA = [0xb8fbff, 0x4fcdf5, 0xe6ffff], ROSE = [0xffc4ec, 0xff8fd0, 0xffe6f7];
const peak = (r, h, place) => cut([[r, -0.12, [0x6fbcf5, 0x8fd0fb]], [r * 0.62, h * 0.45, [0xffffff, 0xe2f4ff]], [0.001, h]], 6, place);

export const PROPS = {
  cactus: {
    foot: 0.17,
    build() {
      const body = join([
        [rod(0.17, 0.72), GREEN, 0, 0.42], [ball(0.1), PINK, 0, 0.98],
        [rod(0.1, 0.2).rotateZ(Math.PI / 2), GREEN, 0.24, 0.4], [rod(0.1, 0.26), LIME, 0.38, 0.55],
        [rod(0.1, 0.18).rotateZ(Math.PI / 2), GREEN, -0.24, 0.56], [rod(0.1, 0.2), LIME, -0.35, 0.68],
      ]);
      return { body, hull: body };
    },
  },
  tree: {
    foot: 0.13,
    build() {
      const body = join([
        [rod(0.12, 0.5), 0x9a5b34, 0, 0.22],
        [ball(0.36), 0x2f9447, 0, 0.74], [ball(0.25), 0x2f9447, -0.27, 0.6, 0.04], [ball(0.25), 0x2f9447, 0.27, 0.6, 0.04], [ball(0.25), LIME, 0.04, 0.98, 0.06],
        ...[[-0.2, 0.72, 0.29], [0.18, 0.62, 0.3], [0.1, 0.9, 0.3]].map((at) => [ball(0.075), 0xff5a4d, ...at]),
      ]);
      return { body, hull: body };
    },
  },
  // Looks to the front and up a little.
  flower: {
    foot: 0.06,
    build() {
      const petals = Array.from({ length: 6 }, (_, i) => [ball(0.17).scale(1, 1, 0.55), PINK, Math.sin((i * Math.PI) / 3) * 0.25, Math.cos((i * Math.PI) / 3) * 0.25]);
      const head = [...petals, [ball(0.17).scale(1, 1, 0.7), 0xffd640, 0, 0, 0.06]].map(([geo, color, x, y, z = 0]) => [geo.translate(x, y, z).rotateX(-0.45), color, 0, 0.82, 0.06]);
      const body = join([
        [rod(0.055, 0.66), GREEN, 0, 0.36],
        ...[-1, 1].map((x) => [ball(0.16).scale(1.2, 0.45, 0.7).rotateZ(x * 0.5), GREEN, x * 0.18, 0.24]), ...head,
      ]);
      return { body, hull: body };
    },
  },
  mushroom: {
    foot: 0.19,
    build() {
      const cap = (lat, lon, r) => [ball(r).scale(1, 1, 0.5).rotateX(-lat).rotateY(lon), 0xffffff, Math.sin(lon) * Math.cos(lat) * 0.45, 0.5 + Math.sin(lat) * 0.42, Math.cos(lon) * Math.cos(lat) * 0.45];
      const body = join([
        [rod(0.18, 0.34), 0xfff0d8, 0, 0.26],
        [new THREE.SphereGeometry(0.46, 16, 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.92, 1), 0xf0483e, 0, 0.5],
        [new THREE.CylinderGeometry(0.46, 0.3, 0.1, 16), 0xffd9b8, 0, 0.45],
        cap(0.5, 0, 0.12), cap(0.35, 1.2, 0.09), cap(0.35, -1.1, 0.1), cap(0.45, 2.5, 0.11), cap(0.4, -2.4, 0.1), cap(1.35, 0.4, 0.09),
      ]);
      return { body, hull: body };
    },
  },
  pyramid: {
    build() {
      const shape = () => new THREE.CylinderGeometry(0.04, 0.95, 1.05, 4).translate(0, 0.36, 0);
      // The hull keeps round normals, or its line would break at the edges.
      const tip = new THREE.CylinderGeometry(0.05, 0.33, 0.3, 4);
      // The dark plate is the ink line around its foot.
      return { body: join([[flat(shape()), STONE], [flat(tip), TIP, 0, 0.74], [new THREE.CylinderGeometry(0.96, 1, 0.12, 4), INK, 0, -0.1]]), hull: shape() };
    },
  },
  snowman: {
    foot: 0.33,
    build() {
      const body = join([
        [ball(0.36), 0xffffff, 0, 0.2], [ball(0.25), 0xffffff, 0, 0.62], [new THREE.TorusGeometry(0.18, 0.065, 8, 14).rotateX(Math.PI / 2), 0xf0483e, 0, 0.78],
        [box(0.11, 0.26, 0.07, 0.03), 0xf0483e, 0.13, 0.65, 0.23], [ball(0.21), 0xffffff, 0, 0.95],
        [new THREE.ConeGeometry(0.06, 0.24, 8).rotateX(Math.PI / 2), 0xff8a1f, 0, 0.95, 0.28], ...[-0.08, 0.08].map((x) => [ball(0.035), INK, x, 1.02, 0.18]),
        [lathe([[0.001, 1.07], [0.24, 1.07], [0.27, 1.1], [0.24, 1.14], [0.17, 1.15], [0.16, 1.34], [0.13, 1.37], [0.001, 1.37]], 16), 0x4a4470],
        ...[-1, 1].map((x) => [rod(0.03, 0.3).rotateZ(x * -0.9), 0x8a5a3a, x * 0.35, 0.74]),
      ]);
      return { body, hull: body };
    },
  },
  // Peaks of ice, white at the top.
  iceberg: {
    build: () => jewel([peak(0.44, 1.05, (geo) => geo.translate(-0.14, 0, -0.05)), peak(0.32, 0.62, (geo) => geo.rotateY(0.4).translate(0.34, 0, 0.12))]),
  },
  igloo: {
    foot: 0.56,
    build() {
      // The snow blocks: lines without an ink line of their own.
      const line = (r, y) => [new THREE.TorusGeometry(r, 0.02, 5, 24).rotateX(Math.PI / 2), 0x6fb4ee, 0, y];
      const parts = () => [
        [new THREE.SphereGeometry(0.56, 20, 14), 0xf4fbff, 0, 0.04], [rod(0.25, 0.42).rotateX(Math.PI / 2), 0xd3ecff, 0, 0.12, 0.4],
        [ball(0.18).scale(1, 1, 0.4), 0x2b4a86, 0, 0.14, 0.82],
      ];
      return { body: join([...parts(), line(0.55, 0.2), line(0.46, 0.38)]), hull: join(parts()) };
    },
  },
  // A heap of coal with embers between the lumps.
  coals: {
    foot: 0.52,
    build() {
      const body = join([
        [ball(0.34).scale(1.1, 0.9, 1), 0x4a4458, -0.24, 0.16, 0.1], [ball(0.32).scale(1.1, 0.9, 1), 0x3b3547, 0.26, 0.14, 0.12],
        [ball(0.3), 0x4a4458, 0.02, 0.14, -0.28], [ball(0.31).scale(1.1, 0.9, 1), 0x5b546b, 0.02, 0.56],
        [ball(0.17), 0xff7a1f, 0.02, 0.32, 0.29], [ball(0.14), 0xffc63d, 0.32, 0.42, -0.08], [ball(0.14), 0xffc63d, -0.3, 0.44, -0.06],
      ]);
      return { body, hull: body };
    },
  },
  // A small volcano.
  vent: {
    foot: 0.5,
    build() {
      const body = join([
        [lathe([[0.52, -0.1], [0.4, 0.2], [0.26, 0.6], [0.24, 0.72], [0.17, 0.72], [0.12, 0.6]], 14), 0x5b546b],
        [ball(0.2).scale(1, 0.7, 1), 0xff7a1f, 0, 0.68], [ball(0.11).scale(1, 0.7, 1), 0xffd94d, -0.03, 0.8, 0.04],
        [rod(0.07, 0.24).rotateX(-0.36), 0xff7a1f, 0.05, 0.54, 0.27], [rod(0.06, 0.14).rotateX(-0.36).rotateY(-1.9), 0xff7a1f, -0.27, 0.58, 0.08],
      ]);
      return { body, hull: body };
    },
  },
  magnet: {
    foot: 0.36,
    build() {
      const body = join([
        [new THREE.TorusGeometry(0.29, 0.13, 10, 14, Math.PI).rotateZ(Math.PI), 0xf0483e, 0, 0.36],
        ...[-0.29, 0.29].flatMap((x) => [[rod(0.13, 0.22), 0xf0483e, x, 0.46], [box(0.28, 0.24, 0.28, 0.08), 0xeef3fa, x, 0.78]]),
        [ball(0.34).scale(1, 0.4, 1), 0x8d98ab, 0, 0.02],
      ]);
      return { body, hull: body };
    },
  },
  // A bolt half screwed in.
  bolt: {
    foot: 0.22,
    build: () => faceted(() => [
      [new THREE.CylinderGeometry(0.2, 0.2, 0.62, 10), 0x8d98ab, 0, 0.2],
      ...[0.14, 0.32].map((y) => [new THREE.CylinderGeometry(0.25, 0.25, 0.07, 10), 0x6d7890, 0, y]),
      [new THREE.CylinderGeometry(0.34, 0.4, 0.34, 6), 0xc9d3e0, 0, 0.66],
    ]),
  },
  // Cutlery stuck in the ground by its handle. The gaps between the tines leave room for their ink lines.
  fork: {
    foot: 0.12,
    build() {
      const body = join([
        ...handle(0.36), [box(0.76, 0.2, 0.17, 0.08), SILVER, 0, 0.56], [box(0.34, 0.2, 0.16, 0.07), SILVER, 0, 0.44],
        ...[-0.31, 0, 0.31].map((x) => [box(0.14, 0.62, 0.16, 0.065), SILVER, x, 0.86]),
      ]);
      return { body, hull: body };
    },
  },
  spoon: {
    foot: 0.12,
    build() {
      const bowl = (points) => lathe(points, 18).rotateX(Math.PI / 2).scale(1, 1.25, 1);
      const body = join([
        ...handle(0.36),
        [bowl([[0.001, -0.16], [0.2, -0.12], [0.31, 0], [0.34, 0.08], [0.31, 0.11], [0.25, 0.09]]), SILVER, 0, 0.78],
        [bowl([[0.25, 0.09], [0.16, 0], [0.001, -0.04]]), STEEL, 0, 0.78],
      ]);
      return { body, hull: body };
    },
  },
  knife: {
    foot: 0.12,
    build() {
      // The back is straight, the cutting edge bulges and curves to the tip.
      const blade = new THREE.Shape([[-0.11, 0.4], [0.11, 0.4], [0.2, 0.56], [0.22, 0.86], [0.18, 1.1], [0.08, 1.26], [-0.05, 1.3], [-0.11, 1.22]].map(([x, y]) => new THREE.Vector2(x, y)));
      const { body, hull } = faceted(() => [
        [new THREE.ExtrudeGeometry(blade, { depth: 0.06, bevelThickness: 0.04, bevelSize: 0.05, bevelSegments: 1 }).translate(0, 0, -0.03), SILVER],
      ]);
      const grip = () => handle(0.36);
      return { body: join([[body, SILVER], ...grip()]), hull: join([[hull, SILVER], ...grip()]) };
    },
  },
  // A lumpy piece of gold.
  nugget: {
    foot: 0.42,
    build() {
      const body = join([
        [ball(0.42).scale(1.1, 0.95, 1), 0xffc21f, 0, 0.2], [ball(0.28), 0xffd84a, -0.2, 0.52, 0.02], [ball(0.24), 0xffb300, 0.26, 0.45, 0.06],
        [ball(0.17), 0xffd84a, 0.08, 0.68, -0.05], [ball(0.18), 0xffb300, -0.32, 0.2, 0.28],
      ]);
      return { body, hull: body };
    },
  },
  // Lies on the ground, tilted a little to the front.
  medal: {
    build() {
      const body = join([
        ...[[-1, 0xf0483e], [1, 0x3f7fe8]].map(([x, color]) => [box(0.24, 0.62, 0.08, 0.03).rotateZ(x * 0.42), color, x * 0.17, 0.62, -0.04]),
        [coin(0.5, 0.16), GOLD], [coin(0.39, 0.2), BRONZE], [star(0.36, 0.3), PALE],
      ].map(([geo, color, x = 0, y = 0, z = 0]) => [geo.translate(x, y, z).rotateX(-1.2), color, 0, 0.2, 0.1]));
      return { body, hull: body };
    },
  },
  trophy: {
    build() {
      const body = join([
        ...pedestal(0.42, 0.3),
        [lathe([[0.24, 0.28], [0.2, 0.36], [0.07, 0.44], [0.07, 0.54], [0.2, 0.6], [0.34, 0.76], [0.38, 1.0], [0.42, 1.12], [0.42, 1.18], [0.34, 1.18]], 16), GOLD],
        [new THREE.CylinderGeometry(0.35, 0.35, 0.02, 16), BRONZE, 0, 1.16],
        ...[-1, 1].map((x) => [new THREE.TorusGeometry(0.19, 0.055, 8, 14), DEEP, x * 0.42, 0.9]),
        [star(0.18, 0.79), PALE, 0, 0.93],
      ]);
      return { body, hull: body };
    },
  },
  // One big cut diamond, tilted to show its top.
  brilliant: {
    build: () => jewel([stone(1.15, CLEAR, (geo) => geo.rotateX(-0.2))]),
  },
  // Three small ones, each leaning its own way.
  gems: {
    build: () => jewel([
      stone(0.95, CLEAR, (geo) => geo.rotateX(-0.15).translate(0, 0.08, -0.12)),
      stone(0.68, AQUA, (geo) => geo.rotateX(0.1).rotateZ(0.5).translate(-0.34, 0, 0.2)),
      stone(0.62, ROSE, (geo) => geo.rotateX(0.1).rotateZ(-0.5).translate(0.34, 0, 0.22)),
    ]),
  },
  // A golden ring with a diamond, stuck in the ground.
  ring: {
    build: () => jewel([stone(0.62, CLEAR, (geo) => geo.translate(0, 0.76, 0))], () => [
      [new THREE.TorusGeometry(0.36, 0.075, 8, 20), GOLD, 0, 0.34], [ball(0.13), DEEP, 0, 0.72],
    ]),
  },
  // A golden miner with a raised pickaxe.
  statue: {
    build() {
      const arm = (x, z) => rod(0.075, 0.2).rotateZ(x).rotateX(z);
      const pick = [[rod(0.045, 0.78), BRONZE], [new THREE.TorusGeometry(0.42, 0.065, 8, 10, 1.7).rotateZ(Math.PI / 2 - 0.85), PALE, 0, 0]];
      const body = join([
        ...pedestal(0.5, 0.34),
        ...[-0.13, 0.13].map((x) => [box(0.2, 0.26, 0.28, 0.07), DEEP, x, 0.44, 0.02]),
        [ball(0.27).scale(1, 0.95, 0.85), GOLD, 0, 0.7], ...head(0.27, 1.08),
        [arm(0.6, 0), GOLD, -0.3, 0.72], [arm(-2.2, 0), GOLD, 0.33, 0.86],
        ...pick.map(([geo, color]) => [geo.rotateZ(-0.3), color, 0.52, 1.02, 0.06]),
      ]);
      return { body, hull: body };
    },
  },
  // Head and shoulders of a golden miner with a moustache.
  bust: {
    build() {
      const body = join([
        ...pedestal(0.5, 0.36),
        [ball(0.36).scale(1.1, 0.75, 0.75), GOLD, 0, 0.5], ...head(0.33, 0.95, [-1, 1].map((x) => [ball(0.13).scale(1.3, 0.6, 0.7).rotateZ(x * -0.35), BRONZE, x * 0.12, -0.17, 0.3])),
      ]);
      return { body, hull: body };
    },
  },
};
