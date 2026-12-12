# TinyCity decisions

Why things are the way they are, one line each, newest first. Add a line in the
same commit as the decision. Read this before changing something that looks
deliberate. What changed is in `git log`; this file is about **why**.

| Date | Decision | Why | Commit |
|---|---|---|---|
| 2026-12-12 | Tests live in `tools/`, in two tiers: quick after every change, heavy before a push or when asked. Model checks run in Node, not Chrome. | Scratchpad scripts kept getting wiped; full runs took minutes of every core; models build geometry and draw nothing, so a browser only added cost. Node and Chrome geometry checked byte-identical. | "quick and heavy checks in tools/" |
| 2026-12-12 | Keep a decisions log, not a changelog. | Git already records what changed; the reasons are what gets lost and re-asked. | "quick and heavy checks in tools/" |
| 2026-12-12 | The roundabout is a hexagon with flat sides along the highway; each access is a street beside the carriageway plus one diagonal onto it. | The user's design: reads as a street junction, and the cross street meets a flat side square on. | 8aac91f |
| 2026-12-12 | The highway takes the three tiles around a road line (`S G G H X H G G S`); the road line itself is the grass median and is never built. | The old two-tile corridor left no room for the roundabout; this frees the lots beside each carriageway at the junction. | 8d6a9da |
| 2026-12-12 | A 2x1 house faces a long side if a street runs along it, otherwise a short end with a "deep" model; L houses turn the garage wing to the street. | Every house must face a street (user's rule); 28 of 104 family houses faced none. | d3f7e86 |
| 2026-12-12 | Road bridges change style with population: wood, stone, concrete from 4k / 15k / 60k, steel truss for long or some crossings; each bridge shifted by a hash of its line. | The first bridges appear around 2k, so earlier thresholds skipped wood; the hash keeps a city from switching all at once. | e4157e9 |
| 2026-12-12 | The suspension bridge (120k) spans the best river crossing and owns no tiles. | A bridge over water can't take a normal lot; it replaces the road bridge there. | e4157e9 |
| 2026-12-12 | Natural lakes: one on plains and snow, three small ones in the desert, none on the beach; reserved so roads go round them. | Variety on inland maps; the beach already has the sea. | 8eb7944 |
| 2026-12-12 | Lumber camps (40) and sawmills (300) retire at 6k and 20k and become houses. | Early-town industry that a big city wouldn't keep; retiring rehouses so population never drops. | 8eb7944 |
| — | New `SPECIALS` are appended at the end of `tiers.js`. | Growth is deterministic in that order; inserting earlier moves every later landmark. | — |
| — | Never push; commit locally with explicit paths. Test in headless Chrome, never Firefox. | The user reviews before pushing; other agents share the repo; Firefox files bug reports. | — |
