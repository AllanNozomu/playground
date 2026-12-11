import * as THREE from 'three';
import { Grid } from './grid.js';
import { CAMERA } from './config.js';

const CLICK_SLOP = 5; // px a right-click may move and still count as a click

/**
 * Mouse + keyboard:
 *  - left click: walk to clicked tile (cancels the current attack)
 *  - right click on a creature: attack it
 *  - left / right / middle drag: rotate camera
 *  - wheel: zoom
 *  - Q/E, arrows: rotate camera
 */
export class Input {
  constructor({ dom, camera, rig, player, grid, scene, creatures, combat }) {
    Object.assign(this, { dom, camera, rig, player, grid, creatures, combat });

    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.hit = new THREE.Vector3();
    this.rotating = false;
    this.dragButton = null; // mouse button currently held on the canvas
    this.dragDistance = 0;
    this.last = { x: 0, y: 0 };
    this.keys = new Set();

    this._createIndicators(scene);
    this._bind();
  }

  _createIndicators(scene) {
    // Click marker: ring that fades out.
    const ringGeo = new THREE.RingGeometry(0.22, 0.38, 20);
    ringGeo.rotateX(-Math.PI / 2);
    this.marker = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
      color: 0xffd34d, transparent: true, opacity: 0, depthWrite: false,
    }));
    this.marker.renderOrder = 2;
    this.marker.visible = false;
    this.markerLife = 0;
    scene.add(this.marker);

    // Hovered tile outline.
    const pts = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, z]) => new THREE.Vector3(x, 0, z));
    this.hover = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }),
    );
    this.hover.visible = false;
    scene.add(this.hover);
  }

  _bind() {
    const d = this.dom;
    d.addEventListener('contextmenu', (e) => e.preventDefault());
    d.addEventListener('pointerdown', (e) => this._onDown(e));
    d.addEventListener('pointermove', (e) => this._onMove(e));
    d.addEventListener('pointerup', (e) => this._onUp(e));
    d.addEventListener('pointerleave', () => { this.hover.visible = false; });
    d.addEventListener('wheel', (e) => { e.preventDefault(); this.rig.zoom(Math.sign(e.deltaY)); }, { passive: false });
    window.addEventListener('keydown', (e) => this.keys.add(e.code));
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.rotating = false; this.dragButton = null; });
  }

  _setRay(clientX, clientY) {
    const r = this.dom.getBoundingClientRect();
    this.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
  }

  /** Tile under the mouse, via the y = 0 ground plane (roofs never block clicks). */
  _pickTile(clientX, clientY) {
    this._setRay(clientX, clientY);
    if (!this.raycaster.ray.intersectPlane(this.groundPlane, this.hit)) return null;
    const t = Grid.worldToTile(this.hit.x, this.hit.z);
    return this.grid.inBounds(t.x, t.z) ? t : null;
  }

  /** Living creature under the mouse: mesh hit first, then nearest to the ground point. */
  _pickCreature(clientX, clientY) {
    this._setRay(clientX, clientY);
    const alive = this.creatures.filter((c) => c.alive && c.model.group.visible);
    const hits = this.raycaster.intersectObjects(alive.map((c) => c.model.group), true);
    for (const h of hits) {
      for (let o = h.object; o; o = o.parent) {
        if (o.userData.creature) return o.userData.creature;
      }
    }
    if (!this.raycaster.ray.intersectPlane(this.groundPlane, this.hit)) return null;
    let best = null, bestD = 0.7 * 0.7;
    for (const c of alive) {
      const d = (c.position.x - this.hit.x) ** 2 + (c.position.z - this.hit.z) ** 2;
      if (d < bestD) { best = c; bestD = d; }
    }
    return best;
  }

  _onDown(e) {
    if (e.button > 2) return;
    if (e.button === 1) e.preventDefault(); // stop middle-click autoscroll
    // Any button starts a potential drag; what it means is decided on release.
    this.dragButton = e.button;
    this.dragDistance = 0;
    this.last.x = e.clientX;
    this.last.y = e.clientY;
    this.dom.setPointerCapture(e.pointerId);
  }

  _onMove(e) {
    if (this.dragButton !== null) {
      const dx = e.clientX - this.last.x, dy = e.clientY - this.last.y;
      this.dragDistance += Math.abs(dx) + Math.abs(dy);
      this.last.x = e.clientX;
      this.last.y = e.clientY;
      // Only rotate once it's clearly a drag, so plain clicks never nudge the camera.
      if (this.dragDistance >= CLICK_SLOP) {
        this.rotating = true;
        this.rig.rotate(-dx * CAMERA.dragSpeed, dy * CAMERA.dragSpeed);
        this.dom.style.cursor = 'grabbing';
        this.hover.visible = false;
        return;
      }
    }
    const t = this._pickTile(e.clientX, e.clientY);
    this.hover.visible = !!t;
    if (t) this.hover.position.set(t.x, 0.06, t.z);
    this.dom.style.cursor = this._pickCreature(e.clientX, e.clientY) ? 'crosshair' : '';
  }

  _onUp(e) {
    if (e.button !== this.dragButton) return;
    const wasDrag = this.rotating;
    this.dragButton = null;
    this.rotating = false;
    this.dom.style.cursor = '';
    if (this.dom.hasPointerCapture(e.pointerId)) this.dom.releasePointerCapture(e.pointerId);
    if (wasDrag) return;

    if (e.button === 0) this._walkTo(e.clientX, e.clientY);
    // A right click (not a drag) attacks the creature under the cursor.
    if (e.button === 2) {
      const c = this._pickCreature(e.clientX, e.clientY);
      if (c) this.combat.setTarget(c);
    }
  }

  _walkTo(clientX, clientY) {
    const tile = this._pickTile(clientX, clientY);
    if (!tile) return;
    this.combat.setTarget(null);
    const dest = this.grid.nearestWalkable(tile.x, tile.z, this.player.pathStart);
    const ok = dest && this.player.moveTo(dest.x, dest.z);
    this._showMarker(ok ? dest : tile, ok);
  }

  _showMarker(tile, ok) {
    this.marker.material.color.set(ok ? 0xffd34d : 0xe0453a);
    this.marker.position.set(tile.x + 0.5, 0.07, tile.z + 0.5);
    this.marker.visible = true;
    this.markerLife = 1;
  }

  update(dt) {
    const k = this.keys, s = CAMERA.keySpeed * dt;
    if (k.has('KeyQ') || k.has('ArrowLeft')) this.rig.rotate(s, 0);
    if (k.has('KeyE') || k.has('ArrowRight')) this.rig.rotate(-s, 0);
    if (k.has('ArrowUp')) this.rig.rotate(0, s * 0.6);
    if (k.has('ArrowDown')) this.rig.rotate(0, -s * 0.6);

    if (this.marker.visible) {
      this.markerLife -= dt * 1.2;
      if (this.markerLife <= 0) {
        this.marker.visible = false;
      } else {
        this.marker.material.opacity = Math.min(1, this.markerLife * 1.5);
        this.marker.scale.setScalar(0.7 + (1 - this.markerLife) * 0.5);
      }
    }
  }
}
