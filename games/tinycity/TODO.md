# TinyCity TODO

Open work only. Done items leave this file: what changed is in `CHANGELOG.md`
(per version) and `git log`.

## Bugs (P1)

## Improvements (P2)

## Improvements (P3)

Developer tooling, code structure and bigger redesigns, simplest first.

**Order.** The kind registry (`src/kinds/`, `defineKind`) is done. Next, one
commit each so the heavy test can still prove what changed:
1. **Placement rules** into the entries or `SPECIALS` as named terms: pure
   refactor; growth fingerprints identical (update the `why` hooks in
   `tools/lib/node-hooks.mjs`, which patch `placeSpecial` strings).
2. **Crops as models**: a `field` entry; growth unchanged; compare screenshots of
   the 4 terrains at several populations before and after.

- [ ] **Crops as models** (when it's worth the usage; about half a day to a day).
  Draw each field tile's crop (wheat, greens, corn, lavender, orchard, pasture)
  with a `field` kind (`src/kinds/`), with the crops as named styles (`look`),
  instead of inline in `renderer.js` → `syncGround`. Growth doesn't change: fields
  stay tiles with `st.crop`, so cities and links stay the same.
  - `renderer.js`: field tiles as pseudo-buildings merged per chunk like
    buildings (`rebuildChunk`); their changes still mark the chunk dirty; no
    grow-in animation; shadows on.
  - Cows and horses statistics from a rule shared with the model, not a tally.
  - Snow rows, fences, scarecrows and tractors as today.
  - Then the fields appear on `models.html` and in the catalogue as a grown kind.
  - Check with screenshots at several populations and terrains that fields look
    the same. 50–150 field tiles per city, so the cost is negligible.
  - Not as real buildings in `growth.js`: that changes every city and old links,
    for about 2–3 days and no visible gain.

- [ ] **Declarative placement rules.** Turn the hard-coded branches in
  `placeSpecial` into named scoring and filter terms that each kind combines:
  `place: center|mid|edge`, `zone: 'industry'`, `awayFrom: { rec: 5, landmarks: 14 }`,
  `near: 'river'`, `woods`, `clearsCore`, … A new rule is written once as a term,
  then any kind can use it.
