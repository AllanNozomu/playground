// Kanji Cards: JLPT flash cards with 4-choice answers. No dependencies.
// KANJI rows come from kanji-data.js: [kanji, level, meanings, on, kun]
// WORDS rows come from words-data.js: [word, level, meanings, reading] (kanji compounds like 天気)
// SIMILAR comes from similar-data.js: { kanji: "look-alike kanji" }
// PARTICLES (particles-data.js) and READING (reading-data.js) feed the particle and reading modes.
// SENTENCES (sentences-data.js): Tatoeba sentences for the Sentences mode and the Browse examples.
// PAST_QUESTIONS (local/past-questions.js) is optional and gitignored: see tools/fetch-past-questions.mjs.
const hasPast = typeof PAST_QUESTIONS !== "undefined";

const state = { level: Nav.level, mode: "k2r", deck: [], pos: 0, card: null, answered: false, right: 0, total: 0 };

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const toCard = ([kanji, level, meanings, on, kun]) => ({ kanji, level, meanings, on, kun });
const toWord = ([kanji, level, meanings, reading]) => ({ kanji, level, meanings, reading, word: true });
const kanjiByChar = new Map(KANJI.map((r) => [r[0], r]));

// "か.つ" -> "か(つ)": okurigana shown in parentheses.
const fmtKun = (r) => r.replace(/\.(.+)$/, "($1)");
// Kun'yomi first, on'yomi on the next line; a compound shows its word reading.
const readingText = (c) =>
  c.word ? c.reading : [c.kun.slice(0, 3).map(fmtKun).join("、"), c.on.slice(0, 3).join("、")].filter(Boolean).join("\n");
const meaningText = (c) => c.meanings.join(", ");

