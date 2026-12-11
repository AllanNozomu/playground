// Creatures: wandering, chasing / fighting the player, dying and respawning.
import { SPECIES } from './species.js';
import { TileMover } from './mover.js';
import { Grid } from './grid.js';
import { damp, dampAngle, randInt } from './utils.js';

const LEASH = 8; // max tiles a creature follows the player outside its home area
const GIVE_UP_DISTANCE = 12; // stop chasing if the player gets this far away
const ATTACK_ANIM_TIME = 0.35;

export class Creature {
  constructor(scene, grid, kind, area, tile, rng) {
    this.kind = kind;
    this.sp = SPECIES[kind];
    this.name = this.sp.name;
    this.grid = grid;
    this.area = area; // home area { x0, z0, x1, z1 } inclusive
    this.rng = rng;

    this.model = this.sp.model(rng);
    this.model.group.userData.creature = this;
    scene.add(this.model.group);

    this.mover = new TileMover(grid, tile, this.sp.speed);
    this.mover.heading = rng() * Math.PI * 2;
    this.model.group.rotation.y = this.mover.heading;

    this.hp = this.sp.hp;
    this.alive = true;
    this.target = null; // the player, while fighting
    this.returning = false;
    this.cooldown = 0;
    this.calmTimer = 0;
    this.repathTimer = 0;
    this.lastTargetKey = '';

    this.idleTimer = rng() * 3;
    this.walkPhase = 0;
    this.walkBlend = 0;
    this.time = rng() * 100;
    this.headDown = 0;
    this.attackAnim = 0;
    this.deathTimer = 0;
    this.respawnTimer = 0;
  }

  get maxHp() { return this.sp.hp; }
  get tile() { return this.mover.currentTile; }
  /** Tile this creature claims (where it stands or is stepping into). */
  get claimedTile() { return this.mover.to ?? this.mover.tile; }
  get position() { return this.mover.position; }
  get plateHeight() { return this.sp.height; }
  get aggressive() { return this.sp.aggressive; }

  // ------------------------------------------------------------------ combat
  provoke(target) {
    if (!this.alive) return;
    this.target = target;
    this.returning = false;
    this.repathTimer = 0;
  }

  disengage() {
    this.target = null;
    this.calmTimer = 3; // don't immediately re-aggro
    this.mover.stop();
    this.returning = this._distanceToArea(this.tile) > 0;
  }

  takeDamage(n) {
    if (!this.alive) return;
    this.hp = Math.max(0, this.hp - n);
    if (this.hp === 0) this._die();
  }

  playAttack() { this.attackAnim = ATTACK_ANIM_TIME; }

  _die() {
    this.alive = false;
    this.target = null;
    this.mover.stop();
    this.deathTimer = 0;
    this.respawnTimer = this.sp.respawn;
  }

  _respawn() {
    const { x0, z0, x1, z1 } = this.area;
    for (let i = 0; i < 30; i++) {
      const t = { x: randInt(this.rng, x0, x1), z: randInt(this.rng, z0, z1) };
      if (this.grid.isWalkable(t.x, t.z)) { this.mover.teleport(t); break; }
    }
    this.hp = this.sp.hp;
    this.alive = true;
    this.returning = false;
    const g = this.model.group;
    g.visible = true;
    g.rotation.set(0, this.rng() * Math.PI * 2, 0);
    g.position.copy(this.mover.position);
  }

  _distanceToArea(t) {
    const a = this.area;
    return Math.max(Math.max(a.x0 - t.x, 0, t.x - a.x1), Math.max(a.z0 - t.z, 0, t.z - a.z1));
  }

  // ------------------------------------------------------------------ update
  /** ctx = { player, combat, isFree(x, z, self) } */
  update(dt, ctx) {
    this.time += dt;
    if (!this.alive) { this._updateDead(dt); return; }

    this.cooldown -= dt;
    this.calmTimer -= dt;
    const player = ctx.player;
    const pt = player.tile;

    if (this.target) {
      const tooFar = Grid.chebyshev(this.tile, pt) > GIVE_UP_DISTANCE
        || this._distanceToArea(this.tile) > LEASH
        || !player.alive;
      if (tooFar) this.disengage();
      else this._chase(dt, ctx);
    } else if (
      this.sp.aggressive && player.alive && this.calmTimer <= 0
      && Grid.chebyshev(this.tile, pt) <= this.sp.aggroRange
      && this._distanceToArea(pt) <= LEASH - 2
    ) {
      this.provoke(player);
    } else {
      this._wander(dt);
    }

    this.mover.speed = this.target ? this.sp.chaseSpeed : this.sp.speed;
    this.mover.update(dt);
    this._animate(dt);
  }

