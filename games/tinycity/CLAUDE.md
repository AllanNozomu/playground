# TinyCity — notes for working on the code

A seeded city that grows from a hamlet to 1,000,000 people as you drag a slider.
Static site: three.js r170 from a CDN, no build step, no CI. Serve `games/tinycity/`
over HTTP and open `index.html`.

This file holds what every session needs: rules, the file map, determinism,
pitfalls and tests. The detail (growth steps, landmark placement, models, the
renderer, the recipe for a new kind) is in `ARCHITECTURE.md`: read only the
section you need. Both point into the code by **file → function name**; when they
and the code disagree, the code wins: fix the doc.

## Ground rules (from the user)

- **Commit locally only, never push** unless the user asks in that conversation.
- **Stage explicit paths** (`git add -- games/tinycity/...`): other agents work in
  this repo at the same time.
- **Test in headless Chrome only**, never Firefox (it files bug reports).
- **No secrets or tokens** in the code. Don't put the user's personal details in
  requests to outside services.
- **Read narrowly.** The source files are big (`growth.js` ~2,000 lines, `parks.js` ~1,350).
  Find the range first (`node tools/where.mjs <name>`, or `grep -n`), then read only
  those lines (`Read` with offset/limit). Never read a whole `src/*.js` or `src/kinds/*.js`,
  `CATALOG.md` or `ARCHITECTURE.md`; don't re-read a file you just edited (`git diff` shows your changes);
  after a compaction, look ranges up again. Pipe long command output through `tail`.
  For screenshots, look at `tools/out/sheet.png` only.
- **Build what was asked.** Offer extras in one line instead of adding them.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Ideas the user wants later go in `TODO.md`, one checkbox item each.
- **Tests**: `node tools/test.mjs` after every change; `node tools/test.mjs heavy`
  only before a push or when asked (see Testing).
- **Decisions** go in `DECISIONS.md`, one line each, in the same commit. Read it
  before changing something that looks deliberate.
- **One version per push.** The user makes versions with `node tools/release.mjs
  [--push]`: it checks the changelog against the commits (y/n), runs the heavy
  tests, previews and catalog, bumps `src/version.js`, turns "Unreleased" in
  `CHANGELOG.md` into the version, commits "tinycity: vN+1" and tags
  `tinycity-vN+1`. If asked to prepare a version, make sure "Unreleased" covers
  `git log tinycity-vN..HEAD -- games/tinycity` in player terms, then run it (no
  `--push` unless asked). Between versions, add notable changes to "Unreleased".
  When a version reaches main through a pull request instead (cloud sessions can't
  push tags), `.github/workflows/tinycity-tag.yml` adds the missing `tinycity-vN` tag.

## Files

| File | What it is |
|---|---|
| `src/growth.js` | The simulation. `City.growTo(pop)` returns the state for that population. Pure, deterministic, also runs in Node. |
| `src/tiers.js` | Numbers that drive growth: `TIERS`, `tierMaxFloors`, `coreRadius`, `reach`, `UPGRADE_CHANCE`, `capacity`, and `SPECIALS`, the list of every landmark and spread building with its population. |
| `src/kinds/` | One entry per kind (`registry.js` → `defineKind`, which documents the fields): name, landmark or not, statistics row, fences, visitors, model function… Families: `homes`, `civic`, `shops`, `parks`, `sports`, `transport`, `industry`, `towers`, `fields` (crops on field tiles, drawn as pseudo-buildings); each holds its kinds' model functions (named after the kind) with the entry right after. No three.js here: `growth.js` reads it in Node. |
| `src/parts.js` | Shared model parts and helpers (trees, fences, figures, `layout`, `gableRoof`, `pick`, `mix`…), three-free. |
| `src/models.js` | The `Builder` (`B`), materials, `getModel(b)` (cached by `modelKey`), `drawModel`, snow, ads. Re-exports the parts. |
| `src/figures.js` | Shared small figures drawn both in models and on the ground: people, cars, buses, animals, tractors, trains (`TRAINS`, `trainFor`), boats and swimmers (y is the water surface). |
| `src/renderer.js` | `CityView`: camera, zoom and pan, the ground (instanced and cached per chunk), buildings merged per 16×16 chunk, grow and shrink animations, boats, trains, giant ads. |
| `src/main.js` | UI: slider, URL parameters, landmark list and dialog, statistics panel, map card (name, terrain, new map), share, bug report, mobile menu. |
| `src/preview.js` | `ModelPreview`: the turntable in the landmark dialog. |
| `src/rng.js` | `Rng` (seeded), `hash01(x, y, salt)`, `hashString`, `valueNoise`. |
| `index.html`, `src/style.css` | Page and styles. Mobile layout is the `max-width: 600px` block. |
| `models.html`, `src/models-page.js`, `src/models-page.css` | Model viewer, not linked from the game: every kind and part with search, the catalogue's facts (`previews/catalog.json`) and an orbit/zoom 3D view. `?kind=zoo`, `?part=kiosk`. |
| `tools/` | Checks and screenshots (see Testing). Not part of the game. |
| `CATALOG.md`, `previews/` | Generated (`node tools/previews.mjs`, then `node tools/catalog.mjs`, which also writes `previews/catalog.json` for `models.html`): every kind with a picture, when it appears, sizes, stages, counts at 10k/100k/1M, spacing; reusable parts. For "what's where", grep it or run `node tools/where.mjs <kind>` instead of reading `tiers.js`. |
| `ARCHITECTURE.md` | The detailed reference: growth, landmark placement, models, the recipe for a new kind, the renderer. Read by section. |
| `CHANGELOG.md`, `DECISIONS.md`, `TODO.md` | What changed per version; why things are as they are; work to do. |

