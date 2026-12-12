# TinyCity: parameterised models, and what the tests do

Notes, written 2026-12-12. Section 1 is analysis, not built yet (the work items
are in `TODO.md` → "Improvements (P3)"). Sections 2–3 describe the tests in
`tools/`, which exist. Section 4 rates each proposal.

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

## 2. The tests (`tools/`)

The checks live in `tools/` (see `CLAUDE.md` → Testing for the commands). Until
2026-12-12 they lived in the session scratchpad and got wiped twice.

### Two tiers

| | Quick: `node tools/test.mjs` | Heavy: `node tools/test.mjs heavy` |
|---|---|---|
| When | after every change | before a push, or when asked |
| Growth | only if `growth.js`/`tiers.js` changed: 4 cities (one seed per terrain) | 20 cities (5 seeds × 4 terrains) |
| Models | only the kinds whose code changed, 4 variants | every kind, 12 variants, plus a geometry hash per kind |
| Time (12-core machine, measured) | about 10 s with everything; a second or two for a few kinds | about 80 s |

Each city is grown once (a ×1.3 sweep to 1M) and every growth check runs on the
states it passes through:

| Check | Catches |
|---|---|
| pop never drops | the population going down in **any step** (a hook sees every step, not only each slider target) |
| same state up and down | a different city when you arrive shrinking, or from a fresh city (heavy: a 40-step random walk, each state against a fresh city) |
| no dead-end bridges | a road bridge stopping in the water |
| lots line up with blocks | big lots off the street grid, or covering more road than allowed |
| landmark count | the landmark list and the statistics disagreeing; more than 3 stations |
| landmarks placed by 1M (WARN) | a landmark that never found a lot |

Model checks, for each kind × the lot sizes it really gets × variants × 4 terrains:

| Check | Catches |
|---|---|
| build | a model that throws for some size, variant or terrain |
| no z-fighting | overlapping flat faces of different colours at the same height (flicker) |
| inside the lot (WARN) | parts reaching past the lot edge; kinds that do it on purpose are listed in `OVERHANG_OK` |
| geometry hash (heavy) | any change in any model since the last heavy run: run it before and after a refactor |

Each check was proved to catch its fault by injecting one into a copy of `src/`:
a coplanar decal (z-fighting), a throwing model (build), a `Math.random` in growth
(same state), and a step that loses people (pop never drops).

## 3. Do the expensive tests need to draw?

**No.** Only the screenshots do.

| Check | Draws? | Why |
|---|---|---|
| growth checks | no | `growth.js` is pure data; always ran in Node |
| model checks | **no** | `getModel` only builds triangles. It ran in Chrome only because `models.js` imports `three` by a bare name that only the page's import map resolves. In Node, `tools/lib/node-hooks.mjs` resolves it from `tools/node_modules` (same version). The only browser code in `models.js` is `canvasTexture`/`makeMaterials`, which the renderer calls, never `getModel`. |
| `tools/shot.mjs` | yes | looking at the result is the point |

Node and Chrome were checked to build byte-identical geometry (72 models across
3 terrains). Chrome here renders in software (SwiftShader, no GPU), so leaving it
out saves its start-up, a page load and a city grown in the page, and lets the
model checks spread over worker threads.

## 4. What each further change would gain

Estimates per typical task (add one model, or fix one bug from a link).

