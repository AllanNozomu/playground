// The 3D shapes, cartoon style: smooth, three flat light steps, ink outlines.
// The shaders do their own lighting, so the scene has no lights.
import * as THREE from 'three';
import { PROPS } from './props.js';

const INK = 0x2a1430;
const LIGHT = new THREE.Vector3(-0.55, 0.6, 0.62).normalize(); // from the viewer's top left

const DEG = Math.PI / 180;
const spot = ([x, y, z, r]) => ({ dir: new THREE.Vector3(x, y, z).normalize(), r });

// Craters of a planet without its own: direction from the center (normalized below) and radius in radians.
const CRATERS = [
  [0.1, 0.25, 1, 0.3], [-0.75, -0.35, 0.7, 0.2], [0.6, -0.55, 0.75, 0.17], [1, 0.45, 0.25, 0.24],
  [0.9, -0.4, -0.45, 0.28], [0.25, 0.6, -0.9, 0.2], [-0.2, -0.3, -1, 0.31], [-0.85, 0.3, -0.6, 0.25],
  [-1, 0.45, 0.4, 0.15], [0.15, -1, 0.25, 0.25], [-0.2, 1, 0.15, 0.2], [0.45, 0.9, 0.55, 0.11],
];

// Rocks: the same.
const ROCKS = [
  [-0.35, 0.7, 0.75, 0.1], [0.55, 0.1, 0.9, 0.06], [-0.35, -0.75, 0.7, 0.085], [1, -0.05, 0.05, 0.1],
  [0.6, 0.7, -0.3, 0.075], [-0.4, 0.45, -0.9, 0.1], [0.45, -0.05, -1, 0.07], [-1, -0.2, -0.05, 0.09],
  [0.6, -0.8, -0.15, 0.09], [-0.55, -0.8, -0.35, 0.075], [-0.5, 0.05, 0.95, 0.05], [0.15, -0.35, 1, 0.055],
];

// The ground of a planet, from the `shape` of its entry in config.js.
class Land {
  constructor({ craters = CRATERS, rocks = ROCKS, dunes = [], ripples = 0, props = [], plates = null, shine = false } = {}) {
    this.craters = craters.map(spot);
    this.rocks = rocks.map(spot);
    this.dunes = dunes.map(spot);
    this.ripples = ripples;
    this.plates = plates && { seam: INK, width: 0.02, wobble: 0, ...plates, cells: cells(plates.count) };
    this.shine = shine;
    this.props = props.map(([kind, lat, lon, size]) => ({
      ...PROPS[kind], kind, size, lon: lon * DEG, dir: new THREE.Vector3().setFromSphericalCoords(1, (90 - lat) * DEG, lon * DEG),
    }));
    // Round things on the ground get an ink line around their foot.
    this.feet = [...this.rocks, ...this.props.filter((p) => p.foot).map(({ dir, foot, size }) => ({ dir, r: foot * size }))];
  }

  height(v) {
    let h = ground(v);
    for (const { dir, r } of this.craters) {
      const t = v.angleTo(dir) / r;
      if (t < 1) h -= r * 0.2 * (1 - t * t);
      h += r * 0.06 * Math.exp(-(((t - 1) / 0.2) ** 2)); // raised rim
    }
    for (const { dir, r } of this.dunes) h += r * 0.14 * Math.exp(-((v.angleTo(dir) / r / 0.5) ** 2));
    return h;
  }

  // How high something small stands at `dir`, rocks included.
  surface(dir) {
    let h = this.height(dir);
    for (const rock of this.rocks) h += rock.r * (1 - THREE.MathUtils.smoothstep(dir.angleTo(rock.dir), rock.r * 0.6, rock.r * 1.8));
    return h;
  }
}

// Middles of the plates, spread evenly but not regularly over the ball, each with a random number from 0 to 1.
const cells = (count) => [...Array(count).keys()].map((i) => {
  const y = 1 - (2 * i + 1) / count, a = i * 2.4 + Math.sin(i * 12.9) * 0.45, r = Math.sqrt(1 - y * y);
  const dir = new THREE.Vector3(Math.cos(a) * r, y + Math.sin(i * 7.7) * 0.12, Math.sin(a) * r).normalize();
  return new THREE.Vector4(dir.x, dir.y, dir.z, (i * 0.618 + 0.3) % 1);
});

