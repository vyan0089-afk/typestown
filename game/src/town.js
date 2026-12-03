// TYPESTOWN — town.js
// One job: the game state machine. Days, the tray, building, upkeep,
// production, contracts, the keystone, and win/lose. No DOM, no sound —
// it reports what happened through return values and onEvent, and render.js
// and audio.js turn those into sights and sounds.
//
// The day, in order:
//   Dawn (days 2-7): upkeep — every building eats 1 tile from the tray.
//     Short on tiles? The smallest buildings crumble and their tiles return.
//   Draw: the tray tops up to 12 tiles from the syllable bag.
//   Build phase: spell catalogue words from the tray, as many as you can.
//   End Day: buildings produce tiles (Scrabble value, keystone doubles);
//     the ledger is written; a new day begins (or the game ends).
// Win: townsfolk reach 100 at any moment. Lose: Day 7 ends below 100.
//
// v3: each run draws its own catalogue — 75 of the pool's 105 words,
// seeded (drawCatalogue in letters.js) — so no two towns spell alike, and
// the bag, the contracts and the playable guarantee all use the drawn
// catalogue, never the whole pool. And the Day 1 tray is guaranteed to
// hold an echo pair (ensureEchoPair), so the twist is playable from the
// first day instead of only late in an optimal run.

import { GAME, KEYSTONES, CONTRACT_POOL, CONTRACT_BONUS_TILES, CONTRACT_BONUS_FOLK, ECHO_BONUS_TILES, DRAW } from './config.js';
import { BUILDINGS, BY_NAME, buildBag, drawCatalogue, spellFromTray, missingSyllables } from './letters.js';
import { mulberry32, shuffled } from './random.js';

