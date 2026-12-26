// The "Statistics" button on the stage and its dialog: what every planet earned in the last minute, its peak,
// and on a second tab where one planet's coins came from.
import { PLANETS, CURRENCY } from './config.js';
import { setText, setAttr, stageButton } from './cards.js';
import { dialog } from './menu.js';
import { fmt } from './format.js';
import { SOURCES } from './game.js';
import { Stats, axis, percents, SECONDS, SMOOTH } from './stats.js';

// The look of each planet's line, in the order of PLANETS: brown, yellow, green, blue, black, red, gray,
// golden, light pink. Some are close (sand and gold), so each has its own marker too.
const COLORS = ['#8b4a1e', '#f7dc1b', '#35a83c', '#2b8cf0', '#1b1920', '#dd3a2a', '#8f98a5', '#d99100', '#ffa3c0'];
const MARKERS = [
  'M-5.500 0a5.500 5.500 0 1 0 11 0a5.500 5.500 0 1 0-11 0z', // circle
  'M-4.800-4.800h9.600v9.600h-9.600z', // square
  'M0.0 -7.2L2.0 -2.8L6.8 -2.2L3.2 1.1L4.2 5.8L0.0 3.4L-4.2 5.8L-3.2 1.1L-6.8 -2.2L-2.0 -2.8z', // star
  'M-6-3.500L0-6.500 6-3.500 4 5.500H-4z', // pentagon
  'M0-6.200L6.200 5H-6.200z', // triangle
  'M0-6.800L6.800 0 0 6.800-6.800 0z', // diamond
  'M0 6.200L6.200-5H-6.200z', // triangle, point down
  'M-2.200-6h4.400v3.800H6v4.400H2.200V6h-4.400V2.200H-6v-4.400h3.800z', // plus
  'M-5.800-6h11.600L1.800 0 5.800 6h-11.600L-1.800 0z', // hourglass
];
const marker = (i, x = 0, y = 0) => `<path class="marker" fill="${COLORS[i % COLORS.length]}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" d="${MARKERS[i % MARKERS.length]}"/>`;

// Small rates keep one decimal: a click every few seconds is not 0.
const short = (n) => (n < 9.95 ? String(Math.round(n * 10) / 10) : fmt(Math.round(n * 100) / 100));