// Answer log, kept in localStorage and saved as a JSON file for later analysis.
const LOG_KEY = "kanjiCards.log";
const loadLog = () => {
  try { return JSON.parse(localStorage.getItem(LOG_KEY)) || []; } catch { return []; }
};
function logAnswer(entry) {
  const log = loadLog();
  log.push(entry);
  localStorage.setItem(LOG_KEY, JSON.stringify(log));
  updateLogButton(log.length);
}
const updateLogButton = (n) => ($("save-log").textContent = `Save log (${n})`);
function saveLog() {
  const log = loadLog();
  const blob = new Blob([JSON.stringify(log, null, 1)], { type: "application/json" });
  const a = el("a");
  a.href = URL.createObjectURL(blob);
  a.download = `kanji-cards-log-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

// Particle and reading cards carry their own answer and wrong choices.
const toParticle = ([level, sentence, answer, wrong, en, note]) => ({ type: "particle", level, sentence, answer, wrong, en, note });
const deckKind = (mode) => (mode === "k2r" || mode === "r2k" ? "kanji" : mode);
const keyOf = (c) => (c.type ? c.answer : c.kanji);

// Kanji and words match the level exactly; particles and reading take the level and everything easier.
function makeDeck() {
  const kind = deckKind(state.mode);
  if (kind === "past") {
    // Old-format level 1 (about N1) questions: the level buttons don't filter them.
    return shuffle(PAST_QUESTIONS.map(([q, answer, wrong]) => ({ type: "past", level: 1, q, answer, wrong })));
  }
  if (kind === "sentences") {
    const rows = SENTENCES.filter((r) => r[1] === state.level);
    // Wrong choices: English of other sentences at the same level.
    return shuffle(rows.map(([id, level, ja, en, user]) => {
      const wrong = [];
      for (const r of shuffle(rows.slice())) {
        if (wrong.length === 3) break;
        if (r[3] !== en && !wrong.includes(r[3])) wrong.push(r[3]);
      }
      return { type: "sentence", level, id, ja, answer: en, wrong, user };
    }));
  }
  if (kind === "particles") return shuffle(PARTICLES.filter((r) => r[0] >= state.level).map(toParticle));
  if (kind === "reading") {
    // Passages in random order; each passage's questions stay in order.
    return shuffle(READING.filter((p) => p.level >= state.level)).flatMap((p) =>
      p.questions.map(([q, answer, wrong, note]) => ({ type: "reading", level: p.level, passage: p, q, answer, wrong, note }))
    );
  }
  // The whole level stays the pool for wrong choices, also when only the missed cards are asked.
  state.pool = [
    ...KANJI.filter((r) => r[1] === state.level).map(toCard),
    ...WORDS.filter((r) => r[1] === state.level).map(toWord),
  ];
  let deck = state.missedOnly ? missedCards() : state.pool.slice();
  if (state.mode === "k2r" && repeat.seen) {
    const seen = new Set(loadLog().filter((e) => e.mode === "kanji→reading").map((e) => e.card));
    deck = deck.filter((c) => seen.has(c.kanji));
  }
  return shuffle(deck);
}

// Kanji → Reading options (checkboxes under the quiz), kept in localStorage.
const REPEAT_KEY = "kanjiCards.repeat";
const repeat = (() => {
  try { return { answered: false, missed: false, seen: false, ...JSON.parse(localStorage.getItem(REPEAT_KEY)) }; }
  catch { return { answered: false, missed: false, seen: false }; }
})();
// Right answers in a row for a card in Kanji → Reading, from the answer log.
function streakOf(k) {
  let n = 0;
  for (const e of loadLog()) if (e.mode === "kanji→reading" && e.card === k) n = e.correct ? n + 1 : 0;
  return n;
}
// Put the card back 3 to 5 cards later in this round.
function bringBack(card) {
  const at = Math.min(state.deck.length, state.pos + 3 + Math.floor(Math.random() * 3));
  state.deck.splice(at, 0, card);
}

// Missed: kanji and words of this level whose last answer in this mode (from the answer log) was wrong.
// Answering one right takes it off the list. Reset takes cards off too, without touching the log:
// kanjiCards.missedReset = { mode: { card: time } }, and answers up to that time no longer count.
const logMode = (mode) => (mode === "k2r" ? "kanji→reading" : "meaning→kanji");
const RESET_KEY = "kanjiCards.missedReset";
const loadReset = () => {
  try { return JSON.parse(localStorage.getItem(RESET_KEY)) || {}; } catch { return {}; }
};
function missedCards() {
  const mode = logMode(state.mode);
  const reset = loadReset()[mode] || {};
  const last = new Map();
  for (const e of loadLog()) if (e.mode === mode && !(e.time <= reset[e.card])) last.set(e.card, e.correct);
  return state.pool.filter((c) => last.get(c.kanji) === false);
}
function updateMissedButton() {
  const b = $("missed");
  const n = deckKind(state.mode) === "kanji" ? missedCards().length : 0;
  b.hidden = !state.missedOnly && !n;
  b.textContent = state.missedOnly ? "Show all cards" : `Review missed (${n})`;
  $("reset-missed").hidden = !n;
}
// Empty the missed list of this mode and level.
function resetMissed() {
  const cards = missedCards();
  if (!cards.length || !confirm(`Reset the ${cards.length} missed cards at N${state.level}? Your answer log and kanji statuses stay as they are.`)) return;
  const all = loadReset();
  const mine = (all[logMode(state.mode)] ||= {});
  const now = new Date().toISOString();
  for (const c of cards) mine[c.kanji] = now;
  localStorage.setItem(RESET_KEY, JSON.stringify(all));
  if (state.missedOnly) buildDeck();
  render();
}
function toggleMissed() {
  state.missedOnly = !state.missedOnly;
  buildDeck();
  render();
}

function buildDeck() {
  state.deck = makeDeck();
  state.pos = 0;
  state.right = state.total = 0;
}

// Three distractors from the same level and kind (kanji or compound) whose shown label differs from the answer's and from each other.
function pickOptions(card, label) {
  const seen = new Set([label(card)]);
  const picks = [card];
  for (const c of shuffle(state.pool.slice())) {
    if (picks.length === 4) break;
    const l = label(c);
    if (c.kanji === card.kanji || !c.word !== !card.word || seen.has(l)) continue;
    seen.add(l);
    picks.push(c);
  }
  return shuffle(picks);
}

function render() {
  if (state.pos >= state.deck.length) {
    state.deck = makeDeck();
    state.pos = 0;
  }
  updateMissedButton();
  $("repeat-opts").hidden = state.mode !== "k2r";
  if (!state.deck.length) return renderNoMissed();
  const card = (state.card = state.deck[state.pos]);
  state.answered = false;
  if (card.type) return renderChoice(card);

  const prompt = $("prompt");
  prompt.replaceChildren();
  if (state.mode === "k2r") {
    prompt.append(el("div", card.word ? "kanji word" : "kanji", card.kanji));
  } else {
    prompt.append(el("div", "meaning", meaningText(card)), el("div", "readings", readingText(card)));
  }

  const label = state.mode === "k2r" ? readingText : (c) => c.kanji;
  const box = $("options");
  box.className = "options" + (state.mode === "r2k" ? " kanji" : "");
  box.replaceChildren(
    ...pickOptions(card, label).map((c, i) => {
      const b = el("button");
      b.append(el("span", "n", String(i + 1)), document.createTextNode(label(c)));
      b.dataset.key = c.kanji;
      b.onclick = () => answer(b);
      return b;
    })
  );

  renderFooter();
}

// Missed review (or "only kanji already answered") with nothing left to ask.
function renderNoMissed() {
  state.card = null;
  state.answered = true;
  $("prompt").replaceChildren(el("p", "meaning", state.missedOnly ? "No missed cards at this level." : "No answered cards at this level yet."));
  $("options").className = "options";
  $("options").replaceChildren();
  if (state.missedOnly) {
    const back = el("button", null, "Back to all cards");
    back.onclick = toggleMissed;
    $("options").append(back);
  }
  $("details").hidden = true;
  $("next").hidden = true;
  $("progress").textContent = "";
}

function renderFooter() {
  $("details").hidden = true;
  $("next").hidden = true;
  $("score").textContent = `${state.right} / ${state.total}`;
  $("progress").textContent = `· ${state.missedOnly ? "missed " : ""}card ${state.pos + 1} of ${state.deck.length}`;
}

// A sentence with its blank shown as a box, or filled in with the answer highlighted.
function sentenceNode(card, filled) {
  const [before, after] = card.sentence.split("＿");
  const d = el("div", "sentence");
  d.append(before, el("span", filled ? "fill" : "blank", filled ? card.answer : "　"), after);
  return d;
}

// Each kanji in a sentence with its first meaning, e.g. "天 heavens · 気 spirit".
// With furigana ("[天|てん][気|き]"), each one also gets its reading in this sentence: "天 てん heavens".
function sentenceKanji(text, furigana) {
  if (!furigana) {
    const ks = [...new Set(text)].filter((ch) => kanjiByChar.has(ch));
    return el("p", "note", ks.map((ch) => `${ch} ${kanjiByChar.get(ch)[2][0]}`).join(" · "));
  }
  const seen = new Set();
  const items = [];
  for (const [, base, reading] of furigana.matchAll(RUBY)) {
    if (seen.has(base + reading)) continue;
    seen.add(base + reading);
    const meaning = [...base].filter((ch) => kanjiByChar.has(ch)).map((ch) => kanjiByChar.get(ch)[2][0]).join(" + ");
    items.push(`${base} ${reading}${meaning ? " " + meaning : ""}`);
  }
  return el("p", "note", items.join(" · "));
}
const furiganaOf = (id) => (typeof FURIGANA !== "undefined" && FURIGANA[id]) || null;

// Tatoeba credit for a sentence (CC BY 2.0 FR asks for attribution).
function sourceLink(id, user) {
  const a = el("a", "source", `Tatoeba #${id} by ${user}`);
  a.href = `https://tatoeba.org/en/sentences/show/${id}`;
  a.target = "_blank";
  a.rel = "noopener";
  return a;
}

