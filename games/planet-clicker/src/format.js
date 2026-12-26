export const SUFFIXES = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];

// 999 -> "999", 1234 -> "1.23K". Rounds down, so a price never looks affordable early.
export function fmt(n) {
  if (n < 1000) return String(Math.floor(n));
  let i = 0;
  while (n >= 1000 && i < SUFFIXES.length - 1) { n /= 1000; i++; }
  if (n >= 1000) return (n * 1000 ** i).toExponential(2);
  const digits = n < 10 ? 2 : n < 100 ? 1 : 0;
  const p = 10 ** digits;
  return (Math.floor(n * p) / p).toFixed(digits) + SUFFIXES[i];
}

// For amounts that can be fractional: up to two decimals below 100 (1.15, 1.5, 2).
// The tiny extra keeps 1.15 * 100 = 114.99999999999999 from showing as 1.14. Above, the same.
export const fmtSmall = (n) => (n < 100 ? String(Math.floor(n * 100 + 1e-6) / 100) : fmt(n * (1 + 1e-12)));

// Seconds: 105 -> "1:45", 9.2 -> "10s"
export function clock(seconds) {
  const s = Math.ceil(seconds);
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
