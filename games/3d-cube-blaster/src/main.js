import { Game, selfTest } from './game.js';
import { Renderer } from './render.js';
import { UI } from './ui.js';
import { AutoPlayer, STEP, generateShowcase, replayChoose, verifyShowcase, ShapeScheduler } from './autoplayer.js';

const $ = (id) => document.getElementById(id);
const STORE_LEVEL = 'cubeBlaster3d.level';
const STORE_MAX = 'cubeBlaster3d.maxLevel';
const STORE_SPEED = 'cubeBlaster3d.speed';
const SPEEDS = [1, 2, 4, 8];
const debug = new URLSearchParams(location.search).has('debug');

let maxLevel = Number(localStorage.getItem(STORE_MAX)) || 1;
let game = null;
let autoSolve = false;
let clock = 0;
let endTimer = -1;
let watch = false; // auto-play showcase mode
let player = null;
let stepAcc = 0;
let showcaseRound = 0;
const shapeScheduler = new ShapeScheduler('cubeBlaster3d.showcaseSeen');
let speed = SPEEDS.includes(Number(localStorage.getItem(STORE_SPEED)))
  ? Number(localStorage.getItem(STORE_SPEED)) : 1;

const renderer = new Renderer($('scene'));
const ui = new UI({ onPick: pick });

function startLevel(level) {
  level = Math.max(1, level);
  localStorage.setItem(STORE_LEVEL, String(level));
  setWatch(false);
  game = new Game(level);
  autoSolve = false;
  endTimer = -1;
  renderer.loadGrid(game.grid);
  ui.hideOverlay();
  ui.reset(game);
  $('prevBtn').disabled = level <= 1;
  $('nextBtn').disabled = level >= maxLevel && !debug;
  if (debug) console.log(`Level ${level}: ${game.data.shapeName} / ${game.data.strategy}, ` +
    `${game.totalCubes} cubes, ${game.data.solution.length} cannons`);
}

function startShowcase() {
  showcaseRound++;
  const seed = (Math.random() * 2 ** 31) >>> 0;
  game = new Game(generateShowcase(seed, showcaseRound, shapeScheduler.next()));
  if (debug && !game.data.simulated) console.warn('showcase simulation did not finish', seed);
  player = new AutoPlayer();
  stepAcc = 0;
  endTimer = -1;
  renderer.loadGrid(game.grid);
  ui.hideOverlay();
  ui.reset(game);
}

function setWatch(on) {
  watch = on;
  $('watchBtn').classList.toggle('active', on);
  $('watchBtn').textContent = on ? 'Stop' : 'Auto';
  for (const id of ['prevBtn', 'nextBtn']) $(id).classList.toggle('hidden', on);
  document.body.classList.toggle('watching', on);
  renderer.controls.autoRotateSpeed = on ? 1.6 : 0.8;
}

function pick(queueIndex) {
  if (watch || !game || game.state !== 'playing') return;
  if (!game.canPlace()) { ui.shakeSlots(); return; }
  if (game.place(queueIndex)) ui.renderQueues(game);
}

function handleEvents() {
  let changed = false;
  const origins = []; // slot screen positions, measured once per frame
  for (const e of game.drainEvents()) {
    if (e.type === 'shot') {
      origins[e.slot] ??= ui.slotOrigin(e.slot);
      renderer.shoot(e.slot, e.cell, e.color, origins[e.slot]);
      ui.markShot(e.slot, clock);
      changed = true;
    } else if (e.type === 'place' || e.type === 'done') {
      ui.renderQueues(game);
      changed = true;
    } else if (e.type === 'won' || e.type === 'stuck') {
      endTimer = watch ? 1.8 : 0.7;
      ui.renderQueues(game);
      if (e.type === 'stuck') ui.shakeSlots();
    }
  }
  if (changed) ui.renderHud(game);
}

function showEnd() {
  if (watch) { startShowcase(); return; }
  if (game.state === 'won') {
    maxLevel = Math.max(maxLevel, game.level + 1);
    localStorage.setItem(STORE_MAX, String(maxLevel));
    $('nextBtn').disabled = false;
    ui.showOverlay({
      title: 'Level clear!',
      text: `${game.totalCubes} cubes blasted.`,
      retry: true, next: true,
    });
  } else {
    ui.showOverlay({
      title: 'Stuck!',
      text: 'All 5 slots are full and no cannon\nhas a cube of its color to hit.\nTry a different order.',
      retry: true, next: false,
    });
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  clock += dt;
  if (game) {
    if (autoSolve && game.state === 'playing' && game.slots.every((s) => s === null)) {
      const q = game.nextSolutionQueue();
      if (q >= 0) game.place(q);
    }
    if (watch) {
      // Fixed steps keep the replay identical to the round's simulation.
      stepAcc += dt * speed;
      let n = 0;
      const choose = replayChoose(game);
      while (stepAcc >= STEP && n < 40) {
        player.step(game, choose);
        game.update(STEP);
        stepAcc -= STEP;
        n++;
      }
      if (n === 40) stepAcc = 0;
    } else {
      game.update(dt * speed);
    }
    handleEvents();
    ui.renderSlots(game, clock);
    if (endTimer > 0) {
      endTimer -= dt;
      if (endTimer <= 0) showEnd();
    }
  }
  renderer.update(dt);
  requestAnimationFrame(frame);
}

$('restartBtn').addEventListener('click', () => (watch ? startShowcase() : startLevel(game.level)));
$('watchBtn').addEventListener('click', () => {
  if (watch) {
    startLevel(Number(localStorage.getItem(STORE_LEVEL)) || 1);
  } else {
    setWatch(true);
    startShowcase();
  }
});
function showSpeed() { $('speedBtn').textContent = `${speed}\u00d7`; }
$('speedBtn').addEventListener('click', () => {
  speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
  localStorage.setItem(STORE_SPEED, String(speed));
  showSpeed();
});
showSpeed();
$('prevBtn').addEventListener('click', () => startLevel(game.level - 1));
$('nextBtn').addEventListener('click', () => startLevel(game.level + 1));
$('overlayRetry').addEventListener('click', () => startLevel(game.level));
$('overlayNext').addEventListener('click', () => startLevel(game.level + 1));

if (debug) {
  $('debugBar').classList.remove('hidden');
  $('autoBtn').addEventListener('click', () => { startLevel(game.level); autoSolve = true; });
  $('testBtn').addEventListener('click', () => {
    ui.showOverlay({ title: 'Self-test', text: 'Running…', retry: false, next: false });
    setTimeout(() => {
      const t0 = performance.now();
      const r = selfTest(12);
      const shows = Array.from({ length: 4 }, (_, k) => verifyShowcase(1000 + k));
      for (const s of shows) if (!s.ok) r.failed.push({ level: `showcase ${s.seed}` });
      r.total += shows.length;
      console.table(r.results);
      console.table(shows);
      ui.showOverlay({
        title: r.failed.length ? 'Self-test FAILED' : 'Self-test passed',
        text: `${r.total - r.failed.length}/${r.total} levels/showcases solvable` +
          ` (${((performance.now() - t0) / 1000).toFixed(1)}s)` +
          (r.failed.length ? `\nFailed: ${r.failed.map((f) => f.level).join(', ')}` : ''),
        retry: true, next: false,
      });
    }, 30);
  });
  window.selfTest = selfTest;
}

const saved = Number(localStorage.getItem(STORE_LEVEL)) || 1;
startLevel(debug ? saved : Math.min(saved, maxLevel));
requestAnimationFrame(frame);