// The question with its （　　　） blank filled in with the answer.
function pastFilled(card) {
  const d = el("div", "sentence past");
  const [before, ...rest] = card.q.split(/（[\s　]*）/);
  if (!rest.length) d.append(card.q, el("div", "en", "Answer: " + card.answer));
  else d.append(before, el("span", "fill", card.answer), rest.join("（　　　）"));
  return d;
}

// "[漢字|かんじ]" in reading data becomes <ruby>漢字<rt>かんじ</rt></ruby>; plain() drops the readings.
const RUBY = /\[([^|\]]+)\|([^\]]+)\]/g;
const plain = (text) => text.replace(RUBY, "$1");
function ruby(cls, text) {
  const node = el("div", cls);
  let last = 0;
  for (const m of text.matchAll(RUBY)) {
    node.append(text.slice(last, m.index));
    const r = el("ruby", null, m[1]);
    r.append(el("rt", null, m[2]));
    node.append(r);
    last = m.index + m[0].length;
  }
  node.append(text.slice(last));
  return node;
}

function passageNode(p) {
  const d = el("div", "passage");
  d.append(ruby("title", p.title), ruby("text", p.text));
  return d;
}

// Particle and reading cards: the prompt plus the answer and its three wrong choices.
function renderChoice(card) {
  const prompt = $("prompt");
  if (card.type === "particle") prompt.replaceChildren(sentenceNode(card, false), el("div", "en", card.en));
  else if (card.type === "past") prompt.replaceChildren(el("div", "sentence past", card.q));
  else if (card.type === "sentence") prompt.replaceChildren(el("div", "sentence", card.ja), el("div", "en", "What does this mean?"));
  else prompt.replaceChildren(passageNode(card.passage), ruby("question", card.q));

  const box = $("options");
  box.className = "options " + card.type;
  box.replaceChildren(
    ...shuffle([card.answer, ...card.wrong]).map((text, i) => {
      const b = el("button");
      b.append(el("span", "n", String(i + 1)), ruby("label", text));
      b.dataset.key = text;
      b.onclick = () => answer(b);
      return b;
    })
  );
  renderFooter();
}

