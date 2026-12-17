// Kanji themes, so related kanji are sorted, planned and browsed together (numbers, family, colours…).
// Load right after kanji-data.js: it reorders KANJI in place. Within each level the most frequent
// kanji still come first, but when a theme's first kanji comes up, the theme's other kanji of that
// level follow it at once, in the order written here. Kanji in no theme keep their place.
// A kanji belongs to the first theme that lists it.
const THEMES = [
  ["Numbers", "一二三四五六七八九十百千万円半"],
  ["Days of the week", "日月火水木金土曜週"],
  ["Time", "年時間分午今毎朝昼夜夕早"],
  ["Directions", "上下左右中外前後東西南北方"],
  ["People", "人男女子友名者員主自私"],
  ["Family", "父母親兄弟姉妹家族"],
  ["Nature", "山川天雨気海空風花田野地"],
  ["Seasons", "春夏秋冬"],
  ["Colours", "白黒赤青色"],
  ["Animals", "犬牛鳥魚肉"],
  ["Food and drink", "食飲飯茶料味"],
  ["Coming and going", "行来出入帰走歩起止急"],
  ["Words and senses", "見聞話言語読書文字"],
  ["School", "学校生先教習勉強研究試験問題答質漢英"],
  ["Buying and lending", "買売貸借"],
  ["Body", "体手足目口心力"],
  ["Places", "店館屋室院駅堂町京社場道国"],
  ["Size and amount", "大小高長多少"],
  ["Vehicles and moving", "車電運転送通"],
  ["Start and end", "開始終"],
  ["Old and new", "新古"],
];

(() => {
  const themeOf = new Map();
  THEMES.forEach(([, ks], i) => { for (const k of ks) if (!themeOf.has(k)) themeOf.set(k, i); });
  const rank = new Map(THEMES.flatMap(([, ks]) => [...ks]).map((k, i) => [k, i]));
  const out = [];
  for (const lv of [5, 4, 3, 2, 1]) {
    const rows = KANJI.filter((r) => r[1] === lv);
    const done = new Set();
    for (const r of rows) {
      const t = themeOf.get(r[0]);
      if (t == null) { out.push(r); continue; }
      if (done.has(t)) continue;
      done.add(t);
      out.push(...rows.filter((x) => themeOf.get(x[0]) === t).sort((a, b) => rank.get(a[0]) - rank.get(b[0])));
    }
  }
  KANJI.splice(0, KANJI.length, ...out);
})();