const ground = (v) => 0.965 + 0.018 * (Math.sin(v.x * 3.1 + 1.3) * Math.cos(v.y * 2.7) + Math.sin(v.z * 3.7 + v.x * 2));

function planetGeometry(land) {
  const geo = new THREE.SphereGeometry(1, 192, 128);
  const pos = geo.attributes.position, normal = geo.attributes.normal;
  const v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3();
  const at = (dir) => dir.normalize().multiplyScalar(ground(dir));
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    const h = land.height(v);
    // Normal from two nearby points: no visible seam, unlike computeVertexNormals.
    // It leaves the craters out: the shader draws their shadow, with a cleaner edge.
    up.set(0, 1, 0);
    if (Math.abs(v.y) > 0.9) up.set(1, 0, 0);
    const u = up.cross(v).normalize().clone(), w = v.clone().cross(u);
    at(a.copy(v).addScaledVector(u, 0.01));
    at(b.copy(v).addScaledVector(w, 0.01));
    pos.setXYZ(i, v.x * h, v.y * h, v.z * h);
    at(v);
    a.sub(v).cross(b.sub(v)).normalize();
    normal.setXYZ(i, a.x, a.y, a.z);
  }
  return geo;
}

const vec4 = ({ dir, r }) => new THREE.Vector4(dir.x, dir.y, dir.z, r);

// Shader code for a vertex of a plain mesh or of one instance: model view matrix and normal.
const INSTANCED = `
  #ifdef USE_INSTANCING
    mat4 view = modelViewMatrix * instanceMatrix;
    vec3 turned = normalMatrix * mat3(instanceMatrix) * normal;
  #else
    mat4 view = modelViewMatrix;
    vec3 turned = normalMatrix * normal;
  #endif`;