// Readings, meaning and look-alikes for a card; withWords adds the compounds that use a kanji.
function detailList(card, withWords = false) {
  const dl = el("dl");
  const row = (k, v) => dl.append(el("dt", null, k), el("dd", null, v || "—"));
  row("Meaning", meaningText(card));
  if (card.word) {
    row("Reading", card.reading);
    const parts = [...new Set(card.kanji)].filter((ch) => kanjiByChar.has(ch));
    row("Kanji", parts.map((ch) => `${ch} ${kanjiByChar.get(ch)[2][0]}`).join(" · "));
  } else {
    row("Kun'yomi", card.kun.map(fmtKun).join("、"));
    row("On'yomi", card.on.join("、"));
    const similar = [...(SIMILAR[card.kanji] || "")].map((ch) => kanjiByChar.get(ch));
    if (similar.length) {
      dl.append(el("dt", null, "Looks like"));
      const dd = el("dd", "similar");
      for (const [ch, lv, meanings, on, kun] of similar) {
        const s = el("span", "sim");
        s.title = [kun.slice(0, 2).map(fmtKun).join("、"), on.slice(0, 2).join("、")].filter(Boolean).join(" / ");
        s.append(el("b", null, ch), document.createTextNode(` ${meanings[0]} `), el("small", null, "N" + lv));
        dd.append(s);
      }
      dl.append(dd);
    }
  }
  if (withWords && !card.word) {
    const examples = SENTENCES.filter((r) => r[2].includes(card.kanji)).slice(0, 3);
    dl.append(el("dt", null, "Examples"));
    const ex = el("dd", "examples");
    for (const [id, , ja, en, user] of examples) {
      const item = el("div", "example");
      item.append(el("div", "ja", ja), el("div", "en", en), sourceLink(id, user));
      ex.append(item);
    }
    if (!examples.length) ex.textContent = "—";
    dl.append(ex);
    const words = WORDS.filter((w) => w[0].includes(card.kanji)).sort((a, b) => b[1] - a[1]);
    dl.append(el("dt", null, "Words"));
    const dd = el("dd", "similar");
    for (const [w, lv, meanings, reading] of words) {
      const s = el("span", "sim");
      s.append(el("b", null, w), document.createTextNode(` ${reading} · ${meanings[0]} `), el("small", null, "N" + lv));
      dd.append(s);
    }
    if (!words.length) dd.textContent = "—";
    dl.append(dd);
  }
  row("Level", "N" + card.level);
  return dl;
}

