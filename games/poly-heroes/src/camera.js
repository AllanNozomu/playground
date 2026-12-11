import * as THREE from 'three';
import { CAMERA } from './config.js';
import { clamp, damp } from './utils.js';

/**
 * Orbit camera locked onto the player: the user can rotate (yaw/pitch)
 * and zoom, but never pan — the player always stays in the center.
 */
export class CameraRig {
  constructor(camera, getTarget) {
    this.camera = camera;
    this.getTarget = getTarget;
    this.yaw = CAMERA.startYaw;
    this.pitch = CAMERA.startPitch;
    this.dist = CAMERA.startDist;
    this.targetDist = CAMERA.startDist;
    this._focus = new THREE.Vector3();
  }

  rotate(dYaw, dPitch) {
    this.yaw += dYaw;
    this.pitch = clamp(this.pitch + dPitch, CAMERA.minPitch, CAMERA.maxPitch);
  }

  /** dir > 0 zooms out, dir < 0 zooms in. */
  zoom(dir) {
    const f = dir > 0 ? CAMERA.zoomStep : 1 / CAMERA.zoomStep;
    this.targetDist = clamp(this.targetDist * f, CAMERA.minDist, CAMERA.maxDist);
  }

  update(dt) {
    this.dist += (this.targetDist - this.dist) * damp(10, dt);

    const t = this.getTarget();
    this._focus.set(t.x, t.y + CAMERA.focusHeight, t.z);

    const horiz = Math.cos(this.pitch) * this.dist;
    this.camera.position.set(
      this._focus.x + Math.sin(this.yaw) * horiz,
      this._focus.y + Math.sin(this.pitch) * this.dist,
      this._focus.z + Math.cos(this.yaw) * horiz,
    );
    this.camera.lookAt(this._focus);
  }
}
