// Low-poly SVG art for Space Explorers. Everything is drawn from flat-shaded polygons.
(function (root) {
  'use strict';

  const COLORS = [
    { id: 'red', label: 'Red', hex: '#e53935' },
    { id: 'blue', label: 'Blue', hex: '#1e66f5' },
    { id: 'green', label: 'Green', hex: '#2e9e44' },
    { id: 'yellow', label: 'Yellow', hex: '#f5c518' },
    { id: 'white', label: 'White', hex: '#f2f2f2' },
    { id: 'pink', label: 'Pink / Magenta', hex: '#e0389c' },
    { id: 'cyan', label: 'Cyan', hex: '#18c0d8' },
    { id: 'orange', label: 'Orange', hex: '#f57c00' },
    { id: 'brown', label: 'Brown', hex: '#a8693b' },
    { id: 'gray', label: 'Gray', hex: '#8a8f98' },
  ];

  function rgb(hex) { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function toHex([r, g, b]) { return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''); }
  // amt > 0 lightens toward white, amt < 0 darkens toward black
  function shade(hex, amt) {
    const c = rgb(hex);
    return toHex(c.map((v) => (amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))));
  }
  function luminance(hex) { const [r, g, b] = rgb(hex); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }
  function outline(hex) { return luminance(hex) < 0.35 ? '#c9d2e3' : '#0b0f1a'; }

  const poly = (pts, fill, extra = '') => `<polygon points="${pts}" fill="${fill}" ${extra}/>`;

  // ---- Minerals (viewBox 0 0 100 100) ----
  function asteroid() {
    const b = '#8d8a84';
    return poly('30,22 58,14 80,30 86,56 70,80 40,86 18,68 14,42', shade(b, -0.25)) +
      poly('30,22 58,14 52,40', shade(b, 0.25)) + poly('58,14 80,30 52,40', shade(b, 0.05)) +
      poly('80,30 86,56 52,40', shade(b, -0.15)) + poly('86,56 70,80 52,40', shade(b, -0.35)) +
      poly('70,80 40,86 52,40', shade(b, -0.25)) + poly('40,86 18,68 52,40', shade(b, -0.1)) +
      poly('18,68 14,42 52,40', shade(b, 0.1)) + poly('14,42 30,22 52,40', shade(b, 0.3)) +
      poly('60,60 68,64 62,70', shade(b, -0.5)) + poly('30,48 36,46 34,54', shade(b, -0.45));
  }
  function moon() {
    const b = '#a9c3e8';
    const c = [50, 50], r = 36, n = 10;
    let s = '';
    for (let i = 0; i < n; i++) {
      const a1 = (i / n) * Math.PI * 2 - Math.PI / 2, a2 = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2;
      const p1 = `${c[0] + r * Math.cos(a1)},${c[1] + r * Math.sin(a1)}`, p2 = `${c[0] + r * Math.cos(a2)},${c[1] + r * Math.sin(a2)}`;
      const light = 0.35 * Math.cos(a1 + Math.PI * 0.75); // light from top-left
      s += poly(`${c[0] - 6},${c[1] - 6} ${p1} ${p2}`, shade(b, light > 0 ? light : light * 1.4));
    }
    return s + poly('40,38 48,36 46,44', shade(b, -0.35)) + poly('58,58 68,56 64,66', shade(b, -0.4)) + poly('34,60 40,62 36,66', shade(b, -0.3));
  }
  function planet() {
    const b = '#3fbf7f';
    const c = [50, 50], r = 30, n = 9;
    let s = poly('6,58 30,46 70,42 94,40 70,54 30,60', shade('#e7d27a', -0.25));
    for (let i = 0; i < n; i++) {
      const a1 = (i / n) * Math.PI * 2, a2 = ((i + 1) / n) * Math.PI * 2;
      const light = 0.35 * Math.cos(a1 + Math.PI * 0.75);
      s += poly(`50,50 ${c[0] + r * Math.cos(a1)},${c[1] + r * Math.sin(a1)} ${c[0] + r * Math.cos(a2)},${c[1] + r * Math.sin(a2)}`, shade(b, light > 0 ? light : light * 1.3));
    }
    return s + poly('20,54 50,46 80,46 94,40 76,52 50,56', '#f1e08f') + poly('6,58 20,54 50,56 30,60', shade('#e7d27a', 0.1));
  }
  function rare() {
    const b = '#c77dff';
    return poly('50,8 74,34 50,92 26,34', shade(b, -0.2)) +
      poly('50,8 62,34 50,34', shade(b, 0.55)) + poly('50,8 38,34 50,34', shade(b, 0.3)) +
      poly('50,8 74,34 62,34', shade(b, 0.1)) + poly('50,8 26,34 38,34', shade(b, 0.4)) +
      poly('26,34 38,34 50,92', shade(b, 0.05)) + poly('38,34 62,34 50,92', shade(b, -0.15)) +
      poly('62,34 74,34 50,92', shade(b, -0.4)) +
      poly('80,14 84,22 80,30 76,22', '#fff4b0') + poly('18,58 21,63 18,68 15,63', '#fff4b0');
  }
  const MINERAL = { 1: asteroid, 2: moon, 3: planet, 4: rare };

  function mineralSvg(level, size) {
    return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" class="gem">${MINERAL[level]()}</svg>`;
  }

  function stackSvg(levels, size) {
    // up to 3 mini minerals piled up
    const parts = levels.slice(0, 3).map((lv, i) => {
      const x = [4, 34, 19][i], y = [40, 40, 6][i];
      return `<g transform="translate(${x} ${y}) scale(0.62)">${MINERAL[lv]()}</g>`;
    }).join('');
    return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" class="gem">${parts}</svg>`;
  }

  // ---- Explorer piece: faceted arrowhead, pointing right (out) or left (back) ----
  function explorerSvg(hex, dir, size, glow) {
    const flip = dir === 'back' ? 'transform="translate(40 0) scale(-1 1)"' : '';
    const ol = outline(hex);
    return `<svg viewBox="-2 -2 44 28" width="${size}" height="${size * 0.64}" class="piece${glow ? ' glow' : ''}"><g ${flip}>` +
      poly('2,2 38,12 10,12', shade(hex, 0.35)) +
      poly('10,12 38,12 2,22', shade(hex, -0.25)) +
      poly('2,2 10,12 2,22', shade(hex, 0.05)) +
      poly('2,2 38,12 2,22 10,12', 'none', `stroke="${ol}" stroke-width="1.6" stroke-linejoin="round"`) +
      '</g></svg>';
  }

  // ---- Spaceship (viewBox 0 0 120 80) ----
  function shipSvg(size) {
    const b = '#c8d0dc';
    return `<svg viewBox="0 0 120 80" width="${size}" height="${size * 0.67}" class="shipart">` +
      poly('4,40 18,30 18,50', '#ff7a2f') + poly('0,40 18,34 18,46', '#ffd24a') +
      poly('18,24 30,10 44,24', shade('#e04848', 0.1)) + poly('18,56 30,70 44,56', shade('#e04848', -0.25)) +
      poly('18,24 90,24 116,40 18,40', shade(b, 0.2)) +
      poly('18,40 116,40 90,56 18,56', shade(b, -0.25)) +
      poly('90,24 116,40 96,40', shade(b, 0.45)) + poly('96,40 116,40 90,56', shade(b, -0.45)) +
      poly('62,28 82,28 90,40 62,40', '#5ad1ff') + poly('62,40 90,40 82,50 62,50', '#2a8fc2') +
      poly('30,32 42,32 42,48 30,48', shade('#e04848', -0.1)) +
      '</svg>';
  }

  // ---- Dice: faceted hex with 1-3 pips ----
  function dieSvg(n, size) {
    const b = '#e9edf5';
    const pips = { 1: [[50, 50]], 2: [[36, 36], [64, 64]], 3: [[32, 32], [50, 50], [68, 68]] }[n];
    return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" class="die">` +
      poly('50,4 90,27 90,73 50,96 10,73 10,27', shade(b, -0.35)) +
      poly('50,4 90,27 50,50', shade(b, 0.2)) + poly('90,27 90,73 50,50', shade(b, -0.1)) +
      poly('90,73 50,96 50,50', shade(b, -0.25)) + poly('50,96 10,73 50,50', shade(b, -0.15)) +
      poly('10,73 10,27 50,50', shade(b, 0.05)) + poly('10,27 50,4 50,50', shade(b, 0.3)) +
      pips.map(([x, y]) => poly(`${x},${y - 8} ${x + 7},${y - 4} ${x + 7},${y + 4} ${x},${y + 8} ${x - 7},${y + 4} ${x - 7},${y - 4}`, '#1b2238')).join('') +
      '</svg>';
  }

  // ---- Oxygen gauge: 25 slanted segments ----
  function oxygenSvg(value, full) {
    let s = '';
    for (let i = 0; i < full; i++) {
      const x = i * 12;
      const on = i < value;
      const col = !on ? '#1d2438' : value <= 5 ? '#ff4d4d' : value <= 12 ? '#ffb020' : '#35d0ff';
      s += poly(`${x + 4},0 ${x + 14},0 ${x + 10},20 ${x},20`, col) + (on ? poly(`${x + 4},0 ${x + 14},0 ${x + 12},8 ${x + 2},8`, shade(col, 0.3)) : '');
    }
    return `<svg viewBox="0 0 ${full * 12 + 4} 20" class="oxygen" preserveAspectRatio="none">${s}</svg>`;
  }

  // ---- Background: triangulated jittered grid of dark facets + polygon stars ----
  function drawBackground(svg) {
    const w = 1600, h = 1000, cols = 16, rows = 10;
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const pts = [];
    for (let r = 0; r <= rows; r++) {
      pts.push([]);
      for (let c = 0; c <= cols; c++) {
        const edgeX = c === 0 || c === cols, edgeY = r === 0 || r === rows;
        pts[r].push([c * (w / cols) + (edgeX ? 0 : (rnd() - 0.5) * 70), r * (h / rows) + (edgeY ? 0 : (rnd() - 0.5) * 70)]);
      }
    }
    let s = '';
    const fill = (x, y) => {
      const t = (x / w) * 0.6 + (y / h) * 0.4;
      const base = [14 + 20 * t, 18 + 10 * t, 40 + 30 * (1 - t)];
      const k = 0.75 + rnd() * 0.5;
      return toHex(base.map((v) => v * k));
    };
    const P = (p) => p.join(',');
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const a = pts[r][c], b = pts[r][c + 1], d = pts[r + 1][c], e = pts[r + 1][c + 1];
      s += poly(`${P(a)} ${P(b)} ${P(e)}`, fill((a[0] + b[0] + e[0]) / 3, (a[1] + b[1] + e[1]) / 3));
      s += poly(`${P(a)} ${P(e)} ${P(d)}`, fill((a[0] + e[0] + d[0]) / 3, (a[1] + e[1] + d[1]) / 3));
    }
    for (let i = 0; i < 90; i++) {
      const x = rnd() * w, y = rnd() * h, z = 1 + rnd() * 2.5;
      s += poly(`${x},${y - z} ${x + z * 0.6},${y} ${x},${y + z} ${x - z * 0.6},${y}`, '#ffffff', `opacity="${0.3 + rnd() * 0.6}"`);
    }
    s += `<g opacity="0.55" transform="translate(1380 170)">${planet()}</g><g opacity="0.45" transform="translate(120 760) scale(0.7)">${moon()}</g>`;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    svg.innerHTML = s;
  }

  root.ART = { COLORS, shade, outline, mineralSvg, stackSvg, explorerSvg, shipSvg, dieSvg, oxygenSvg, drawBackground };
})(this);
