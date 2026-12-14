# TinyCity TODO

Open work only. Done items leave this file: what changed is in `CHANGELOG.md`
(per version) and `git log`.

## Bugs (P1)

## Improvements (P2)

## Improvements (P3)

Developer tooling, code structure and bigger redesigns, simplest first.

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
