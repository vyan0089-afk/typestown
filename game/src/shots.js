// TYPESTOWN — shots.js
// One job: deterministic screenshot states. `?shot=start|play|build|win|end`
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

// v6 item 2: the bot reads the RUN catalogue (base 50 + unlocked words),
// so an unlocked profile only ever grows stronger.
export function bestBuild(game) {
  const contractWords = new Set(game.contracts.filter((c) => !c.fulfilled).map((c) => c.word));
  const affordable = game.catalogue.filter((b) => game.spellFromTray(b.name) !== null);
  if (affordable.length === 0) return null;
  affordable.sort((a, b) => {
    const score = (x) => (contractWords.has(x.name) ? 100 : 0) + x.folk / x.syllables.length;
    return score(b) - score(a);
  });
  return affordable[0];
}

export function playDayGreedy(game, maxBuilds = 12) {
  let n = 0;
  let b;
  while (n < maxBuilds && (b = bestBuild(game))) {
    const empty = game.lots.findIndex((l) => l === null);
    if (empty !== -1) {
      const res = game.build(b.name);
      if (!res.ok) break;
    } else {
      // Town is full: replace the lowest-folk building with a better word.
      // Without this the bot stalls at ~88 folk (a full town of small words
      // cannot reach 100) — the same lesson a human player must learn.
      const standing = game.lots
        .map((l, i) => ({ l, i }))
        .filter((x) => x.l)
        .sort((a, b2) => a.l.building.folk - b2.l.building.folk);
      const victim = standing[0];
      if (!victim || b.folk <= victim.l.building.folk) break;
      const res = game.build(b.name, victim.i);
      if (!res.ok) break;
    }
    n++;
  }
  return n;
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
    renderer.showMenu();
    return shot;
  }
  renderer.hideHowTo();
  renderer.hideMenu();
  if (shot === 'play') {
    playDayGreedy(game);
    game.endDay();
    playDayGreedy(game, 3);
    renderer.setMessage('Day 2 — the town is growing. Spell your next building.', 'info');
  } else if (shot === 'build') {
    // Build only 2 first: on the default seed the Day 1 tray holds exactly
    // three spellable words, so building all three would leave no word to
    // assemble for the shot.
    playDayGreedy(game, 2);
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
  }
  renderer.render();
  if (game.phase === 'over' && game.result) renderer.showEnd(game.result);
  return shot;
}
