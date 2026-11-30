// A small seeded random number generator (mulberry32): the same seed gives the same world,
// which is what makes the screenshot scenes repeatable.
export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A 32-bit avalanche hash, so callers can turn any integer (including a world seed) into a
// well-spread value without carrying the generator's internal state around. Returns uint32.
export function mix32(seed) {
  let x = seed >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  x ^= x >>> 16;
  return x >>> 0;
}

// Fisher-Yates over a copy: the caller's list is left untouched, and the same (list, seed)
// always produces the same order. Works for arrays and other iterables.
export function shuffle(list, seed = 0) {
  const out = Array.from(list);
  const random = createRandom(mix32(seed));
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}
