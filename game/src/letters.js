// TYPESTOWN — letters.js
// One job: everything about words and tiles. Scrabble values, the derived
// stats of each catalogue word, the syllable bag, the tray, and the checks
// that decide whether a typed word can be built from the tray.
// No DOM, no game flow — town.js owns the flow, render.js owns the DOM.

import { CATALOGUE, TOWNSFOLK } from './config.js';

export const SCRABBLE = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1,
  M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4,
  X: 8, Y: 4, Z: 10,
};

// Scrabble value of a word: the sum of its letters. Derived, never typed.
export function scrabbleValue(word) {
  let total = 0;
  for (const ch of word) total += SCRABBLE[ch] ?? 0;
  return total;
}

// The catalogue with derived stats attached. One entry per building:
// { name, syllables, blurb, score, folk, production, key }
// production = 1 + floor(score / 5) tiles at End Day (keystone doubles it).
export const BUILDINGS = CATALOGUE.map((b) => {
  const score = scrabbleValue(b.name);
  return {
    ...b,
    score,
    folk: TOWNSFOLK[b.syllables.length] ?? 3,
    production: 1 + Math.floor(score / 5),
    key: b.name,
  };
});

export const BY_NAME = new Map(BUILDINGS.map((b) => [b.name, b]));

// All distinct syllable tiles in the catalogue.
export const SYLLABLES = [...new Set(BUILDINGS.flatMap((b) => b.syllables))];

// Build the syllable bag from a building list (default: the whole pool):
// every syllable appears 2 times, plus once more per catalogue word that
// uses it, so common syllables (ER, Y) are plentiful and rare ones (BRAR,
// PRINT) still show up. Returns a shuffled array of tiles; each tile is
// { text, id } with a unique id so the tray can track it.
// v3: the bag is built from the run's DRAWN catalogue, so the tray only
// ever holds tiles this town can actually spell with.
export function buildBag(shuffle, buildings = BUILDINGS) {
  const uses = new Map();
  for (const b of buildings) {
    for (const s of new Set(b.syllables)) uses.set(s, (uses.get(s) ?? 0) + 1);
  }
  const tiles = [];
  for (const s of [...new Set(buildings.flatMap((b) => b.syllables))]) {
    const count = 2 + (uses.get(s) ?? 0);
    for (let i = 0; i < count; i++) tiles.push({ text: s, id: `${s}#${i}` });
  }
  return shuffle(tiles);
}

// v3: draw a run's catalogue from the pool, seeded. `counts` maps syllable
// size -> how many to take (DRAW in config.js: 21/36/18 = 75). Each size is
// shuffled separately so the composition is guaranteed, then the drawn set
// is returned (the caller keeps BUILDINGS order for display).
export function drawCatalogue(rng, counts) {
  const picked = new Set();
  for (const size of [1, 2, 3]) {
    const group = BUILDINGS.filter((b) => b.syllables.length === size);
    const order = group.slice();
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = order[i]; order[i] = order[j]; order[j] = tmp;
    }
    for (let k = 0; k < Math.min(counts[size] ?? 0, order.length); k++) picked.add(order[k].name);
  }
  return picked;
}

// Can the tray (array of tiles) spell `word`? Returns the list of tile ids
// to consume, or null when a syllable is missing. Exact multiset match:
// a word needs each of its syllables present, once each.
export function spellFromTray(word, tray) {
  const entry = BY_NAME.get(word);
  if (!entry) return null;
  const free = tray.slice();
  const used = [];
  for (const syl of entry.syllables) {
    const idx = free.findIndex((t) => t.text === syl);
    if (idx === -1) return null;
    used.push(free[idx].id);
    free.splice(idx, 1);
  }
  return used;
}

// Which syllables of `word` are missing from the tray? (For the error line.)
export function missingSyllables(word, tray) {
  const entry = BY_NAME.get(word);
  if (!entry) return [];
  const free = tray.map((t) => t.text);
  const missing = [];
  for (const syl of entry.syllables) {
    const idx = free.indexOf(syl);
    if (idx === -1) missing.push(syl);
    else free.splice(idx, 1);
  }
  return missing;
}

// Segment a typed string against the tray for display: greedy longest match
// of tray syllables, left to right. Purely visual — validation happens on
// the whole word in town.js. Returns [{ text, ok }] chunks.
export function segmentTyped(typed, tray) {
  const free = tray.map((t) => t.text);
  const chunks = [];
  let rest = typed;
  while (rest.length > 0) {
    let best = null;
    for (const syl of free) {
      if (rest.startsWith(syl) && (!best || syl.length > best.length)) best = syl;
    }
    if (best) {
      chunks.push({ text: best, ok: true });
      free.splice(free.indexOf(best), 1);
      rest = rest.slice(best.length);
    } else {
      chunks.push({ text: rest, ok: false });
      rest = '';
    }
  }
  return chunks;
}