export function createGame(seed = GAME.seed) {
  let rng = mulberry32(seed);
  let refundSeq = 0; // keeps refunded tiles' ids unique (two refunded
  // buildings may share a syllable; ids must never collide, or build()
  // would remove both tiles when it spends one).
  const game = {
    seed,
    day: 1,
    phase: 'build', // 'build' | 'over'
    tray: [],
    bag: [],
    lots: Array(GAME.lots).fill(null), // each lot: { building, builtDay } | null
    folk: 0,
    folkFromContracts: 0,
    contracts: [], // { word, fulfilled, bonusTiles, bonusFolk }
    keystone: KEYSTONES[0],
    ledger: null, // last End Day report
    result: null, // { won, folk, day } once over
    best: 0,
    muted: false,
    paused: false,
    builtCount: 0,
    // v2 ECHO: syllables already used today, and today's echo tally. A build
    // that reuses one of these syllables echoes: +ECHO_BONUS_TILES tiles at
    // once. Both reset at the start of each new day.
    echoSyllables: new Set(),
    echoesToday: { count: 0, tiles: 0 },
    // v3: echoes across the whole game (for the end screen).
    echoesTotal: 0,
    // v3: this run's drawn catalogue (75 of the pool's 105, seeded) and its
    // name set. The bag, the contracts, the playable guarantee and the
    // build check all read these — never the whole pool.
    catalogue: [],
    catalogueSet: new Set(),
    onEvent: null,
  };

  try {
    game.best = Number(localStorage.getItem('typestown-best') || 0) || 0;
  } catch {
    game.best = 0;
  }

  function emit(type, data) {
    if (game.onEvent) game.onEvent(type, data || {});
  }

  // Rebuild the bag when it runs dry: all syllables again, minus the tiles
  // currently in the tray or locked inside buildings. Deterministic. v3: the
  // bag is built from this run's drawn catalogue, so the tray only ever
  // holds tiles this town can spell with.
  function ensureBag() {
    if (game.bag.length > 0) return;
    const inPlay = new Set(game.tray.map((t) => t.id));
    for (const lot of game.lots) {
      if (lot) for (const s of lot.building.syllables) inPlay.add(s);
    }
    const fresh = buildBag((arr) => shuffled(arr, rng), game.catalogue);
    game.bag = fresh.filter((t) => !inPlay.has(t.id));
  }

  function drawTiles(n) {
    const drawn = [];
    for (let i = 0; i < n; i++) {
      ensureBag();
      if (game.bag.length === 0) break;
      drawn.push(game.bag.pop());
    }
    game.tray.push(...drawn);
    return drawn;
  }

  function drawContracts() {
    const built = new Set(game.lots.filter(Boolean).map((l) => l.building.name));
    // v3: contracts come from this run's drawn catalogue. The curated pool
    // goes first; if the draw left fewer than two of them in, drawn 2- and
    // 3-syllable words fill the gap, so a day never runs out of orders.
    const inDraw = CONTRACT_POOL.filter((w) => game.catalogueSet.has(w));
    const extra = game.catalogue
      .filter((b) => b.syllables.length >= 2 && !CONTRACT_POOL.includes(b.name))
      .map((b) => b.name);
    const pool = [...shuffled(inDraw, rng), ...shuffled(extra, rng)].filter((w) => !built.has(w));
    const picked = pool.slice(0, 2);
    game.contracts = picked.map((word) => {
      const b = BY_NAME.get(word);
      return {
        word,
        fulfilled: false,
        bonusTiles: CONTRACT_BONUS_TILES,
        bonusFolk: CONTRACT_BONUS_FOLK[b.syllables.length] ?? 4,
      };
    });
  }

  // Words this run can spell right now (drawn catalogue, spellable from
  // the tray). Built words are included — duplicates are allowed.
  function affordableWords() {
    return game.catalogue.filter((b) => spellFromTray(b.name, game.tray) !== null);
  }

  function echoPairExists() {
    const afford = affordableWords();
    for (let i = 0; i < afford.length; i++) {
      for (let j = i + 1; j < afford.length; j++) {
        if (afford[i].syllables.some((s) => afford[j].syllables.includes(s))) return true;
      }
    }
    return false;
  }

  // Tiles the currently affordable words need (by id) — never swapped out,
  // so a guarantee never breaks a word the player already has.
  function protectedTileIds() {
    const ids = new Set();
    for (const b of affordableWords()) {
      const spell = spellFromTray(b.name, game.tray);
      if (spell) for (const id of spell) ids.add(id);
    }
    return ids;
  }

  // Swap the missing syllables of `word` into the tray, replacing only tiles
  // outside `keep` (the displaced tiles go back to the bag, as in v2's
  // ensurePlayable). Returns true when the word is affordable afterwards.
  function swapInWord(word, keep) {
    const free = game.tray.map((t) => t.text);
    const missing = [];
    for (const s of word.syllables) {
      const idx = free.indexOf(s);
      if (idx === -1) missing.push(s);
      else free.splice(idx, 1);
    }
    if (missing.length === 0) return true;
    const swappable = [];
    for (let i = 0; i < game.tray.length; i++) if (!keep.has(game.tray[i].id)) swappable.push(i);
    if (swappable.length < missing.length) return false;
    for (let k = 0; k < missing.length; k++) {
      game.bag.push(game.tray[swappable[k]]);
      game.tray[swappable[k]] = { text: missing[k], id: `${missing[k]}#gift-${game.day}-${word.name}-${k}` };
    }
    return spellFromTray(word.name, game.tray) !== null;
  }

  // v3: guarantee an ECHO pair. The twist is only real if a player can fire
  // it — v2's greedy bot found its first echo on Day 4, and v3's first
  // attempt at this guarantee failed on the canonical seed: its only
  // affordable word was BANK, whose syllable no other drawn word shares,
  // so no swap could pair it. The fix: if no affordable word has a partner,
  // build a fresh pair from the drawn catalogue — two unbuilt words sharing
  // a syllable, swapped in together. Returns the second word's name when a
  // swap happened, else null.
  function ensureEchoPair() {
    if (echoPairExists()) return null;
    const built = new Set(game.lots.filter(Boolean).map((l) => l.building.name));
    const missingOf = (b) => {
      const free = game.tray.map((t) => t.text);
      let missing = 0;
      for (const s of b.syllables) {
        const idx = free.indexOf(s);
        if (idx === -1) missing++;
        else free.splice(idx, 1);
      }
      return missing;
    };
    const byMissing = (list) => list
      .map((b) => ({ b, missing: missingOf(b) }))
      .filter((c) => c.missing > 0 && c.missing < c.b.syllables.length)
      .sort((a, c) => (a.missing - c.missing) || (a.b.syllables.length - c.b.syllables.length));
    // 1) Pair with an existing affordable word.
    for (const first of affordableWords()) {
      const cands = byMissing(game.catalogue.filter((b) => !built.has(b.name) && b.name !== first.name
        && b.syllables.some((s) => first.syllables.includes(s))));
      for (const { b } of cands) {
        if (swapInWord(b, protectedTileIds())) return b.name;
      }
    }
    // 2) No affordable word has a partner: swap in a fresh pair.
    const pool = game.catalogue.filter((b) => !built.has(b.name));
    for (const { b: w1 } of byMissing(pool)) {
      const partners = byMissing(pool.filter((b) => b.name !== w1.name
        && b.syllables.some((s) => w1.syllables.includes(s))));
      for (const { b: w2 } of partners) {
        if (swapInWord(w1, protectedTileIds()) && swapInWord(w2, protectedTileIds())) return w2.name;
      }
    }
    return null;
  }

  // v3: the opening — and each new day — offers a real choice, not one
  // word. While fewer than `count` unbuilt words are affordable, swap in
  // the cheapest missing word, preferring words that share a syllable with
  // a word already affordable (so the echo pair stays alive). Returns the
  // number of affordable unbuilt words.
  function ensureAffordable(count) {
    const built = new Set(game.lots.filter(Boolean).map((l) => l.building.name));
    let afford = affordableWords().filter((b) => !built.has(b.name));
    let guard = 0;
    while (afford.length < count && guard++ < 8) {
      const candidates = game.catalogue.filter((b) => !built.has(b.name) && !afford.includes(b));
      candidates.sort((a, b) => {
        const shares = (x) => (afford.some((f) => x.syllables.some((s) => f.syllables.includes(s))) ? 0 : 1);
        return shares(a) - shares(b) || a.syllables.length - b.syllables.length;
      });
      let swapped = false;
      for (const c of candidates) {
        if (swapInWord(c, protectedTileIds())) { swapped = true; break; }
      }
      if (!swapped) break;
      afford = affordableWords().filter((b) => !built.has(b.name));
    }
    return afford.length;
  }

  function townsfolk() {
    return game.lots.reduce((sum, lot) => sum + (lot ? lot.building.folk : 0), 0)
      + game.folkFromContracts;
  }

  function refreshFolk() {
    game.folk = townsfolk();
    if (game.folk > game.best) {
      game.best = game.folk;
      try { localStorage.setItem('typestown-best', String(game.best)); } catch { /* storage may fail */ }
    }
  }

  // --- upkeep at dawn -------------------------------------------------------
  // Every building eats 1 tile. Upkeep takes tiles that today's contracts do
  // NOT need first (oldest first), then contract tiles (oldest first).
  // If the tray is short, the smallest buildings crumble (lowest folk, then
  // oldest built) and their syllables return to the tray before payment.
  function dawnUpkeep() {
    const buildings = game.lots.filter(Boolean);
    const needed = buildings.length;
    if (needed === 0) return { paid: 0, crumbled: [] };
    const contractSyllables = new Set(game.contracts.flatMap((c) => BY_NAME.get(c.word).syllables));
    const crumbled = [];
    // Crumble smallest buildings until the tray can pay for the survivors.
    let survivors = buildings.length;
    while (survivors > game.tray.length && survivors > 0) {
      const standing = game.lots
        .map((lot, idx) => (lot ? { lot, idx } : null))
        .filter(Boolean)
        .sort((a, b) => (a.lot.building.folk - b.lot.building.folk) || (a.lot.builtDay - b.lot.builtDay));
      const victim = standing[0];
      const tiles = victim.lot.building.syllables.map((s) => ({ text: s, id: `${s}#refund-${refundSeq++}` }));
      game.tray.push(...tiles);
      game.lots[victim.idx] = null;
      crumbled.push(victim.lot.building.name);
      survivors--;
    }
    // Pay: take `survivors` tiles, non-contract tiles first, oldest first.
    const take = [];
    const tray = game.tray;
    const order = tray
      .map((t, i) => ({ t, i }))
      .sort((a, b) => (contractSyllables.has(a.t.text) ? 1 : 0) - (contractSyllables.has(b.t.text) ? 1 : 0) || (a.i - b.i));
    for (let k = 0; k < survivors && k < order.length; k++) take.push(order[k].i);
    take.sort((a, b) => b - a);
    for (const i of take) tray.splice(i, 1);
    refreshFolk();
    return { paid: survivors, crumbled };
  }

  // --- build ---------------------------------------------------------------
  // Building on an empty lot raises a new building. Building on a STANDING
  // lot REPLACES it: the old building's syllables return to the tray first
  // (so a replace can never soft-lock the game), then the new word is
  // spelled from the tray as usual.
  function build(word, lotIndex) {
    if (game.phase !== 'build') return { ok: false, reason: 'over' };
    const entry = BY_NAME.get(word);
    if (!entry) return { ok: false, reason: 'not-building', word };
    // v3: a real building that this run did NOT draw is not buildable here.
    if (!game.catalogueSet.has(word)) return { ok: false, reason: 'not-in-run', word };
    let idx = lotIndex;
    if (idx === undefined || idx === null) idx = game.lots.findIndex((l) => l === null);
    if (idx === -1 || idx === undefined || idx === null) return { ok: false, reason: 'no-lot', word };
    const replaced = game.lots[idx] ? game.lots[idx].building.name : null;
    let refundIds = [];
    if (replaced) {
      const refund = game.lots[idx].building.syllables.map((s) => ({ text: s, id: `${s}#refund-${refundSeq++}` }));
      refundIds = refund.map((t) => t.id);
      game.tray.push(...refund);
    }
    const used = spellFromTray(word, game.tray);
    if (!used) {
      // Replace failed: take back exactly this call's refunded tiles (the
      // old building stays standing — a failed replace costs nothing).
      if (replaced) game.tray = game.tray.filter((t) => !refundIds.includes(t.id));
      return { ok: false, reason: 'missing', word, missing: missingSyllables(word, game.tray) };
    }
    game.tray = game.tray.filter((t) => !used.includes(t.id));
    game.lots[idx] = { building: entry, builtDay: game.day };
    game.builtCount++;
    refreshFolk();
    let contract = null;
    const live = game.contracts.find((c) => c.word === word && !c.fulfilled);
    if (live) {
      live.fulfilled = true;
      game.folkFromContracts += live.bonusFolk;
      drawTiles(live.bonusTiles);
      refreshFolk();
      contract = live;
    }
    // v2 ECHO: the word reuses a syllable already used today? The press
    // echoes it — +ECHO_BONUS_TILES tiles, drawn at once. Then the word's
    // syllables join today's used set either way (the first use of a
    // syllable never echoes; only repeats do).
    // v3 RING-BACK: the repeated syllable is not spent twice — it rings
    // back into the tray, so an echo play visibly grows the tray by one
    // tile on top of the +2 drawn.
    let echo = null;
    const repeated = entry.syllables.find((s) => game.echoSyllables.has(s));
    if (repeated) {
      game.echoesToday.count++;
      game.echoesToday.tiles += ECHO_BONUS_TILES;
      game.echoesTotal++;
      drawTiles(ECHO_BONUS_TILES);
      game.tray.push({ text: repeated, id: `${repeated}#echo-${game.day}-${game.echoesToday.count}` });
      echo = { syllable: repeated, bonusTiles: ECHO_BONUS_TILES, returned: repeated };
    }
    for (const s of entry.syllables) game.echoSyllables.add(s);
    emit('build', { word, lot: idx, contract, replaced, echo });
    if (echo) emit('echo', { word, syllable: echo.syllable, bonusTiles: echo.bonusTiles });
    if (contract) emit('contract', { word, bonusTiles: contract.bonusTiles, bonusFolk: contract.bonusFolk });
    if (game.folk >= GAME.targetTownsfolk) {
      game.phase = 'over';
      game.result = { won: true, folk: game.folk, day: game.day };
      emit('win', game.result);
    }
    return { ok: true, word, lot: idx, contract, replaced, echo };
  }

  // --- end day ---------------------------------------------------------------
  function endDay() {
    if (game.phase !== 'build') return null;
    const detail = [];
    let produced = 0;
    for (const lot of game.lots) {
      if (!lot) continue;
      const doubled = lot.building.name.includes(game.keystone);
      const tiles = lot.building.production * (doubled ? 2 : 1);
      produced += tiles;
      detail.push({ name: lot.building.name, tiles, doubled });
    }
    drawTiles(produced);
    const ledger = { day: game.day, produced, detail, upkeep: null, crumbled: [], keystone: game.keystone, echoes: game.echoesToday.count, echoTiles: game.echoesToday.tiles };
    game.ledger = ledger;
    emit('end-day', ledger);
    if (game.day >= GAME.days) {
      game.phase = 'over';
      game.result = { won: game.folk >= GAME.targetTownsfolk, folk: game.folk, day: game.day };
      emit(game.result.won ? 'win' : 'lose', game.result);
      return ledger;
    }
    game.day++;
    game.keystone = KEYSTONES[(game.day - 1) % KEYSTONES.length];
    game.echoSyllables = new Set();
    game.echoesToday = { count: 0, tiles: 0 };
    drawContracts();
    const upkeep = dawnUpkeep();
    ledger.upkeep = upkeep.paid;
    ledger.crumbled = upkeep.crumbled;
    if (upkeep.crumbled.length > 0) emit('crumble', { names: upkeep.crumbled });
    const topUp = Math.max(0, GAME.traySize - game.tray.length);
    drawTiles(topUp);
    // v3: the echo pair and a real choice, after the top-up.
    ensureEchoPair();
    ensureAffordable(3);
    emit('new-day', { day: game.day, keystone: game.keystone, contracts: game.contracts.map((c) => c.word) });
    return ledger;
  }

  function start() {
    init();
    return game;
  }

  // Re-initialise IN PLACE (same object, so the renderer and input keep
  // working after a restart): fresh seed, empty town, Day 1.
  function reset(newSeed) {
    rng = mulberry32(newSeed);
    game.seed = newSeed;
    init();
    return game;
  }

  // Shared first-time + restart setup. onEvent and best survive a reset.
  function init() {
    game.day = 1;
    game.phase = 'build';
    game.tray = [];
    game.bag = [];
    game.lots = Array(GAME.lots).fill(null);
    game.folk = 0;
    game.folkFromContracts = 0;
    game.contracts = [];
    game.keystone = KEYSTONES[0];
    game.ledger = null;
    game.result = null;
    game.builtCount = 0;
    game.echoSyllables = new Set();
    game.echoesToday = { count: 0, tiles: 0 };
    game.echoesTotal = 0;
    // v3: draw this run's catalogue FIRST — the bag, the contracts and the
    // guarantees all read it. BUILDINGS order is kept for display.
    const drawn = drawCatalogue(rng, DRAW);
    game.catalogue = BUILDINGS.filter((b) => drawn.has(b.name));
    game.catalogueSet = new Set(game.catalogue.map((b) => b.name));
    try {
      game.best = Number(localStorage.getItem('typestown-best') || 0) || 0;
    } catch {
      game.best = 0;
    }
    game.bag = buildBag((arr) => shuffled(arr, rng), game.catalogue);
    drawContracts();
    drawTiles(GAME.traySize);
    // v3: Day 1 holds an echo pair and a real choice from the first draw.
    ensureEchoPair();
    ensureAffordable(3);
    emit('new-day', { day: 1, keystone: game.keystone, contracts: game.contracts.map((c) => c.word) });
  }

  game.build = build;
  game.endDay = endDay;
  game.start = start;
  game.reset = reset;
  game.spellFromTray = (word) => (game.catalogueSet.has(word) ? spellFromTray(word, game.tray) : null);
  game.missingSyllables = (word) => missingSyllables(word, game.tray);
  // v3: is this word in this run's drawn book?
  game.inCatalogue = (word) => game.catalogueSet.has(word);
  return game;
}

// Exported for tests: the catalogue entry for a word, or undefined.
export { BY_NAME };
