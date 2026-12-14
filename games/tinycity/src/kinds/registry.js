// One entry per kind of building: what it is called, how growth treats it, the
// statistics row it counts in, and how its model is drawn. Each family file in
// src/kinds/ holds its kinds' model functions and calls defineKind for each, right
// after the function. growth.js, models.js, renderer.js and main.js read KINDS; the
// old per-file tables (REC, NOT_LANDMARK, FENCED, VISITORS, …) are made from it.
// No imports here, and none of three.js in the kind files: growth.js loads them in
// Node. When a kind appears (population, size, place) is SPECIALS in tiers.js, which
// stays one ordered list because the city's determinism depends on its order.
//
// Fields (all optional except model):
//   name       display name: a string, or (b) => string (by lot size). Default: the
//              kind with a capital letter.
//   landmark   false: not a landmark (not in the landmark list; growth lets it clear
//              less). Default true.
//   plain      growth: an ordinary building (homes, farms, industry, stores), not an
//              amenity that spread buildings keep their distance from.
//   rec        growth: neighbourhood recreation (parks, pitches, playgrounds), kept
//              REC_GAP apart and out of the industrial zone.
//   stat       statistics row label (main.js → STAT_GROUPS), or (b) => label(s).
//   lot        renderer ground under the lot: 'paved' or 'industrial'.
//   fence      a fence round the whole lot, open on the street side (perimeterFence):
//              { gate, booth (guarded gate), picket (white wood), rail, depth }.
//   visitors   people on open floor in the finished model (never in water or on top
//              of things); visitArea(b) → [x, z, w, d] narrows where (local frame).
//   swimmers   people in the model's water.
//   keepOut    (x, z) => true where people and amenities must not stand (model
//              coordinates, before the lot is turned).
//   amenities  kiosks and outdoor gyms on open floor: { kiosk, gym, paved (only on
//              paving, not grass), off(x, z) (centres to avoid, amenities only) }.
//   snowmen    how many snowmen on snow maps.
//   snow       false: no snow on its tops on snow maps (models.js → snowOn); the
//              model draws its own (fields).
//   key        (b) => model cache key, when the shape depends on more than kind,
//              variant and lot size (models.js → modelKey).
//   height     (b) => height for the grow-in animation (models.js → modelHeight).
//   model      (B, b) => draws the building into the Builder B (front faces +z).
export const KINDS = new Map();

export function defineKind(kind, entry) {
  if (KINDS.has(kind)) throw new Error(`defineKind: ${kind} defined twice`);
  if (typeof entry.model !== 'function') throw new Error(`defineKind: ${kind} has no model`);
  KINDS.set(kind, entry);
}

// Display name of a building or spec ({ kind, w, h }).
export function kindName(b) {
  const n = KINDS.get(b.kind)?.name;
  if (typeof n === 'function') return n(b);
  return n || b.kind.charAt(0).toUpperCase() + b.kind.slice(1);
}

// The statistics rows a building counts in.
export function statsOf(b) {
  const s = KINDS.get(b.kind)?.stat;
  if (!s) return [];
  const r = typeof s === 'function' ? s(b) : s;
  return Array.isArray(r) ? r : [r];
}

// Kinds whose entry has `field` set (truthy), or equal to `value`.
export const kindsWith = (field, value = undefined) =>
  [...KINDS].filter(([, e]) => (value === undefined ? e[field] : e[field] === value)).map(([k]) => k);
