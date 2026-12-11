import * as THREE from 'three';
import { box, at, FURNITURE } from './models.js';
import { damp } from './utils.js';

const TIMBER = 0x5a3d26;

/**
 * A rectangular building on the tile grid.
 * Footprint tiles x0..x1, z0..z1 (inclusive). The outer ring is wall,
 * except the door tile. The roof fades out while the player is inside.
 */
export class Building {
  constructor(opts) {
    Object.assign(this, {
      wallH: 1.8,
      wallColor: 0xe8dcc0,
      roofColor: 0xb5473a,
      floorColors: [0xa87b4f, 0x9a6f45],
      furniture: [],
      chimney: false,
      windowEvery: 3,
    }, opts);
    this.roofOpacity = 1;
    this.roofMaterials = [];
  }

  /** Interior tiles + the door tile count as "inside". */
  contains(t) {
    const { x0, z0, x1, z1, door } = this;
    if (t.x === door.x && t.z === door.z) return true;
    return t.x > x0 && t.x < x1 && t.z > z0 && t.z < z1;
  }

  /** Outward direction of the wall tile at (x, z). */
  _outward(x, z) {
    if (z === this.z0) return [0, -1];
    if (z === this.z1) return [0, 1];
    if (x === this.x0) return [-1, 0];
    return [1, 0];
  }

  /**
   * @param staticGroup group of static meshes that will be merged
   * @param scene       roof is added directly (it needs its own materials)
   */
  build(staticGroup, scene, grid) {
    const { x0, z0, x1, z1, door, wallH } = this;

    // ---- walls
    let i = 0;
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) {
        const edge = x === x0 || x === x1 || z === z0 || z === z1;
        if (!edge) continue;
        if (x === door.x && z === door.z) continue;
        grid.block(x, z);

        const corner = (x === x0 || x === x1) && (z === z0 || z === z1);
        staticGroup.add(at(box(1, wallH, 1, corner ? TIMBER : this.wallColor), x + 0.5, wallH / 2, z + 0.5));
        staticGroup.add(at(box(1.02, 0.12, 1.02, TIMBER), x + 0.5, wallH - 0.06, z + 0.5)); // top beam

        if (!corner && i++ % this.windowEvery === 1) this._addWindow(staticGroup, x, z);
      }
    }

    // ---- door frame
    const [nx] = this._outward(door.x, door.z);
    const alongX = nx === 0; // door sits in a wall running along X
    const cx = door.x + 0.5, cz = door.z + 0.5;
    for (const s of [-0.44, 0.44]) {
      staticGroup.add(at(
        alongX ? box(0.12, wallH, 1, TIMBER) : box(1, wallH, 0.12, TIMBER),
        cx + (alongX ? s : 0), wallH / 2, cz + (alongX ? 0 : s),
      ));
    }
    staticGroup.add(at(box(1, 0.4, 1, this.wallColor), cx, wallH - 0.2, cz));

    // ---- floor (plank rows)
    const iw = x1 - x0 - 1;
    for (let z = z0 + 1; z < z1; z++) {
      const plank = at(box(iw, 0.04, 1, this.floorColors[z % 2]), x0 + 1 + iw / 2, 0.02, z + 0.5);
      plank.castShadow = false;
      staticGroup.add(plank);
    }
    const sill = at(box(1, 0.04, 1, this.floorColors[0]), cx, 0.02, cz);
    sill.castShadow = false;
    staticGroup.add(sill);

    // ---- furniture
    for (const f of this.furniture) {
      const obj = FURNITURE[f.type]();
      obj.position.set(f.x + 0.5, 0, f.z + 0.5);
      obj.rotation.y = f.rot ?? 0;
      staticGroup.add(obj);
      if (f.block !== false) grid.block(f.x, f.z);
    }

    // ---- roof
    this.roof = this._buildRoof();
    scene.add(this.roof);
  }

  _addWindow(group, x, z) {
    const [nx, nz] = this._outward(x, z);
    const w = at(box(0.45, 0.5, 0.06, 0x2c3e5a), x + 0.5 + nx * 0.5, 1.05, z + 0.5 + nz * 0.5);
    const sill = at(box(0.55, 0.06, 0.12, TIMBER), x + 0.5 + nx * 0.52, 0.78, z + 0.5 + nz * 0.52);
    if (nx !== 0) { w.rotation.y = Math.PI / 2; sill.rotation.y = Math.PI / 2; }
    group.add(w, sill);
  }

  _roofMat(color) {
    const m = new THREE.MeshLambertMaterial({ color, flatShading: true, side: THREE.DoubleSide });
    this.roofMaterials.push(m);
    return m;
  }

  _buildRoof() {
    const { x0, z0, x1, z1, wallH } = this;
    const W = x1 - x0 + 1, D = z1 - z0 + 1;
    const overhang = 0.35;
    const ridgeAlongX = W >= D;
    const span = (ridgeAlongX ? D : W) + overhang * 2;
    const length = (ridgeAlongX ? W : D) + overhang * 2;
    const height = span * 0.42;

    const shape = new THREE.Shape();
    shape.moveTo(-span / 2, 0);
    shape.lineTo(span / 2, 0);
    shape.lineTo(0, height);
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false });
    geometry.translate(0, 0, -length / 2);
    if (ridgeAlongX) geometry.rotateY(Math.PI / 2);

    const roof = new THREE.Group();
    roof.position.set(x0 + W / 2, wallH, z0 + D / 2);

    const prism = new THREE.Mesh(geometry, this._roofMat(this.roofColor));
    prism.castShadow = true;
    roof.add(prism);

    // Ridge beam.
    const ridge = new THREE.Mesh(
      new THREE.BoxGeometry(ridgeAlongX ? length : 0.14, 0.14, ridgeAlongX ? 0.14 : length),
      this._roofMat(TIMBER),
    );
    ridge.position.y = height;
    roof.add(ridge);

    if (this.chimney) {
      const ch = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.2, 0.5), this._roofMat(0x8a7f76));
      ch.position.set(ridgeAlongX ? W / 4 : span / 5, height * 0.7, ridgeAlongX ? span / 5 : D / 4);
      ch.castShadow = true;
      roof.add(ch);
    }
    return roof;
  }

  update(dt, playerTile) {
    const target = this.contains(playerTile) ? 0 : 1;
    if (Math.abs(this.roofOpacity - target) < 0.001) return;

    this.roofOpacity += (target - this.roofOpacity) * damp(10, dt);
    if (Math.abs(this.roofOpacity - target) < 0.01) this.roofOpacity = target;

    const opaque = this.roofOpacity >= 0.999;
    for (const m of this.roofMaterials) {
      if (m.transparent === opaque) {
        m.transparent = !opaque;
        m.depthWrite = opaque;
        m.needsUpdate = true;
      }
      m.opacity = this.roofOpacity;
    }
    this.roof.visible = this.roofOpacity > 0.01;
  }
}
