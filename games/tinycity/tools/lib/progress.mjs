// One live status line for long tools, e.g.  [2/5 heavy tests] 12/32 jobs · 0:48
// Only on a terminal: piped or logged output stays plain. tools/release.mjs passes
// the step it is on (TINYCITY_STEP) and when it started (TINYCITY_T0), so the line
// shows the release step and the time since the release started.
const tty = process.stdout.isTTY;
const t0 = +process.env.TINYCITY_T0 || Date.now();
const step = process.env.TINYCITY_STEP;

export const clock = (ms) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export function progress(total, unit) {
  let done = 0, timer = null;
  const draw = () => process.stdout.write(`\r\x1b[K${step ? `[${step}] ` : ''}${done}/${total} ${unit} · ${clock(Date.now() - t0)}`);
  if (tty) { draw(); timer = setInterval(draw, 1000); timer.unref(); }
  return {
    tick(n = 1) { done += n; if (tty) draw(); },
    total(n) { total = n; if (tty) draw(); },
    end() { if (timer) clearInterval(timer); if (tty) process.stdout.write('\r\x1b[K'); },
  };
}
