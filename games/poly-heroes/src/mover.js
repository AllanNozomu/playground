import * as THREE from 'three';

/**
 * Moves an entity tile-to-tile along a grid path at constant speed.
 * Shared by the player and animals.
 */
export class TileMover {
  constructor(grid, tile, speed) {
    this.grid = grid;
    this.speed = speed; // tiles per second
    this.tile = { ...tile }; // last tile fully reached
    this.from = null;
    this.to = null; // tile currently being entered (null when standing)
    this.t = 0;
    this.segLen = 1;
    this.path = [];
    this.heading = 0; // yaw the entity wants to face
    this.position = new THREE.Vector3(tile.x + 0.5, 0, tile.z + 0.5);
  }

  get moving() { return this.to !== null; }

  /** Tile the entity is (mostly) standing on — used for roofs, HUD, etc. */
  get currentTile() { return this.to && this.t >= 0.5 ? this.to : this.tile; }

  /** Path from the tile being entered, so re-routing never snaps backwards. */
  moveTo(tx, tz) {
    const s = this.to ?? this.tile;
    const path = this.grid.findPath(s.x, s.z, tx, tz);
    if (!path) return false;
    this.path = path;
    return true;
  }

  stop() { this.path = []; }

  /** Instantly place on a tile (spawning / respawning). */
  teleport(tile) {
    this.tile = { ...tile };
    this.from = null;
    this.to = null;
    this.t = 0;
    this.path = [];
    this.position.set(tile.x + 0.5, 0, tile.z + 0.5);
  }

  _startNextStep() {
    this.from = this.tile;
    this.to = this.path.shift();
    this.t = 0;
    const dx = this.to.x - this.from.x, dz = this.to.z - this.from.z;
    this.segLen = dx !== 0 && dz !== 0 ? Math.SQRT2 : 1;
    this.heading = Math.atan2(dx, dz);
  }

  update(dt) {
    let move = this.speed * dt;
    while (move > 0) {
      if (!this.to) {
        if (!this.path.length) break;
        this._startNextStep();
      }
      const remaining = (1 - this.t) * this.segLen;
      if (move >= remaining) {
        move -= remaining;
        this.tile = this.to;
        this.to = null;
        this.t = 0;
      } else {
        this.t += move / this.segLen;
        move = 0;
      }
    }
    // Avoid a one-frame "stand still" between consecutive steps.
    if (!this.to && this.path.length) this._startNextStep();

    if (this.to) {
      this.position.set(
        THREE.MathUtils.lerp(this.from.x, this.to.x, this.t) + 0.5,
        0,
        THREE.MathUtils.lerp(this.from.z, this.to.z, this.t) + 0.5,
      );
    } else {
      this.position.set(this.tile.x + 0.5, 0, this.tile.z + 0.5);
    }
  }
}