function answer(btn) {
  if (state.answered || !state.card) return;
  state.answered = true;
  const card = state.card;
  const ok = btn.dataset.key === keyOf(card);
  state.total++;
  if (ok) state.right++;

  for (const b of $("options").children) {
    b.disabled = true;
    if (b.dataset.key === keyOf(card)) b.classList.add("ok");
  }
  if (!ok) btn.classList.add("bad");

  const keys = [...$("options").children].map((b) => b.dataset.key);
  const entry = { time: new Date().toISOString(), level: "N" + card.level };
  if (card.type === "particle") {
    Object.assign(entry, { mode: "particles", kind: "particle", card: card.sentence, answer: card.answer });
    Object.assign(entry, { correct: ok, chosen: btn.dataset.key, options: keys });
  } else if (card.type === "sentence") {
    Object.assign(entry, { mode: "sentences", kind: "sentence", tatoeba: card.id, card: card.ja, answer: card.answer });
    Object.assign(entry, { correct: ok, chosen: btn.dataset.key, options: keys });
  } else if (card.type === "past") {
    Object.assign(entry, { mode: "past", kind: "past", card: card.q, answer: card.answer });
    Object.assign(entry, { correct: ok, chosen: btn.dataset.key, options: keys });
  } else if (card.type === "reading") {
    Object.assign(entry, { mode: "reading", kind: "reading", passage: plain(card.passage.title), card: plain(card.q), answer: plain(card.answer) });
    Object.assign(entry, { correct: ok, chosen: plain(btn.dataset.key), options: keys.map(plain) });
  } else {
    const label = state.mode === "k2r" ? readingText : (c) => c.kanji;
    Object.assign(entry, {
      mode: state.mode === "k2r" ? "kanji→reading" : "meaning→kanji",
      kind: card.word ? "word" : "kanji",
      card: card.kanji,
      answer: label(card),
      correct: ok,
      chosen: btn.dataset.key,
      chosenAnswer: label(state.pool.find((c) => c.kanji === btn.dataset.key)),
      options: keys,
    });
  }
  logAnswer(entry);
  updateMissedButton();

  // Kanji → Reading: the answer moves the kanji's status, and the options can bring the card back.
  let moved = null;
  if (state.mode === "k2r" && !card.type) {
    const streak = streakOf(card.kanji);
    if (!card.word) moved = Progress.quizAnswer(card.kanji, ok, streak);
    if ((repeat.answered && streak < 3) || (repeat.missed && !ok)) bringBack(card);
  }

  const d = $("details");
  if (card.type === "particle") d.replaceChildren(sentenceNode(card, true), el("p", "note", card.note));
  else if (card.type === "past") d.replaceChildren(pastFilled(card));
  else if (card.type === "sentence") {
    // The sentence gets its readings (furigana) once answered, to practise reading kanji.
    const f = furiganaOf(card.id);
    if (f) $("prompt").querySelector(".sentence").replaceWith(ruby("sentence", f));
    d.replaceChildren(sentenceKanji(card.ja, f));
    if (f && FURIGANA_UNCHECKED.has(card.id)) d.append(el("p", "en", "Readings made by software, not checked by a person."));
    d.append(sourceLink(card.id, card.user));
  }
  else if (card.type === "reading") d.replaceChildren(el("p", "note", card.note), el("p", "en", card.passage.en));
  else {
    d.replaceChildren(el("div", card.word ? "big word" : "big", card.kanji), detailList(card));
    if (moved && moved[0] !== moved[1]) d.append(el("p", "note", `Status: ${moved[0] || "not sorted"} → ${moved[1]}`));
  }
  d.hidden = false;

  $("score").textContent = `${state.right} / ${state.total}`;
  $("next").hidden = false;
  $("next").focus();
}