export class StatsUI {
  constructor(world, now) {
    this.world = world;
    this.stats = new Stats(world, now);
    this.button = stageButton('stats-button', 'stats', 'Statistics');

    this.dialog = dialog('stats', `<h2 id="stats-title">Statistics</h2>
      <div class="tabs" role="tablist" aria-labelledby="stats-title">
        <button type="button" role="tab" id="overview-tab" aria-controls="overview">Overview</button>
        <button type="button" role="tab" id="breakdown-tab" aria-controls="breakdown">Breakdown</button>
      </div>
      <div class="stats-body" id="overview" tabindex="0" role="tabpanel" aria-labelledby="overview-tab">
        <p class="what">${CURRENCY[0].toUpperCase()}${CURRENCY.slice(1)} mined per second</p>
        <svg class="graph" role="img"></svg>
        <p class="note"></p>
        <table>
          <thead><tr><th scope="col">Planet</th><th scope="col">Per second</th><th scope="col">Peak</th><th scope="col">Last minute</th></tr></thead>
          <tbody></tbody>
          <tfoot><tr><th scope="row">Total</th><td></td><td></td><td></td></tr></tfoot>
        </table>
      </div>
      <div class="stats-body" id="breakdown" tabindex="0" role="tabpanel" aria-labelledby="breakdown-tab" hidden>
        <label class="pick">Planet <select></select></label>
        <table>
          <thead><tr><th scope="col">Source</th><th scope="col">Last minute</th><th scope="col">Share</th></tr></thead>
          <tbody></tbody>
          <tfoot><tr><th scope="row">Total</th><td></td><td></td></tr></tfoot>
        </table>
        <p class="note"></p>
      </div>
      <form method="dialog"><button class="pill" autofocus>Close</button></form>`);
    this.dialog.setAttribute('aria-labelledby', 'stats-title');
    const part = (c) => this.dialog.querySelector(c);
    this.graph = part('.graph');
    this.note = part('.note');
    this.total = part('tfoot').querySelectorAll('td');
    this.rows = Object.keys(PLANETS).map((id, i) => {
      const el = document.createElement('tr');
      el.innerHTML = `<th scope="row"><svg viewBox="0 0 34 16" aria-hidden="true"><path d="M2 8h30" stroke="${COLORS[i % COLORS.length]}"/>${marker(i, 17, 8)}</svg><span></span></th><td></td><td></td><td></td>`;
      const name = PLANETS[id].name.replace(/ Planet$/, '');
      el.querySelector('span').textContent = name;
      part('tbody').append(el);
      const [rate, peak, minute] = el.querySelectorAll('td');
      return { id, i, name, el, rate, peak, minute };
    });

    this.tabs = [...this.dialog.querySelectorAll('[role=tab]')];
    this.panels = this.tabs.map((tab) => part(`#${tab.getAttribute('aria-controls')}`));
    this.tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => this.select(i));
      tab.addEventListener('keydown', (e) => {
        const to = { ArrowLeft: 1 - i, ArrowRight: 1 - i, Home: 0, End: 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        this.select(to);
        this.tabs[to].focus();
      });
    });

    const breakdown = this.panels[1];
    this.pick = breakdown.querySelector('select');
    this.pick.addEventListener('change', () => this.show());
    this.sourceNote = breakdown.querySelector('.note');
    this.sourceTotal = breakdown.querySelectorAll('tfoot td');
    this.sources = SOURCES.map(({ id, name, planet }) => {
      const el = document.createElement('tr');
      el.innerHTML = `<th scope="row"><div class="source"><span>${name}</span><span class="bar"><i></i></span></div></th><td></td><td></td>`;
      breakdown.querySelector('tbody').append(el);
      const [minute, share] = el.querySelectorAll('td');
      return { id, planet, el, bar: el.querySelector('i'), minute, share };
    });

    this.button.addEventListener('click', () => {
      this.pick.replaceChildren(...this.rows.filter(({ id }) => !world.missing(id)).map(({ id, name }) => new Option(name, id)));
      this.pick.value = world.current;
      this.dialog.showModal();
      this.select(0);
    });
    this.dialog.addEventListener('close', () => this.button.focus());
  }

  // Call it on every tick, also while the dialog is closed.
  update(now) {
    if (this.stats.sample(now) && this.dialog.open) this.show();
  }

  // Shows the overview (0) or the breakdown (1).
  select(tab) {
    // On the breakdown the dialog, which is transparent, stays as high as with the overview. Only
    // its box gets shorter, so the tabs don't move.
    if (!tab) this.dialog.style.removeProperty('--held');
    else if (!this.panels[0].hidden) this.dialog.style.setProperty('--held', `${this.dialog.offsetHeight}px`);
    this.tabs.forEach((el, i) => {
      setAttr(el, 'aria-selected', String(i === tab));
      el.tabIndex = i === tab ? 0 : -1;
      this.panels[i].hidden = i !== tab;
    });
    this.show();
  }

  show() {
    if (this.panels[0].hidden) this.showBreakdown();
    else this.showOverview();
  }

  showBreakdown() {
    const { stats } = this;
    const id = this.pick.value;
    const total = stats.minute(id);
    const amounts = this.sources.map((s) => stats.minute(id, s.id));
    const shares = percents(amounts);
    this.sources.forEach(({ planet, el, bar, minute, share }, i) => {
      el.hidden = !!planet && planet !== id;
      el.classList.toggle('none', !amounts[i]);
      setText(minute, short(amounts[i]));
      setText(share, amounts[i] && !shares[i] ? '<1%' : `${shares[i]}%`);
      bar.style.width = `${total ? (amounts[i] / total) * 100 : 0}%`;
    });
    setText(this.sourceTotal[0], short(total));
    setText(this.sourceTotal[1], total ? '100%' : '0%');
    setText(this.sourceNote, total ? 'Crits, upgrades, projects and power-ups are counted in the source they boost.'
      : 'Nothing was mined here in the last minute.');
  }

  showOverview() {
    const { world, stats } = this;
    const lines = [];
    let perSecond = 0, minutes = 0;
    for (const row of this.rows) {
      const known = !world.missing(row.id);
      row.el.hidden = !known;
      if (!known) continue;
      const rates = [];
      for (let age = 0; age < SECONDS; age++) rates.push(stats.rate(row.id, age));
      const now = rates[0] || 0, minute = stats.minute(row.id);
      perSecond += now;
      minutes += minute;
      setText(row.rate, short(now));
      setText(row.peak, short(world.games[row.id].peak));
      setText(row.minute, short(minute));
      lines.push({ ...row, rates, now });
    }
    setText(this.total[0], short(perSecond));
    setText(this.total[1], short(world.peak));
    setText(this.total[2], short(minutes));

    const scale = axis(lines.map(({ rates }) => Math.max(0, ...rates.filter((r) => r >= 0))));
    this.draw(lines, scale);
    const { filled } = stats;
    const notes = [];
    if (scale.times) notes.push(`Each step on the scale is ${fmt(scale.times)} times more.`);
    if (filled < SECONDS) notes.push(`Counting since the game opened: ${filled} of ${SECONDS} seconds.`);
    setText(this.note, notes.join(' '));
    // Read when a screen reader gets to the graph; a changed label is not announced.
    setAttr(this.graph, 'aria-label', `Line graph of the ${CURRENCY} mined per second in the last ${filled} seconds, as averages of ${SMOOTH} seconds. ${lines.map(({ name, rates, now }) => {
      const seen = rates.filter((r) => r >= 0);
      return `${name}: now ${short(now)}, lowest ${short(Math.min(...seen, now))}, highest ${short(Math.max(...seen, now))}.`;
    }).join(' ')}`);
  }

  draw(lines, { ticks, y }) {
    const width = this.graph.clientWidth, height = this.graph.clientHeight;
    if (!width) return;
    const left = 42, right = width - 12, top = 12, bottom = height - 22;
    const px = (age) => right - (age / SECONDS) * (right - left);
    const py = (rate) => bottom - y(rate) * (bottom - top);
    let grid = '', paths = '', markers = '';
    for (const t of ticks) {
      grid += `<path class="${t ? 'grid' : 'base'}" d="M${left} ${py(t).toFixed(1)}H${right}"/><text x="${left - 7}" y="${(py(t) + 4).toFixed(1)}" text-anchor="end">${fmt(t).replace(/\.0+(?=\D)/, '')}</text>`;
    }
    grid += `<text x="${left}" y="${height - 4}">1 min ago</text><text x="${px(30)}" y="${height - 4}" text-anchor="middle">30 s</text><text x="${right + 6}" y="${height - 4}" text-anchor="end">Now</text>`;
    lines.forEach(({ i, rates }, n) => {
      const points = [];
      rates.forEach((r, age) => { if (r >= 0) points.push(`${px(age).toFixed(1)} ${py(r).toFixed(1)}`); });
      if (!points.length) return;
      const d = `M${points.join('L')}`;
      paths += `<path class="halo" d="${d}"/><path class="line" stroke="${COLORS[i % COLORS.length]}" d="${d}"/>`;
      markers += marker(i, px(0), py(rates[0]));
      // More markers along the line, each planet's at other places, for lines that end together.
      if (lines.length > 1) {
        for (let age = 6 + (n * 24) / lines.length; age < SECONDS; age += 24) {
          const r = rates[Math.round(age)];
          if (r >= 0) markers += marker(i, px(Math.round(age)), py(r));
        }
      }
    });
    this.graph.setAttribute('viewBox', `0 0 ${width} ${height}`);
    this.graph.innerHTML = grid + paths + markers;
  }
}