| # | Change | Speed / CPU | Tokens | Maintainability | Effort | Risk |
|---|---|---|---|---|---|---|
| 1 | Tests in the repo, one command | no rebuilding scripts after a wipe | High | anyone can rerun the checks | Small | none |
| 2 | Quick tier | seconds instead of minutes | High | run after every change | Small | rare seeds only in heavy |
| 3 | Heavy tier sharing one growth per city | roughly 2–4× less CPU than separate tests | — | before a push only | Small | none |
| 4 | Model checks in Node | no browser start-up; parallel | Medium | simpler | Small | checked identical to Chrome |
| 5 | Touched-kinds detection from the diff | a few hundred models instead of ~24k | Medium | automatic | Small | shared helpers fall back to more kinds |
| 6 | Terse PASS/FAIL output | — | High | easier to read | Tiny | none |
| 7 | `tools/shot.mjs` with its own server and a contact sheet | no server to manage | Medium | same command every time | Small | none |
| 8 | Geometry hash | — | — | proves refactors change nothing | Small | none |
| 9 | One registry entry per kind (P3) | — | Medium | 1 place to edit instead of ~7 | Medium | low with #8 |
| 10 | Split `models.js` by family + parts library (P3) | — | **High** | easier to find and reuse parts | Medium | low with #8 |
| 11 | Declared model options (P3) | — | Small | even spread, automatic cache key | Medium | variants look different |
| 12 | `roof(ridge)` and `layout(b)` helpers (P3) | — | Small | ends the crosswise-gable bugs | Small–medium | low |
| 13 | `DECISIONS.md` | — | Medium | settled questions stay settled | Tiny | stale if not kept up |

1–8 and 13 are done (2026-12-12). 9 and 10 are the next best step: they save the
most per new model, and #8 makes them provable.

**What "Tokens" means.** Tokens are what Claude reads and writes:
- **High**: 10,000 or more saved per task. `models.js` is about 340 KB, roughly
  90,000 tokens; one 20–60 KB family file is 5,000–15,000. Rebuilding wiped test
  scripts from old transcripts cost tens of thousands each time.
- **Medium**: about 2,000–10,000 saved, e.g. a few PASS lines instead of pages of
  per-seed output, or not working out which kinds to test.
- **Small**: under 2,000 saved.
- For scale: `CLAUDE.md` (about 16 KB, 4,000 tokens) is read at the start of every
  session, so it holds rules and a map, never history.

**Changelog or decisions log?** No changelog: git already is one, and
`git log --oneline -- games/tinycity` lists it in a few hundred tokens. A decisions
log, yes (`DECISIONS.md`): one line per decision with its reason, read on demand,
so settled questions aren't re-derived or re-asked, and nothing deliberate gets
undone by accident.

## 5. Before vs after (measured)

Measured 2026-12-12 on a 12-core machine: the old scratchpad scripts against
`tools/`. Token numbers are estimates.

| What you're doing | Before | After | Gain |
|---|---|---|---|
| Check one changed model (e.g. gym) | ~2.5 min (Chrome, all 86 kinds) | **0.2 s** | ~700× faster |
| Check all models (quick) | ~2.5 min (Chrome) | **6 s** | ~25× faster |
| Check a growth change (quick) | ~3 min, 5 cores busy | **7 s** | ~25× faster |
| Full check before a push (heavy) | ~5.5 min (3 min growth + 2.5 min models) | **~1.5 min** | ~4× faster |
| Tests lost after a scratchpad wipe | rebuilt from old transcripts (happened twice) | **in the repo, never lost** | no rework |
| Tokens per check (estimate) | ~2,000–4,000 (long outputs, picking commands) | **~200–600** (one line per check) | ~5–10× fewer |
| Tokens after a wipe (estimate) | ~30,000–60,000 to rebuild the scripts | **0** | all saved |

Where the time came from:

| | Before | After |
|---|---|---|
| Growth checks | 5 scripts, each regrowing its own cities: 191 s wall, 355 s CPU | each city grown once, shared by all checks: 7 s (quick) or 73 s (heavy) |
| Model checks | Chrome with software graphics, one thread: 70 s (build) + 73 s (z-fight) | Node, 6 worker threads, build and z-fight in one pass: 0.2–6 s (quick) or 14 s (heavy) |

Caveats:
- Heavy growth uses more CPU in total (510 s vs 355 s), though it finishes 2.6×
  sooner: it checks more (a full sweep for all 20 cities, and the population after
  every step). Quick runs, used all day, take 43 s of CPU instead of 355 s.
- The old model check built every kind at 6 made-up sizes (23,808 models); the new
  one uses only the sizes each kind really gets (5,760 in heavy).
- Day to day: before, every change paid ~5.5 minutes; now a change pays seconds,
  and ~1.5 minutes only before a push.
