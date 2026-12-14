// Towers: the TV tower, the needle, the lattice tower, the sky spire.
// Each kind: its model function(s), then its entry (registry.js says what the fields mean).
import { defineKind } from './registry.js';

function tvtower(B) {
  B.box('plain', 0.6, 0.2, 0.6, 0, 0, 0, '#b7bcc2');
  B.cyl(0.07, 0.14, 6.5, 0, 0.2, 0, '#e8e6e1', 10);
  B.cyl(0.3, 0.24, 0.3, 0, 5.2, 0, '#d55a3a', 14);
  B.cyl(0.24, 0.3, 0.12, 0, 5.5, 0, '#9fb8cc', 14);
  B.sphere(0.16, 0, 6.0, 0, '#e8e6e1');
  B.cyl(0.02, 0.04, 1.6, 0, 6.7, 0, '#d55a3a', 6);
}


// ------------------------------------------------------------- civic & industry



defineKind('tvtower', { name: 'TV tower', lot: 'paved', model: tvtower });

// Slim tower with a saucer-shaped observation deck (2 x 2), standing on three legs.
function needle(B) {
  const top = 10.5;
  B.cyl(0.95, 0.98, 0.06, 0, 0, 0, '#cfcbc3', 24);                                  // plaza ring
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    B.beam(Math.cos(a) * 0.8, 0, Math.sin(a) * 0.8, Math.cos(a) * 0.12, 3.6, Math.sin(a) * 0.12, 0.06, '#e9e6df', 6);
  }
  B.cyl(0.09, 0.15, top, 0, 0, 0, '#e9e6df', 12);
  B.cyl(0.85, 0.32, 0.34, 0, top, 0, '#d9673f', 24);
  B.cyl(0.78, 0.85, 0.18, 0, top + 0.34, 0, '#9fc4dc', 24, 'glass');
  B.cyl(0.3, 0.78, 0.15, 0, top + 0.52, 0, '#e9e6df', 24);
  B.cyl(0.02, 0.05, 2.4, 0, top + 0.67, 0, '#c9ced4', 6);
}

defineKind('needle', { name: 'Needle tower', model: needle });

// Iron lattice tower on four curved legs (2 x 2).
function latticetower(B) {
  const H = 11.5, col = '#8b6a4a', levels = 20;
  const half = (y) => 0.83 * Math.pow(1 - y / H, 2.1) + 0.07;                    // legs (radius 0.1) stay inside the 2x2
  const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  for (let k = 0; k < levels; k++) {
    const y1 = (k / levels) * H, y2 = ((k + 1) / levels) * H;
    const w1 = half(y1), w2 = half(y2);
    const r = 0.075 * (1 - k / levels) + 0.025;                                    // sturdy legs
    for (let c = 0; c < 4; c++) {
      const [sx, sz] = corners[c], [nx, nz] = corners[(c + 1) % 4];
      B.beam(sx * w1, y1, sz * w1, sx * w2, y2, sz * w2, r, col);                 // leg
      if (k % 2 === 0 && k < levels - 2) {                                        // cross bracing
        B.beam(sx * w1, y1, sz * w1, nx * w2, y2, nz * w2, r * 0.55, col);
        B.beam(nx * w1, y1, nz * w1, sx * w2, y2, sz * w2, r * 0.55, col);
      }
      if (k % 3 === 0) B.beam(sx * w2, y2, sz * w2, nx * w2, y2, nz * w2, r * 0.7, col); // ring
    }
  }
  for (const [y, s2] of [[1.3, 1.0], [4.1, 0.62]]) {                             // platforms
    const w = half(y) * 2 + 0.16;
    B.box('plain', w, 0.08, w, 0, y, 0, '#6f543a');
    B.box('plain', w + 0.04, 0.05, w + 0.04, 0, y + 0.08, 0, '#c9a44a');
  }
  B.box('plain', 0.34, 0.34, 0.34, 0, H, 0, '#6f543a');
  B.cyl(0.02, 0.04, 1.4, 0, H + 0.34, 0, '#c9a44a', 6);
}

defineKind('latticetower', { name: 'Lattice tower', model: latticetower });

// Very tall broadcast spire on a tripod base with two glass decks (2 x 2).
function skyspire(B) {
  const top = 18;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.3;
    B.beam(Math.cos(a) * 0.85, 0, Math.sin(a) * 0.85, Math.cos(a) * 0.2, 4.4, Math.sin(a) * 0.2, 0.1, '#dfe6ec', 8);
  }
  B.cyl(0.9, 0.95, 0.12, 0, 0, 0, '#b9c1c8', 24);
  B.cyl(0.17, 0.34, top, 0, 0, 0, '#e8eef3', 14);
  for (let k = 1; k < 17; k++) B.cyl(0.35 - k * 0.011, 0.35 - k * 0.011, 0.05, 0, k * 1.05, 0, '#c3ccd4', 14);
  B.cyl(0.66, 0.48, 0.28, 0, 11.8, 0, '#c3ccd4', 20);
  B.cyl(0.64, 0.66, 0.5, 0, 12.08, 0, '#a9cde3', 20, 'glass');
  B.cyl(0.42, 0.64, 0.22, 0, 12.58, 0, '#e8eef3', 20);
  B.cyl(0.44, 0.34, 0.12, 0, 15.2, 0, '#c3ccd4', 16);
  B.cyl(0.42, 0.44, 0.32, 0, 15.32, 0, '#a9cde3', 16, 'glass');
  B.cyl(0.19, 0.42, 0.15, 0, 15.64, 0, '#e8eef3', 16);
  B.cyl(0.05, 0.13, 4.2, 0, top, 0, '#e8eef3', 10);
  B.cyl(0.015, 0.04, 1.8, 0, top + 4.2, 0, '#d9673f', 6);
}

// ------------------------------------------------------------- later landmarks

defineKind('skyspire', { name: 'Sky spire', model: skyspire });
