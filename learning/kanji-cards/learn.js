// Learn Kanji: sort kanji into known / unknown by swiping, then learn the unknown ones a group a day.
// Each day: study the new group, read Tatoeba sentences that use it, then a quiz on the new kanji
// and on earlier ones that are due again. A kanji is mastered after passing reviews spaced
// 1, 2, 4 and 8 days apart (Leitner boxes). Progress is kept in localStorage.
// Data: KANJI (kanji-data.js), WORDS (words-data.js), SIMILAR (similar-data.js), SENTENCES (sentences-data.js).

const LEVELS = [5, 4, 3, 2, 1];
const KEY = "kanjiCards.learn";
const INTERVALS = [1, 1, 2, 4, 8, 30]; // days until the next review, by box
const MASTERED = 5; // box reached after four passed reviews
const MAX_REVIEWS = 30; // reviews per day at most, oldest first
const SENTENCES_PER_KANJI = 2;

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

const kanjiBy = new Map(KANJI.map(([kanji, level, meanings, on, kun]) => [kanji, { kanji, level, meanings, on, kun }]));
const fmtKun = (r) => r.replace(/\.(.+)$/, "($1)");
const readingText = (c) => [c.kun.slice(0, 3).map(fmtKun).join("、"), c.on.slice(0, 3).join("、")].filter(Boolean).join("\n");
const meaningText = (c) => c.meanings.slice(0, 3).join(", ");

// Dates as local "YYYY-MM-DD" strings.
const dayStr = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const today = () => dayStr(new Date());
const addDays = (s, n) => {
  const [y, m, d] = s.split("-").map(Number);
  return dayStr(new Date(y, m - 1, d + n));
};
const fmtDate = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
};

