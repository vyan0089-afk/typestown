// TYPESTOWN — input.js
// One job: mouse + keyboard. It owns the word being assembled (`ui.typed`,
// built from `ui.segments`: clicked tiles or typed letters) and the selected
// lot (`ui.selectedLot`). It calls game methods, plays sounds, sets messages,
// and asks render.js to re-render. No game logic of its own.

import { RESIDENTS } from './config.js'; // v6 item 5: resident messages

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
      } else if (res.reason === 'missing') {
        renderer.setMessage(`“${word}” needs the syllable${res.missing.length > 1 ? 's' : ''} ${res.missing.join(' · ')} — not in your tray.`, 'err');
      } else if (res.reason === 'no-lot') {
        renderer.setMessage('No empty lot left — the town is full.', 'err');
      } else {
        renderer.setMessage('The game is over — press R to play again.', 'err');
      }
      audio.error();
      renderer.flashWordbox();
      if (hooks.fx) hooks.fx.shakeHard(renderer.$('board'));
      return;
    }
    const b = res.word;
    clearWord();
    ui.selectedLot = null;
    let msg = `Built ${b}!`;
    if (res.replaced) msg = `Replaced ${res.replaced} with ${b} — its tiles returned to your tray.`;
    // v6 item 5: a named resident moves in with every building.
    if (RESIDENTS[b]) msg += ` ${RESIDENTS[b]} moved into the ${b}.`;
    if (res.contract) msg += ` Town order fulfilled: +${res.contract.bonusTiles} tiles, +${res.contract.bonusFolk} folk.`;
    // v6 item 9: just-in-time coach — the first neighbor bonus on the board.
    if (game.neighborBonus && game.lots.some((l, i) => l && game.neighborBonus(i).production > 0)) {
      renderer.coachJIT('neighbor', 'Neighbors help — a FARM next to a MILL makes +1 tile a day!');
    }
    renderer.setMessage(msg, 'ok');
    renderer.render();
    // The stamp lands on the freshly rendered lot (the build event's juice
    // — burst, float, hit-stop — already ran in main.js before the render).
    if (hooks.fx) {
      const lot = renderer.$('lots').querySelector(`[data-lot="${res.lot}"]`);
      hooks.fx.stamp(lot);
    }
    renderer.coachEvent('build');
  }

  function endDay() {
    if (game.phase !== 'build') return;
    game.endDay();
    clearWord();
    ui.selectedLot = null;
    ui.redrawArmed = false; // v6 item 11: a new day resets the redraw UI
    if (ui.redrawMarked) ui.redrawMarked.clear();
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
    // Typing resumes spelling — it disarms redraw marking (v6 item 11).
    if (ui.redrawArmed) { ui.redrawArmed = false; if (ui.redrawMarked) ui.redrawMarked.clear(); }
    ui.segments.push({ text: ch, tile: null });
    syncTyped();
    audio.click();
    if (hooks.fx) hooks.fx.pop(renderer.$('word-display'));
    renderer.coachEvent('tile');
    renderer.render();
  }

  function backspace() {
    if (ui.segments.length === 0) return;
    ui.segments.pop();
    syncTyped();
    renderer.render();
  }

  function clickTile(idx, el) {
    if (game.paused || game.phase !== 'build') return;
    const tile = game.tray[idx];
    if (!tile) return;
    if (ui.segments.some((s) => s.tile === idx)) return; // already used in this word
    ui.segments.push({ text: tile.text, tile: idx });
    syncTyped();
    audio.pop();
    if (hooks.fx && el) hooks.fx.pop(el);
    renderer.coachEvent('tile');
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

  // v8: the volume slider (not just ON/OFF). Moving it above 0 unmutes —
  // the slider is the volume control, the button is the hard off.
  function setVolumeFromSlider(ev) {
    const v = Number(ev.target.value) / 100;
    audio.setVolume(v);
    if (v > 0 && game.muted) {
      game.muted = false;
      audio.setMuted(false);
    }
    renderer.render();
  }

  function bind() {
    $('btn-build').addEventListener('click', () => { if (!game.paused) tryBuild(); });
    $('btn-clear').addEventListener('click', () => { clearWord(); renderer.render(); });
    $('btn-endday').addEventListener('click', () => { if (!game.paused) endDay(); });
    $('btn-howto').addEventListener('click', () => renderer.showHowTo());
    // v6 item 13: high-contrast toggle (body.hc + aria-pressed).
    $('btn-contrast').addEventListener('click', () => renderer.toggleContrast());
    // v6 item 7: share the town (Wordle-style) from the end screen.
    $('btn-share').addEventListener('click', () => hooks.share());
    $('btn-copy-share').addEventListener('click', () => hooks.copyShare());
    // v6 item 18: reset the lifetime record (2-click confirm). The button
    // is re-rendered with the record line, so listen on the menu overlay.
    $('overlay-menu').addEventListener('click', (ev) => {
      const btn = ev.target.closest('#btn-reset-record');
      if (!btn) return;
      if (btn.dataset.armed) {
        hooks.resetLifetime();
        renderer.render();
      } else {
        btn.dataset.armed = '1';
        btn.textContent = 'SURE? CLICK AGAIN TO RESET';
      }
    });
    // Catalogue toggle (v5): compact (relevant words only) vs full list.
    $('btn-cat-toggle').addEventListener('click', () => { ui.catalogueFull = !ui.catalogueFull; renderer.render(); });
    // v6 item 11: redraw — arm (mark up to 3 tiles), then swap them for
    // fresh ones from the bag. Once per day; the button disables after.
    $('btn-redraw').addEventListener('click', () => {
      if (game.paused || game.phase !== 'build' || game.redrawsLeftToday <= 0) return;
      if (!ui.redrawArmed) {
        ui.redrawArmed = true;
        if (!ui.redrawMarked) ui.redrawMarked = new Set();
        ui.redrawMarked.clear();
        clearWord();
        renderer.setMessage('Tap up to 3 tiles to swap — or press REDRAW again for the 3 oldest.', 'info');
        return;
      }
      const marked = ui.redrawMarked ? [...ui.redrawMarked] : [];
      const res = game.redraw(marked);
      ui.redrawArmed = false;
      if (ui.redrawMarked) ui.redrawMarked.clear();
      if (res.ok) {
        renderer.setMessage(`Swapped ${res.count} tile${res.count === 1 ? '' : 's'} — fresh from the bag.`, 'ok');
        audio.pop();
        // v6 item 9: just-in-time coach — the first redraw.
        renderer.coachJIT('redraw', 'Fresh tiles! You get one redraw a day — mark up to 3 tiles, or swap the 3 oldest.');
      } else {
        renderer.setMessage('Redraw is used up for today — a new day brings a new one.', 'err');
      }
      renderer.render();
    });
    // Menu: three modes. #btn-start stays the Classic button so the
    // playtest's start click keeps working.
    $('btn-start').addEventListener('click', () => hooks.startInMode('classic'));
    $('btn-daily').addEventListener('click', () => hooks.startInMode('daily'));
    $('btn-endless').addEventListener('click', () => hooks.startInMode('endless'));
    // v6 item 12: difficulty selector (Classic only) — sets the choice
    // and re-renders the menu labels; the run applies it at start.
    for (const d of ['easy', 'normal', 'hard']) {
      $(`btn-diff-${d}`).addEventListener('click', () => hooks.setDifficulty(d));
    }
    // v6 item 17: CONTINUE — resume the saved run from the menu only.
    $('btn-continue').addEventListener('click', () => hooks.continueRun());
    $('btn-menu-rules').addEventListener('click', () => renderer.showHowTo());
    $('btn-close-howto').addEventListener('click', () => renderer.hideHowTo());
    // v6 item 9: the full rules live behind a toggle in the how-to.
    $('btn-full-rules').addEventListener('click', () => renderer.toggleFullRules());
    $('btn-coach-done').addEventListener('click', () => renderer.coachEvent('dismiss'));
    $('btn-again').addEventListener('click', () => hooks.restart());
    // v6 item 16: ONE MORE RUN — a fresh Classic run at once, no menu.
    $('btn-onemore').addEventListener('click', () => hooks.startInMode('classic'));
    $('btn-pause').addEventListener('click', togglePause);
    $('btn-resume').addEventListener('click', togglePause);
    $('btn-mute').addEventListener('click', toggleMute);
    $('vol-slider').addEventListener('input', setVolumeFromSlider); // v8
    $('btn-restart').addEventListener('click', () => hooks.restart());

    // Delegated clicks: lots and tray tiles are re-rendered, so listen on
    // the containers, not the buttons themselves.
    $('lots').addEventListener('click', (ev) => {
      const el = ev.target.closest('[data-lot]');
      if (!el || game.paused || game.phase !== 'build') return;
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
      // v6 item 11: while redraw is armed, tile clicks MARK tiles to swap
      // (max 3) instead of spelling.
      if (ui.redrawArmed) {
        const idx = Number(el.dataset.tile);
        const tile = game.tray[idx];
        if (!tile) return;
        if (!ui.redrawMarked) ui.redrawMarked = new Set();
        if (ui.redrawMarked.has(tile.id)) ui.redrawMarked.delete(tile.id);
        else if (ui.redrawMarked.size < 3) ui.redrawMarked.add(tile.id);
        audio.click();
        renderer.render();
        return;
      }
      clickTile(Number(el.dataset.tile), el);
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
