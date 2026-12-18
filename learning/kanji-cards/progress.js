// Saved progress, shared by both pages: kanji classification, reclassifying, and export / import.
// The Learn page's state is in localStorage "kanjiCards.learn" (see learn.js):
//   sorted: { kanji: "known" | "unknown" }, srs: { kanji: { box, due, since } }, lesson, perDay, undo
// Status of a kanji: "known", "to learn" (unknown, not started), "learning" (in srs, box < 5),
// "mastered" (box 5), or "" when not sorted.
const Progress = (() => {
  const LEARN = "kanjiCards.learn";
  const MASTERED = 5; // same as learn.js
  const STATUSES = ["known", "to learn", "learning", "mastered"];

  const dayStr = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const addDays = (n) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return dayStr(d);
  };

  function load() {
    let L = {};
    try { L = JSON.parse(localStorage.getItem(LEARN)) || {}; } catch {}
    return { sorted: {}, undo: [], perDay: 5, srs: {}, lesson: null, ...L };
  }
  const save = (L) => localStorage.setItem(LEARN, JSON.stringify(L));

  function statusOf(L, k) {
    const s = L.srs[k];
    if (s) return s.box >= MASTERED ? "mastered" : "learning";
    return { known: "known", unknown: "to learn" }[L.sorted[k]] || "";
  }

  // Learning starts again from the first box, due today; mastered is reviewed in 30 days.
  function setStatus(L, k, status) {
    const was = L.srs[k];
    if (status === "known" || status === "to learn") {
      L.sorted[k] = status === "known" ? "known" : "unknown";
      delete L.srs[k];
    } else if (status === "learning") {
      L.sorted[k] = "unknown";
      if (!was || was.box >= MASTERED) L.srs[k] = { box: 1, due: dayStr(new Date()), since: was?.since || dayStr(new Date()) };
    } else if (status === "mastered") {
      L.sorted[k] = "unknown";
      L.srs[k] = { box: MASTERED, due: addDays(30), since: was?.since || dayStr(new Date()) };
    } else {
      delete L.sorted[k];
      delete L.srs[k];
    }
    // A kanji moved out of the plan leaves a lesson that has not started its quiz yet.
    const lesson = L.lesson;
    if (lesson && lesson.step !== "done" && !lesson.quiz && (status === "known" || !status)) {
      lesson.fresh = lesson.fresh.filter((x) => x !== k);
      lesson.review = lesson.review.filter((x) => x !== k);
      lesson.i = 0;
      delete lesson.sentences;
      if (lesson.step === "learn" && !lesson.fresh.length) lesson.step = "read";
    }
    L.undo = (L.undo || []).filter((x) => x !== k);
  }

  // A Kanji → Reading answer moves the kanji's status. streak: right answers in a row, this one included.
  // Right: 3 in a row → mastered; not sorted → known; to learn → learning.
  // Wrong: one step down: not sorted or known → to learn, mastered → learning, learning is due again today.
  // Returns [old status, new status].
  function quizAnswer(k, ok, streak) {
    const L = load();
    const from = statusOf(L, k);
    let to = from;
    if (ok) {
      if (streak >= 3 && from !== "mastered") to = "mastered";
      else if (!from) to = "known";
      else if (from === "to learn") to = "learning";
    } else if (!from || from === "known") to = "to learn";
    else if (from === "mastered") to = "learning";
    else if (from === "learning") L.srs[k].due = dayStr(new Date());
    if (to !== from) setStatus(L, k, to);
    save(L);
    return [from, to];
  }

  // ---- Export / import ----
  // Export: every "kanjiCards.*" key (progress, level, answer log) in one JSON file.
  function exportAll() {
    const data = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key.startsWith("kanjiCards.")) data[key] = localStorage.getItem(key);
    }
    const file = { app: "kanji-cards", version: 1, exported: new Date().toISOString(), data };
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(file, null, 1)], { type: "application/json" }));
    a.download = `kanji-cards-backup-${dayStr(new Date())}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // Import a backup (.json from exportAll) or a kanji list (.csv from the Study plan export:
  // columns kanji, level, status, …, next review). Returns a message for the user.
  function importText(text, name = "") {
    text = text.replace(/^\ufeff/, "");
    if (/^\s*\{/.test(text)) {
      const file = JSON.parse(text);
      if (file.app !== "kanji-cards" || !file.data) throw new Error("This is not a Kanji Cards backup.");
      const L = JSON.parse(file.data[LEARN] || "{}");
      const n = Object.keys(L.sorted || {}).length;
      if (!confirm(`Replace all your progress with ${name || "this backup"}? It has ${n} classified kanji.`)) return null;
      for (const key of Object.keys(localStorage)) if (key.startsWith("kanjiCards.")) localStorage.removeItem(key);
      for (const [key, value] of Object.entries(file.data)) if (key.startsWith("kanjiCards.")) localStorage.setItem(key, value);
      return `Imported ${n} classified kanji.`;
    }
    // CSV: merge the statuses into the current progress.
    const rows = parseCSV(text);
    const head = rows.shift()?.map((h) => h.trim().toLowerCase()) || [];
    const ki = head.indexOf("kanji"), si = head.indexOf("status"), di = head.indexOf("next review");
    if (ki < 0 || si < 0) throw new Error("The CSV needs a “kanji” and a “status” column.");
    const known = new Set(typeof KANJI !== "undefined" ? KANJI.map((r) => r[0]) : []);
    const L = load();
    let n = 0, skipped = 0;
    for (const r of rows) {
      const k = (r[ki] || "").trim(), status = (r[si] || "").trim().toLowerCase();
      if (!k) continue;
      if (!STATUSES.includes(status) || (known.size && !known.has(k))) { skipped++; continue; }
      setStatus(L, k, status);
      const due = (r[di] || "").trim();
      if (L.srs[k] && /^\d{4}-\d\d-\d\d$/.test(due)) L.srs[k].due = due;
      n++;
    }
    save(L);
    return `Imported ${n} kanji${skipped ? ` (${skipped} rows skipped)` : ""}.`;
  }

  function parseCSV(text) {
    const rows = [];
    let row = [], cell = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (c === '"') q = false;
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ",") { row.push(cell); cell = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(cell); rows.push(row); row = []; cell = "";
      } else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter((r) => r.some((x) => x.trim()));
  }

  // Erase every "kanjiCards.*" key (progress, answer log, level, options), then reload.
  function eraseAll() {
    if (!confirm("Erase all your data? Kanji statuses, study plan, lessons, answer log and settings will be deleted. Export your data first if you may want it back.")) return;
    for (const key of Object.keys(localStorage)) if (key.startsWith("kanjiCards.")) localStorage.removeItem(key);
    location.reload();
  }

  // Ask for a file, import it, then reload so the page shows the new progress.
  function importFile() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,.csv,application/json,text/csv";
    input.onchange = async () => {
      const f = input.files[0];
      if (!f) return;
      try {
        const msg = importText(await f.text(), f.name);
        if (msg == null) return;
        alert(msg);
        location.reload();
      } catch (e) {
        alert("Could not import " + f.name + ": " + e.message);
      }
    };
    input.click();
  }

  return { STATUSES, load, save, statusOf, setStatus, quizAnswer, exportAll, importText, importFile, eraseAll };
})();