// Status from the Learn page (progress.js): known, to learn, learning, mastered.
function learnStatus() {
  const L = Progress.load();
  return (k) => Progress.statusOf(L, k);
}
const BROWSE_FILTERS = ["all", "known", "to learn", "learning", "mastered", "not sorted"];
state.browseFilter = "all";
// Select mode: tap kanji to select them, then mark them all with one status.
state.selecting = false;
state.selected = new Set();
let lastPicked = -1;

// Browse: every single kanji of the current level; pick one to see its details and compounds.
function renderBrowse() {
  const status = learnStatus();
  const all = KANJI.filter((r) => r[1] === state.level);
  const match = (r, f) => f === "all" || (f === "not sorted" ? !status(r[0]) : status(r[0]) === f);
  const filters = $("browse-filter");
  filters.replaceChildren(
    ...BROWSE_FILTERS.map((f) => {
      const b = el("button", null, `${f} (${all.filter((r) => match(r, f)).length})`);
      b.setAttribute("aria-pressed", String(f === state.browseFilter));
      b.onclick = () => { state.browseFilter = f; renderBrowse(); };
      return b;
    })
  );
  const rows = all.filter((r) => match(r, state.browseFilter));
  $("browse-title").textContent = `N${state.level} kanji (${rows.length})`;
  $("browse-detail").hidden = true;
  $("browse-grid").replaceChildren(
    ...rows.map((r) => {
      const b = el("button", null, r[0]);
      const st = status(r[0]);
      if (st) b.dataset.status = st;
      b.title = r[2][0] + (st ? ` · ${st}` : "");
      if (state.selecting) b.setAttribute("aria-pressed", String(state.selected.has(r[0])));
      b.onclick = (e) => (state.selecting ? pick(r[0], e.shiftKey) : showBrowseKanji(b, toCard(r)));
      return b;
    })
  );
  $("browse-grid").classList.toggle("selecting", state.selecting);
  renderSelectBar();
}

const shownKanji = () => [...$("browse-grid").children].map((b) => b.textContent);
function pick(k, range) {
  const shown = shownKanji();
  const i = shown.indexOf(k);
  if (range && lastPicked >= 0) {
    const [a, b] = [Math.min(i, lastPicked), Math.max(i, lastPicked)];
    for (const x of shown.slice(a, b + 1)) state.selected.add(x);
  } else if (state.selected.has(k)) state.selected.delete(k);
  else state.selected.add(k);
  lastPicked = i;
  for (const b of $("browse-grid").children) b.setAttribute("aria-pressed", String(state.selected.has(b.textContent)));
  renderSelectBar();
}
function renderSelectBar() {
  $("select-toggle").setAttribute("aria-pressed", String(state.selecting));
  $("select-toggle").textContent = state.selecting ? "Done selecting" : "Select kanji";
  $("select-tools").hidden = $("select-hint").hidden = !state.selecting;
  $("mark-bar").hidden = !state.selecting || !state.selected.size;
  $("select-count").textContent = `${state.selected.size} selected`;
}
$("select-toggle").onclick = () => {
  state.selecting = !state.selecting;
  state.selected.clear();
  lastPicked = -1;
  renderBrowse();
};
$("select-all").onclick = () => {
  for (const k of shownKanji()) state.selected.add(k);
  renderBrowse();
};
$("select-none").onclick = () => {
  state.selected.clear();
  lastPicked = -1;
  renderBrowse();
};
for (const b of $("mark-bar").querySelectorAll("[data-mark]")) {
  b.onclick = () => {
    const L = Progress.load();
    for (const k of state.selected) Progress.setStatus(L, k, b.dataset.mark);
    Progress.save(L);
    state.selected.clear();
    lastPicked = -1;
    renderBrowse();
  };
}

