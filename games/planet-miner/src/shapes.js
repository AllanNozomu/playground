// Rounded building blocks for the machines and the things that stand on a planet.
import * as THREE from 'three';

// A box with rounded edges: a grid with its inner lines at the start of the
// rounding, so the faces stay flat.
export function box(w, h, d, r = 0.1) {
  const geo = new THREE.BoxGeometry(3, 3, 3, 3, 3, 3);
  const pos = geo.attributes.position, p = new THREE.Vector3(), core = new THREE.Vector3();
  const grid = (n, size) => Math.sign(n) * (size / 2 - r * (1.5 - Math.abs(n)));
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    p.set(grid(p.x, w), grid(p.y, h), grid(p.z, d));
    core.set(w / 2 - r, h / 2 - r, d / 2 - r);
    core.set(Math.min(core.x, Math.max(-core.x, p.x)), Math.min(core.y, Math.max(-core.y, p.y)), Math.min(core.z, Math.max(-core.z, p.z)));
    p.sub(core).normalize();
    geo.attributes.normal.setXYZ(i, p.x, p.y, p.z);
    pos.setXYZ(i, core.x + p.x * r, core.y + p.y * r, core.z + p.z * r);
  }
  return geo;
}
export const ball = (r) => new THREE.SphereGeometry(r, 12, 8);
export const rod = (r, length) => new THREE.CapsuleGeometry(r, length, 3, 10);

// Flat faces, so each gets its own light step.
export const flat = (geo) => { const out = geo.index ? geo.toNonIndexed() : geo; out.computeVertexNormals(); return out; };

// Round normals across the edges, for the hull of a shape with flat faces: its ink line would break there.
export function rounded(geo) {
  const out = flat(geo), pos = out.attributes.position, normal = out.attributes.normal, sums = new Map(), v = new THREE.Vector3();
  const key = (i) => [pos.getX(i), pos.getY(i), pos.getZ(i)].map((n) => Math.round(n * 1000) + 0).join();
  for (let i = 0; i < pos.count; i++) sums.set(key(i), (sums.get(key(i)) ?? new THREE.Vector3()).add(v.fromBufferAttribute(normal, i)));
  for (let i = 0; i < pos.count; i++) {
    v.copy(sums.get(key(i))).normalize();
    normal.setXYZ(i, v.x, v.y, v.z);
  }
  return out;
}

// Joins [geometry, color, x, y, z] parts into one geometry with vertex colors.
export function join(parts) {
  const position = [], normal = [], color = [], c = new THREE.Color();
  for (const [geo, tint, x = 0, y = 0, z = 0] of parts) {
    geo.translate(x, y, z);
    const flat = geo.index ? geo.toNonIndexed() : geo;
    position.push(...flat.attributes.position.array);
    normal.push(...flat.attributes.normal.array);
    c.set(tint);
    for (let i = 0; i < flat.attributes.position.count; i++) color.push(c.r, c.g, c.b);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return out;
}
