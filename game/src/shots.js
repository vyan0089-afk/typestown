// TYPESTOWN — shots.js
// One job: deterministic screenshot states. `?shot=start|play|build|win|end|late`
// (with `?seed=` overriding the default seed) drives the REAL game through
// its own public methods, so every screenshot is a real render of real play.
// No mock data, no fake state — the same code the player runs.
//
//   start — title / how-to overlay over a fresh Day 1 town (the cover is NOT
//           this one; the cover is `play`).
//   play  — mid-game: Day 2, several buildings standing, tray full, a live
//           contract, the keystone showing. (This is the cover.)
//   build — the spelling moment: a word assembled in the display, ready to
//           build, with the feedback line visible.
//   win   — the win overlay after a greedy bot plays to 100 townsfolk.
//   end   — the lose overlay after seven days of building nothing.
//   late  — v3: Day 6, the town nearly complete (90+ folk, most lots full),
//           one good word from 100. Used to shoot the lose-set's 4th frame:
//           the town so close you can feel it, instead of a fresh Day 1.

import { CONTRACT_BONUS_FOLK } from './config.js';

// The greedy bot: contracts first, then most townsfolk per lot — bigger
// words first when the folk-per-syllable ratio ties (the ratio is 4.0 for
// every size: 4/1 = 8/2 = 12/3 — so a tie-break on raw folk is what makes
// the bot prefer 3-syllable words over three 1-syllable ones, which is the
// right call: lots are the scarce resource, not syllables).
// v3: the bot reads this run's DRAWN catalogue (game.catalogue), never the
// whole pool — a word this town did not draw is not a move here. And it
// prefers words that would echo (+8): the bot plays the twist, the way a
// human who read the rules would.
export function rankedBuilds(game) {
  const contractWords = new Set(game.contracts.filter((c) => !c.fulfilled).map((c) => c.word));
  const affordable = game.catalogue.filter((b) => game.spellFromTray(b.name) !== null);
  affordable.sort((a, b) => {
    const score = (x) => (contractWords.has(x.name) ? 100 : 0) + x.folk + x.folk / x.syllables.length
      + (x.syllables.some((s) => game.echoSyllables.has(s)) ? 8 : 0);
    return score(b) - score(a);
  });
  return affordable;
}

export function bestBuild(game) {
  return rankedBuilds(game)[0] || null;
}

// Build one word into the best lot: an empty lot, or — when the town is
// full — replace the lowest-folk building with a better word. Without the
// replace, the bot stalls at ~88 folk (a full town of small words cannot
// reach 100) — the same lesson a human player must learn. Returns the
// build result, or null when no lot takes the word.
function placeBuild(game, b) {
  const empty = game.lots.findIndex((l) => l === null);
  if (empty !== -1) return game.build(b.name);
  const standing = game.lots
    .map((l, i) => ({ l, i }))
    .filter((x) => x.l)
    .sort((a, b2) => a.l.building.folk - b2.l.building.folk);
  const victim = standing[0];
  if (!victim || b.folk <= victim.l.building.folk) return null;
  return game.build(b.name, victim.i);
}

export function playDayGreedy(game, maxBuilds = 12) {
  let n = 0;
  let b;
  while (n < maxBuilds && (b = bestBuild(game))) {
    if (!placeBuild(game, b)?.ok) break;
    n++;
  }
  return n;
}

// v3: like playDayGreedy, but never build a word that would take the town
// to `cap` folk or more — the bot skips to the next-best word that fits.
// Used to reach a near-complete Day 6 town without accidentally winning on
// the way there.
export function playDayCapped(game, maxBuilds = 12, cap = 99) {
  const contractWords = new Set(game.contracts.filter((c) => !c.fulfilled).map((c) => c.word));
  let n = 0;
  while (n < maxBuilds) {
    const ranked = rankedBuilds(game);
    let placed = false;
    for (const b of ranked) {
      const empty = game.lots.findIndex((l) => l === null);
      let gain = b.folk;
      if (contractWords.has(b.name)) gain += CONTRACT_BONUS_FOLK[b.syllables.length];
      if (empty === -1) {
        const victim = game.lots
          .map((l, i) => ({ l, i }))
          .filter((x) => x.l)
          .sort((a, b2) => a.l.building.folk - b2.l.building.folk)[0];
        if (!victim || b.folk <= victim.l.building.folk) continue;
        gain -= victim.l.building.folk;
      }
      if (game.folk + gain >= cap) continue;
      if (!placeBuild(game, b)?.ok) continue;
      placed = true;
      break;
    }
    if (!placed) break;
    n++;
  }
  return n;
}

// v3: play capped days until Day 6 starts, without winning. Returns the
// Day 6 state, so the shot (and the tests) can check it: the target is
// 90+ folk with 11-12 lots standing.
export function playToLate(game, cap = 99) {
  while (game.phase === 'build' && game.day < 6) {
    playDayCapped(game, 12, cap);
    if (game.phase !== 'build') break;
    game.endDay();
  }
  return { day: game.day, folk: game.folk, standing: game.lots.filter(Boolean).length };
}

// Play whole days greedily until the game ends. Returns the result.
export function playToEnd(game) {
  while (game.phase === 'build') {
    playDayGreedy(game);
    if (game.phase !== 'build') break;
    game.endDay();
  }
  return game.result;
}

// Set up a screenshot state. `ui` is the shared input state (typed word,
// selected lot) so `build` can leave a word assembled in the display.
export function applyShot(game, ui, renderer, input) {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot') || 'start';
  if (shot === 'start') {
    renderer.showHowTo();
    return shot;
  }
  renderer.hideHowTo();
  if (shot === 'play') {
    playDayGreedy(game);
    game.endDay();
    playDayGreedy(game, 3);
    renderer.setMessage('Day 2 — the town is growing. Spell your next building.', 'info');
  } else if (shot === 'build') {
    // Build only 1 first: on the default seed the Day 1 tray holds four
    // spellable words, so building one leaves a word to assemble for the
    // shot. (v2 built 2 of 3; v3's tray holds 4, but the second build can
    // eat the tray's only copy of a syllable the third word needs, so 1
    // is the safe number — bestBuild then always finds an assemblable word.)
    playDayGreedy(game, 1);
    const next = bestBuild(game);
    if (next) {
      // Assemble the word from the tray (click-equivalent: mark the tiles).
      // spellFromTray returns the tile ids in syllable order.
      const used = game.spellFromTray(next.name) || [];
      ui.segments = next.syllables.map((syl, k) => {
        const idx = game.tray.findIndex((t) => t.id === used[k]);
        return { text: syl, tile: idx === -1 ? null : idx };
      });
      ui.typed = ui.segments.map((s) => s.text).join('');
      renderer.setMessage(`${next.name} is ready — press BUILD to raise it.`, 'ok');
    }
  } else if (shot === 'win') {
    playToEnd(game);
  } else if (shot === 'end') {
    while (game.phase === 'build') game.endDay(); // build nothing, seven days
  } else if (shot === 'late') {
    playToLate(game);
    renderer.setMessage('Day 6 — the town is nearly complete. One good word from 100.', 'info');
  }
  renderer.render();
  if (game.phase === 'over' && game.result) renderer.showEnd(game.result);
  return shot;
}
