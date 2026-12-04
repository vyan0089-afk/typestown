// TYPESTOWN — random.js
// One job: small deterministic randomness (mulberry32 + Fisher-Yates shuffle)
// so a seeded game plays the same way every time. No other file rolls dice.

export function mulberry32(seed) {
  let a = seed >>> 0;
  const next = function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // v6: expose the stream state so a saved run can resume its exact
  // random sequence later. Reading/writing the state never changes a
  // draw — the sequence is identical with or without these accessors.
  next.getState = () => a;
  next.setState = (s) => { a = s >>> 0; };
  return next;
}

// Shuffle a copy of `arr` with the given rng. Returns the new array.
export function shuffled(arr, rng) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}