  _chase(dt, ctx) {
    const m = this.mover, grid = this.grid;
    const pt = ctx.player.tile;

    if (m.moving) {
      // Next tile is already in reach: finish this step and stop there.
      if (grid.canMelee(m.to, pt)) { m.stop(); return; }
    } else if (grid.canMelee(m.tile, pt)) {
      m.stop();
      m.heading = Math.atan2(pt.x - m.tile.x, pt.z - m.tile.z);
      if (this.cooldown <= 0) {
        this.cooldown = this.sp.attackSpeed;
        this.playAttack();
        ctx.combat.creatureAttack(this);
      }
      return;
    }

    this.repathTimer -= dt;
    const key = `${pt.x},${pt.z}`;
    if (this.repathTimer <= 0 || key !== this.lastTargetKey) {
      this.repathTimer = 0.5;
      this.lastTargetKey = key;
      const from = m.to ?? m.tile;
      for (const s of grid.meleeSpots(pt, from, (x, z) => ctx.isFree(x, z, this))) {
        if (m.moveTo(s.x, s.z)) break;
      }
    }
  }

  _wander(dt) {
    const m = this.mover;
    if (m.moving || m.path.length) return;

    if (this.returning) {
      if (this._distanceToArea(m.tile) === 0) { this.returning = false; return; }
      this._pickDestination(Infinity);
      return;
    }
    this.idleTimer -= dt;
    if (this.idleTimer <= 0) {
      this._pickDestination(10);
      const [a, b] = this.sp.idle;
      this.idleTimer = a + this.rng() * (b - a);
    }
  }

  _pickDestination(maxLen) {
    const { x0, z0, x1, z1 } = this.area;
    const t = this.mover.tile;
    for (let tries = 0; tries < 8; tries++) {
      const x = randInt(this.rng, x0, x1), z = randInt(this.rng, z0, z1);
      if (maxLen !== Infinity && Math.abs(x - t.x) + Math.abs(z - t.z) > 8) continue;
      if (!this.grid.isWalkable(x, z)) continue;
      const path = this.grid.findPath(t.x, t.z, x, z);
      if (path && path.length && path.length <= maxLen) { this.mover.path = path; return; }
    }
  }

  _updateDead(dt) {
    const g = this.model.group;
    this.deathTimer += dt;
    g.rotation.z = Math.min(1, this.deathTimer * 3) * (Math.PI / 2);
    if (this.model.flyer) this.model.flyer.position.y = Math.max(0.15, 1 - this.deathTimer * 2);
    if (this.deathTimer > 1.5) g.position.y = -(this.deathTimer - 1.5) * 0.6;
    if (this.deathTimer > 2.5) g.visible = false;
    this.respawnTimer -= dt;
    if (this.respawnTimer <= 0) this._respawn();
  }

  _animate(dt) {
    const m = this.mover;
    const { group, legs, head, arms, wings, flyer } = this.model;
    const sp = this.sp;

    group.position.copy(m.position);
    group.rotation.y = dampAngle(group.rotation.y, m.heading, 8, dt);

    // Walk cycle.
    this.walkBlend += ((m.moving ? 1 : 0) - this.walkBlend) * damp(10, dt);
    if (m.moving) this.walkPhase += dt * m.speed * Math.PI * sp.stride;
    const swing = Math.sin(this.walkPhase) * sp.legSwing * this.walkBlend;
    legs.forEach((leg, i) => {
      // Quadrupeds: diagonal pairs move together. Bipeds: alternate.
      const sign = legs.length === 4 ? (i === 0 || i === 3 ? 1 : -1) : (i === 0 ? 1 : -1);
      leg.rotation.x = swing * sign;
    });
    if (arms) {
      arms[0].rotation.x = -swing;
      arms[1].rotation.x = swing;
    }

    // Attack: humanoids swing the weapon arm, animals lunge forward.
    if (this.attackAnim > 0) {
      this.attackAnim = Math.max(0, this.attackAnim - dt);
      const k = Math.sin((1 - this.attackAnim / ATTACK_ANIM_TIME) * Math.PI);
      if (arms) arms[0].rotation.x = -2.0 * k;
      else {
        group.position.x += Math.sin(group.rotation.y) * 0.25 * k;
        group.position.z += Math.cos(group.rotation.y) * 0.25 * k;
      }
    }

    if (wings) {
      const flap = Math.sin(this.time * 18) * 0.8;
      wings[0].rotation.z = -flap;
      wings[1].rotation.z = flap;
      flyer.position.y = 1.0 + Math.sin(this.time * 3) * 0.12;
    }

    // Idle head animation: grazing (slow) or pecking (fast).
    let target = 0;
    if (!m.moving && !this.target) {
      if (sp.graze === 'peck') {
        target = Math.sin(this.time * 1.3) > 0.4 ? Math.max(0, Math.sin(this.time * 14)) * 0.9 : 0;
      } else if (sp.graze === 'slow') {
        target = Math.sin(this.time * 0.4) > 0.2 ? 0.75 : 0;
      }
    }
    this.headDown += (target - this.headDown) * damp(sp.graze === 'peck' ? 25 : 4, dt);
    head.rotation.x = this.headDown;
  }
}