// Flat color in three light steps, multiplied by vertex colors if the geometry
// has them and `parts` is set. With the palette and `land` of a planet it adds the ground
// patches, craters, dunes, ripples, plates and the ink line where a rock or prop meets the ground.
// `shine` adds a white gleam.
export const toon = (color, planet, parts = false, land = null, shine = false) => new THREE.ShaderMaterial({
  vertexColors: parts,
  defines: {
    ...(land && { PLANET: 1, CRATERS: land.craters.length, FEET: land.feet.length, DUNES: land.dunes.length }),
    ...(land?.plates && { PLATES: land.plates.count }),
    ...(shine && { SHINE: 1 }),
  },
  uniforms: {
    mid: { value: new THREE.Color(color) },
    light: { value: LIGHT },
    ink: { value: new THREE.Color(INK) },
    low: { value: new THREE.Color(planet?.low) },
    high: { value: new THREE.Color(planet?.high) },
    craters: { value: land?.craters.map(vec4) },
    feet: { value: land?.feet.map(vec4) },
    dunes: { value: land?.dunes.map(vec4) },
    ripples: { value: land?.ripples },
    ...(land?.plates && {
      plates: { value: land.plates.cells },
      seam: { value: new THREE.Color(land.plates.seam) },
      seamWidth: { value: land.plates.width },
      wobbly: { value: land.plates.wobble },
      glowing: { value: !!land.plates.glow },
      tones: { value: !!land.plates.tones },
      facets: { value: !!land.plates.facets },
      rivets: { value: !!land.plates.rivets },
    }),
  },
  vertexShader: `
    uniform vec3 light;
    varying vec3 vNormal2, vDir, vLight, vTint;
    void main() {
      ${INSTANCED}
      #ifdef USE_COLOR
        vTint = color;
      #else
        vTint = vec3(1.0);
      #endif
      vDir = position;
      vLight = light * mat3(modelViewMatrix); // the light as seen by the turning planet
      vNormal2 = turned;
      gl_Position = projectionMatrix * view * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform vec3 mid, low, high, ink, light;
    varying vec3 vNormal2, vDir, vLight, vTint;
    float above(float edge, float x) { float w = fwidth(x) * 0.75; return smoothstep(edge - w, edge + w, x); }
    #ifdef PLANET
      uniform float ripples;
      #if CRATERS > 0
        uniform vec4 craters[CRATERS];
      #endif
      #if FEET > 0
        uniform vec4 feet[FEET];
      #endif
      #if DUNES > 0
        uniform vec4 dunes[DUNES];
      #endif
      #ifdef PLATES
        uniform vec4 plates[PLATES];
        uniform vec3 seam;
        uniform float seamWidth, wobbly;
        uniform bool glowing, tones, facets, rivets;
      #endif
    #endif
    void main() {
      vec3 n = normalize(vNormal2), color = mid * vTint;
      float line = 0.0, glow = 0.0, core = 0.0, lit = dot(n, light);
      #ifdef PLANET
        vec3 d = normalize(vDir), l = normalize(vLight);
        float ground = sin(d.x * 3.3 + 1.0) * cos(d.y * 4.1 + 0.4) + 0.6 * sin(d.z * 4.7 + d.x * 2.3) + 0.25 * sin(d.y * 9.0 + d.x * 5.0);
        color = mix(color, high, above(0.55, ground));
        color = mix(color, low, above(0.6, -ground));
        // Wind ripples: strokes that get thinner towards the edge of their patch.
        float wave = sin((d.y + 0.05 * sin(d.x * 5.0 + d.z * 3.0) + 0.02 * sin(d.z * 13.0 - d.x * 9.0)) * 62.0);
        float patches = sin(d.x * 5.0 + d.y * 3.0) * sin(d.z * 5.0 - d.y * 4.0 + 1.0);
        color = mix(color, low, step(0.001, ripples) * above(1.0, wave + ripples * patches));
        #ifdef PLATES
          // The ground belongs to the nearest plate; edge is the distance to the nearest seam, corner to the second.
          vec3 q = normalize(d + wobbly * (sin(d.yzx * 9.0 + 1.0) + 0.5 * sin(d.zxy * 23.0))), side = vec3(0.0), other = side;
          vec4 plate = plates[0];
          float near = -1.0;
          for (int i = 0; i < PLATES; i++) { float c = dot(q, plates[i].xyz); if (c > near) { near = c; plate = plates[i]; } }
          float edge = 9.0, corner = 9.0;
          for (int i = 0; i < PLATES; i++) {
            float ahead = near - dot(q, plates[i].xyz);
            if (ahead > 0.5) continue; // too far away to be a neighbor
            vec3 gap = plate.xyz - plates[i].xyz;
            float size = length(gap), e = ahead / max(size, 0.001);
            if (size < 0.001) continue;
            if (e < edge) { corner = edge; other = side; edge = e; side = gap / size; } else if (e < corner) { corner = e; other = gap / size; }
          }
          if (tones) color = plate.w > 0.64 ? high : plate.w < 0.3 ? low : mid;
          // Each plate gets one light step, like a cut stone.
          if (facets) lit = dot(plate.xyz, l) + 0.3 * (plate.w - 0.5);
          // Glowing seams are cracks: they come and go.
          float open = glowing ? clamp(0.75 + 0.9 * sin(d.x * 4.0 + d.y * 3.0 + 0.5) * sin(d.z * 4.0 - d.y * 5.0 + 1.0), 0.0, 1.0) : 1.0;
          float thick = seamWidth * open, cut = step(0.001, open) * (1.0 - above(thick, edge));
          if (glowing) {
            glow = cut;
            core = 1.0 - above(thick * 0.4, edge);
            color = mix(color, low * 0.5, step(0.001, open) * (1.0 - above(thick + 0.014, edge)));
          } else color = mix(color, seam, cut);
          if (rivets && plate.w > 0.64) {
            vec3 along = normalize(cross(side, plate.xyz));
            vec2 off = vec2(edge - 0.06, (fract(dot(q, along) / 0.12) - 0.5) * 0.12); // from the middle of the rivet
            // None in a corner, where the rows of two seams meet: measured at its middle, so that none is cut in half.
            float rivet = length(off), here = step(0.1, corner - dot(other, side * off.x + along * off.y)) * step(0.012, corner - edge);
            color = mix(color, ink, here * (1.0 - above(0.022, rivet)));
            color = mix(color, vec3(1.0), here * (1.0 - above(0.013, rivet)));
          }
        #endif
        #if DUNES > 0
        for (int i = 0; i < DUNES; i++) {
          // On the ground around the dune: x along the ridge, y to the north; the ends are at x = -1 and 1.
          vec3 c = dunes[i].xyz, east = normalize(cross(vec3(0.0, 1.0, 0.0), c));
          vec2 p = vec2(dot(d, east), dot(d, cross(c, east))) / dunes[i].w;
          float ridge = p.y - 0.17 * sin(p.x * 3.6 + 0.6), wide = 1.0 - p.x * p.x;
          float here = step(0.0, dot(d, c)) * step(0.0, wide);
          color = mix(color, high, here * above(0.0, ridge) * (1.0 - above(0.42 * wide, ridge)));
          float lee = 0.36 * wide * (0.75 + 0.5 * p.x);
          color = mix(color, low * 0.8, here * (1.0 - above(0.0, ridge)) * above(-lee, ridge));
          line = max(line, here * (1.0 - above(0.03 * wide, abs(ridge))));
        }
        #endif
        float wobble = 1.0 + 0.05 * sin(d.x * 11.0 + d.y * 7.0) * sin(d.z * 9.0);
        #if CRATERS > 0
        for (int i = 0; i < CRATERS; i++) {
          float r = craters[i].w, a = acos(clamp(dot(d, craters[i].xyz), -1.0, 1.0)) * wobble;
          color = mix(color, high, 1.0 - above(r + 0.045, a)); // light lip
          color = mix(color, low, 1.0 - above(r, a));
          // The wall nearest the light is in shadow: all but a circle moved away from it.
          vec3 c = craters[i].xyz, away = normalize(c * dot(l, c) - l);
          float floorA = acos(clamp(dot(d, normalize(c + away * r * 0.3)), -1.0, 1.0)) * wobble;
          color = mix(color, low * 0.5, (1.0 - above(r, a)) * above(r * 0.95, floorA));
          glow *= above(r + 0.045, a);
          line = max(line, (1.0 - above(r + 0.009, a)) * above(r - 0.009, a));
        }
        #endif
        #if FEET > 0
        for (int i = 0; i < FEET; i++)
          line = max(line, 1.0 - above(feet[i].w + 0.018, acos(clamp(dot(d, feet[i].xyz), -1.0, 1.0))));
        #endif
      #endif
      float dusk = above(-0.08, lit), day = above(0.36, lit);
      #ifdef PLATES
        // Softer steps, so that a facet fades as the planet turns.
        if (facets) { dusk = smoothstep(-0.12, -0.04, lit); day = smoothstep(0.32, 0.4, lit); }
      #endif
      vec3 shade = mix(vec3(0.27, 0.17, 0.36), vec3(0.62, 0.5, 0.6), dusk);
      color *= mix(shade, vec3(1.0), day);
      #ifdef SHINE
        float gleam = above(0.985, dot(n, normalize(light + vec3(0.0, 0.0, 0.7))));
        #ifdef PLANET
          // On the big ball a stroke along the rim, with a dot after it.
          vec2 toward = normalize(light.xy), at = vec2(dot(n.xy, toward), dot(n.xy, vec2(-toward.y, toward.x)));
          float turn = atan(at.y, at.x), rim = length(at) - 0.8;
          gleam = 1.0 - above(0.028, min(length(vec2(rim, max(abs(turn) - 0.26, 0.0) * 0.8)), length(vec2(rim, (turn + 0.44) * 0.8))));
        #endif
        color = mix(color, vec3(1.0), 0.75 * gleam);
      #endif
      #ifdef PLATES
        color = mix(color, mix(seam, vec3(1.0, 0.6, 0.08), core), glow);
      #endif
      color = mix(color, ink, line);
      gl_FragColor = vec4(color, 1.0);
      #include <colorspace_fragment>
    }`,
});