function showBrowseKanji(btn, card) {
  for (const b of $("browse-grid").children) b.setAttribute("aria-pressed", String(b === btn));
  const d = $("browse-detail");
  d.replaceChildren(el("div", "big", card.kanji), detailList(card, true));
  d.hidden = false;
  d.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

function setBrowsing(on) {
  state.browsing = on;
  $("quiz").hidden = on;
  $("browse").hidden = !on;
  if (on) renderBrowse();
}

function next() {
  state.pos++;
  render();
}

// Levels live in the shared top bar (nav.js).
Nav.onLevel((lv) => {
  state.level = lv;
  buildDeck();
  render();
  if (state.browsing) renderBrowse();
});

// The side menu (nav.js) links to index.html#<mode>, or #browse; the hash picks what is shown.
// "Past questions" only shows when local/past-questions.js was loaded.
const MODE_TITLES = {
  k2r: "Kanji → Reading", r2k: "Meaning → Kanji", particles: "Particles",
  sentences: "Sentences", reading: "Reading", past: "Past questions", browse: "Browse kanji",
};
Nav.setHidden("past", !hasPast);
function route() {
  let key = location.hash.slice(1);
  if (!MODE_TITLES[key] || (key === "past" && !hasPast)) key = state.mode;
  Nav.setCurrent(key);
  $("page-title").textContent = MODE_TITLES[key];
  document.title = `${MODE_TITLES[key]} · Kanji Cards`;
  if (key === "browse") return setBrowsing(true);
  const changed = deckKind(key) !== deckKind(state.mode);
  // The missed list depends on the mode, so switching kanji modes rebuilds a missed review.
  const rebuild = changed || (state.missedOnly && key !== state.mode);
  if (changed) state.missedOnly = false;
  state.mode = key;
  if (state.browsing) setBrowsing(false);
  if (rebuild) buildDeck();
  render();
}
window.addEventListener("hashchange", route);

$("next").onclick = next;
$("missed").onclick = toggleMissed;
$("reset-missed").onclick = resetMissed;
for (const key of ["answered", "missed", "seen"]) {
  const box = $("repeat-" + key);
  box.checked = repeat[key];
  box.onchange = () => {
    repeat[key] = box.checked;
    localStorage.setItem(REPEAT_KEY, JSON.stringify(repeat));
    // Only "already answered" changes which cards are in the round.
    if (key === "seen") {
      buildDeck();
      render();
    }
  };
}
$("save-log").onclick = saveLog;
$("clear-log").onclick = () => {
  const n = loadLog().length;
  if (n && confirm(`Discard all ${n} logged answers? Save the log first if you want to keep it.`)) {
    localStorage.removeItem(LOG_KEY);
    updateLogButton(0);
    updateMissedButton();
  }
};
updateLogButton(loadLog().length);

document.addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || state.browsing) return;
  if (!state.answered && e.key >= "1" && e.key <= "4") {
    const b = $("options").children[+e.key - 1];
    if (b) answer(b);
  } else if (state.answered && (e.key === "Enter" || e.key === " ")) {
    e.preventDefault();
    next();
  }
});

buildDeck();
route();
