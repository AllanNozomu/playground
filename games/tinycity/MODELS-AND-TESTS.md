# TinyCity: parameterised models, and what the tests do

Analysis notes, written 2026-12-12. Nothing here is implemented yet. The related
work items are in `TODO.md` under "Improvements (P3)".

## 1. Making new models more parameterised

### Where things stand

`src/models.js` is about 5,400 lines with 167 functions and roughly 2,200 shape
calls (1,449 boxes, 384 cylinders, 155 beams, 82 spheres, 69 pyramids, 67 gables).
Most models place every part with hand-picked numbers.

Adding a kind today means editing up to six places in four files:

| What | Where |
|---|---|
| When and where it appears | `tiers.js` → `SPECIALS` |
| The model, and its entry in the `getModel` table | `models.js` |
| Its cache key, if the shape depends on more than size and variant | `models.js` → `modelKey` |
| Its display name, or "not a landmark" | `main.js` → `LANDMARK_NAMES` / `growth.js` → `NOT_LANDMARK` |
| Statistics row | `main.js` → `STAT_GROUPS` |
| Fences, visitors, swimmers, no-go areas | `models.js` → `FENCED`, `VISITORS`, `SWIMMERS`, `KEEP_OUT` |

Forgetting one of these doesn't raise an error; it just shows up as a quiet bug.
Example: the deep 2x1 house needed a `modelKey` change. Without it, a deep and a
wide house would have shared one cached model.

### Ideas, biggest payoff first

1. **One registry entry per kind.** Each kind declares everything in one place:
   name, whether it's a landmark, model function, fence, visitors, stats group and
   options. `getModel`, `main.js` and `growth.js` all read from it, so adding a
   kind becomes one entry plus one function. It's mechanical and easy to prove
   safe: build every model before and after, and compare the output.

2. **Declared options instead of scattered dice rolls.** Today options look like
   `hashN(v, 11) % 3 === 0` for a pool, and `hashN` is known to be skewed. A
   model could declare its options instead, for example
   `opts(b, { pool: 1/3, fence: 1/2, wall: HOUSE_WALLS })`. That gives:
   - an even spread of options;
   - a cache key built automatically from the options, so the deep-house kind of
     bug can't happen;
   - a list a workbench can step through, showing every combination instead of
     12 random variants.

3. **Layout helpers that know about lot size.** Many models branch by hand on
   2x1, 7x3 or 7x7 and recompute margins each time. A helper like `layout(b)`
   could give the lot's edges, the street side and grid slots. A model then says
   "a row of N stands along the back edge" instead of listing coordinates, and new
   lot sizes work without new branches.

4. **A parts library with orientation-safe signatures.** Fences, bleachers, car
   parks, crowds, pools, trees and benches are partly shared already. Roofs are
   the weak spot: `B.gable` with a rotation needs its width and depth swapped.
   This bug class has come up twice (11 crosswise gables, and the deep house). A
   `roof(B, {w, d, h, ridge: 'x' | 'z'})` that takes the ridge direction rules it
   out.

5. **A model workbench page**, for example `?model=gym&w=2&h=1`. It would have
   controls for options, rotation, terrain and floors, so a model can be reviewed
   without growing a city.

6. **Declarative placement rules.** The `SPECIALS` flags become named rules such
   as "near industry" or "away from parks" that are combined per kind.

**Suggested order:** 1, then 2 and 5 together (options are what make the
workbench useful), then 3 and 4 as models get touched. Doing 1 first makes every
later step smaller.

## 2. The tests, and why the CPU runs hot

The scripts currently live in the session scratchpad, outside the repo, so they
can get wiped (see "Test tools in the repo" in `TODO.md`).

### Growth tests

These run in Node and use pure CPU. They are usually run five at once, so five
cores are busy, and each one grows whole cities up to 1,000,000 people.

| Test | What it does | Catches |
|---|---|---|
| `same-states` | For 4 terrains × 5 seeds, drags the population randomly up and down. Each state is compared with a fresh city grown straight to that population: 800 states in total. This is the heaviest test. | Shrinking giving a different city than growing |
| `test-new-landmarks` | 5 seeds grown to 3k, 100k and 1M, then back down, with fingerprints compared | Landmarks missing, or different on the way down |
| `deadbridge` | 4 terrains × 4 seeds at 4 populations | Roads cut off at a bridge |
| `align` | 5 cities at 1M, checking every building | Buildings off the street grid, or on the railway |
| `newkinds` | 4 cities stepped ×1.3 at a time from 30 to 1M (about 45 checkpoints) | Population dropping; markets growing in place; lumber camps retiring |

### Model and page tests

These run in headless Chrome (never Firefox). There's no GPU there, so drawing
is done in software (SwiftShader) on the CPU, across all cores.

| Test | What it does | Catches |
|---|---|---|
| `all-models` | Builds every kind × 12 variants × up to 6 lot sizes × 4 terrains: about 23,800 models | Crashes for some size, variant or terrain |
| `zfight` | Builds about 16,000 models. For each, it takes every flat upward face, samples it on a 0.025-tile grid, and flags points where two different colours sit at the same height. That's millions of point-in-triangle checks. | Flickering faces (two surfaces in the same plane) |
| `model-shots`, `closeup` | Turntable and close-up renders of single models | How it looks, checked by eye |
| `dirs` (bug links) | Loads the real page, grows the city in the browser (up to 1M), builds every block, then renders in software | Whether a fix looks right where it was reported |

### How to make it lighter

- **Run only what the change touches.** A drawing-only change (like the
  roundabout) needs screenshots only. A model change needs `all-models` and
  `zfight` for the touched kinds only (the `KINDS` filter). A growth change needs
  the growth suite.
- **Run tests one at a time, at low priority (`nice`).** It takes longer but
  keeps the machine usable.
- **Save the grown 1M cities to disk** so every test reuses them instead of
  regrowing.
- **Move the scripts into the repo** with a quick and a full mode.
