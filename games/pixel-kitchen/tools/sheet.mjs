// Render items' 16x16 art into a PNG contact sheet: node tools/sheet.mjs <out.png> id1 id2 ... (run from the game folder)
import fs from 'fs';
import zlib from 'zlib';
const [out, ...ids] = process.argv.slice(2);
const root = new URL('..', import.meta.url).pathname;
const d = JSON.parse(fs.readFileSync(root + 'items.json', 'utf8'));
const S = 8, cell = 16 * S + 8, cols = Math.min(ids.length, 7), rows = Math.ceil(ids.length / cols);
const W = cols * cell, H = rows * cell;
const px = Buffer.alloc(W * H * 3, 0x3b);
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
ids.forEach((id, n) => {
  const f = root + 'items/' + id + '.json';
  if (!fs.existsSync(f)) throw new Error('no item ' + id);
  const it = JSON.parse(fs.readFileSync(f, 'utf8'));
  const ox = (n % cols) * cell + 4, oy = Math.floor(n / cols) * cell + 4;
  it.art.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    const c = hex(d.palette[ch]);
    for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++) {
      const o = ((oy + y * S + dy) * W + ox + x * S + dx) * 3;
      px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2];
    }
  }));
});
const raw = Buffer.alloc((W * 3 + 1) * H);
for (let y = 0; y < H; y++) px.copy(raw, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3);
const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = b => { let c = ~0; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (~c) >>> 0; };
const chunk = (t, b) => { const l = Buffer.alloc(4); l.writeUInt32BE(b.length); const tb = Buffer.concat([Buffer.from(t), b]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(tb)); return Buffer.concat([l, tb, c]); };
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
fs.writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
console.log('wrote', out, W + 'x' + H);