// The back faces, pushed outwards: they show as a line around the shape.
// `flat` puts all of it at the depth of the center: a clean line over whatever is behind the planet.
export const outline = (width, flat = false) => new THREE.ShaderMaterial({
  side: THREE.BackSide,
  defines: flat ? { FLAT: 1 } : {},
  uniforms: { ink: { value: new THREE.Color(INK) }, width: { value: width } },
  vertexShader: `
    uniform float width;
    void main() {
      ${INSTANCED}
      vec4 p = view * vec4(position, 1.0);
      float line = width;
      #ifdef USE_INSTANCING
        line *= min(1.0, length(instanceMatrix[0].xyz) * 40.0); // no line left around a tiny one
        p.xy += normalize(turned).xy * line; // sideways only, or it spikes out of the ground
      #else
        p.xyz += normalize(turned) * line;
      #endif
      #ifdef FLAT
        p.z = modelViewMatrix[3].z + 0.05;
      #endif
      gl_Position = projectionMatrix * p;
    }`,
  fragmentShader: `
    uniform vec3 ink;
    void main() { gl_FragColor = vec4(ink, 1.0);
      #include <colorspace_fragment>
    }`,
});

function addRocks(planet, color, land) {
  const geo = new THREE.SphereGeometry(1, 28, 20);
  const mat = toon(color, null, false, null, land.shine), ink = outline(0.014);
  const up = new THREE.Vector3(0, 1, 0);
  for (const { dir, r } of land.rocks) {
    const rock = new THREE.Mesh(geo, mat);
    rock.scale.set(r, r * 0.9, r);
    rock.quaternion.setFromUnitVectors(up, dir);
    rock.position.copy(dir).multiplyScalar(land.height(dir) + r * 0.2);
    rock.add(new THREE.Mesh(geo, ink));
    planet.add(rock);
  }
}

