// 3D low-poly board for Space Explorers, drawn with Three.js (vendor/three.min.js).
// The spaceship floats at the bottom of the screen; the minerals (asteroids, moons,
// planets and rare crystals) rise above it along a winding route into deep space.
(function (root) {
  'use strict';
  const T = root.THREE;

  // ---------- route shape ----------
  const HALF = 6.4, TURN = 2.1, RISE = 1.0, RECEDE = 0.05; // row half-width, turn radius, climb per row   // switchback width, frequency, depth as it climbs
  const FIRST = 2.9, SPACING = 2.7, MAX_TILES = 32;
  const SHIP = new T.Vector3(0, -2.9, 0.6);

  let renderer, scene, camera, canvas, tooltip, clock;
  let game = null, opts = {};
  const tiles = new Map();          // engine tile object -> { group, target, radius }
  const pieces = [];
  const labels = [];
  let trail, ring, ringLight, ship;
  const hexes = [];             // per player: hexagon outline + soft fill around the tile they stand on
  const insets = { left: 0, right: 0 };
  const lights = {};
  let post = null;   // crayon post-processing pass
  const view = { center: new T.Vector3(), dist: 30, mx: 0, my: 0, px: 0, py: 0 };

  // ---------- helpers ----------
  function seeded(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
  const rnd = seeded(23);
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];

  const theme = { name: 'poly' };
  const crayon = () => theme.name === 'crayon';
  let toonGrad = null;
  function gradient() {
    if (!toonGrad) {
      toonGrad = new T.DataTexture(new Uint8Array([80, 165, 255]), 3, 1, T.RedFormat);
      toonGrad.minFilter = toonGrad.magFilter = T.NearestFilter; toonGrad.needsUpdate = true;
    }
    return toonGrad;
  }
  function mat(color, extra) {
    extra = extra || {};
    if (crayon()) {   // flat cartoon shading: three bold tones, no shine
      const p = { color, gradientMap: gradient() };
      ['vertexColors', 'emissive', 'emissiveIntensity', 'transparent', 'opacity', 'side'].forEach((k) => { if (extra[k] !== undefined) p[k] = extra[k]; });
      return new T.MeshToonMaterial(p);
    }
    return new T.MeshStandardMaterial(Object.assign({ color, flatShading: true, roughness: 0.9, metalness: 0 }, extra));
  }
  const vmat = (extra) => mat(0xffffff, Object.assign({ vertexColors: true }, extra || {}));

  // Move each distinct vertex by f(position); shared corners move together so faces stay closed.
  function displace(geo, f) {
    const pos = geo.attributes.position, cache = {}, v = new T.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const k = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
      if (!cache[k]) cache[k] = f(v.clone());
      pos.setXYZ(i, cache[k].x, cache[k].y, cache[k].z);
    }
    geo.computeVertexNormals();
    return geo;
  }
  const jitter = (amt) => (v) => v.add(new T.Vector3((rnd() - 0.5) * amt, (rnd() - 0.5) * amt, (rnd() - 0.5) * amt));

  // One flat colour per triangle, chosen from the triangle's centre point.
  function paint(geo, f) {
    const pos = geo.attributes.position, col = [], a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
    for (let i = 0; i < pos.count; i += 3) {
      a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
      const color = new T.Color(f(a.clone().add(b).add(c).divideScalar(3)));
      for (let k = 0; k < 3; k++) col.push(color.r, color.g, color.b);
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    return geo;
  }
  function smoothSphere(geo) {          // round (not faceted) shading for crayon planets and moons
    const pos = geo.attributes.position, n = new Float32Array(pos.count * 3), v = new T.Vector3();
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).normalize(); n[i * 3] = v.x; n[i * 3 + 1] = v.y; n[i * 3 + 2] = v.z; }
    geo.setAttribute('normal', new T.BufferAttribute(n, 3));
    return geo;
  }
  function mesh(geo, material) { return new T.Mesh(geo, material); }

  let glowTex = null;
  function glow(color, size, opacity = 0.6) {
    if (crayon()) return new T.Object3D();   // soft glows would look blurry; crayon is all hard edges
    if (!glowTex) {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
      glowTex = new T.CanvasTexture(c);
    }
    const s = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false }));
    s.scale.set(size, size, 1);
    return s;
  }
  function outline(hex) {
    const c = new T.Color(hex); return 0.299 * c.r + 0.587 * c.g + 0.114 * c.b < 0.3 ? 0xd5ddee : 0x0b0f1a;
  }

  // ---------- celestial bodies ----------
  const RADIUS = { 1: 0.56, 2: 0.6, 3: 0.7, 4: 0.64 };

  function asteroid(r) {
    const base = new T.Color(pick([0x8a7f72, 0x7d756d, 0x94897a, 0x6f6a66]));
    const geo = displace(new T.IcosahedronGeometry(r, 1), jitter(r * 0.45));
    geo.scale(1.25, 0.85, 1);
    paint(geo, () => base.clone().offsetHSL(0, 0, (rnd() - 0.5) * 0.12));
    const m = mesh(geo, vmat());
    m.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    const g = new T.Group(); g.add(m);
    // a pebble or two flying alongside
    for (let k = 0; k < 2; k++) {
      const p = mesh(displace(new T.IcosahedronGeometry(r * 0.18, 0), jitter(r * 0.1)), mat(base.getHex()));
      p.position.set((rnd() - 0.5) * r * 3, (rnd() - 0.5) * r * 2, (rnd() - 0.5) * r); g.add(p);
    }
    return g;
  }

  function moon(r) {
    const craters = Array.from({ length: 7 }, () => ({ dir: new T.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), size: 0.25 + rnd() * 0.3 }));
    const geo = crayon() ? smoothSphere(new T.IcosahedronGeometry(r, 3)) : displace(new T.IcosahedronGeometry(r, 2), (v) => {
      const n = v.clone().normalize(); let d = 0;
      craters.forEach((c) => { const ang = n.angleTo(c.dir); if (ang < c.size) d -= 0.12 * r * (1 - ang / c.size); });
      return n.multiplyScalar(r + d + (rnd() - 0.5) * r * 0.04);
    });
    const tint = pick([0xc9ccd3, 0xd8d2c4, 0xb8c2d6]);
    paint(geo, (p) => {
      const n = p.clone().normalize();
      const inCrater = craters.some((c) => n.angleTo(c.dir) < c.size * 0.8);
      return new T.Color(tint).offsetHSL(0, 0, (inCrater ? -0.22 : 0) + (rnd() - 0.5) * 0.06);
    });
    const g = new T.Group(); g.add(mesh(geo, vmat()));
    return g;
  }

  const PLANET_PALETTES = [
    [0xe0b07a, 0xb9773f, 0xf2dcb0, 0x8f5a33],
    [0x5fc2b0, 0x2e8a7a, 0xb2ecdf, 0x1f6157],
    [0xd9735f, 0x9e4334, 0xf0b08e, 0x6e2b22],
    [0x7f9ef0, 0x4a62c2, 0xc6d4fa, 0x32408a],
    [0xb79be6, 0x7e5bc7, 0xe6dbfa, 0x553b91],
    [0x9bd06a, 0x5c9a3a, 0xd8f0b0, 0x3e6b26],
  ];
  function planet(r) {
    const pal = pick(PLANET_PALETTES);
    const bands = 5 + Math.floor(rnd() * 4), wob = rnd() * 10;
    // Few, large flat facets so it reads as a polygon planet (no smooth shading, no glow).
    const geo = crayon() ? smoothSphere(new T.IcosahedronGeometry(r, 3)) : displace(new T.IcosahedronGeometry(r, 1), (v) => v.normalize().multiplyScalar(r * (1 + (rnd() - 0.5) * 0.08)));
    paint(geo, (p) => {
      const lat = p.y / r + Math.sin(p.x * 3 + p.z * 2 + wob) * 0.1;
      return pal[Math.abs(Math.floor((lat + 1) * bands * 0.7)) % pal.length];
    });
    const g = new T.Group();
    g.add(mesh(geo, vmat({ roughness: 0.8 })));
    if (rnd() < 0.5) {
      const ringGeo = new T.RingGeometry(r * 1.3, r * 1.65, 12, 1);
      paint(ringGeo, (p) => new T.Color(pal[(Math.floor(p.length() * 9)) % 2 ? 2 : 0]).offsetHSL(0, -0.1, 0.05));
      const rm = mesh(ringGeo, mat(0xffffff, { vertexColors: true, side: T.DoubleSide }));
      rm.rotation.x = 1.15; rm.rotation.y = (rnd() - 0.5) * 0.7;
      g.add(rm);
    }
    g.rotation.z = (rnd() - 0.5) * 0.6;
    return g;
  }

  function rare(r) {
    const g = new T.Group();
    const rock = displace(new T.IcosahedronGeometry(r * 0.55, 1), jitter(r * 0.2));
    paint(rock, () => new T.Color(crayon() ? 0x8b6fc8 : 0x3b3350).offsetHSL(0, 0, (rnd() - 0.5) * 0.08));
    g.add(mesh(rock, vmat()));
    const hue = pick([0xd36cff, 0xb05cff, 0xff6ad5]);
    const crystalMat = mat(hue, { emissive: hue, emissiveIntensity: 0.55, roughness: 0.3, metalness: 0.1 });
    const n = 6;
    for (let k = 0; k < n; k++) {
      const len = r * (1.0 + rnd() * 0.7), w = r * (0.22 + rnd() * 0.1);
      const geo = new T.CylinderGeometry(w * 0.15, w, len, 6, 1);
      geo.translate(0, len / 2 + r * 0.25, 0);
      const c = mesh(geo, crystalMat);
      const dir = new T.Vector3(rnd() - 0.5, 0.7 + rnd() * 0.6, rnd() - 0.2).normalize();
      if (k > 2) dir.y *= -1;
      c.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir);
      g.add(c);
    }
    g.add(glow(hue, r * 5, 0.55));
    return g;
  }
  const BODY = { 1: asteroid, 2: moon, 3: planet, 4: rare };

  function tileObject(tile) {
    const g = new T.Group();
    const spin = new T.Group(); spin.name = 'spin'; g.add(spin);
    if (tile.type === 'blank') {
      // an empty spot: a faint marker where a mineral used to be
      const m = mesh(new T.TorusGeometry(0.32, 0.03, 4, 6), new T.MeshBasicMaterial({ color: 0x8fb4ff, transparent: true, opacity: 0.35 }));
      g.add(m);
      g.add(mesh(new T.OctahedronGeometry(0.07, 0), new T.MeshBasicMaterial({ color: 0x8fb4ff, transparent: true, opacity: 0.5 })));
      g.userData.radius = 0.35;
    } else if (tile.minerals.length === 1) {
      const lv = tile.minerals[0].level;
      spin.add(BODY[lv](RADIUS[lv]));
      g.userData.radius = RADIUS[lv];
    } else {
      // a stack: up to three small bodies orbiting together, tied by a red orbit
      tile.minerals.forEach((m, k) => {
        const body = BODY[m.level](RADIUS[m.level] * 0.55);
        const a = (k / tile.minerals.length) * Math.PI * 2;
        body.position.set(Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0);
        spin.add(body);
      });
      const orbit = mesh(new T.TorusGeometry(0.62, 0.025, 4, 24), new T.MeshBasicMaterial({ color: 0xff6b6b, transparent: true, opacity: 0.8 }));
      g.add(orbit);
      g.userData.radius = 0.72;
      g.userData.stack = true;
    }
    g.userData.phase = rnd() * Math.PI * 2;
    return g;
  }

  // ---------- spaceship ----------
  function buildShip() {
    const g = new T.Group();
    const hull = mat(0xdfe5ee, { roughness: 0.6 }), dark = mat(0x4a5675), red = mat(0xe04848);
    const body = mesh(new T.CylinderGeometry(0.55, 0.8, 2.3, 8), hull); g.add(body);
    const nose = mesh(new T.ConeGeometry(0.55, 1.2, 8), red); nose.position.y = 1.75; g.add(nose);
    const cockpit = mesh(new T.IcosahedronGeometry(0.33, 0), mat(0x5ad1ff, { emissive: 0x1d7fb0, emissiveIntensity: 0.9, roughness: 0.2 }));
    cockpit.position.set(0, 0.75, 0.5); cockpit.scale.set(1, 1.3, 0.7); g.add(cockpit);
    const band = mesh(new T.CylinderGeometry(0.72, 0.74, 0.18, 8), dark); band.position.y = -0.55; g.add(band);
    // wings
    const wingShape = new T.Shape(); wingShape.moveTo(0, 0.6); wingShape.lineTo(1.6, -0.9); wingShape.lineTo(1.5, -1.25); wingShape.lineTo(0, -0.7); wingShape.closePath();
    const wingGeo = new T.ExtrudeGeometry(wingShape, { depth: 0.14, bevelEnabled: false }); wingGeo.translate(0.5, -0.2, -0.07);
    const wl = mesh(wingGeo, red); g.add(wl);
    const wr = mesh(wingGeo, red); wr.scale.x = -1; g.add(wr);
    // engines with flames
    [-0.55, 0.55].forEach((x) => {
      const e = mesh(new T.CylinderGeometry(0.26, 0.32, 0.9, 8), dark); e.position.set(x, -1.15, -0.1); g.add(e);
      const f = mesh(new T.ConeGeometry(0.22, 0.8, 8), mat(0xffb020, { emissive: 0xff7a00, emissiveIntensity: 1.2 }));
      f.rotation.x = Math.PI; f.position.set(x, -1.95, -0.1); f.name = 'flame'; g.add(f);
      const gl = glow(0xff9a30, 2.2, 0.7); gl.position.set(x, -2.0, 0); g.add(gl);
    });
    g.rotation.x = -0.25; // lean back so the cockpit faces the viewer
    return g;
  }

  // ---------- explorer piece: a little astronaut in a team-coloured suit, with a heading arrow ----------
  function pieceMesh(hex) {
    const g = new T.Group();
    const suit = mat(hex, { roughness: 0.6, emissive: hex, emissiveIntensity: 0.12 });
    const white = mat(0xf2f4fa, { roughness: 0.5 });
    const visor = mat(0x10203f, { roughness: 0.15, metalness: 0.4, emissive: 0x2a5aa0, emissiveIntensity: 0.35 });
    const part = (geo, m, x, y, z) => { const o = mesh(geo, m); o.position.set(x, y, z); return o; };

    // The astronaut stands upright facing the camera; 'inner' only bobs.
    const body = new T.Group(); body.name = 'inner';
    body.add(part(new T.CapsuleGeometry(0.2, 0.22, 3, 8), suit, 0, -0.02, 0));                         // torso
    body.add(part(new T.BoxGeometry(0.3, 0.32, 0.14), white, 0, 0.02, -0.2));                          // backpack
    body.add(part(new T.SphereGeometry(0.24, 12, 8), white, 0, 0.4, 0));                                // helmet
    const glass = part(new T.SphereGeometry(0.17, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), visor, 0, 0.41, 0.1);
    glass.rotation.x = Math.PI / 2; glass.scale.set(1, 0.65, 0.8); body.add(glass);                    // visor
    [-1, 1].forEach((side) => {
      const arm = part(new T.CapsuleGeometry(0.07, 0.18, 2, 6), suit, side * 0.25, 0.0, 0.02);
      arm.rotation.z = side * 0.45; body.add(arm);
      body.add(part(new T.SphereGeometry(0.075, 8, 6), white, side * 0.31, -0.13, 0.03));                // glove
      body.add(part(new T.CapsuleGeometry(0.08, 0.14, 2, 6), suit, side * 0.1, -0.34, 0));                // leg
      body.add(part(new T.BoxGeometry(0.14, 0.08, 0.2), white, side * 0.1, -0.47, 0.03));                // boot
    });
    body.rotation.x = -0.25;   // lean back a touch, like the ship, so the visor faces the viewer
    g.add(body);

    // Heading arrow: circles the astronaut, clear of the helmet and boots, and points along the way they are travelling.
    const s = new T.Shape();
    s.moveTo(0.26, 0); s.lineTo(-0.12, 0.17); s.lineTo(-0.04, 0); s.lineTo(-0.12, -0.17); s.closePath();
    const geo = new T.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false });
    const arrow = new T.Group(); arrow.name = 'arrow';
    const head = mesh(geo, mat(hex, { emissive: hex, emissiveIntensity: 0.3 }));
    const edges = new T.LineSegments(new T.EdgesGeometry(geo), new T.LineBasicMaterial({ color: outline(hex) }));
    [head, edges].forEach((o) => { o.position.set(0.8, 0, 0); arrow.add(o); });
    arrow.position.set(0, 0, 0.05);
    g.add(arrow);

    g.scale.setScalar(1.35);
    return g;
  }

  // ---------- route ----------
  let dense = [];   // [{p: Vector3, d: cumulative length}]
  // A meander climbing up the screen: rows that rise gently, joined by wide U-turns.
  function buildRoute() {
    const pts = [];
    const push = (x, y) => pts.push(new T.Vector3(x, y, 0));
    const line = (x0, y0, x1, y1) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.02); for (let k = 1; k <= n; k++) push(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n); };
    const arc = (cx, cy, a0, a1) => { const n = Math.ceil(Math.abs(a1 - a0) * TURN / 0.02); for (let k = 1; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; push(cx + TURN * Math.cos(a), cy + TURN * Math.sin(a)); } };
    const startY = SHIP.y + 1.9;
    push(0, startY);
    line(0, startY, 0, startY + 0.8);                               // lift off
    let y = startY + 0.8;
    arc(TURN, y, Math.PI, Math.PI / 2); y += TURN;                  // bend to the right
    let x = TURN, dir = 1;
    for (let row = 0; row < 8; row++) {
      const xEnd = dir * HALF, yEnd = y + RISE * Math.abs(xEnd - x) / (2 * HALF);
      line(x, y, xEnd, yEnd); x = xEnd; y = yEnd;
      if (dir > 0) arc(x, y + TURN, -Math.PI / 2, Math.PI / 2);    // U-turn on the right
      else arc(x, y + TURN, -Math.PI / 2, -Math.PI * 1.5);         // U-turn on the left
      y += 2 * TURN; dir = -dir;
    }
    dense = [];
    let d = 0;
    pts.forEach((p) => { p.z = -(p.y - startY) * RECEDE; });
    pts.forEach((p, i) => {
      if (i) d += p.distanceTo(pts[i - 1]);
      dense.push({ p, d });
    });
  }
  function routeAt(d) {
    let lo = 0, hi = dense.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (dense[m].d < d) lo = m; else hi = m; }
    const a = dense[lo], b = dense[hi];
    const t = (d - a.d) / Math.max(1e-6, b.d - a.d);
    return { p: a.p.clone().lerp(b.p, t), tan: b.p.clone().sub(a.p).normalize() };
  }
  const slotDist = (i) => FIRST + i * SPACING;

  // ---------- scene ----------
  let skyPoly, skyCrayon;
  // hand-drawn five-point star, slightly lopsided like a child's drawing
  function starTexture(color) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    x.strokeStyle = color; x.fillStyle = color; x.lineWidth = 9; x.lineJoin = 'round'; x.lineCap = 'round';
    x.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + k * Math.PI / 5, r = (k % 2 ? 26 : 56) * (0.92 + rnd() * 0.16);
      x[k ? 'lineTo' : 'moveTo'](64 + r * Math.cos(a), 66 + r * Math.sin(a));
    }
    x.closePath(); x.fill(); x.stroke();
    return new T.CanvasTexture(c);
  }
  function sunTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d');
    x.lineCap = 'round'; x.lineJoin = 'round';
    x.strokeStyle = '#ffb02e'; x.lineWidth = 12;
    for (let k = 0; k < 12; k++) {          // wobbly rays
      const a = k / 12 * Math.PI * 2 + 0.1, r1 = 74 + rnd() * 6, r2 = 108 + rnd() * 18;
      x.beginPath(); x.moveTo(128 + r1 * Math.cos(a), 128 + r1 * Math.sin(a)); x.lineTo(128 + r2 * Math.cos(a + 0.06), 128 + r2 * Math.sin(a + 0.06)); x.stroke();
    }
    x.fillStyle = '#ffd93b'; x.strokeStyle = '#ff9d1f'; x.lineWidth = 10;
    x.beginPath(); for (let k = 0; k <= 40; k++) { const a = k / 40 * Math.PI * 2, r = 58 + Math.sin(k * 1.7) * 3; x[k ? 'lineTo' : 'moveTo'](128 + r * Math.cos(a), 128 + r * Math.sin(a)); }
    x.closePath(); x.fill(); x.stroke();
    return new T.CanvasTexture(c);
  }
  function buildSky() {
    skyPoly = new T.Group(); scene.add(skyPoly);
    skyCrayon = new T.Group(); scene.add(skyCrayon); skyCrayon.visible = false;
    const layer = (n, size, rMin, rMax, color) => {
      const geo = new T.BufferGeometry(), pts = [];
      for (let i = 0; i < n; i++) pts.push((rnd() - 0.5) * 220, (rnd() - 0.5) * 160, -rMin - rnd() * (rMax - rMin));
      geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
      skyPoly.add(new T.Points(geo, new T.PointsMaterial({ color, size, sizeAttenuation: true, transparent: true, opacity: 0.9, depthWrite: false })));
    };
    layer(1400, 0.25, 30, 90, 0xffffff);
    layer(250, 0.5, 30, 70, 0xcfe0ff);
    // nebula clouds
    [[-40, 25, 0x6a3cff, 70], [45, -10, 0x1fa3c9, 80], [10, 45, 0xc4398f, 60], [-30, -35, 0x2f4bbf, 70]].forEach(([x, y, c, s]) => {
      const n = glow(c, s, 0.16); n.position.set(x, y, -80); skyPoly.add(n);
    });
    // Deliberately nothing that looks like a tile (no rocks, moons or planets) in the background.
    // Bright distant stars with soft flares for depth:
    for (let i = 0; i < 26; i++) {
      const f = glow(pick([0xffffff, 0xcfe0ff, 0xffe6c0]), 1.2 + rnd() * 2.4, 0.5 + rnd() * 0.4);
      f.position.set((rnd() - 0.5) * 170, (rnd() - 0.5) * 110, -45 - rnd() * 40);
      skyPoly.add(f);
    }
    // crayon sky: yellow, white and pink stars, a few big, and a sun in the corner
    [['#ff9f1c', 0], ['#3a86ff', 0], ['#ff5fa8', 0], ['#4cb944', 0]].forEach(([colr], k) => {
      const geo = new T.BufferGeometry(), pts = [];
      for (let i = 0; i < 38; i++) pts.push((rnd() - 0.5) * 150, (rnd() - 0.5) * 100, -35 - rnd() * 40);
      geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
      skyCrayon.add(new T.Points(geo, new T.PointsMaterial({ map: starTexture(colr), size: 1.7 + k * 0.5, sizeAttenuation: true, transparent: true, alphaTest: 0.4, depthWrite: false })));
    });
    const sunSprite = new T.Sprite(new T.SpriteMaterial({ map: sunTexture(), transparent: true, depthWrite: false }));
    sunSprite.scale.set(17, 17, 1); sunSprite.position.set(38, -17, -70); skyCrayon.add(sunSprite);
  }

  // ---------- comets ----------
  let tailTex = null;
  function tailTexture() {
    if (tailTex) return tailTex;
    const c = document.createElement('canvas'); c.width = 256; c.height = 32;
    const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 256, 0);
    gr.addColorStop(0, 'rgba(160,210,255,0)'); gr.addColorStop(0.7, 'rgba(160,210,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,.95)');
    x.fillStyle = gr;
    x.beginPath(); x.moveTo(0, 16); x.lineTo(256, 2); x.lineTo(256, 30); x.closePath(); x.fill();
    tailTex = new T.CanvasTexture(c);
    return tailTex;
  }
  const comets = [];
  let nextComet = 2;
  function spawnComet() {
    const g = new T.Group();
    const len = 9 + rnd() * 9, tint = crayon() ? pick([0xff8a3d, 0x3a86ff, 0xff4fa3]) : pick([0xbfe3ff, 0xffe2b8, 0xd9c4ff]);
    const tail = new T.Mesh(new T.PlaneGeometry(len, len * 0.09), new T.MeshBasicMaterial({ map: tailTexture(), color: tint, transparent: true, blending: crayon() ? T.NormalBlending : T.AdditiveBlending, depthWrite: false }));
    tail.position.x = -len / 2;
    let head = glow(tint, 1.4, 0.95), core = glow(0xffffff, 0.6, 1);
    if (crayon()) {
      head = new T.Sprite(new T.SpriteMaterial({ map: starTexture('#ffb703'), transparent: true, depthWrite: false }));
      head.scale.set(2.2, 2.2, 1); core = new T.Object3D();
    }
    g.add(tail, head, core);
    // enter from a random edge region and cross the screen on a gentle diagonal
    const dirRight = rnd() < 0.5 ? 1 : -1;
    const speed = 7 + rnd() * 7;
    const angle = (-0.15 - rnd() * 0.5) * dirRight;           // slightly downward
    const vel = new T.Vector3(Math.cos(angle) * dirRight, Math.sin(angle) * dirRight, 0).normalize().multiplyScalar(speed);
    // visible area at the comet's depth (the camera is far away, so be generous)
    const z = -18 - rnd() * 20;
    g.position.set(-dirRight * 52, 8 + rnd() * 22 - vel.y * 0, z);
    g.position.y = (rnd() - 0.3) * 34 + 8;
    g.rotation.z = Math.atan2(vel.y, vel.x);
    g.position.z = z;
    scene.add(g);
    comets.push({ g, vel, life: 0 });
  }
  function updateComets(dt, t) {
    nextComet -= dt;
    if (nextComet <= 0 && comets.length < 3) { spawnComet(); nextComet = 4 + rnd() * 7; }
    for (let i = comets.length - 1; i >= 0; i--) {
      const c = comets[i];
      c.g.position.addScaledVector(c.vel, dt); c.life += dt;
      if (Math.abs(c.g.position.x) > 64 || c.life > 30) {
        scene.remove(c.g);
        c.g.traverse((o) => { if (o.material) o.material.dispose(); if (o.geometry) o.geometry.dispose(); });
        comets.splice(i, 1);
      }
    }
  }

  // Small label under each tile with just its space number (points are shown on hover only).
  function labelTexture(n) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64;
    const x = c.getContext('2d');
    x.fillStyle = crayon() ? 'rgba(255,255,255,0.92)' : 'rgba(8,13,30,0.7)';
    x.beginPath(); x.arc(64, 32, 30, 0, Math.PI * 2); x.fill();
    if (crayon()) { x.strokeStyle = '#2c1d55'; x.lineWidth = 4; x.stroke(); }
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = crayon() ? '#2c1d55' : '#c3cee8'; x.font = crayon() ? '400 46px Chewy, sans-serif' : '700 38px Orbitron, sans-serif'; x.fillText(String(n), 64, 34);
    return new T.CanvasTexture(c);
  }
  function numberSprite() {
    const s = new T.Sprite(new T.SpriteMaterial({ depthWrite: false, transparent: true }));
    s.scale.set(1.0, 0.5, 1);
    return s;
  }

  // ---------- crayon post-processing: wobbly dark outlines, waxy strokes, paper specks ----------
  const POST_FRAG = `
    uniform sampler2D tColor; uniform sampler2D tDepth;
    uniform vec2 res; uniform float seed; uniform float near; uniform float far;
    uniform vec3 paper; uniform float dpr; uniform float marginX;
    varying vec2 vUv;
    float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
    float lin(float d) { float z = d * 2. - 1.; return 2. * near * far / (far + near - z * (far - near)); }
    float rawDepth(vec2 uv) { return texture2D(tDepth, uv).x; }
    float depthAt(vec2 uv) { return lin(rawDepth(uv)); }
    void main() {
      vec2 px = 1. / res;
      // only drawn objects wobble; the paper stays perfectly still
      float m = step(rawDepth(vUv), .9999);
      for (int k = 0; k < 4; k++) {
        vec2 o = vec2(k == 0 ? 12. : k == 1 ? -12. : 0., k == 2 ? 12. : k == 3 ? -12. : 0.) * px;
        m = max(m, step(rawDepth(vUv + o), .9999));
      }
      vec2 wob = (vec2(vnoise(vUv * 55. + seed), vnoise(vUv * 55. + 31.7 + seed)) - .5) * px * 7. * m;
      vec2 uv = vUv + wob;
      vec3 col = texture2D(tColor, uv).rgb;
      float th = 2.2;
      float dC = depthAt(uv);
      float e = abs(depthAt(uv + vec2(px.x * th, 0.)) - dC) + abs(depthAt(uv - vec2(px.x * th, 0.)) - dC)
              + abs(depthAt(uv + vec2(0., px.y * th)) - dC) + abs(depthAt(uv - vec2(0., px.y * th)) - dC);
      float edge = smoothstep(0.03, 0.09, e / dC);
      float l0 = dot(col, vec3(.299, .587, .114));
      float lr = dot(texture2D(tColor, uv + vec2(px.x * th, 0.)).rgb, vec3(.299, .587, .114));
      float lu = dot(texture2D(tColor, uv + vec2(0., px.y * th)).rgb, vec3(.299, .587, .114));
      edge = max(edge, smoothstep(0.2, 0.5, abs(lr - l0) + abs(lu - l0)) * 0.75);
      vec2 q = vUv * res;
      edge *= smoothstep(0.12, 0.5, vnoise(q / 2.4 + seed * 3.) + 0.3);          // broken, scribbly line

      // crayon colouring (not on bare paper)
      float stroke = vnoise(vec2(q.x * .30 + q.y * .16, q.y * .85) + seed) * .6 + vnoise(vec2(q.x * .8 - q.y * .35, q.y * .22) + seed * .5) * .4;
      vec3 fill = col * (.78 + .45 * stroke);
      float l = dot(fill, vec3(.299, .587, .114));
      fill = mix(vec3(l), fill, 1.4);
      fill = mix(fill, vec3(.96, .92, .82), step(.975, hash(floor(q / 1.6) + seed)) * .3);

      // notebook paper: ruled blue lines, red margin, faint grain
      vec2 s = vec2(vUv.x, 1. - vUv.y) * res / dpr;
      float sp = 34.;
      float dy = abs(fract(s.y / sp) - .5) * sp;
      float rule = 1. - smoothstep(.5, 1.5, sp * .5 - dy);
      float mg = 1. - smoothstep(.5, 1.5, abs(s.x - marginX));
      vec3 sheet = paper * (.985 + .03 * hash(floor(s)));
      sheet = mix(sheet, vec3(.26, .52, .89), rule * .55 * step(70., s.y));
      sheet = mix(sheet, vec3(.89, .21, .21), mg * .6);

      float bg = 1. - smoothstep(.015, .06, distance(texture2D(tColor, vUv).rgb, paper));
      col = mix(fill, sheet, bg * (1. - m * .0));
      col = mix(col, vec3(.12, .07, .2), edge * .95);
      gl_FragColor = vec4(col, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  function buildPost() {
    if (post) { post.rt.dispose(); if (post.rt.depthTexture) post.rt.depthTexture.dispose(); }
    const size = renderer.getDrawingBufferSize(new T.Vector2());
    const rt = new T.WebGLRenderTarget(size.x, size.y);
    rt.depthTexture = new T.DepthTexture(size.x, size.y);
    if (!post) {
      const material = new T.ShaderMaterial({
        uniforms: { tColor: { value: null }, tDepth: { value: null }, res: { value: new T.Vector2() }, seed: { value: 0 }, near: { value: camera.near }, far: { value: camera.far }, paper: { value: new T.Vector3() }, dpr: { value: 1 }, marginX: { value: 430 } },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
        fragmentShader: POST_FRAG, depthTest: false, depthWrite: false,
      });
      post = { material, quad: new T.Mesh(new T.PlaneGeometry(2, 2), material), scene: new T.Scene(), cam: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
      post.scene.add(post.quad);
    }
    post.rt = rt;
    post.material.uniforms.tColor.value = rt.texture;
    post.material.uniforms.tDepth.value = rt.depthTexture;
    post.material.uniforms.res.value.set(size.x, size.y);
    post.material.uniforms.dpr.value = renderer.getPixelRatio();
    post.material.uniforms.paper.value.set(scene.background.r, scene.background.g, scene.background.b);
    post.material.uniforms.marginX.value = Math.max(0, insets.left + 36);
  }
  let boil = true;
  function setBoil(on) { boil = on; }
  function renderFrame(t) {
    if (!crayon()) { renderer.render(scene, camera); return; }
    renderer.setRenderTarget(post.rt);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    post.material.uniforms.seed.value = boil ? Math.floor(t * 6) * 7.31 : 0;   // the drawing "boils" a few times a second
    renderer.render(post.scene, post.cam);
  }

  function setTheme(name) {
    if (name === theme.name) return;
    theme.name = name;
    const c = crayon();
    skyPoly.visible = !c; skyCrayon.visible = c;
    scene.background.set(c ? 0xfcfcf6 : 0x070b1c);
    if (post) buildPost();
    renderer.toneMapping = c ? T.NoToneMapping : T.ACESFilmicToneMapping;
    lights.ambient.color.set(c ? 0xffffff : 0x6070a0); lights.ambient.intensity = c ? 1.15 : 0.9;
    lights.sun.intensity = c ? 2.1 : 2.6; lights.rim.intensity = c ? 0.4 : 1.1;
    // rebuild everything that has a theme-specific material or shape
    for (const [, t] of tiles) scene.remove(t.group);
    tiles.clear();
    scene.remove(ship); ship = buildShip(); ship.position.copy(SHIP); scene.add(ship);
    pieces.forEach((pc) => { if (pc) scene.remove(pc.group); });
    pieces.length = 0;
    labels.forEach((l) => { l.userData.key = null; });
    hexes.forEach((h) => { if (h) scene.remove(h.group); });
    hexes.length = 0;
    trail.material.color.set(c ? 0x5a4a9a : 0x9cc8ff); trail.material.opacity = c ? 0.9 : 0.55;
    if (c && !post) buildPost();
    if (game) update(game, opts);
  }

  function init(canvasEl, tooltipEl) {
    canvas = canvasEl; tooltip = tooltipEl;
    renderer = new T.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    scene = new T.Scene();
    scene.background = new T.Color(0x070b1c);
    camera = new T.PerspectiveCamera(38, 1, 0.1, 400);

    lights.ambient = new T.AmbientLight(0x6070a0, 0.9); scene.add(lights.ambient);
    lights.sun = new T.DirectionalLight(0xfff0dc, 2.6); lights.sun.position.set(-8, 10, 12); scene.add(lights.sun);
    lights.rim = new T.DirectionalLight(0x5ab8ff, 1.1); lights.rim.position.set(12, -4, -6); scene.add(lights.rim);

    buildRoute();
    buildSky();
    ship = buildShip(); ship.position.copy(SHIP); scene.add(ship);

    const dotGeo = new T.OctahedronGeometry(0.06, 0);
    trail = new T.InstancedMesh(dotGeo, new T.MeshBasicMaterial({ color: 0x9cc8ff, transparent: true, opacity: 0.55 }), 600);
    trail.count = 0; scene.add(trail);

    ring = mesh(new T.TorusGeometry(1, 0.045, 4, 6), new T.MeshBasicMaterial({ color: 0xffffff }));
    ring.visible = false; scene.add(ring);
    ringLight = new T.PointLight(0xffffff, 8, 6, 1.5); ringLight.visible = false; scene.add(ringLight);

    clock = new T.Clock();
    canvas.addEventListener('pointermove', onPointer);
    canvas.addEventListener('pointerleave', () => { tooltip.hidden = true; view.mx = view.my = 0; });
    addEventListener('resize', resize);
    resize();
    renderer.setAnimationLoop(frame);
  }

  function setInsets(left, right) { insets.left = left; insets.right = right; resize(); }

  // Fit the whole route (as long as it can ever get) into the free part of the screen.
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    if (post) buildPost();
    camera.aspect = w / h;
    const wide = w > 900;
    const l = wide ? insets.left : 0, r = wide ? insets.right : 0;
    const freeW = Math.max(200, w - l - r);
    if (wide) camera.setViewOffset(w, h, -(l - r) / 2, 0, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    const top = routeAt(slotDist(MAX_TILES - 1)).p;
    const minY = SHIP.y - 2.6, maxY = top.y + 1.2, halfW = HALF + TURN + 0.9;
    const tanH = Math.tan(T.MathUtils.degToRad(camera.fov / 2));
    const dH = ((maxY - minY) / 2) / tanH;
    const dW = (halfW * 2 * h) / (freeW * 2 * tanH);
    view.dist = Math.max(dH, dW) * 1.08;
    view.center.set(0, (minY + maxY) / 2, top.z / 2);
  }

  const ray = new T.Raycaster(), mouse = new T.Vector2();
  function onPointer(e) {
    const rect = canvas.getBoundingClientRect();
    mouse.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    view.mx = mouse.x; view.my = mouse.y;
    if (!game || !opts.describe) return;
    ray.setFromCamera(mouse, camera);
    let best = null;
    for (const [tile, t] of tiles) {
      const d = ray.ray.distanceToPoint(t.group.position);
      if (d < t.group.userData.radius + 0.25 && (!best || d < best.d)) best = { tile, d };
    }
    if (!best) { tooltip.hidden = true; return; }
    const idx = game.path.indexOf(best.tile);
    const who = opts.hidePieces ? null : game.players.find((p) => !p.returned && p.pos === idx);
    const rg = opts.range ? opts.range(best.tile) : null;
    tooltip.innerHTML = `<b>Space ${idx + 1}</b><br>${opts.describe(best.tile)}${rg ? `<br>Worth ${rg.text} points${best.tile.minerals.length > 1 ? ' in total' : ''}` : ''}${who ? `<br>${who.name} is here` : ''}`;
    tooltip.style.left = e.clientX + 14 + 'px'; tooltip.style.top = e.clientY + 14 + 'px';
    tooltip.hidden = false;
  }

  // ---------- sync with the game state ----------
  function update(g, options) {
    game = g; opts = options || {};
    const alive = new Set(g.path);
    for (const [tile, t] of tiles) if (!alive.has(tile)) { scene.remove(t.group); tiles.delete(tile); }
    const hadTiles = tiles.size > 0;
    g.path.forEach((tile, i) => {
      const { p } = routeAt(slotDist(i));
      let t = tiles.get(tile);
      if (!t) {
        const group = tileObject(tile);
        // new stacks fly in from deep space, replaced tiles appear in place
        const fromAbove = hadTiles && tile.type !== 'blank' && i >= g.path.length - 4 && tile.minerals.length > 1;
        group.position.copy(p).add(new T.Vector3(0, fromAbove ? 6 : 0, fromAbove ? -6 : 0));
        scene.add(group);
        t = { group }; tiles.set(tile, t);
      }
      t.target = p;
    });

    // dotted flight path from the ship to the last tile
    const end = slotDist(Math.max(g.path.length - 1, 0));
    const m = new T.Object3D(); let n = 0;
    for (let d = 0.2; d <= end && n < 600; d += 0.28) {
      // keep dots out of the bodies
      const i = Math.round((d - FIRST) / SPACING);
      if (i >= 0 && i < g.path.length && Math.abs(d - slotDist(i)) < 0.75) continue;
      m.position.copy(routeAt(d).p); m.updateMatrix(); trail.setMatrixAt(n++, m.matrix);
    }
    trail.count = n; trail.instanceMatrix.needsUpdate = true;

    // tile numbers, placed on the outside of each bend
    while (labels.length < g.path.length) { const s = numberSprite(); labels.push(s); scene.add(s); }
    labels.forEach((s, i) => {
      s.visible = i < g.path.length;
      if (!s.visible) return;
      s.scale.set(crayon() ? 2.4 : 2.1, crayon() ? 1.2 : 1.05, 1);
      if (s.userData.key !== i) {
        if (s.material.map) s.material.map.dispose();
        s.material.map = labelTexture(i + 1);
        s.material.needsUpdate = true; s.userData.key = i;
      }
      const { p } = routeAt(slotDist(i));
      s.position.copy(p).add(new T.Vector3(0, -1.32, 0.3));
    });

    // explorers
    g.players.forEach((p, i) => {
      if (!pieces[i] || pieces[i].color !== p.color) {
        if (pieces[i]) scene.remove(pieces[i].group);
        const group = pieceMesh(p.color || '#ffffff'); scene.add(group);
        pieces[i] = { group, color: p.color, target: new T.Vector3(), angle: Math.PI / 2, fresh: true };
      }
      const pc = pieces[i];
      pc.group.visible = !opts.hidePieces;
      if (p.pos >= 0 && !p.returned) {
        const { p: at, tan } = routeAt(slotDist(p.pos));
        const normal = new T.Vector3(-tan.y, tan.x, 0).normalize();
        pc.target.copy(at).addScaledVector(normal, 1.55).add(new T.Vector3(0, 0, 0.8));
        pc.angle = Math.atan2(tan.y, tan.x) + (p.dir === 'back' ? Math.PI : 0);
        pc.group.getObjectByName('arrow').visible = true;
      } else {
        // aboard: lined up beside the ship
        const count = g.players.length, side = i % 2 ? 1 : -1, row = Math.floor(i / 2);
        pc.target.set(side * (3.0 + row * 1.3), SHIP.y - 0.6 + row * 0.15 - (count > 4 ? 0.2 : 0), SHIP.z + 0.8);
        pc.angle = Math.PI / 2;
        pc.group.getObjectByName('arrow').visible = false;   // not travelling while aboard
      }
      if (pc.fresh) { pc.group.position.copy(pc.target); pc.group.getObjectByName('arrow').rotation.z = pc.angle; pc.fresh = false; }
    });
    for (let i = g.players.length; i < pieces.length; i++) if (pieces[i]) scene.remove(pieces[i].group);
    pieces.length = g.players.length;

    // each explorer gets a hexagon in its color around its tile
    g.players.forEach((p, i) => {
      let h = hexes[i];
      if (!h || h.color !== p.color) {
        if (h) scene.remove(h.group);
        const group = new T.Group();
        const col = new T.Color(p.color || '#ffffff');
        const edge = mesh(new T.TorusGeometry(1, crayon() ? 0.15 : 0.075, 4, 6), new T.MeshBasicMaterial({ color: col }));
        const fill = mesh(new T.CircleGeometry(1, 6), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.2, depthWrite: false }));
        fill.position.z = -0.05;
        group.add(edge, fill); scene.add(group);
        h = hexes[i] = { group, color: p.color, tile: null, fill };
      }
      h.tile = !opts.hidePieces && p.pos >= 0 && !p.returned ? g.path[p.pos] : null;
      h.group.visible = !!h.tile;
    });
    for (let i = g.players.length; i < hexes.length; i++) if (hexes[i]) scene.remove(hexes[i].group);
    hexes.length = g.players.length;
  }

  // ---------- animation ----------
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    for (const [, tl] of tiles) {
      const gp = tl.group;
      gp.position.lerp(tl.target, 1 - Math.exp(-dt * 4));
      const spin = gp.getObjectByName('spin');
      if (spin) {
        spin.rotation.y = t * (gp.userData.stack ? 0.6 : 0.25) + gp.userData.phase;
        spin.position.y = Math.sin(t * 1.1 + gp.userData.phase) * 0.06;
        if (gp.userData.stack) spin.rotation.z = t * 0.4;
      }
    }
    pieces.forEach((pc) => {
      if (!pc) return;
      const d = pc.group.position.distanceTo(pc.target);
      pc.group.position.lerp(pc.target, 1 - Math.exp(-dt * 3.5));
      pc.group.position.z = pc.target.z + Math.min(d, 2) * 0.6;
      const arrow = pc.group.getObjectByName('arrow');
      let da = pc.angle - arrow.rotation.z; da = Math.atan2(Math.sin(da), Math.cos(da));
      arrow.rotation.z += da * (1 - Math.exp(-dt * 8));
      const body = pc.group.getObjectByName('inner');   // gentle zero-g float
      body.position.y = Math.sin(t * 1.6 + pc.angle) * 0.05;
      body.rotation.z = Math.sin(t * 1.1 + pc.angle) * 0.08;
    });

    hexes.forEach((h, i) => {
      if (!h || !h.tile) return;
      const tl = tiles.get(h.tile);
      if (!tl) { h.group.visible = false; return; }
      const r = tl.group.userData.radius + 0.38, isCur = i === opts.current;
      h.group.position.copy(tl.group.position).add(new T.Vector3(0, 0, 0.05));
      h.group.scale.setScalar(r * (isCur ? 1 + Math.sin(t * 4) * 0.05 : 1));
      h.fill.material.opacity = isCur ? 0.32 : 0.18;
    });

    const cur = game && opts.current != null && !opts.hidePieces ? game.players[opts.current] : null;
    const curTile = cur && cur.pos >= 0 && !cur.returned ? tiles.get(game.path[cur.pos]) : null;
    ring.visible = !!cur && !curTile; ringLight.visible = !!cur;
    if (cur) {
      const col = new T.Color(cur.color);
      ring.material.color.copy(col); ringLight.color.copy(col);
      const pc = pieces[opts.current];
      if (curTile) {
        const r = curTile.group.userData.radius + 0.3;
        ring.position.copy(curTile.group.position); ring.scale.setScalar(r * (1 + Math.sin(t * 4) * 0.05));
      } else {
        ring.position.copy(pc.group.position); ring.scale.setScalar(0.6 * (1 + Math.sin(t * 4) * 0.05));
      }
      ring.rotation.z = t * 0.5;
      ringLight.position.copy(pc.group.position).add(new T.Vector3(0, 0, 1.2));
    }

    ship.position.y = SHIP.y + Math.sin(t * 1.2) * 0.12;
    ship.rotation.z = Math.sin(t * 0.7) * 0.03;
    ship.traverse((o) => { if (o.name === 'flame') o.scale.y = 0.85 + Math.sin(t * 22 + o.position.x) * 0.18; });
    updateComets(dt, t);

    // fixed camera with a gentle parallax toward the mouse
    view.px += (view.mx - view.px) * (1 - Math.exp(-dt * 2));
    view.py += (view.my - view.py) * (1 - Math.exp(-dt * 2));
    camera.position.set(view.center.x + view.px * 1.5, view.center.y - 2.5 + view.py * 1.0, view.center.z + view.dist);
    camera.lookAt(view.center.x, view.center.y, view.center.z);
    renderFrame(t);
  }

  root.BOARD = { init, update, setInsets, setTheme, setBoil };
})(this);
