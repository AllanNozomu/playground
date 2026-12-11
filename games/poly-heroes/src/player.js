import { createPlayer } from './models.js';
import { TileMover } from './mover.js';
import { PLAYER_SPEED, PLAYER_RUN_SPEED } from './config.js';
import { damp, dampAngle } from './utils.js';
import { ITEMS } from './items.js';

const ATTACK_ANIM_TIME = 0.35;

export class Player {
  constructor(scene, grid, spawn, stats) {
    this.stats = stats;
    this.attackAnim = 0;
    this.model = createPlayer();
    scene.add(this.model.group);
    this.running = true; // run by default
    this.runBlend = 1;
    this.mover = new TileMover(grid, spawn, PLAYER_RUN_SPEED);
    this.walkPhase = 0;
    this.walkBlend = 0;
    this.attached = [];
    this.model.group.rotation.y = this.mover.heading;
    this.update(0);
  }

  get position() { return this.mover.position; }
  get tile() { return this.mover.currentTile; }
  /** Tile the next path should start from (used for nearest-tile tie breaks). */
  get pathStart() { return this.mover.to ?? this.mover.tile; }

  // Combat-facing interface (shared with creatures: overlay, targeting).
  get alive() { return this.stats.alive; }
  get hp() { return this.stats.hp; }
  get maxHp() { return this.stats.maxHp; }
  get plateHeight() { return 1.75; }

  setRunning(on) {
    this.running = on;
    this.mover.speed = on ? PLAYER_RUN_SPEED : PLAYER_SPEED;
  }

  playAttack() { this.attackAnim = ATTACK_ANIM_TIME; }

  respawn(tile) {
    this.mover.teleport(tile);
    this.update(0);
  }

  moveTo(x, z) { return this.mover.moveTo(x, z); }

  /** Rebuild the visible gear on the character from the Gear state. */
  applyEquipment(gear) {
    for (const o of this.attached) o.removeFromParent();
    this.attached = [];
    const { body, legs, arms } = this.model;
    const attach = (parent, obj) => { parent.add(obj); this.attached.push(obj); };

    // Worn items: parts go to body / leg pivots so they animate with the limbs.
    for (const slot of ['head', 'chest', 'legs', 'feet']) {
      const id = gear.get(slot);
      if (!id) continue;
      const parts = ITEMS[id].wear();
      if (parts.body) attach(body, parts.body);
      if (parts.legR) attach(legs[0], parts.legR);
      if (parts.legL) attach(legs[1], parts.legL);
    }

    // Held items (arm pivot space; the hand is at y = -0.42).
    const weapon = gear.get('handR');
    if (weapon) {
      const m = ITEMS[weapon].model();
      m.position.set(0, -0.42, 0.03);
      m.rotation.x = 1.0; // blade forward and up
      attach(arms[0], m);
    }
    const shield = gear.get('handL');
    if (shield) {
      const m = ITEMS[shield].model();
      m.position.set(0.1, -0.33, 0.05);
      attach(arms[1], m);
    }

    // Back: weapon diagonally over the right shoulder, shield flat on the back.
    const backWeapon = gear.get('backR');
    if (backWeapon) {
      const m = ITEMS[backWeapon].model();
      m.position.set(-0.18, 1.1, -0.27);
      m.rotation.z = Math.PI + 0.6;
      attach(body, m);
    }
    const backShield = gear.get('backL');
    if (backShield) {
      const m = ITEMS[backShield].model();
      m.position.set(0, 0.8, -0.2);
      m.rotation.y = Math.PI / 2;
      attach(body, m);
    }
  }

  update(dt) {
    const m = this.mover;
    m.update(dt);

    const { group, body, legs, arms } = this.model;
    group.position.copy(m.position);
    group.rotation.y = dampAngle(group.rotation.y, m.heading, 14, dt);

    // Walk cycle: blend in/out so starting and stopping look smooth.
    this.walkBlend += ((m.moving ? 1 : 0) - this.walkBlend) * damp(12, dt);
    // Running: longer strides, bigger arm swing, more bounce and a forward lean.
    this.runBlend += ((this.running ? 1 : 0) - this.runBlend) * damp(8, dt);
    const run = this.runBlend;
    if (m.moving) this.walkPhase += dt * m.speed * Math.PI * (1 - 0.25 * run);
    const swing = Math.sin(this.walkPhase) * this.walkBlend;
    legs[0].rotation.x = swing * (0.7 + 0.35 * run);
    legs[1].rotation.x = -swing * (0.7 + 0.35 * run);
    arms[0].rotation.x = -swing * (0.6 + 0.4 * run);
    arms[1].rotation.x = swing * (0.6 + 0.4 * run);
    body.position.y = Math.abs(Math.sin(this.walkPhase)) * (0.06 + 0.06 * run) * this.walkBlend;
    body.rotation.x = 0.18 * run * this.walkBlend;

    // Weapon swing overrides the right arm.
    if (this.attackAnim > 0) {
      this.attackAnim = Math.max(0, this.attackAnim - dt);
      arms[0].rotation.x = -2.2 * Math.sin((1 - this.attackAnim / ATTACK_ANIM_TIME) * Math.PI);
    }
  }
}