// ---- Saved state ----
// sorted: { kanji: "known" | "unknown" }, undo: [kanji, ...] (sort order)
// srs: { kanji: { box, due, since } } for kanji being learned
// lesson: the current day's session, so a reload resumes it
const S = (() => {
  try {
    return { sorted: {}, undo: [], perDay: 5, srs: {}, lesson: null, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return { sorted: {}, undo: [], perDay: 5, srs: {}, lesson: null };
  }
})();
const save = () => localStorage.setItem(KEY, JSON.stringify(S));

// Kanji still to be introduced: unknown, not yet started; easiest level first, then by frequency.
const queue = () =>
  LEVELS.flatMap((lv) => KANJI.filter((r) => r[1] === lv && S.sorted[r[0]] === "unknown" && !S.srs[r[0]]).map((r) => r[0]));
const dueReviews = (day) =>
  Object.entries(S.srs)
    .filter(([, s]) => s.due <= day)
    .sort((a, b) => (a[1].due < b[1].due ? -1 : 1))
    .slice(0, MAX_REVIEWS)
    .map(([k]) => k);

// ---- Views: the side menu (nav.js) links to learn.html#sort, #plan or #today ----
const VIEWS = { sort: "Sort known / unknown", plan: "Study plan", today: "Today's lesson" };
let view = "sort";
// Until its quiz starts, a lesson follows the current plan: the per-day count, sorting and
// reclassifying. The first kanji of the queue stay first, so the cards already seen stay the same.
function syncLesson() {
  const L = S.lesson;
  if (!L || L.step === "done" || L.quiz) return;
  const fresh = queue().slice(0, S.perDay);
  const review = dueReviews(today());
  if (fresh.join() === L.fresh.join() && review.join() === L.review.join()) return;
  Object.assign(L, { fresh, review, date: today() });
  delete L.sentences;
  if (!fresh.length && !review.length) S.lesson = null;
  else if (L.step === "learn") {
    if (fresh.length) L.i = Math.min(L.i, fresh.length - 1);
    else Object.assign(L, { step: "read", i: 0 });
  }
  save();
}

function route() {
  syncLesson();
  const v = location.hash.slice(1);
  view = VIEWS[v] ? v : S.lesson || Object.keys(S.srs).length ? "today" : "sort";
  Nav.setCurrent(view);
  Nav.showLevels(view === "sort"); // plan and today cover every level
  $("page-title").textContent = VIEWS[view];
  document.title = `${VIEWS[view]} · Kanji Cards`;
  for (const name of Object.keys(VIEWS)) $("view-" + name).hidden = name !== view;
  ({ sort: renderSort, plan: renderPlan, today: renderToday })[view]();
}
function show(v) {
  if (location.hash === "#" + v) route();
  else location.hash = v;
}
window.addEventListener("hashchange", route);

// ---- 1. Sort (swipe) ----
// The level comes from the shared top bar (nav.js).
let peek = false;
Nav.onLevel(() => {
  peek = false;
  if (view === "sort") renderSort();
});

const unsortedAt = (lv) => KANJI.filter((r) => r[1] === lv && !S.sorted[r[0]]).map((r) => r[0]);

function cardFace(k, withPeek) {
  const c = kanjiBy.get(k);
  const face = el("div", "face");
  face.append(el("div", "kanji", k));
  if (withPeek) {
    face.append(el("div", "meaning", meaningText(c)), el("div", "readings", readingText(c)));
  }
  face.append(el("div", "stamp yes", "KNOW"), el("div", "stamp no", "DON'T KNOW"));
  return face;
}

function renderSort() {
  const sortLevel = Nav.level;
  const left = unsortedAt(sortLevel);
  const all = KANJI.filter((r) => r[1] === sortLevel);
  const known = all.filter((r) => S.sorted[r[0]] === "known").length;
  const unknown = all.filter((r) => S.sorted[r[0]] === "unknown" && !S.srs[r[0]]).length;
  const started = all.filter((r) => S.srs[r[0]]).length;
  $("sort-count").textContent =
    `N${sortLevel}: ${left.length} left · ✓ ${known} known · ✗ ${unknown} to learn` + (started ? ` · ${started} learning or mastered` : "");
  const stack = $("stack");
  stack.replaceChildren();
  for (const id of ["btn-no", "btn-yes", "btn-peek"]) $(id).disabled = !left.length;
  if (!left.length) {
    const done = el("div", "face done");
    done.append(el("div", "meaning", `N${sortLevel} sorted`), el("p", null, `${unknown} kanji to learn.`));
    const next = LEVELS.find((lv) => unsortedAt(lv).length);
    if (next) {
      const b = el("button", "link", `Sort N${next} →`);
      b.onclick = () => Nav.setLevel(next);
      done.append(b);
    }
    const plan = el("button", "link", "See the plan →");
    plan.onclick = () => show("plan");
    done.append(plan);
    stack.append(done);
    return;
  }
  if (left[1]) {
    const behind = cardFace(left[1], false);
    behind.classList.add("behind");
    stack.append(behind);
  }
  const top = cardFace(left[0], peek);
  top.classList.add("top");
  stack.append(top);
  dragCard(top, left[0]);
}

function decide(k, known) {
  S.sorted[k] = known ? "known" : "unknown";
  S.undo.push(k);
  if (S.undo.length > 200) S.undo.shift();
  save();
  peek = false;
  renderSort();
}

function fling(known) {
  const top = document.querySelector("#stack .top");
  const k = unsortedAt(Nav.level)[0];
  if (!top || !k) return;
  top.style.transition = "transform .25s ease-out, opacity .25s";
  top.style.transform = `translateX(${known ? 140 : -140}%) rotate(${known ? 25 : -25}deg)`;
  top.style.opacity = "0";
  top.classList.add(known ? "go-yes" : "go-no");
  setTimeout(() => decide(k, known), 200);
}

function dragCard(card, k) {
  let x0 = null, dx = 0;
  card.addEventListener("pointerdown", (e) => {
    x0 = e.clientX; dx = 0;
    card.setPointerCapture(e.pointerId);
    card.style.transition = "none";
  });
  card.addEventListener("pointermove", (e) => {
    if (x0 == null) return;
    dx = e.clientX - x0;
    card.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`;
    card.style.setProperty("--yes", Math.max(0, Math.min(1, dx / 100)));
    card.style.setProperty("--no", Math.max(0, Math.min(1, -dx / 100)));
  });
  const end = () => {
    if (x0 == null) return;
    x0 = null;
    if (Math.abs(dx) > 100) return fling(dx > 0);
    if (Math.abs(dx) < 5) { peek = !peek; return renderSort(); } // a tap peeks
    card.style.transition = "transform .2s";
    card.style.transform = "";
    card.style.setProperty("--yes", 0);
    card.style.setProperty("--no", 0);
  };
  card.addEventListener("pointerup", end);
  card.addEventListener("pointercancel", end);
}

function undo() {
  const k = S.undo.pop();
  if (!k) return;
  delete S.sorted[k];
  save();
  peek = false;
  if (kanjiBy.get(k).level !== Nav.level) Nav.setLevel(kanjiBy.get(k).level);
  else renderSort();
}

$("btn-yes").onclick = () => fling(true);
$("btn-no").onclick = () => fling(false);
$("btn-peek").onclick = () => { peek = !peek; renderSort(); };
$("btn-undo").onclick = undo;
$("btn-reset-level").onclick = () => {
  const sortLevel = Nav.level;
  const ks = KANJI.filter((r) => r[1] === sortLevel && S.sorted[r[0]] && !S.srs[r[0]]).map((r) => r[0]);
  if (!ks.length || !confirm(`Sort the N${sortLevel} kanji again? Kanji you have started learning stay in your plan.`)) return;
  for (const k of ks) delete S.sorted[k];
  S.undo = S.undo.filter((k) => S.sorted[k]);
  save();
  renderSort();
};

// ---- 2. Plan ----
function chip(k) {
  const s = S.srs[k];
  const c = el("span", "chip", k);
  c.title = meaningText(kanjiBy.get(k));
  if (s) c.classList.add(s.box >= MASTERED ? "mastered" : "learning");
  return c;
}

function renderPlan() {
  $("per-day").value = String(S.perDay);
  const q = queue();
  const started = Object.keys(S.srs);
  const mastered = started.filter((k) => S.srs[k].box >= MASTERED);
  const known = Object.values(S.sorted).filter((v) => v === "known").length;
  const stats = $("plan-stats");
  stats.replaceChildren();
  for (const [n, label] of [[known, "known"], [q.length, "to learn"], [started.length - mastered.length, "learning"], [mastered.length, "mastered"]]) {
    const s = el("div", "stat");
    s.append(el("b", null, n), el("span", null, label));
    stats.append(s);
  }

  const list = $("plan-list");
  list.replaceChildren();
  if (!Object.keys(S.sorted).length) {
    list.append(el("p", "muted", "Sort some kanji first: the ones you swipe left go into the plan."));
    $("plan-finish").textContent = "";
    return;
  }

  // Groups already started, by the day they were introduced.
  const byDay = new Map();
  for (const k of started) {
    const d = S.srs[k].since;
    byDay.set(d, [...(byDay.get(d) || []), k]);
  }
  // Upcoming groups: today's lesson if not finished yet, then one group a day.
  const t = today();
  let first = t;
  if (S.lesson && S.lesson.step !== "done") {
    byDay.delete(S.lesson.date);
  } else if (byDay.has(t)) {
    first = addDays(t, 1);
  }
  const rows = [...byDay.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  // An unfinished lesson is day 1. Its kanji are not in srs yet, so queue() still has them: leave them out of later days.
  const lessonNew = S.lesson && S.lesson.step !== "done" ? S.lesson.fresh : null;
  const rest = lessonNew ? q.filter((k) => !lessonNew.includes(k)) : q;
  const upcoming = lessonNew && lessonNew.length ? [lessonNew] : [];
  for (let i = 0; i < rest.length; i += S.perDay) upcoming.push(rest.slice(i, i + S.perDay));

  const last = upcoming.length ? addDays(first, upcoming.length - 1) : null;
  $("plan-finish").textContent = last ? `· done by ${fmtDate(last)} (${upcoming.length} day${upcoming.length > 1 ? "s" : ""})` : "";

  let n = 1;
  const row = (date, ks, cls) => {
    const r = el("div", "plan-row " + cls);
    const head = el("div", "plan-day");
    head.append(el("b", null, `Day ${n++}`), el("span", null, date === t ? "Today" : fmtDate(date)));
    const chips = el("div", "chips");
    for (const k of ks) chips.append(chip(k));
    r.append(head, chips);
    list.append(r);
  };
  for (const [d, ks] of rows) row(d, ks, "past");
  const SHOWN = 60;
  upcoming.slice(0, SHOWN).forEach((ks, i) => row(addDays(first, i), ks, i === 0 && first === t ? "now" : "future"));
  if (upcoming.length > SHOWN) list.append(el("p", "muted", `… and ${upcoming.length - SHOWN} more days.`));
  if (!upcoming.length) list.append(el("p", "muted", "Nothing new left to learn: keep doing the daily reviews."));
}
// Export every sorted kanji with its status, for a spreadsheet or another app.
const statusOf = (k) => {
  const s = S.srs[k];
  if (s) return s.box >= MASTERED ? "mastered" : "learning";
  return { known: "known", unknown: "to learn" }[S.sorted[k]] || "";
};
$("export").onclick = () => {
  const cell = (v) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const lines = [["kanji", "level", "status", "meaning", "kun'yomi", "on'yomi", "next review"].join(",")];
  for (const [k, level, meanings, on, kun] of KANJI) {
    const status = statusOf(k);
    if (!status) continue;
    lines.push([k, "N" + level, status, meanings.join("; "), kun.join(" "), on.join(" "), S.srs[k]?.due || ""].map(cell).join(","));
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv" }));
  a.download = `my-kanji-${today()}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
};
$("per-day").onchange = (e) => {
  S.perDay = Number(e.target.value);
  save();
  syncLesson();
  renderPlan();
};

// ---- 3. Today ----
// lesson: { date, fresh: [k], review: [k], step: "learn"|"read"|"quiz"|"done", i, quiz: [...], first: {key: bool}, right, total }
function startLesson() {
  const t = today();
  const fresh = queue().slice(0, S.perDay);
  const review = dueReviews(t);
  S.lesson = { date: t, fresh, review, step: fresh.length ? "learn" : "read", i: 0 };
  save();
  renderToday();
}

// Before the lesson starts, today's group follows the current plan (per-day count, sorting).
// It is fixed only when the lesson starts.
function renderReady(box) {
  const t = today();
  const fresh = queue().slice(0, S.perDay);
  const review = dueReviews(t);
  $("today-head").textContent = `${fmtDate(t)} · ${fresh.length} new · ${review.length} to review`;
  const card = el("section", "card");
  if (!fresh.length && !review.length) {
    card.append(el("p", null, "Nothing new or due today."));
    box.append(card);
    return;
  }
  for (const [label, ks] of [["New", fresh], ["Review", review]]) {
    if (!ks.length) continue;
    const chips = el("div", "chips");
    for (const k of ks) chips.append(chip(k));
    card.append(el("div", "muted", label), chips);
  }
  box.append(card, nextButton("Start lesson →", startLesson));
}

// Sentences that use kanji k, preferring ones whose other kanji are known or being learned.
const KANJI_RE = /[\u4e00-\u9fff]/g;
function sentencesFor(k, used) {
  const familiar = (ch) => S.sorted[ch] === "known" || S.srs[ch] || (S.lesson && (S.lesson.fresh.includes(ch) || S.lesson.review.includes(ch)));
  return SENTENCES.filter((r) => r[2].includes(k) && !used.has(r[0]))
    .map((r) => ({ r, hard: [...new Set(r[2].match(KANJI_RE))].filter((ch) => !familiar(ch)).length }))
    .sort((a, b) => a.hard - b.hard || Math.abs(a.r[2].length - 14) - Math.abs(b.r[2].length - 14)) // easy, not too short
    .slice(0, SENTENCES_PER_KANJI)
    .map((x) => x.r);
}

function highlight(text, targets) {
  const node = el("div", "ja");
  for (const ch of text) node.append(targets.includes(ch) ? el("mark", null, ch) : document.createTextNode(ch));
  return node;
}

function studyCard(k) {
  const c = kanjiBy.get(k);
  const card = el("section", "card study");
  card.append(el("div", "kanji", k), el("div", "meaning", c.meanings.join(", ")));
  const dl = el("dl");
  const row = (dt, dd) => dl.append(el("dt", null, dt), el("dd", null, dd || "—"));
  row("Kun'yomi", c.kun.map(fmtKun).join("、"));
  row("On'yomi", c.on.join("、"));
  const words = WORDS.filter((w) => w[0].includes(k)).sort((a, b) => b[1] - a[1]).slice(0, 6);
  row("Words", words.map(([w, , m, r]) => `${w} (${r}) ${m[0]}`).join("\n"));
  const similar = [...(SIMILAR[k] || "")].filter((ch) => kanjiBy.has(ch)).slice(0, 4);
  if (similar.length) row("Looks like", similar.map((ch) => `${ch} ${kanjiBy.get(ch).meanings[0]}`).join(" · "));
  row("Level", "N" + c.level);
  card.append(dl);
  return card;
}

function nextButton(text, onclick) {
  const b = el("button", "next", text);
  b.onclick = onclick;
  return b;
}

function renderToday() {
  if (!Object.keys(S.sorted).length) {
    $("today-head").textContent = "";
    $("today").replaceChildren(el("p", "muted center", "Sort some kanji first (tab 1)."));
    return;
  }
  const t = today();
  const L = S.lesson;
  const box = $("today");
  box.replaceChildren();
  if (!L || (L.step === "done" && L.date !== t)) return renderReady(box);
  const head = L.date === t ? fmtDate(t) : `Unfinished lesson from ${fmtDate(L.date)}`;
  $("today-head").textContent = `${head} · ${L.fresh.length} new · ${L.review.length} to review`;
  ({ learn: renderLearn, read: renderRead, quiz: renderQuiz, done: renderDone })[L.step](box, L);
}

function go(step) {
  Object.assign(S.lesson, { step, i: 0 });
  save();
  renderToday();
}

function renderLearn(box, L) {
  const k = L.fresh[L.i];
  box.append(el("div", "step", `Step 1 · Learn  (${L.i + 1}/${L.fresh.length})`), studyCard(k));
  const last = L.i + 1 >= L.fresh.length;
  box.append(nextButton(last ? "Read sentences →" : "Next kanji →", () => {
    if (last) return go("read");
    L.i++;
    save();
    renderToday();
  }));
}

function renderRead(box, L) {
  const targets = [...L.fresh, ...L.review];
  const used = new Set();
  // The same sentences each time this step is shown: pick them once.
  if (!L.sentences) {
    L.sentences = targets.flatMap((k) => sentencesFor(k, used).map((r) => (used.add(r[0]), r[0])));
    save();
  }
  const byId = new Map(SENTENCES.map((r) => [r[0], r]));
  box.append(el("div", "step", "Step 2 · Read: try each sentence, then tap it for help"));
  if (!L.sentences.length) box.append(el("p", "muted center", "No example sentences for these kanji."));
  for (const id of L.sentences) {
    const [, , ja, en, user] = byId.get(id);
    const s = el("div", "card read");
    s.append(highlight(ja, targets));
    const help = el("div", "help");
    help.hidden = true;
    const words = WORDS.filter((w) => ja.includes(w[0])).map(([w, , m, r]) => `${w} (${r}) ${m[0]}`);
    const kanji = [...new Set(ja.match(KANJI_RE))].filter((ch) => kanjiBy.has(ch))
      .map((ch) => `${ch} ${[kanjiBy.get(ch).kun[0], kanjiBy.get(ch).on[0]].filter(Boolean).map(fmtKun).join("/")} ${kanjiBy.get(ch).meanings[0]}`);
    help.append(el("div", "en", en));
    if (words.length) help.append(el("div", "words", words.join(" · ")));
    help.append(el("div", "words", kanji.join(" · ")));
    const a = el("a", "source", `Tatoeba #${id} by ${user}`);
    a.href = `https://tatoeba.org/en/sentences/show/${id}`;
    a.target = "_blank";
    a.rel = "noopener";
    help.append(a);
    s.append(help);
    s.onclick = (e) => { if (e.target.tagName !== "A") help.hidden = !help.hidden; };
    box.append(s);
  }
  box.append(nextButton("Quiz →", () => go("quiz")));
}

// Quiz: each kanji asked twice (meaning and reading). A kanji passes if both are right first time;
// wrong items come back at the end until answered right.
function renderQuiz(box, L) {
  if (!L.quiz) {
    L.quiz = shuffle([...L.fresh, ...L.review].flatMap((k) => [{ k, type: "meaning" }, { k, type: "reading" }]));
    L.first = {};
    L.right = 0;
    save();
  }
  if (L.i >= L.quiz.length) return finishLesson(box, L);
  const item = L.quiz[L.i];
  const c = kanjiBy.get(item.k);
  const label = item.type === "meaning" ? meaningText : readingText;
  const answer = label(c);
  const pool = shuffle(KANJI.filter((r) => r[0] !== item.k && Math.abs(r[1] - c.level) <= 1).map((r) => label(kanjiBy.get(r[0]))));
  const opts = shuffle([answer, ...[...new Set(pool)].filter((o) => o !== answer).slice(0, 3)]);

  const isReview = L.review.includes(item.k);
  box.append(el("div", "step", `Step 3 · Quiz  (${Math.min(L.i + 1, L.quiz.length)}/${L.quiz.length})${isReview ? " · review" : ""}`));
  const card = el("section", "card");
  card.append(el("div", "kanji", item.k), el("div", "muted", item.type === "meaning" ? "What does it mean?" : "How is it read?"));
  box.append(card);
  const grid = el("div", "options");
  let done = false;
  opts.forEach((o, n) => {
    const b = el("button");
    b.append(el("span", "n", n + 1), document.createTextNode(o));
    b.onclick = () => {
      if (done) return;
      done = true;
      const ok = o === answer;
      const key = item.k + ":" + item.type;
      if (!(key in L.first)) L.first[key] = ok;
      if (ok) L.right++;
      else L.quiz.push(item);
      for (const x of grid.children) {
        x.disabled = true;
        if (x.lastChild.textContent === answer) x.classList.add("ok");
      }
      if (!ok) b.classList.add("bad");
      L.i++;
      save();
      box.append(nextButton("Next →", renderToday));
      if (!ok) card.append(el("div", "muted", `${meaningText(c)} · ${readingText(c).replace("\n", " · ")}`));
    };
    grid.append(b);
  });
  box.append(grid);
}

function finishLesson(box, L) {
  const t = today();
  L.results = {};
  for (const k of [...L.fresh, ...L.review]) {
    if (S.sorted[k] !== "unknown") continue; // reclassified in Browse during the lesson
    const pass = L.first[k + ":meaning"] && L.first[k + ":reading"];
    L.results[k] = pass;
    const s = S.srs[k];
    if (!s) S.srs[k] = { box: 1, due: addDays(t, INTERVALS[1]), since: L.date };
    else if (pass) {
      s.box = Math.min(s.box + 1, MASTERED);
      s.due = addDays(t, INTERVALS[s.box]);
    } else {
      s.box = 1;
      s.due = addDays(t, INTERVALS[1]);
    }
  }
  L.step = "done";
  save();
  renderToday();
}

function renderDone(box, L) {
  box.append(el("div", "step", "Done for today"));
  const card = el("section", "card");
  if (L.results) {
    const chips = el("div", "chips");
    for (const [k, pass] of Object.entries(L.results)) {
      const c = chip(k);
      c.classList.add(pass ? "pass" : "fail");
      c.title += pass ? " · passed" : " · back tomorrow";
      chips.append(c);
    }
    card.append(chips, el("p", "muted", "Green: right first time. Red: needs more practice, so its reviews start over."));
  } else {
    card.append(el("p", null, "Nothing new or due today."));
  }
  const tomorrow = addDays(today(), 1);
  const dueNext = Object.values(S.srs).filter((s) => s.due <= tomorrow).length;
  card.append(el("p", "muted", `Tomorrow: ${Math.min(S.perDay, queue().length)} new · ${Math.min(dueNext, MAX_REVIEWS)} to review.`));
  box.append(card);
  const plan = el("button", "link", "See the plan");
  plan.onclick = () => show("plan");
  const p = el("p", "hint");
  p.append(plan);
  box.append(p);
}

// ---- Keys ----
document.addEventListener("keydown", (e) => {
  if (e.target.tagName === "SELECT") return;
  if (view === "sort") {
    if (e.key === "ArrowRight") fling(true);
    else if (e.key === "ArrowLeft") fling(false);
    else if (e.key === " ") { e.preventDefault(); peek = !peek; renderSort(); }
    else if (e.key === "u" || e.key === "U") undo();
  } else if (view === "today") {
    const n = Number(e.key);
    const opts = document.querySelectorAll("#today .options button:not(:disabled)");
    if (n >= 1 && n <= opts.length) opts[n - 1].click();
    else if (e.key === "Enter") {
      const next = document.querySelector("#today .next");
      if (next) { e.preventDefault(); next.click(); }
    }
  }
});

route();
