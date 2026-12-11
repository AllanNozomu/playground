// HTML overlay on top of the canvas: name + HP bars and damage splats.
import * as THREE from 'three';

const PLATE_RANGE = 14; // tiles from the player
const SPLAT_TIME = 0.9;

export class Overlay {
  constructor(root, camera) {
    this.root = root;
    this.camera = camera;
    this.plates = new Map(); // entity -> { el, fill, pct }
    this.splats = [];
    this._v = new THREE.Vector3();
  }

  /**
   * Show a nameplate above an entity. Entities need:
   * position (Vector3), plateHeight, hp, maxHp, alive.
   */
  track(entity, name, className = '') {
    const el = document.createElement('div');
    el.className = `plate ${className}`;
    el.innerHTML = '<div class="name"></div><div class="bar"><div class="fill"></div></div>';
    el.querySelector('.name').textContent = name;
    this.root.appendChild(el);
    this.plates.set(entity, { el, fill: el.querySelector('.fill'), pct: -1 });
  }

  hitsplat(entity, amount) {
    const el = document.createElement('div');
    el.className = `splat ${amount > 0 ? 'hit' : 'miss'}`;
    el.textContent = amount;
    this.root.appendChild(el);
    this.splats.push({ entity, el, age: 0, dx: (Math.random() - 0.5) * 24 });
  }

  _toScreen(pos, height) {
    this._v.set(pos.x, pos.y + height, pos.z).project(this.camera);
    if (this._v.z > 1) return null;
    return {
      x: (this._v.x + 1) / 2 * window.innerWidth,
      y: (1 - this._v.y) / 2 * window.innerHeight,
    };
  }

  update(dt, center) {
    for (const [e, p] of this.plates) {
      const near = Math.abs(e.position.x - center.x) < PLATE_RANGE && Math.abs(e.position.z - center.z) < PLATE_RANGE;
      const s = e.alive && near ? this._toScreen(e.position, e.plateHeight) : null;
      if (!s) { p.el.style.display = 'none'; continue; }
      p.el.style.display = '';
      p.el.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -100%)`;

      const pct = Math.round((e.hp / e.maxHp) * 100);
      if (pct !== p.pct) {
        p.pct = pct;
        p.fill.style.width = `${pct}%`;
        p.fill.style.background = pct > 60 ? '#3fcf4a' : pct > 30 ? '#e8c43a' : '#e0453a';
      }
    }

    for (let i = this.splats.length - 1; i >= 0; i--) {
      const sp = this.splats[i];
      sp.age += dt;
      const s = this._toScreen(sp.entity.position, sp.entity.plateHeight * 0.6);
      if (sp.age > SPLAT_TIME || !s) {
        sp.el.remove();
        this.splats.splice(i, 1);
        continue;
      }
      sp.el.style.transform = `translate(${s.x + sp.dx}px, ${s.y - sp.age * 30}px) translate(-50%, -50%)`;
      sp.el.style.opacity = String(Math.min(1, (SPLAT_TIME - sp.age) * 4));
    }
  }
}
