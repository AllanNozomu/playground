# TinyCity decisions

Why things are the way they are, one line each, newest first. Add a line in the
same commit as the decision. Read this before changing something that looks
deliberate. What changed is in `git log`; this file is about **why**.

| Date | Decision | Why | Commit |
|---|---|---|---|
| 2026-12-13 | No separate `factory` kind: factories are only the grown `industry` (its "Factory" style draws with `factoryShed`). | Two fixed 1x1 factories next to hundreds of grown industry lots with the same look were confusing; removing them changes cities from 2.5k. | "remove the factory kind" |
| 2026-12-13 | Versions are made by a local script, `tools/release.mjs`, not CI or a git hook. | The user pushes without spending Claude time; CI would have to commit previews back, and a pre-push hook would slow every agent pushing to the shared repo. | "release script" |
| 2026-12-12 | Tests live in `tools/`, in two tiers: quick after every change, heavy before a push or when asked. Model checks run in Node, not Chrome. | Scratchpad scripts kept getting wiped; full runs took minutes of every core; models build geometry and draw nothing, so a browser only added cost. Node and Chrome geometry checked byte-identical. | "quick and heavy checks in tools/" |
| 2026-12-12 | One version per push (`src/version.js`, tags `tinycity-vN`), with a player-facing `CHANGELOG.md`; this file keeps the why. Old pushes v1–v4 not written up. | The user wants to know what each push changed; git lists commits, not changes a player sees. Backfilling ~50 old commits would cost ~10–15k tokens for little use. | "versions, changelog, docs clean-up" |
| 2026-12-12 | `CATALOG.md` is generated (`tools/catalog.mjs`), never hand-written; `MODELS-AND-TESTS.md` removed. | A hand-kept list of kinds goes stale with every change. The notes file was analysis now covered by `TODO.md` (P3), `CLAUDE.md` → Testing and this file; it stays in git history (540de9c). Measured: quick checks take seconds, heavy ~1.5 min (was ~5.5 min per change). | "versions, changelog, docs clean-up" |
| 2026-12-12 | The roundabout is a hexagon with flat sides along the highway; each access is a street beside the carriageway plus one diagonal onto it. | The user's design: reads as a street junction, and the cross street meets a flat side square on. | 8aac91f |
| 2026-12-12 | The highway takes the three tiles around a road line (`S G G H X H G G S`); the road line itself is the grass median and is never built. | The old two-tile corridor left no room for the roundabout; this frees the lots beside each carriageway at the junction. | 8d6a9da |
| 2026-12-12 | A 2x1 house faces a long side if a street runs along it, otherwise a short end with a "deep" model; L houses turn the garage wing to the street. | Every house must face a street (user's rule); 28 of 104 family houses faced none. | d3f7e86 |
| 2026-12-12 | Road bridges change style with population: wood, stone, concrete from 4k / 15k / 60k, steel truss for long or some crossings; each bridge shifted by a hash of its line. | The first bridges appear around 2k, so earlier thresholds skipped wood; the hash keeps a city from switching all at once. | e4157e9 |
| 2026-12-12 | The suspension bridge (120k) spans the best river crossing and owns no tiles. | A bridge over water can't take a normal lot; it replaces the road bridge there. | e4157e9 |
| 2026-12-12 | Natural lakes: one on plains and snow, three small ones in the desert, none on the beach; reserved so roads go round them. | Variety on inland maps; the beach already has the sea. | 8eb7944 |
| 2026-12-12 | Lumber camps (40) and sawmills (300) retire at 6k and 20k and become houses. | Early-town industry that a big city wouldn't keep; retiring rehouses so population never drops. | 8eb7944 |
| 2026-12-12 | Fire and police 2x2 models are new headquarters (60k, 80k), added next to the three 2x1 stations each, not a growth stage that replaces one. | The user asked to keep the existing models and sizes. A big city having more stations matches how the 2x1 ones are already repeated. | "post office, fire and police headquarters" |
