// When a ship on its pad is parked, counting down, flying off, away or landing. No three.js, so it runs in Node.
// landmarks.js draws it; the times are in FLIGHTS (config.js).
const PHASES = ['parked', 'countdown', 'launch', 'away', 'landing'];
const ramp = (x, from, to) => { const k = Math.min(1, Math.max(0, (x - from) / (to - from))); return k * k * (3 - 2 * k); };

// Whether a pad `degrees` from the front (positive = to the right) is in the part of the turn where flights start.
export const inWindow = (degrees, [from, to]) => {
  const d = ((((degrees + 180) % 360) + 360) % 360) - 180;
  return d >= from && d <= to;
};

export class Flight {
  constructor(times) {
    this.times = times;
    this.park();
  }

  park() { this.phase = 'parked'; this.t = 0; this.flown = false; } // `flown`: back from a flight

  // `clear`: a countdown may start now. True when a new phase began.
  step(dt, clear) {
    this.t += dt;
    const length = this.times[this.phase];
    if (this.t < length || (this.phase === 'parked' && !clear)) return false;
    this.t = this.phase === 'parked' ? 0 : this.t - length; // the wait for `clear` doesn't count
    this.phase = PHASES[(PHASES.indexOf(this.phase) + 1) % PHASES.length];
    this.flown = this.phase !== 'countdown' && (this.flown || this.phase === 'landing');
    return true;
  }

  get busy() { return this.phase !== 'parked'; }
  get k() { return Math.min(1, this.t / this.times[this.phase]); } // how much of the phase is over

  // Place on the way from the pad (0) to out of sight (1): it leaves slowly and lands softly.
  get way() {
    const { phase, k, times } = this;
    return phase === 'launch' ? k ** times.ease : phase === 'away' ? 1 : phase === 'landing' ? (1 - k) ** times.ease : 0;
  }

  // Share of its size: it gets smaller in the distance.
  get size() { return 1 - ramp(this.way, 0.2, 1); }

  // Strength of the engines, 0 to 1.
  get thrust() {
    const { phase, k } = this;
    return phase === 'countdown' ? 0.6 * ramp(k, 0.5, 1) : phase === 'launch' ? 1 : phase === 'landing' ? 0.9 * ramp(k, 0.15, 0.4) : 0;
  }

  // How far it sways on its pad, 0 to 1.
  get sway() { return this.phase === 'parked' ? ramp(this.t, 0.3, 1.3) : this.phase === 'countdown' ? 1 - ramp(this.t, 0, 0.4) : 0; }
}
