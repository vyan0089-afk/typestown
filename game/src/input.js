// TYPESTOWN — input.js
// One job: mouse + keyboard. It owns the word being assembled (`ui.typed`,
// built from `ui.segments`: clicked tiles or typed letters) and the selected
// lot (`ui.selectedLot`). It calls game methods, plays sounds, sets messages,
// and asks render.js to re-render. No game logic of its own.

export function createInput(game, audio, renderer, ui, hooks) {
  const $ = (id) => renderer.$(id);

  function syncTyped() {
    ui.typed = ui.segments.map((s) => s.text).join('');
  }

  function clearWord() {
    ui.segments = [];
    syncTyped();
  }

  function tryBuild() {
    const word = ui.typed.toUpperCase();
    if (word.length === 0) {
      renderer.setMessage('Spell a building first — click tiles or type letters.', 'err');
      audio.error();
      return;
    }
    const res = game.build(word, ui.selectedLot);
    if (!res.ok) {
      if (res.reason === 'not-building') {
        renderer.setMessage(`“${word}” is not a building in the catalogue — check the list on the right.`, 'err');
      } else if (res.reason === 'not-in-run') {
        // v3: a real building that this run did not draw.
        renderer.setMessage(`“${word}” is a real building, but not in this run's book — check the list on the right.`, 'err');
      } else if (res.reason === 'missing') {
        renderer.setMessage(`“${word}” needs the syllable${res.missing.length > 1 ? 's' : ''} ${res.missing.join(' · ')} — not in your tray.`, 'err');
      } else if (res.reason === 'no-lot') {
        renderer.setMessage('No empty lot left — the town is full.', 'err');
      } else {
        renderer.setMessage('The game is over — press R to play again.', 'err');
      }
      audio.error();
      return;
    }
    const b = res.word;
    clearWord();
    ui.selectedLot = null;
    let msg = `Built ${b}!`;
    if (res.replaced) msg = `Replaced ${res.replaced} with ${b} — its tiles returned to your tray.`;
    if (res.contract) msg += ` Town order fulfilled: +${res.contract.bonusTiles} tiles, +${res.contract.bonusFolk} folk.`;
    // v2 ECHO: name the repeated syllable in the feedback line, so the
    // player sees WHY the bonus arrived. v3: the ring-back is named too.
    if (res.echo) msg += ` ECHO! “${res.echo.syllable}” repeats — +${res.echo.bonusTiles} tiles, and ${res.echo.returned} rings back into your tray.`;
    // v2: stamp the new building's lot (CSS animation, one shot). The marker
    // is cleared ~650 ms later so the animation never replays on re-render.
    ui.justBuiltLot = res.lot;
    renderer.setMessage(msg, 'ok');
    renderer.render();
    setTimeout(() => { ui.justBuiltLot = null; renderer.render(); }, 650);
  }

  function endDay() {
    if (game.phase !== 'build') return;
    game.endDay();
    clearWord();
    ui.selectedLot = null;
    if (game.phase === 'over') {
      renderer.render();
      return;
    }
    const led = game.ledger;
    let msg = `Day ${game.day} begins. Keystone: ${game.keystone}. Production +${led.produced} tiles.`;
    if (led.crumbled.length > 0) msg += ` Crumbled: ${led.crumbled.join(', ')}.`;
    renderer.setMessage(msg, 'info');
    renderer.render();
  }

  function typeLetter(ch) {
    if (game.paused || game.phase !== 'build') return;
    ui.segments.push({ text: ch, tile: null });
    syncTyped();
    audio.click();
    renderer.render();
  }

  function backspace() {
    if (ui.segments.length === 0) return;
    ui.segments.pop();
    syncTyped();
    renderer.render();
  }

  function clickTile(id) {
    if (game.paused || game.phase !== 'build') return;
    // A tile id is either a tray index (number) or a returning tile
    // ('refund-i') from the selected lot. Returning tiles are not in the
    // tray yet — they come back at build time — but they are already
    // clickable here, so a replace can reuse one of them (the ECHO play).
    let text = null;
    let key = null;
    if (typeof id === 'string' && id.startsWith('refund-')) {
      const lot = ui.selectedLot !== null ? game.lots[ui.selectedLot] : null;
      const ri = Number(id.slice(7));
      if (!lot || !lot.building.syllables[ri]) return;
      text = lot.building.syllables[ri];
      key = id;
    } else {
      const idx = Number(id);
      const tile = game.tray[idx];
      if (!tile) return;
      text = tile.text;
      key = idx;
    }
    if (ui.segments.some((s) => s.tile === key)) return; // already used in this word
    ui.segments.push({ text, tile: key });
    syncTyped();
    audio.click();
    renderer.render();
  }

  function togglePause() {
    game.paused = !game.paused;
    if (game.paused) renderer.showPause();
    else renderer.hidePause();
    renderer.render();
  }

  function toggleMute() {
    game.muted = !game.muted;
    audio.setMuted(game.muted);
    renderer.render();
  }

  function bind() {
    $('btn-build').addEventListener('click', () => { if (!game.paused) tryBuild(); });
    $('btn-clear').addEventListener('click', () => { clearWord(); renderer.render(); });
    $('btn-endday').addEventListener('click', () => { if (!game.paused) endDay(); });
    $('btn-howto').addEventListener('click', () => renderer.showHowTo());
    $('btn-start').addEventListener('click', () => { renderer.hideHowTo(); renderer.render(); });
    $('btn-again').addEventListener('click', () => hooks.restart());
    $('btn-pause').addEventListener('click', togglePause);
    $('btn-resume').addEventListener('click', togglePause);
    $('btn-mute').addEventListener('click', toggleMute);
    $('btn-restart').addEventListener('click', () => hooks.restart());

    // Delegated clicks: lots and tray tiles are re-rendered, so listen on
    // the containers, not the buttons themselves.
    $('lots').addEventListener('click', (ev) => {
      const el = ev.target.closest('[data-lot]');
      if (!el || game.paused || game.phase !== 'build') return;
      // A new selection (or deselection) changes which tiles return: drop
      // any word parts that came from the old lot's returning tiles.
      if (ui.segments.some((s) => typeof s.tile === 'string' && s.tile.startsWith('refund-'))) clearWord();
      const idx = Number(el.dataset.lot);
      const lot = game.lots[idx];
      if (lot) {
        // Select a standing lot to REPLACE it: build a word and its tiles
        // return to the tray first.
        ui.selectedLot = ui.selectedLot === idx ? null : idx;
        if (ui.selectedLot === idx) {
          renderer.setMessage(`Replace ${lot.building.name}? Build a word — its tiles return to your tray.`, 'info');
        }
        audio.click();
        renderer.render();
        return;
      }
      ui.selectedLot = ui.selectedLot === idx ? null : idx;
      audio.click();
      renderer.render();
    });
    $('tray').addEventListener('click', (ev) => {
      const el = ev.target.closest('[data-tile]');
      if (!el) return;
      clickTile(el.dataset.tile);
    });

    // Command keys E (end day) and R (restart) only fire while the word box
    // is EMPTY — and they are safe there: NO catalogue word starts with E
    // or R, so they can never eat the first letter of a word. P (pause) and
    // M (mute) are buttons only, because MARKET/MILL/MINT start with M and
    // PIER/POTTER/PRINTERY start with P — stealing those letters would break
    // spelling. Space always ends the day: it is never a word letter.
    document.addEventListener('keydown', (ev) => {
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
      const k = ev.key;
      // While paused, P / Escape / Space resume — and nothing else happens.
      // (P is unambiguous here: typing is blocked while paused, so P can
      // only mean "resume". Without this, pause would be a trap: the
      // overlay covers the pause button.)
      if (game.paused) {
        if (k === 'p' || k === 'P' || k === 'Escape' || k === ' ') togglePause();
        return;
      }
      const wordEmpty = ui.segments.length === 0;
      if (k === 'Enter') { ev.preventDefault(); if (!game.paused) tryBuild(); }
      else if (k === 'Backspace') { ev.preventDefault(); backspace(); }
      else if (k === 'Escape') { clearWord(); renderer.render(); }
      else if (k === ' ') { ev.preventDefault(); if (!game.paused) endDay(); }
      else if (wordEmpty && (k === 'e' || k === 'E')) { if (!game.paused) endDay(); }
      else if (wordEmpty && (k === 'r' || k === 'R')) { hooks.restart(); }
      else if (/^[a-zA-Z]$/.test(k)) { typeLetter(k.toUpperCase()); }
    });
  }

  return { bind, tryBuild, endDay, clearWord, togglePause, toggleMute };
}
