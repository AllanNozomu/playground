// Node module hooks for the checks (the game code itself is never changed on disk).
// - `three` and `three/addons/...` are bare imports that only the page's import map
//   resolves (to the CDN); here they resolve from tools/node_modules, same version.
// - With `zfight` in the hook data, getModel calls globalThis.__zf(B, b) just
//   before building, so the z-fighting scan can see every part.
// - With `steps`, City.growTo calls globalThis.__step(st, popBefore) after every
//   step, so the growth checks can see every step, not just each target.
const TOOLS = new URL('../', import.meta.url).href;
let zfight = false, steps = false;

export function initialize(data) { zfight = !!data?.zfight; steps = !!data?.steps; }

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
  return r;
}
