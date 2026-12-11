// Player targeting, melee resolution, XP and death/respawn.
import * as THREE from 'three';
import { Grid } from './grid.js';
import { hitChance, playerMaxHit } from './stats.js';
import { showMessage } from './messages.js';
import { randInt } from './utils.js';

const article = (name) => (/^[aeiou]/i.test(name) ? 'an' : 'a');

export class Combat {
  constructor({ scene, grid, player, stats, gear, overlay, spawn, creatures }) {
    Object.assign(this, { grid, player, stats, gear, overlay, spawn, creatures });
    this.target = null;
    this.cooldown = 0;
    this.repathTimer = 0;
    this.lastTargetKey = '';

    // Red square under the current target (Tibia style).
    const pts = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([x, z]) => new THREE.Vector3(x, 0, z));
    this.ring = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: 0xff3b30, depthWrite: false }),
    );
    this.ring.visible = false;
    scene.add(this.ring);
  }

  /** Start (or stop, with null) attacking a creature. */
  setTarget(creature) {
    if (creature && !creature.alive) return;
    this.target = creature;
    this.repathTimer = 0;
    this.lastTargetKey = '';
  }

  /** True if a tile is not claimed by a living creature (other than `self`). */
  isFree(x, z, self = null) {
    for (const c of this.creatures) {
      if (c === self || !c.alive) continue;
      const t = c.claimedTile;
      if (t.x === x && t.z === z) return false;
    }
    return true;
  }

  update(dt) {
    this.cooldown -= dt;
    const t = this.target;
    if (t && (!t.alive || Grid.chebyshev(this.player.tile, t.tile) > 15)) this.target = null;
    if (this.target) this._chase(dt);

    this.ring.visible = !!this.target;
    if (this.target) this.ring.position.set(this.target.position.x, 0.08, this.target.position.z);
  }

  _chase(dt) {
    const t = this.target, m = this.player.mover, grid = this.grid;
    const tt = t.tile;

    if (m.moving) {
      if (grid.canMelee(m.to, tt)) { m.stop(); return; }
    } else if (grid.canMelee(m.tile, tt)) {
      m.stop();
      m.heading = Math.atan2(tt.x - m.tile.x, tt.z - m.tile.z);
      if (this.cooldown <= 0) this._playerAttack(t);
      return;
    }

    this.repathTimer -= dt;
    const key = `${tt.x},${tt.z}`;
    if (this.repathTimer <= 0 || key !== this.lastTargetKey) {
      this.repathTimer = 0.4;
      this.lastTargetKey = key;
      const from = m.to ?? m.tile;
      for (const s of grid.meleeSpots(tt, from, (x, z) => this.isFree(x, z))) {
        if (this.player.moveTo(s.x, s.z)) break;
      }
    }
  }

  _playerAttack(c) {
    const b = this.gear.bonuses();
    const lvl = this.stats.level('attack');
    const hit = Math.random() < hitChance(lvl + b.attack, c.sp.defense);
    const dmg = hit ? randInt(Math.random, 1, playerMaxHit(lvl, b.damage)) : 0;

    this.cooldown = b.speed;
    this.player.playAttack();
    c.provoke(this.player); // passive creatures fight back once attacked
    c.takeDamage(dmg);
    this.overlay.hitsplat(c, dmg);
    this.stats.addXp('attack', dmg * 4);

    if (!c.alive) {
      this.stats.addXp('attack', c.sp.xp);
      showMessage(`You killed ${article(c.name)} ${c.name.toLowerCase()}. (+${c.sp.xp} xp)`);
      this.target = null;
    }
  }

  /** Called by a creature when its attack cooldown fires next to the player. */
  creatureAttack(c) {
    if (!this.stats.alive) return;
    const b = this.gear.bonuses();
    const hit = Math.random() < hitChance(c.sp.attack, this.stats.level('defense') + b.defense);
    const dmg = hit ? randInt(Math.random, 1, c.sp.maxHit) : 0;

    this.stats.damage(dmg);
    this.overlay.hitsplat(this.player, dmg);
    this.stats.addXp('defense', dmg > 0 ? dmg * 3 : 2);

    // Auto-retaliate if we're not already fighting something.
    if (!this.target) this.setTarget(c);
    if (!this.stats.alive) this._playerDied();
  }

  _playerDied() {
    showMessage('Oh dear, you are dead! You wake up back in the village.', 3500);
    for (const c of this.creatures) if (c.target === this.player) c.disengage();
    this.target = null;
    this.player.respawn(this.spawn);
    this.stats.restore();
  }
}
