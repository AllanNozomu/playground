// Node module hooks for the checks (the game code itself is never changed on disk).
// - `three` and `three/addons/...` are bare imports that only the page's import map
//   resolves (to the CDN); here they resolve from tools/node_modules, same version.
// - With `zfight` in the hook data, getModel calls globalThis.__zf(B, b) just
//   before building, so the z-fighting scan can see every part.
// - With `steps`, City.growTo calls globalThis.__step(st, popBefore) after every
//   step, so the growth checks can see every step, not just each target.
// - With `why`, placeSpecial calls globalThis.__whyStart(spec, st) as it begins and
//   globalThis.__why(reason) each time it turns a lot down (tools/why.mjs).
const TOOLS = new URL('../', import.meta.url).href;
let zfight = false, steps = false, why = false;

export function initialize(data) { zfight = !!data?.zfight; steps = !!data?.steps; why = !!data?.why; }

const patch = (src, at, add, what) => {
  if (!src.includes(at)) throw new Error(`node-hooks: "${at.trim()}" not found; update the ${what} hook`);
  return src.replace(at, add);
};

export async function resolve(spec, ctx, next) {
  if (spec === 'three' || spec.startsWith('three/')) return next(spec, { ...ctx, parentURL: TOOLS });
  return next(spec, ctx);
}

export async function load(url, ctx, next) {
  const r = await next(url, ctx);
  if (zfight && url.endsWith('/src/models.js'))
    return { ...r, source: patch(String(r.source), '  m = B.build();', '  if (globalThis.__zf) globalThis.__zf(B, b);\n  m = B.build();', 'zfight') };
  if (steps && url.endsWith('/src/growth.js'))
    return { ...r, source: patch(String(r.source), '      step(st);\n', '      step(st);\n      globalThis.__step?.(st, p);\n', 'step') };
  if (why && url.endsWith('/src/growth.js')) {
    let src = patch(String(r.source), 'function placeSpecial(st, spec, n) {\n', 'function placeSpecial(st, spec, n) {\n  globalThis.__whyStart(spec, st);\n', 'why');
    // Each place placeSpecial turns a lot down, with the reason to count.
    for (const [at, reason] of [
      ['(onLattice(X, Y) && !between && !shore)) { ok = false; break; }', "st.water[t] ? 'water in the lot' : st.road[t] ? 'a road in the lot' : st.reserved[t] ? 'reserved land in the lot' : 'a future road line in the lot'"],
      ['if (!clearable) { ok = false; break; }', "'a building it may not clear: ' + o.kind"],
      ['if (!nearRoad && spec.needsRoad !== false) continue;', "'no road beside it'"],
      ['if (spec.faceRoad && !nearLong) continue;', "'no road along a long side'"],
      ['if (spec.water && wet[wetSide] < Math.min(2, w, h)) continue;', "'too little water along its sides'"],
      ['if (spec.water && w !== h && wetSide % 2 !== (w >= h ? 0 : 1)) continue;', "'water only along a short side'"],
      ['if (spec.sea && wet[wetSide] < (DIRS[wetSide][0] ? h : w)) continue;', "'sea along only part of its front'"],
      ['if (hb && (x !== hb.x || y !== hb.y || w !== hb.w || h !== hb.h)) continue;', "'not its harbour lot'"],
      ['if (spec.dock && (wet[wetSide] < 3 || wetSide % 2 !== (w >= h ? 0 : 1))) continue;', "'no water along a long side'"],
    ]) {
      const out = at.endsWith('continue;') ? at.replace(/continue;$/, `{ globalThis.__why(${reason}); continue; }`)
        : at.replace('{ ok = false;', `{ globalThis.__why(${reason}); ok = false;`);
      src = patch(src, at, out, 'why');
    }
    return { ...r, source: src };
  }
  return r;
}