URL parameters (`main.js` → `showView`, `viewLink`): `seed`, `biome`
(plains|desert|snow|beach), `pop`, `x`, `y` (tile), `zoom`, plus a view direction.
Bug reports from the user come as such links. Open the same view to reproduce.
Model bug reports come from `models.html`'s bug button: kind or part, size,
variant, style, floors, terrain and a link (`size`, `v`, `floors`, `biome`, `cam` =
camera position and target) that reopens the same view, held still.

## Determinism (`growth.js`)

**Determinism is the core idea.** The city for (seed, biome, P) is *the first state
in a fixed sequence of steps whose capacity reaches P*. Shrinking replays from a
saved state (`City.snaps`, every 400 steps; `City.rewind`, every 128), so a building
that appears at population X always disappears at X.

- All randomness goes through `st.rng` (an `Rng`) or `hash01` of fixed inputs.
  Never use `Math.random`, `Date`, or iteration order that can change.
- `st.pop` is the sum of `capacity(b)` over buildings. **It must never go down
  during growth.** Anything that removes homes must put at least as many back:
  `tryUpgrade` (farm → house), `splitHome`, `retireKind`.
- Changing anything in growth changes every city after that point. That's fine
  for a feature, but **append new `SPECIALS` at the end** of `tiers.js`, so that
  older landmarks keep their order and their places.

Before changing growth, placement, a model or the renderer, read its section of
`ARCHITECTURE.md`: Growth (terrain, grid, one step, size limits), Placing landmarks
(`placeSpecial` flags, scoring, what a landmark may knock down), When things appear,
Models, **Recipe: add a landmark or building**, Renderer.

## Pitfalls

- `figures.js` → `hashN(v) % 3` is badly skewed for variant values. Use
  `mix(v + k * 7919)` (`parts.js`) instead.
- Floating-point ties: models are merged per chunk, so coplanar faces z-fight.
  Offset by ≥ 0.002 (the `zfight` check finds them).
- A landmark that never fits retries with back-off forever. If a new spec "never
  appears", run `node tools/why.mjs <seed> <biome> <kind>` to see what turns its
  lots down, then check its lot rules (`faceRoad` without a road, `woods` in the
  desert, a reserved site).
- `growTo` must give the same state whether you arrive growing or shrinking.
  Never keep state outside `st` that steps depend on.

## Testing (`tools/`)

Setup once: `npm ci --prefix tools` (three, pinned to the CDN version, and
puppeteer with its own Chrome in `tools/.cache`). Run from `games/tinycity`:

| Command | When | What |
|---|---|---|
| `node tools/test.mjs` | **after every change** (seconds) | Checks only what uncommitted changes touch. `growth.js`/`tiers.js`: 4 cities, one per terrain. `models.js`, `parts.js`, `src/kinds/`: the kinds whose code or entry changed (found from the diff; a shared helper counts for every kind that uses it, in any file; an entry also checks growth). |
| `node tools/test.mjs heavy` | **before a push, or when asked** (minutes) | 20 cities with a random walk up and down; every kind, 12 variants; geometry hash per kind and state fingerprints per city against the last heavy run (`tools/out/`; proves a refactor changed nothing). Growth results are cached by a hash of `growth.js`, `tiers.js`, `rng.js`, the kind entries' growth fields and the checks, so unchanged cities aren't regrown (`--fresh` regrows). |
| `node tools/where.mjs <name…> [-d2]`, `--list <file>` | before reading code | A function, const or kind: its file:line range, the helpers it calls from its file or imports (with ranges), who uses it, and for a kind its entry and facts, for a part who draws it. Reads the code and `SPECIALS` on every run, so it needs no refresh; only counts and spacing come from `previews/catalog.json` (marked when older than `tiers.js`/`growth.js`). `--list`: every top-level declaration in a file (`--list parks.js` works). |
| `node tools/why.mjs <seed> <biome> <kind> [pop]` | a landmark never placed | Counts why each candidate lot was turned down, at its first and last try. |
| `node tools/release.mjs [--push]` | making a version | Everything in "One version per push" above. |
| `node tools/shot.mjs '<link>' [N,E,S,W]` | page or drawing changes, bug links | Screenshots of the view; `--model=kind:w:h:v,…` for turntables. Look at `tools/out/sheet.png` (one picture). |

Options: `--kinds=a,b`, `--only=growth|models`, `--all`, `--since=REF`, `--fresh`, `-v`.
Output is one line per check; `WARN` lines don't fail. What the checks catch:
population dropping in any step, different states up and down, dead-end bridges,
lots off the street grid, model errors, z-fighting, parts outside the lot (allowed
for `OVERHANG_OK` kinds in `tools/lib/kinds.mjs`), landmarks never placed.

Model checks run in Node, not Chrome: `getModel` builds geometry and draws
nothing; `tools/lib/node-hooks.mjs` resolves `three` and adds test hooks in memory
(the game code on disk is never changed). Never Firefox.