// Things from PROPS that stand on the ground, with their front to the south.
function addProps(planet, land) {
  const paint = toon(0xffffff, null, true, null, land.shine), ink = outline(0.012), shapes = {};
  const east = new THREE.Vector3(), basis = new THREE.Matrix4();
  for (const { kind, build, dir, lon, size } of land.props) {
    const { body, hull } = (shapes[kind] ??= build());
    const prop = new THREE.Mesh(body, paint);
    east.set(Math.cos(lon), 0, -Math.sin(lon));
    prop.quaternion.setFromRotationMatrix(basis.makeBasis(east, dir, new THREE.Vector3().crossVectors(east, dir)));
    prop.position.copy(dir).multiplyScalar(land.height(dir));
    prop.scale.setScalar(size);
    prop.add(new THREE.Mesh(hull, ink));
    planet.add(prop);
  }
}

// Four-pointed twinkles and round dots.
export function buildStars() {
  const twinkle = new THREE.Shape();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2, b = a + Math.PI / 2;
    if (i === 0) twinkle.moveTo(1, 0);
    twinkle.quadraticCurveTo(0, 0, Math.cos(b), Math.sin(b));
  }
  const mat = new THREE.MeshBasicMaterial({ color: 0xfff2b8 });
  const m = new THREE.Matrix4();
  return [[new THREE.ShapeGeometry(twinkle, 8), 34, 0.035, 0.05], [new THREE.CircleGeometry(1, 16), 70, 0.006, 0.009]]
    .map(([geo, count, min, range]) => {
      const mesh = new THREE.InstancedMesh(geo, mat, count);
      for (let i = 0; i < count; i++) {
        const s = min + Math.random() * range;
        m.makeScale(s, s * 1.25, 1).setPosition((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 6, -4);
        mesh.setMatrixAt(i, m);
      }
      return mesh;
    });
}

// `planet` is an entry of PLANETS. `userData.surface(dir)` tells how high the ground is.
export function buildPlanet({ colors, shape }) {
  const land = new Land(shape), geo = planetGeometry(land);
  const planet = new THREE.Mesh(geo, toon(colors.mid, colors, false, land, land.shine));
  planet.add(new THREE.Mesh(geo, outline(0.026, true)));
  addRocks(planet, colors.rock, land);
  addProps(planet, land);
  planet.userData.surface = (dir) => land.surface(dir);
  return planet;
}

// Returns a function that makes the i-th ore chunk; they all share one geometry.
export function chunkMaker(colors) {
  const geo = new THREE.SphereGeometry(1.25, 16, 12);
  const mats = [colors.low, colors.mid, colors.high].map((color) => toon(color));
  const ink = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
  return (i) => {
    const mesh = new THREE.Mesh(geo, mats[i % mats.length]);
    const line = new THREE.Mesh(geo, ink);
    line.scale.setScalar(1.3);
    mesh.add(line);
    return mesh;
  };
}
