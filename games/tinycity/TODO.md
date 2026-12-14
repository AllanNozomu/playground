# TinyCity TODO

Open work only. Done items leave this file: what changed is in `CHANGELOG.md`
(per version) and `git log`.

## Bugs (P1)

## Improvements (P2)

## Improvements (P3)

Developer tooling, code structure and bigger redesigns, simplest first.

**Doing these together.** They overlap: the registry entry (`defineKind`) is
where placement `rules:` and model `opts:` would live, and the `field` crop
becomes one more entry. Design the entry shape once, but commit in this order
(not the simplest-first order below), one commit each, so the heavy test can
still prove what changed:
1. **Registry**: pure refactor; `test.mjs heavy` geometry hashes and growth
   fingerprints must be identical.
2. **Placement rules** into each entry's `rules`: pure refactor; growth
   fingerprints identical.
3. **Model options**: geometry changes on purpose; new heavy baseline, check
   turntables (`shot.mjs --model=…`), CHANGELOG line.
4. **Crops as models**: growth unchanged; compare screenshots of the 4 terrains
   at several populations before and after.

Moving the model functions (1) and rewriting their dice rolls (3) in one diff
would hide move mistakes behind the changes made on purpose.

- [ ] **Crops as models** (when it's worth the usage; about half a day to a day).
  Draw each field tile's crop (wheat, greens, corn, lavender, orchard, pasture)
  with a `field` model in `models.js`, with the crops as named styles (`look`),
  instead of inline in `renderer.js` → `syncGround`. Growth doesn't change: fields
  stay tiles with `st.crop`, so cities and links stay the same.
  - `renderer.js`: field tiles as pseudo-buildings merged per chunk like
    buildings (`rebuildChunk`); their changes still mark the chunk dirty; no
    grow-in animation; shadows on.
  - Cows and horses statistics from a rule shared with the model, not a tally.
  - Snow rows, fences, scarecrows and tractors as today.
  - Then the fields appear on `models.html` and in the catalogue as a grown kind;
    remove `FIELDS` from `tools/lib/roads.mjs` and `previews/fields/`.
  - Check with screenshots at several populations and terrains that fields look
    the same. 50–150 field tiles per city, so the cost is negligible.
  - Not as real buildings in `growth.js`: that changes every city and old links,
    for about 2–3 days and no visible gain.

- [ ] **Declared model options.** `opts(b, { pool: 1/3, fence: 1/2, wall: HOUSE_WALLS })`
  instead of `hashN(v, k) % n` dice rolls: an even spread (`hashN` is skewed), a
  `modelKey` built from the options (no missed cache keys, as the deep house
  almost had), and a list the workbench can step through. Changes how existing
  variants look.

- [ ] **Declarative placement rules.** Turn the hard-coded branches in
  `placeSpecial` into named scoring and filter terms that each kind combines:
  `place: center|mid|edge`, `zone: 'industry'`, `awayFrom: { rec: 5, landmarks: 14 }`,
  `near: 'river'`, `woods`, `clearsCore`, … A new rule is written once as a term,
  then any kind can use it.

- [ ] **One registry entry per kind.** Today one kind is spread over about 7
  places:
  - `tiers.js`: `SPECIALS`;
  - `models.js`: the model function, the `getModel` table, and the `FENCED`,
    `VISITORS`, `SWIMMERS` and `KEEP_OUT` tables;
  - `growth.js`: `NOT_LANDMARK`, `REC` and `PLAIN_KINDS`;
  - `main.js`: `LANDMARK_NAMES` and `STAT_GROUPS`.

  Replace them with a `defineKind('zoo', { name, landmark, stat, stages, rules,
  fence, visitors, model })` per kind, in modules grouped by family
  (`kinds/parks.js`, `kinds/sports.js`, …). Generate the old tables from it.
  Keep `SPECIALS` in a stable, append-only order, since determinism depends on it.
  JS rather than JSON, because the entry holds the model function. Rules stay
  declarative.
