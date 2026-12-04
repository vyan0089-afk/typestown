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

import { GAME, KEYSTONES, CONTRACT_POOL, CONTRACT_BONUS_TILES, CONTRACT_BONUS_FOLK, ENDLESS, STORM, MISSED_CONTRACT_TILE_COST, TOWNSFOLK, townNameFor, DISTRICTS, DISTRICT_LIST, SEASONS, EVENTS, DIFFICULTIES, UNLOCK_WORDS, ACHIEVEMENTS, RESIDENTS, PIP_LINES, PIP_STORM_LINE } from './config.js';
import { BUILDINGS, BY_NAME, buildBag, spellFromTray, missingSyllables, scrabbleValue } from './letters.js';
import { mulberry32, shuffled } from './random.js';

// Storm days (v5): one seeded storm day per game (day 3-5 in classic/daily;
// endless recurs every 7 days from the first). Exported so render.js can
// show the warning chip and the banner from the same rule.
// v6 item 12: EASY has no storms; HARD storms Days 2-4.
export function isStormDay(game, day) {
  if (game.difficulty === 'easy') return false;
  if (game.difficulty === 'hard') return [2, 3, 4].includes(day);
  if (!game.stormDay) return false;
  if (day === game.stormDay) return true;
  return game.mode === 'endless' && day > game.stormDay && (day - game.stormDay) % 7 === 0;
}

