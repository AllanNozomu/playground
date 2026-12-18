// Shared page frame for index.html and learn.html: top bar with the JLPT level buttons,
// a menu on the left, and a hamburger that opens the menu as a drawer on small screens.
// Pages read Nav.level, listen with Nav.onLevel(cb), and mark their page with Nav.setCurrent(key).
// The chosen level is kept in localStorage, so both pages share it.
const Nav = (() => {
  const LEVELS = [5, 4, 3, 2, 1];
  const KEY = "kanjiCards.level";
  const MENU = [
    ["Practice", [
      ["k2r", "index.html#k2r", "Kanji → Reading"],
      ["r2k", "index.html#r2k", "Meaning → Kanji"],
      ["particles", "index.html#particles", "Particles"],
      ["sentences", "index.html#sentences", "Sentences"],
      ["reading", "index.html#reading", "Reading"],
      ["past", "index.html#past", "Past questions"],
    ]],
    ["Learn", [
      ["sort", "learn.html#sort", "Sort known / unknown"],
      ["plan", "learn.html#plan", "Study plan"],
      ["today", "learn.html#today", "Today's lesson"],
    ]],
    ["Kanji", [["browse", "index.html#browse", "Browse kanji"]]],
  ];

  let level = LEVELS.includes(Number(localStorage.getItem(KEY))) ? Number(localStorage.getItem(KEY)) : 5;
  const listeners = [];
  const make = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  // Top bar: hamburger, title, levels.
  const top = make("header", "topbar");
  const burger = make("button", "burger");
  burger.setAttribute("aria-label", "Menu");
  burger.setAttribute("aria-controls", "sidebar");
  burger.setAttribute("aria-expanded", "false");
  burger.append(make("span"), make("span"), make("span"));
  const brand = make("a", "brand");
  brand.href = "index.html#k2r";
  brand.append(make("span", "mark", "漢"), make("span", "name", "Kanji Cards"));
  const levels = make("div", "group levels");
  levels.id = "levels";
  levels.setAttribute("role", "radiogroup");
  levels.setAttribute("aria-label", "JLPT level");
  for (const lv of LEVELS) {
    const b = make("button", null, "N" + lv);
    b.dataset.level = lv;
    b.onclick = () => setLevel(lv);
    levels.append(b);
  }
  top.append(burger, brand, levels);

  // Side menu.
  const side = make("nav", "sidebar");
  side.id = "sidebar";
  side.setAttribute("aria-label", "Main menu");
  const links = new Map();
  for (const [title, items] of MENU) {
    side.append(make("div", "nav-title", title));
    for (const [key, href, label] of items) {
      const a = make("a", null, label);
      a.href = href;
      a.onclick = () => close();
      links.set(key, a);
      side.append(a);
    }
  }
  // Settings, folded at the bottom of the menu: backup and erasing of all progress (progress.js).
  const settings = make("details", "nav-settings");
  settings.append(make("summary", null, "Settings"));
  for (const [label, run, cls] of [
    ["Export all data", () => Progress.exportAll()],
    ["Import data…", () => Progress.importFile()],
    ["Erase all data…", () => Progress.eraseAll(), "danger"],
  ]) {
    const btn = make("button", "nav-button" + (cls ? " " + cls : ""), label);
    btn.onclick = () => { close(); run(); };
    settings.append(btn);
  }
  settings.ontoggle = () => settings.open && settings.lastChild.scrollIntoView({ block: "nearest" });
  side.append(settings);
  const scrim = make("div", "scrim");
  scrim.onclick = () => close();
  document.body.prepend(top, side, scrim);

  function open() {
    document.body.classList.add("menu-open");
    burger.setAttribute("aria-expanded", "true");
    (side.querySelector("[aria-current]") || side.querySelector("a")).focus();
  }
  function close() {
    if (!document.body.classList.contains("menu-open")) return;
    document.body.classList.remove("menu-open");
    burger.setAttribute("aria-expanded", "false");
  }
  burger.onclick = () => (document.body.classList.contains("menu-open") ? close() : open());
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && document.body.classList.contains("menu-open")) {
      close();
      burger.focus();
    }
  });

  function paintLevels() {
    for (const b of levels.children) b.setAttribute("aria-pressed", String(+b.dataset.level === level));
  }
  function setLevel(lv) {
    if (lv === level) return;
    level = lv;
    localStorage.setItem(KEY, lv);
    paintLevels();
    for (const cb of listeners) cb(lv);
  }
  paintLevels();

  return {
    LEVELS,
    get level() { return level; },
    setLevel,
    onLevel: (cb) => listeners.push(cb),
    // Mark the menu entry for what the page shows.
    setCurrent(key) {
      for (const [k, a] of links) {
        if (k === key) a.setAttribute("aria-current", "page");
        else a.removeAttribute("aria-current");
      }
    },
    setHidden: (key, hidden) => (links.get(key).hidden = hidden),
    // Some views (plan, today) cover every level: dim the level buttons there.
    showLevels: (on) => levels.classList.toggle("off", !on),
  };
})();
