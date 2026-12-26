// Mining by holding the pointer down on the planet.

const STEP_MS = 10; // how often held clicks are counted; one step can give several
const STALL_MS = 250; // a longer wait counts as this much, so a stall never ends in a big burst

// The timing alone: no DOM or timers, so it runs in Node. `now` is in ms.
export class Hold {
  // `rate` returns the clicks per second, read at every step.
  constructor(rate) {
    this.rate = rate;
    this.active = false;
    this.mined = false; // whether the latest press has mined
  }

  press(now) {
    this.active = true;
    this.mined = false;
    this.last = now;
    this.progress = 0; // share of the next click
  }

  stop() { this.active = false; }

  // Returns how many held clicks are due: several when the browser is slow, as it is at one per frame.
  step(now) {
    if (!this.active) return 0;
    this.progress += (Math.min(STALL_MS, now - this.last) / 1000) * this.rate();
    this.last = now;
    const clicks = Math.floor(this.progress + 1e-9);
    this.progress = Math.max(0, this.progress - clicks);
    if (clicks) this.mined = true;
    return clicks;
  }
}

// Calls `onClick(x, y)` for every normal click on `el` and `onHold(x, y, clicks)` for held ones, at the pointer.
// Keyboard clicks have no position, so they get the middle of `el`.
export function listenClicks(el, rate, onClick, onHold) {
  const hold = new Hold(rate);
  let pointer = null, x = 0, y = 0, timer = 0;

  const stop = () => {
    hold.stop();
    clearInterval(timer);
    pointer = null;
  };

  el.addEventListener('pointerdown', (e) => {
    if (pointer !== null || !e.isPrimary || e.button !== 0) return;
    pointer = e.pointerId;
    ({ clientX: x, clientY: y } = e);
    // Touch is captured by default, which would hide the finger leaving `el`.
    if (el.hasPointerCapture(pointer)) el.releasePointerCapture(pointer);
    hold.press(performance.now());
    timer = setInterval(() => {
      const clicks = hold.step(performance.now());
      if (clicks) onHold(x, y, clicks);
    }, STEP_MS);
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pointer) return;
    // With another mouse button still down, a release comes as a move.
    if (!(e.buttons & 1)) stop();
    else ({ clientX: x, clientY: y } = e);
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
    el.addEventListener(type, (e) => { if (e.pointerId === pointer) stop(); });
  }
  addEventListener('blur', stop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  // The menu of a long press.
  el.addEventListener('contextmenu', (e) => { if (pointer !== null) e.preventDefault(); });

  el.addEventListener('click', (e) => {
    if (e.detail === 0) {
      const r = el.getBoundingClientRect();
      onClick(r.left + r.width / 2, r.top + r.height / 2);
    } else if (hold.mined) hold.mined = false; // the release of a hold that mined
    else onClick(e.clientX, e.clientY);
  });
}