// Modes: 'classic' (7 days, first to 100), 'daily' (same rules, seed is
// today's date — one shared puzzle per day), 'endless' (no day cap, no
// 100-folk win; upkeep grows +1 tile per building every 7 days, and the
// town fades the dawn its last building crumbles). Streak = consecutive
// days with at least one contract fulfilled; fulfilling a contract pays
// +min(streak, 2) extra tiles on top of the flat bonus.
export function createGame(seed = GAME.seed, mode = 'classic', opts = {}) {
  let rng = mulberry32(seed);
  let refundSeq = 0; // keeps refunded tiles' ids unique (two refunded
  // buildings may share a syllable; ids must never collide, or build()
  // would remove both tiles when it spends one).
  const game = {
    seed,
    mode,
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
    bestDays: 0, // endless: most days survived
    streak: 0, // consecutive days with >= 1 contract fulfilled
    bestStreak: 0,
    contractFulfilledToday: false,
    stormDay: 0, // seeded (v5): the day the storm hits at dawn
    muted: false,
    paused: false,
    builtCount: 0,
    bestCombo: 0, // v6 item 14: best QUICK PRESS combo this run
    difficulty: 'normal', // v6 item 12 (Classic only; Daily/Endless force normal)
    target: GAME.targetTownsfolk, // v6 item 12: derived from difficulty in init()
    traySize: GAME.traySize, // v6 item 12: derived from difficulty in init()
    missedCost: MISSED_CONTRACT_TILE_COST, // v6 item 12: derived in init()
    stormExtra: STORM.extraPerBuilding, // v6 item 12: derived in init()
    redrawsLeftToday: 1, // v7: redraw ALLOWANCE per day (v6: one boolean) — the v6 defect (resumed run got a fresh redraw) is fixed by saving it
    redrawMaxToday: 3, // v7: tiles swapped per redraw (GIFT day: 5)
    comboRedrawGrantedToday: false, // v7: QUICK PRESS ×2 redraw, once per day
    bardRedrawGrantedToday: false, // v7: BARD 3-syllable redraw, once per day
    seasonRedrawGrantedToday: false, // v8: in-season order redraw, once per day
    season: '', // v6 item 10: Spring/Summer/Autumn/Winter (separate stream)
    bonusDistrict: '', // v6 item 10: the quarter in season (display-only)
    todayEvent: null, // v6 item 4: the day's event (null on Day 1)
    eventDeck: [], // v6 item 4: shuffled EVENTS, separate stream
    townName: '', // v6: one deterministic name per run, from the seed
    contractsFulfilled: 0, // v6: contracts fulfilled this run (lifetime)
    lifetime: null, // v6: { runs, wins, wordsBuilt, contractsFulfilled, bestFolk, totalDays, bestCombo }
    lifetimeRecorded: false, // guard: record the run exactly once at game over
    onEvent: null,
    catalogue: BUILDINGS, // v6 item 2: base 50 + unlocked words (fresh profile = base 50)
    byName: BY_NAME, // v6 item 2: same, as a Map
    unlocks: [], // v6 item 2: unlocked word names (localStorage typestown-unlocks)
    achievements: [], // v6 item 2: earned achievement ids (typestown-achievements)
    stamps: [], // v6 item 2: daily-completion dates YYYY-MM-DD (typestown-daily-stamps)
    rivalGains: [], // v6 item 5: the rival's daily folk gains (separate stream)
    pipLines: [], // v6 item 5: Pip's lines, shuffled per run (separate stream)
    residentsToday: [], // v6 item 5: { word, resident } who moved in today
    lossStats: { stormTiles: 0, missedContracts: 0, crumbled: 0 }, // v6 item 16: why the town faded
  };

  // v6 item 12: difficulty from opts — Classic only, Daily/Endless force
  // normal. (The tuning itself is derived in init().)
  if (mode === 'classic' && opts && DIFFICULTIES[opts.difficulty]) game.difficulty = opts.difficulty;

  // Lifetime record (v6): all-time stats across runs, in localStorage.
  // Read once per game object; written once, at game over.
  const LIFETIME_KEY = 'typestown-lifetime';
  function loadLifetime() {
    try {
      const raw = localStorage.getItem(LIFETIME_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && typeof p === 'object') {
          return {
            runs: p.runs | 0, wins: p.wins | 0, wordsBuilt: p.wordsBuilt | 0,
            contractsFulfilled: p.contractsFulfilled | 0, bestFolk: p.bestFolk | 0,
            totalDays: p.totalDays | 0, bestCombo: p.bestCombo | 0,
          };
        }
      }
    } catch { /* storage may fail */ }
    return { runs: 0, wins: 0, wordsBuilt: 0, contractsFulfilled: 0, bestFolk: 0, totalDays: 0, bestCombo: 0 };
  }
  game.lifetime = loadLifetime();
  function recordLifetime(result) {
    if (game.lifetimeRecorded) return;
    game.lifetimeRecorded = true;
    const l = game.lifetime;
    l.runs += 1;
    if (result.won) l.wins += 1;
    l.wordsBuilt += game.builtCount;
    l.contractsFulfilled += game.contractsFulfilled;
    l.bestFolk = Math.max(l.bestFolk, result.folk);
    l.totalDays += result.day;
    l.bestCombo = Math.max(l.bestCombo, game.bestCombo); // v6 item 14
    game.lifetime = l;
    try { localStorage.setItem(LIFETIME_KEY, JSON.stringify(l)); } catch { /* storage may fail */ }
    recordDailyStamp(); // v6 item 2: a finished Daily run stamps today
  }

  // --- honours: unlock words, achievements, daily stamps (v6 item 2) --
  // Profile-level, in localStorage, versioned (v6) — a stale or foreign
  // shape is ignored, never trusted. The bag stays base-50, so the tray
  // never changes; the catalogue is base 50 + unlocked words, appended
  // last. A fresh profile (no storage) sees exactly the base 50 — the
  // anchor never moves for a fresh profile.
  const UNLOCKS_KEY = 'typestown-unlocks';
  const ACHIEVEMENTS_KEY = 'typestown-achievements';
  const STAMPS_KEY = 'typestown-daily-stamps';
  function loadUnlocks() {
    try {
      const p = JSON.parse(localStorage.getItem(UNLOCKS_KEY) || 'null');
      if (p && p.v === 6 && Array.isArray(p.words)) {
        const known = new Set(UNLOCK_WORDS.map((w) => w.name));
        return p.words.filter((w) => known.has(w));
      }
    } catch { /* storage may fail */ }
    return [];
  }
  function loadAchievements() {
    try {
      const p = JSON.parse(localStorage.getItem(ACHIEVEMENTS_KEY) || 'null');
      if (p && p.v === 6 && Array.isArray(p.ids)) {
        const known = new Set(ACHIEVEMENTS.map((a) => a.id));
        return p.ids.filter((id) => known.has(id));
      }
    } catch { /* storage may fail */ }
    return [];
  }
  function loadStamps() {
    try {
      const p = JSON.parse(localStorage.getItem(STAMPS_KEY) || 'null');
      if (p && p.v === 6 && Array.isArray(p.dates)) {
        return p.dates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d));
      }
    } catch { /* storage may fail */ }
    return [];
  }
  function saveUnlocks() {
    try { localStorage.setItem(UNLOCKS_KEY, JSON.stringify({ v: 6, words: game.unlocks })); } catch { /* ignore */ }
  }
  function saveAchievements() {
    try { localStorage.setItem(ACHIEVEMENTS_KEY, JSON.stringify({ v: 6, ids: game.achievements })); } catch { /* ignore */ }
  }
  function saveStamps() {
    try { localStorage.setItem(STAMPS_KEY, JSON.stringify({ v: 6, dates: game.stamps })); } catch { /* ignore */ }
  }
  // The run catalogue: base 50 + unlocked words, derived with the same
  // stats formula as the base catalogue (folk by syllable count,
  // production = 1 + floor(scrabble / 5)).
  function buildCatalogue() {
    const extra = UNLOCK_WORDS.filter((w) => game.unlocks.includes(w.name)).map((w) => {
      const score = scrabbleValue(w.name);
      return {
        ...w,
        score,
        folk: TOWNSFOLK[w.syllables.length] ?? 3,
        production: 1 + Math.floor(score / 5),
        key: w.name,
      };
    });
    game.catalogue = [...BUILDINGS, ...extra];
    game.byName = new Map(game.catalogue.map((b) => [b.name, b]));
  }
  function unlockWord(name, via) {
    if (game.unlocks.includes(name)) return false;
    game.unlocks.push(name);
    saveUnlocks();
    buildCatalogue();
    emit('unlock', { word: name, via });
    return true;
  }
  function checkUnlock(trigger) {
    const w = UNLOCK_WORDS.find((u) => u.trigger === trigger);
    if (w) unlockWord(w.name, trigger);
  }
  function grantAchievement(id) {
    if (game.achievements.includes(id)) return false;
    game.achievements.push(id);
    saveAchievements();
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    emit('achievement', { id, name: a?.name || id, text: a?.text || '' });
    return true;
  }
  // Daily stamps (v6 item 2): finishing a Daily run (win OR Day 7)
  // stamps today's date. 3 stamps in the last 7 days unlocks the first
  // still-locked unlock word ("the cheapest" = first in list order).
  function todayStamp() {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${m}-${day}`;
  }
  function recordDailyStamp() {
    if (game.mode !== 'daily') return;
    const today = todayStamp();
    if (!game.stamps.includes(today)) {
      game.stamps.push(today);
      saveStamps();
    }
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const recent = game.stamps.filter((s) => new Date(`${s}T12:00:00`).getTime() >= weekAgo).length;
    if (recent >= 3) {
      const next = UNLOCK_WORDS.find((w) => !game.unlocks.includes(w.name));
      if (next) unlockWord(next.name, 'stamps');
    }
  }
  // Win honours (v6 item 2): called from both win paths (build + End Day).
  function checkWinHonours(result) {
    grantAchievement('town-complete');
    checkUnlock('first-win');
    if (result.day <= 5) grantAchievement('early-press');
  }
  game.unlocks = loadUnlocks();
  game.achievements = loadAchievements();
  game.stamps = loadStamps();
  buildCatalogue();

  // --- save / resume (v6 item 17) ----------------------------------------
  // One save slot, localStorage `typestown-save-v6`, versioned (v6) — a
  // stale or foreign shape is ignored. Saved on every build + End Day;
  // deleted on game over, restart, or quit. Resume happens ONLY via the
  // menu's CONTINUE button, never automatically — a normal start is
  // always fresh, which keeps every old test green. The rng state is
  // saved too, so a resumed run draws the exact same sequence.
  // ?shot= never reads or writes a save (main.js sets game.shotMode).
  const SAVE_KEY = 'typestown-save-v6';
  function saveRun() {
    if (game.shotMode || game.phase !== 'build') return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        v: 7, seed: game.seed, mode: game.mode, difficulty: game.difficulty,
        day: game.day, tray: game.tray, bag: game.bag,
        lots: game.lots.map((l) => (l ? { name: l.building.name, builtDay: l.builtDay } : null)),
        folk: game.folk, folkFromContracts: game.folkFromContracts,
        contracts: game.contracts, keystone: game.keystone, streak: game.streak,
        stormDay: game.stormDay, builtCount: game.builtCount, ledger: game.ledger,
        rngState: rng.getState(), redrawsLeftToday: game.redrawsLeftToday, // v7: the allowance survives a resume (v6 defect fixed)
      }));
    } catch { /* storage may fail */ }
  }
  function clearSave() {
    if (game.shotMode) return;
    try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
  }
  function loadSave() {
    if (game.shotMode) return null;
    try {
      const p = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      if (!p || p.v !== 7) return null;
      if (!Number.isFinite(p.seed) || !['classic', 'daily', 'endless'].includes(p.mode)) return null;
      if (!Number.isInteger(p.day) || p.day < 1) return null;
      if (!Array.isArray(p.tray) || !Array.isArray(p.bag) || !Array.isArray(p.lots) || p.lots.length !== GAME.lots) return null;
      if (!Array.isArray(p.contracts)) return null;
      return p;
    } catch { return null; }
  }
  // Restore a save into the game — call AFTER reset() with the save's
  // seed/mode/difficulty, so the deterministic parts (season, event deck,
  // town name) already match. Lots whose building is gone (an unlock
  // word cleared from storage since the save) come back empty.
  function restoreSave(save) {
    game.day = save.day;
    game.tray = save.tray;
    game.bag = save.bag;
    game.lots = save.lots.map((l) => {
      if (!l) return null;
      const building = game.byName.get(l.name);
      return building ? { building, builtDay: l.builtDay } : null;
    });
    game.folkFromContracts = save.folkFromContracts;
    game.contracts = save.contracts;
    game.keystone = save.keystone;
    game.streak = save.streak;
    game.stormDay = save.stormDay;
    game.builtCount = save.builtCount;
    game.ledger = save.ledger || null;
    if (Number.isFinite(save.rngState)) rng.setState(save.rngState);
    game.phase = 'build';
    game.result = null;
    game.redrawsLeftToday = typeof save.redrawsLeftToday === 'number' ? save.redrawsLeftToday : 1; // v7: restored from the save (v6 gave a fresh redraw)
    refreshFolk(); // the source of truth; the saved folk should match it
    return game;
  }

  function bestKey() {
    if (game.mode === 'daily') return `typestown-best-daily-${game.seed}`;
    if (game.mode === 'endless') return 'typestown-best-endless';
    return 'typestown-best';
  }
  function bestStreakKey() {
    if (game.mode === 'daily') return `typestown-beststreak-daily-${game.seed}`;
    if (game.mode === 'endless') return 'typestown-beststreak-endless';
    return 'typestown-beststreak';
  }
  function loadStored() {
    try {
      game.best = Number(localStorage.getItem(bestKey()) || 0) || 0;
      game.bestStreak = Number(localStorage.getItem(bestStreakKey()) || 0) || 0;
      game.bestDays = game.mode === 'endless'
        ? Number(localStorage.getItem('typestown-best-endless-days') || 0) || 0
        : 0;
    } catch {
      game.best = 0;
      game.bestStreak = 0;
      game.bestDays = 0;
    }
  }
  loadStored();

  function emit(type, data) {
    if (game.onEvent) game.onEvent(type, data || {});
  }

  // Rebuild the bag when it runs dry: all syllables again, minus the tiles
  // currently in the tray or locked inside buildings. Deterministic.
  function ensureBag() {
    if (game.bag.length > 0) return;
    const inPlay = new Set(game.tray.map((t) => t.id));
    for (const lot of game.lots) {
      if (lot) for (const s of lot.building.syllables) inPlay.add(s);
    }
    const fresh = buildBag((arr) => shuffled(arr, rng));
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
    const pool = shuffled(CONTRACT_POOL, rng).filter((w) => !built.has(w));
    const picked = pool.slice(0, 2);
    game.contracts = picked.map((word) => {
      const b = game.byName.get(word); // v6 item 2: the run catalogue
      return {
        word,
        fulfilled: false,
        bonusTiles: CONTRACT_BONUS_TILES,
        bonusFolk: CONTRACT_BONUS_FOLK[b.syllables.length] ?? 4,
      };
    });
  }

  // Guarantee: at the start of every build phase at least one catalogue word
  // is spellable from the tray. If none is, take one random unbuilt word and
  // swap its syllables into the tray (the displaced tiles go back to the
  // bag). Without this a random draw can leave a whole day with no legal
  // move — a dead day is not a decision, it is a bug.
  function ensurePlayable() {
    const anySpellable = game.catalogue.some((b) => spellFromTray(b.name, game.tray) !== null); // v6 item 2
    if (anySpellable) return null;
    const built = new Set(game.lots.filter(Boolean).map((l) => l.building.name));
    const candidates = shuffled(game.catalogue.filter((b) => !built.has(b.name)), rng); // v6 item 2
    const word = candidates[0];
    if (!word) return null;
    const need = word.syllables.length;
    const displaced = game.tray.splice(0, need);
    game.bag.push(...displaced);
    word.syllables.forEach((s, i) => game.tray.push({ text: s, id: `${s}#gift-${game.day}-${i}` }));
    return word.name;
  }

  // --- neighbor bonuses (v6 item 6) --------------------------------------
  // The lots are a 4x3 grid (indices 0-11); orthogonal neighbours are
  // +-1 in the same row and +-4.
  // ANCHOR HISTORY (measured 4 Des, all on the default seed):
  //   v1: WELL +1 folk, MARKET +1 prod, FARM-MILL +1 prod -> WIN Day 5/101
  //       (was Day 7/112; d1 36->38, d2 56->59, d3 82->85, d4 90->93).
  //   v2: production-only (WELL/MARKET/FARM-MILL +1 prod) -> WIN Day 5/106
  //       (d1-d4 identical, but the extra tiles let the bot raise LIBRARY
  //       on Day 5). The anchor still moved.
  //   v3 (this one): ONLY the FARM-next-to-MILL pair gives +1 production
  //       ("fresh flour") — the rarest, most thematic pair. If this still
  //       moves the anchor, the item is CUT, not shrunk again.
  function neighborIndices(idx) {
    const out = [];
    const row = Math.floor(idx / 4);
    if (idx % 4 > 0) out.push(idx - 1);
    if (idx % 4 < 3) out.push(idx + 1);
    if (row > 0) out.push(idx - 4);
    if (row < 2) out.push(idx + 4);
    return out;
  }
  function neighborBonus(idx) {
    const lot = game.lots[idx];
    if (!lot) return { folk: 0, production: 0 };
    if (lot.building.name !== 'FARM') return { folk: 0, production: 0 };
    const names = new Set(neighborIndices(idx).map((i) => game.lots[i]?.building?.name).filter(Boolean));
    // v7 ATTEMPT (MARKET): a FARM next to a MARKET gains +1 production —
    // the market buys the farm's produce. (WELL +1 folk was CUT: it won
    // the default seed on Day 5.) Measured by the sweep; cut if it moves.
    return { folk: 0, production: (names.has('MILL') ? 1 : 0) + (names.has('MARKET') ? 1 : 0) };
  }

  // v8 ATTEMPT (WELL): a building next to a WELL is watered — it
  // crumbles LAST at dawn (the well keeps it standing). Measured by the
  // sweep; cut if it moves. The greedy bot never crumbles on the 8
  // sweep seeds (crumbled=0 on all of them, measured 4 Des), so the
  // protection can only fire for a human player in a storm squeeze —
  // the anchor cannot move through it. A Node unit check (test/well-check)
  // proves the protection reorders the victims.
  function isWellProtected(idx) {
    return neighborIndices(idx).some((i) => game.lots[i]?.building?.name === 'WELL');
  }

  function townsfolk() {
    return game.lots.reduce((sum, lot, idx) => sum + (lot ? lot.building.folk + neighborBonus(idx).folk : 0), 0)
      + game.folkFromContracts;
  }

  // --- rival + Pip (v6 item 5) -------------------------------------------
  // The rival's folk on a day = the sum of its daily gains (10-17/day).
  // On the default seed that lands ~90-98 by Day 7 — close to, but below,
  // the greedy 112. Narrative + benchmark ONLY, never a lose condition.
  function rivalFolk(day) {
    let total = 0;
    for (let i = 0; i < day; i++) total += game.rivalGains[i] ?? 13;
    return total;
  }
  // Pip's line for a day: the storm line on storm days, else the run's
  // shuffled lines in order (cycling after 7).
  function pipLine(day) {
    if (isStormDay(game, day)) return PIP_STORM_LINE;
    return game.pipLines[(day - 1) % game.pipLines.length] || PIP_LINES[0];
  }

  // --- events (v6 item 4) ------------------------------------------------
  // Day 1 is always event-free; from Day 2 the shuffled deck deals one
  // event per day (cycling in Endless). The deck order is seeded from a
  // separate stream, so the main game stream never moves.
  function eventForDay(day) {
    if (day < 2 || game.eventDeck.length === 0) return null;
    return game.eventDeck[(day - 2) % game.eventDeck.length];
  }

  // v7: the new day's event pays its (small, bot-safe) effect at dawn.
  // FAIR grants +1 redraw allowance; GIFT lets today's redraw swap up to
  // 5 tiles. Both are invisible to the greedy bot (it never redraws), so
  // the anchor cannot move — verified by the sweep after each addition.
  // v8: JAM lets today's redraw swap one FEWER tile (min 1) — the same
  // bot-safe shape: the bot never redraws, so the anchor cannot move.
  function applyDayEvent() {
    const ev = game.todayEvent;
    if (!ev) return;
    if (ev.id === 'FAIR') grantRedraw('FAIR');
    else if (ev.id === 'GIFT') {
      game.redrawMaxToday = 5;
      emit('day-event', { event: ev, effect: 'redraw-swap', amount: 5, icon: '🎪' });
    } else if (ev.id === 'JAM') {
      game.redrawMaxToday = Math.max(1, game.redrawMaxToday - 1);
      emit('day-event', { event: ev, effect: 'redraw-swap', amount: game.redrawMaxToday, icon: '🔧' });
    }
  }

  function refreshFolk() {
    game.folk = townsfolk();
    if (game.folk > game.best) {
      game.best = game.folk;
      try { localStorage.setItem(bestKey(), String(game.best)); } catch { /* storage may fail */ }
    }
    if (game.mode === 'endless' && game.day > game.bestDays) {
      game.bestDays = game.day;
      try { localStorage.setItem('typestown-best-endless-days', String(game.bestDays)); } catch { /* storage may fail */ }
    }
  }

  // --- upkeep at dawn -------------------------------------------------------
  // Every building eats `per` tiles (classic/daily: 1; endless: 1 + 1 per
  // extra week survived). Upkeep takes tiles that today's contracts do
  // NOT need first (oldest first), then contract tiles (oldest first).
  // If the tray is short, the smallest buildings crumble (lowest folk, then
  // oldest built) and their syllables return to the tray before payment.
  function dawnUpkeep() {
    const buildings = game.lots.filter(Boolean);
    const needed = buildings.length;
    if (needed === 0) return { paid: 0, crumbled: [], storm: isStormDay(game, game.day) };
    const per = (game.mode === 'endless'
      ? 1 + Math.floor((game.day - 1) / ENDLESS.upkeepExtraPerWeekEvery) * ENDLESS.upkeepExtraPerWeek
      : 1) + (isStormDay(game, game.day) ? game.stormExtra : 0); // v6 item 12: Hard +2
    const contractSyllables = new Set(game.contracts.flatMap((c) => game.byName.get(c.word).syllables)); // v6 item 2
    const crumbled = [];
    // Crumble smallest buildings until the tray can pay for the survivors.
    // v8: watered buildings (next to a WELL) crumble LAST — they sort
    // after every unprotected building, whatever their folk.
    let survivors = buildings.length;
    while (survivors * per > game.tray.length && survivors > 0) {
      const standing = game.lots
        .map((lot, idx) => (lot ? { lot, idx } : null))
        .filter(Boolean)
        .sort((a, b) => ((isWellProtected(a.idx) ? 1 : 0) - (isWellProtected(b.idx) ? 1 : 0)) || ((a.lot.building.folk + neighborBonus(a.idx).folk) - (b.lot.building.folk + neighborBonus(b.idx).folk)) || (a.lot.builtDay - b.lot.builtDay));
      const victim = standing[0];
      const tiles = victim.lot.building.syllables.map((s) => ({ text: s, id: `${s}#refund-${refundSeq++}` }));
      game.tray.push(...tiles);
      game.lots[victim.idx] = null;
      crumbled.push(victim.lot.building.name);
      survivors--;
    }
    // Pay: take `survivors * per` tiles, non-contract tiles first, oldest first.
    const take = [];
    const tray = game.tray;
    const order = tray
      .map((t, i) => ({ t, i }))
      .sort((a, b) => (contractSyllables.has(a.t.text) ? 1 : 0) - (contractSyllables.has(b.t.text) ? 1 : 0) || (a.i - b.i));
    for (let k = 0; k < survivors * per && k < order.length; k++) take.push(order[k].i);
    take.sort((a, b) => b - a);
    for (const i of take) tray.splice(i, 1);
    refreshFolk();
    // v6 item 16: why the town faded — storm tiles eaten, buildings lost.
    if (isStormDay(game, game.day)) game.lossStats.stormTiles += game.stormExtra * survivors;
    game.lossStats.crumbled += crumbled.length;
    return { paid: survivors * per, crumbled, storm: isStormDay(game, game.day) };
  }

  // --- redraw (v6 item 11; v7: allowance + GIFT) --------------------------
  // Once per day, swap up to `redrawMaxToday` tiles (3, or 5 on a GIFT
  // day): the marked ones (or the oldest when none are marked) go back to
  // the bag, the bag is reshuffled with the run rng, and fresh tiles are
  // drawn. The greedy bot never redraws, so the anchor cannot move; a
  // human player gets an out for a dead tray.
  function redraw(markedIds) {
    if (game.phase !== 'build') return { ok: false, reason: 'over' };
    if (game.redrawsLeftToday <= 0) return { ok: false, reason: 'used' };
    let swap = [];
    if (markedIds && markedIds.length > 0) {
      swap = game.tray.filter((t) => markedIds.includes(t.id)).slice(0, game.redrawMaxToday);
    } else {
      swap = game.tray.slice(0, game.redrawMaxToday);
    }
    if (swap.length === 0) return { ok: false, reason: 'empty' };
    const swapIds = new Set(swap.map((t) => t.id));
    game.tray = game.tray.filter((t) => !swapIds.has(t.id));
    game.bag.push(...swap);
    game.bag = shuffled(game.bag, rng);
    drawTiles(swap.length);
    game.redrawsLeftToday -= 1;
    emit('redraw', { count: swap.length });
    saveRun(); // v7: a spent redraw must survive a reload — otherwise the
    // resumed run gets the allowance back (the v6 defect in a new shape).
    return { ok: true, count: swap.length };
  }

  // v7: grant one extra redraw allowance (FAIR day, BARD 3-syllable build,
  // QUICK PRESS ×2). The greedy bot never redraws, so the sweep cannot
  // move. Emits 'redraw-granted' so the UI can toast it.
  function grantRedraw(reason) {
    game.redrawsLeftToday += 1;
    emit('redraw-granted', { reason });
    return game.redrawsLeftToday;
  }

  // --- build ---------------------------------------------------------------
  // Building on an empty lot raises a new building. Building on a STANDING
  // lot REPLACES it: the old building's syllables return to the tray first
  // (so a replace can never soft-lock the game), then the new word is
  // spelled from the tray as usual.
  function build(word, lotIndex) {
    if (game.phase !== 'build') return { ok: false, reason: 'over' };
    const entry = game.byName.get(word); // v6 item 2: the run catalogue
    if (!entry) return { ok: false, reason: 'not-building', word };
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
    // v7: BARD — a 3-syllable build on a Bard day earns +1 redraw
    // (once per day). Bot-safe: the greedy bot never redraws.
    if (game.todayEvent && game.todayEvent.id === 'BARD' && entry.syllables.length === 3 && !game.bardRedrawGrantedToday) {
      game.bardRedrawGrantedToday = true;
      grantRedraw('BARD');
    }
    // v6 item 5: a named resident moves in with every building.
    if (RESIDENTS[word]) game.residentsToday.push({ word, resident: RESIDENTS[word] });
    // v6 item 2: honours — first brick, and a full town (12/12 standing).
    grantAchievement('first-brick');
    if (game.lots.every(Boolean)) {
      grantAchievement('full-town');
      checkUnlock('full-town');
    }
    refreshFolk();
    let contract = null;
    const live = game.contracts.find((c) => c.word === word && !c.fulfilled);
    if (live) {
      live.fulfilled = true;
      // v6 item 2: honours — first order fulfilled.
      grantAchievement('first-order');
      checkUnlock('first-contract');
      game.folkFromContracts += live.bonusFolk;
      game.contractsFulfilled += 1; // v6: lifetime count
      // A live streak pays a little extra: +1 tile per streak day, capped
      // at +2. The streak itself only grows at End Day (see endDay), so
      // today's bonus uses the streak the player walked in with.
      live.bonusTiles += Math.min(game.streak, 2);
      game.contractFulfilledToday = true;
      // v8 ATTEMPT (season): fulfilling an order from the quarter in
      // season earns +1 redraw (once per day). Bot-safe: the greedy bot
      // never redraws, so the sweep cannot move. Measured by the sweep;
      // cut if it moves.
      if (DISTRICTS[word] === game.bonusDistrict && !game.seasonRedrawGrantedToday) {
        game.seasonRedrawGrantedToday = true;
        grantRedraw('SEASON ORDER');
      }
      drawTiles(live.bonusTiles);
      refreshFolk();
      contract = live;
    }
    emit('build', { word, lot: idx, contract, replaced });
    if (contract) emit('contract', { word, bonusTiles: contract.bonusTiles, bonusFolk: contract.bonusFolk });
    // Classic/daily: reaching 100 townsfolk wins at once. Endless has no
    // win — 100 is just a number on the way to a longer run.
    if (game.mode !== 'endless' && game.folk >= game.target) { // v6 item 12
      game.phase = 'over';
      game.result = { won: true, folk: game.folk, day: game.day };
      checkWinHonours(game.result); // v6 item 2
      recordLifetime(game.result); // v6: lifetime, exactly once
      emit('win', game.result);
    }
    // v6 item 17: save the run (or delete the save — the run is over).
    if (game.phase === 'over') clearSave();
    else saveRun();
    return { ok: true, word, lot: idx, contract, replaced };
  }

  // --- end day ---------------------------------------------------------------
  function endDay() {
    if (game.phase !== 'build') return null;
    const ev = game.todayEvent; // v6 item 4: the event of the day ending
    const detail = [];
    let produced = 0;
    let neighborTiles = 0;
    for (let li = 0; li < game.lots.length; li++) {
      const lot = game.lots[li];
      if (!lot) continue;
      const doubled = lot.building.name.includes(game.keystone);
      const bonus = neighborBonus(li).production;
      const tiles = (lot.building.production + bonus) * (doubled ? 2 : 1);
      produced += tiles;
      neighborTiles += bonus * (doubled ? 2 : 1);
      detail.push({ name: lot.building.name, tiles, doubled, neighborBonus: bonus });
    }
    // v6 item 10 (CUT, anchor): the season's quarter was meant to pay a
    // production bonus — per-building +1 moved the default seed to WIN
    // Day 5/106, and even a FLAT +1 tile/day still did (Day 5/106; seed
    // 42 Day 6/104 -> 108). Any extra tile tips the Day-5 LIBRARY build,
    // so the production effect is CUT. v8: the season pays a redraw
    // instead (in-season order -> +1 redraw, once a day, in build()) —
    // a redraw is invisible to the greedy bot, so the anchor cannot move.
    // The season stays cosmetic otherwise: sun tint, season chip,
    // district chips, and the in-season district highlight in the
    // catalogue.
    drawTiles(produced);
    // v7 ATTEMPT (FAIR +1 tile): the fair day draws one extra tile at
    // end of day. v6 evidence says +1 tile/day moves the anchor — this
    // single-day version is measured by the sweep; cut if it moves.
    if (ev && ev.id === 'FAIR') drawTiles(1);
    // Missed town orders (v5): a contract left unfulfilled when the day
    // ends wastes a tile from the tray — the town ordered it and nobody
    // built it. Counted from the day just ended, before new contracts.
    const missed = game.contracts.filter((c) => !c.fulfilled).length;
    // v7 ATTEMPT (RAIN): on a Rainy Market day a missed town order wastes
    // NO tile — the rain keeps everyone indoors and the town forgives.
    // Measured by the sweep; cut if it moves the anchor.
    const wasted = ev && ev.id === 'RAIN' ? 0 : Math.min(missed * game.missedCost, game.tray.length); // v6 item 12: Easy 0
    if (wasted > 0) game.tray.splice(0, wasted);
    game.lossStats.missedContracts += missed; // v6 item 16: why the town faded
    const ledger = { day: game.day, produced, detail, upkeep: null, crumbled: [], keystone: game.keystone, missed, wasted, storm: false, stormWarning: isStormDay(game, game.day + 1), neighborTiles, season: game.season, bonusDistrict: game.bonusDistrict, event: ev, residents: game.residentsToday }; // v6 item 5: today's new residents
    game.ledger = ledger;
    game.residentsToday = []; // v6 item 5: tomorrow starts fresh
    emit('end-day', ledger);
    // Streak: a day counts when at least one contract was fulfilled.
    if (game.contractFulfilledToday) {
      game.streak += 1;
      if (game.streak > game.bestStreak) {
        game.bestStreak = game.streak;
        try { localStorage.setItem(bestStreakKey(), String(game.bestStreak)); } catch { /* storage may fail */ }
      }
      // v6 item 2: honours — a 3-day streak.
      if (game.streak === 3) {
        grantAchievement('streak-3');
        checkUnlock('streak-3');
      }
    } else {
      game.streak = 0;
    }
    game.contractFulfilledToday = false;
    if (game.mode !== 'endless' && game.day >= GAME.days) {
      game.phase = 'over';
      game.result = { won: game.folk >= game.target, folk: game.folk, day: game.day }; // v6 item 12
      if (game.result.won) checkWinHonours(game.result); // v6 item 2
      recordLifetime(game.result); // v6: lifetime, exactly once
      clearSave(); // v6 item 17: the run is over — no save to resume
      emit(game.result.won ? 'win' : 'lose', game.result);
      return ledger;
    }
    game.day++;
    game.redrawsLeftToday = 1; // v7: a new day, a new redraw allowance
    game.redrawMaxToday = 3;
    game.comboRedrawGrantedToday = false;
    game.bardRedrawGrantedToday = false;
    game.seasonRedrawGrantedToday = false;
    game.todayEvent = eventForDay(game.day); // v6 item 4: tomorrow's event
    applyDayEvent(); // v7: FAIR/GIFT pay at dawn
    game.keystone = KEYSTONES[(game.day - 1) % KEYSTONES.length];
    drawContracts();
    const upkeep = dawnUpkeep();
    ledger.upkeep = upkeep.paid;
    ledger.crumbled = upkeep.crumbled;
    ledger.storm = upkeep.storm;
    if (upkeep.storm) emit('storm', { day: game.day });
    if (upkeep.crumbled.length > 0) emit('crumble', { names: upkeep.crumbled });
    // Endless: the town fades the dawn its last building crumbles (folk 0
    // and no lots standing). A town that still stands keeps playing.
    if (game.mode === 'endless' && game.lots.every((l) => l === null) && game.folk === 0) {
      game.phase = 'over';
      game.result = { won: false, folk: 0, day: game.day, endless: true };
      recordLifetime(game.result); // v6: lifetime, exactly once
      clearSave(); // v6 item 17: the run is over — no save to resume
      emit('lose', game.result);
      return ledger;
    }
    // v6 item 16: honours — surviving a storm dawn (with a town standing
    // — an empty town endures nothing), and Endless Day 10.
    if (upkeep.storm && game.lots.some(Boolean)) {
      grantAchievement('storm-survivor');
      checkUnlock('first-storm');
    }
    if (game.mode === 'endless' && game.day === 10) {
      grantAchievement('endless-10');
      checkUnlock('endless-10');
    }
    const topUp = Math.max(0, game.traySize - game.tray.length); // v6 item 12
    drawTiles(topUp);
    ensurePlayable();
    emit('new-day', { day: game.day, keystone: game.keystone, contracts: game.contracts.map((c) => c.word) });
    saveRun(); // v6 item 17: the new day is saved
    return ledger;
  }

  function start() {
    init();
    return game;
  }

  // Re-initialise IN PLACE (same object, so the renderer and input keep
  // working after a restart): fresh seed, empty town, Day 1. A mode switch
  // (classic/daily/endless) comes with the reset.
  // v6 item 12: difficulty applies to Classic only — Daily/Endless force
  // normal. A missing difficulty keeps the current one (the menu choice).
  function reset(newSeed, newMode, newDifficulty) {
    rng = mulberry32(newSeed);
    game.seed = newSeed;
    if (newMode) game.mode = newMode;
    game.difficulty = game.mode === 'classic'
      ? (newDifficulty || game.difficulty || 'normal')
      : 'normal';
    init();
    return game;
  }

  // Shared first-time + restart setup. onEvent and best survive a reset.
  function init() {
    // v6 item 12: derive the tuning from the difficulty (Normal is
    // exactly v5.1 — the anchor never moves for Normal).
    const diff = DIFFICULTIES[game.difficulty] || DIFFICULTIES.normal;
    game.target = diff.target;
    game.traySize = diff.traySize;
    game.missedCost = diff.missedCost;
    game.stormExtra = diff.stormExtra;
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
    game.bestCombo = 0; // v6 item 14
    game.lossStats = { stormTiles: 0, missedContracts: 0, crumbled: 0 }; // v6 item 16
    game.streak = 0;
    game.contractFulfilledToday = false;
    game.townName = townNameFor(game.seed); // v6: deterministic, no rng
    // v6 item 10: season + bonus district from a SEPARATE rng stream, so
    // the main game stream (bag, contracts, storm) never moves.
    const seasonRng = mulberry32(game.seed ^ 0x5EA50000);
    game.season = SEASONS[Math.floor(seasonRng() * SEASONS.length)];
    game.bonusDistrict = DISTRICT_LIST[Math.floor(seasonRng() * DISTRICT_LIST.length)];
    game.contractsFulfilled = 0;
    // v6 item 4: the event deck is shuffled from a SEPARATE stream (the
    // main game stream never moves). Day 1 has no event.
    game.eventDeck = shuffled([...EVENTS], mulberry32(game.seed ^ 0xE7E70000));
    game.todayEvent = eventForDay(1); // null
    // v6 item 5: the rival's daily gains (10-17 folk/day) from a SEPARATE
    // stream — 60 days precomputed, so the curve never runs out in a
    // normal Endless run. And Pip's lines, shuffled per run.
    const rivalRng = mulberry32(game.seed ^ 0x51AB0000);
    game.rivalGains = Array.from({ length: 60 }, () => 10 + Math.floor(rivalRng() * 8));
    game.pipLines = shuffled([...PIP_LINES], mulberry32(game.seed ^ 0x9A9A0000));
    game.residentsToday = [];
    game.redrawsLeftToday = 1;
    game.redrawMaxToday = 3;
    game.lifetimeRecorded = false;
    loadStored();
    game.stormDay = game.difficulty === 'easy'
      ? 0 // v6 item 12: no storms on Easy
      : STORM.minDay + Math.floor(rng() * (STORM.maxDay - STORM.minDay + 1));
    game.bag = buildBag((arr) => shuffled(arr, rng));
    drawContracts();
    drawTiles(game.traySize);
    ensurePlayable();
    emit('new-day', { day: 1, keystone: game.keystone, contracts: game.contracts.map((c) => c.word) });
  }

  game.build = build;
  game.endDay = endDay;
  game.start = start;
  game.reset = reset;
  game.redraw = redraw; // v6 item 11
  game.grantRedraw = grantRedraw; // v7: FAIR / BARD / QUICK PRESS
  game.neighborBonus = neighborBonus; // v6 item 6 (lot cards, tests)
  game.isWellProtected = isWellProtected; // v8: WELL-adjacent = crumbles last
  game.rivalFolk = rivalFolk; // v6 item 5 (HUD chip, end screen)
  game.pipLine = pipLine; // v6 item 5 (Pip's line of the day)
  game.getSave = loadSave; // v6 item 17 (menu CONTINUE)
  game.clearSave = clearSave; // v6 item 17 (restart / quit / game over)
  game.restoreSave = restoreSave; // v6 item 17 (CONTINUE)
  game.spellFromTray = (word) => spellFromTray(word, game.tray);
  game.missingSyllables = (word) => missingSyllables(word, game.tray);
  return game;
}

// Exported for tests: the catalogue entry for a word, or undefined.
export { BY_NAME };
