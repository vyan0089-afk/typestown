// TYPESTOWN — render.js
// One job: turn game state into DOM. It builds the page once, then re-renders
// the changing parts (tray, lots, contracts, catalogue, HUD, ledger) from
// `game` + the shared `ui` object (typed word, selected lot). No game logic,
// no input handling — input.js calls the game and then render().

import { GAME, PALETTE } from './config.js';
import { BUILDINGS, BY_NAME, segmentTyped, spellFromTray } from './letters.js';

export function createRenderer(game, audio, ui, root) {
  let message = { text: 'Spell a building from your tray, then press BUILD.', kind: 'info' };

  // v2: when a STANDING lot is selected for replace, its syllables return to
  // the tray at build time — so they are shown NOW, dashed, as "returning"
  // tiles the player can already use in the new word. Without this, a
  // replace that reuses one of the old building's syllables (the ECHO play)
  // could not even be assembled: the tile was eaten by the old building.
  function refundTiles() {
    const lot = ui.selectedLot !== null && ui.selectedLot !== undefined ? game.lots[ui.selectedLot] : null;
    if (!lot) return [];
    return lot.building.syllables.map((s, i) => ({ text: s, id: `refund-${i}` }));
  }

  root.innerHTML = `
  <header id="hud">
    <div class="brand"><span class="logo">TYPESTOWN</span><span class="tag">a letterpress town</span></div>
    <div class="hud-stat"><span class="hud-label">DAY</span><span class="hud-value" id="hud-day">1 / 7</span></div>
    <div class="hud-stat folk"><span class="hud-label">TOWNSFOLK</span>
      <span class="folk-bar"><span id="folk-fill"></span></span>
      <span class="hud-value" id="hud-folk">0 / 100</span></div>
    <div class="hud-stat"><span class="hud-label">BEST</span><span class="hud-value" id="hud-best">0</span></div>
    <div class="hud-buttons">
      <button id="btn-howto" type="button">HOW TO PLAY</button>
      <button id="btn-pause" type="button">PAUSE</button>
      <button id="btn-mute" type="button">SOUND: ON</button>
      <button id="btn-restart" type="button">RESTART (R)</button>
    </div>
  </header>
  <main id="board">
    <section id="town-col" aria-label="Town">
      <h2>THE TOWN <span class="hint">12 lots — click a lot, then build into it</span></h2>
      <div id="lots"></div>
      <div id="ledger" aria-label="Day ledger"></div>
    </section>
    <section id="play-col" aria-label="Play">
      <div id="keystone" aria-label="Keystone letter"></div>
      <div id="contracts" aria-label="Town orders"></div>
      <div id="echo-line" aria-label="Echo"></div>
      <div id="wordbox">
        <div id="word-display" aria-label="Word you are spelling"></div>
        <div id="word-hint">Type letters, or click syllable tiles below.</div>
      </div>
      <div id="tray" aria-label="Syllable tray"></div>
      <div id="actions">
        <button id="btn-build" type="button">BUILD (Enter)</button>
        <button id="btn-clear" type="button">CLEAR</button>
        <button id="btn-endday" type="button">END DAY (E)</button>
      </div>
      <div id="message" role="status"></div>
    </section>
    <aside id="side-col" aria-label="Catalogue">
      <h2>BUILDING CATALOGUE <span class="hint" id="catalogue-head">every word you can spell</span></h2>
      <div id="catalogue"></div>
    </aside>
  </main>
  <div id="overlay-howto" class="overlay">
    <div class="panel">
      <p class="kicker">A LETTERPRESS TOWN</p>
      <h1>TYPESTOWN</h1>
      <p class="lede">Buildings are words. The currency is syllables. Build a town of 100 townsfolk in 7 days — before the press runs dry.</p>
      <div class="rules">
        <p><b>1 · Spell to build.</b> Your tray holds syllable tiles (BAK · ER · Y). Click tiles or type letters to assemble a word from the catalogue, then BUILD. The word rises on an empty lot — or on a lot you clicked, REPLACING the building there (its tiles return to your tray and show dashed, ready to reuse in the new word).</p>
        <p><b>2 · Every building eats.</b> At dawn each building eats 1 tile from your tray. Short on tiles? The smallest building crumbles and its tiles return.</p>
        <p><b>3 · Town orders pay.</b> Each day the town orders 2 words. Build one while the order is live for bonus tiles + townsfolk.</p>
        <p><b>4 · The keystone doubles.</b> Each day one letter is the keystone — buildings whose name holds it produce DOUBLE tiles at End Day.</p>
        <p><b>5 · Win or fade.</b> Reach <b>100 townsfolk</b> and the town is complete at once. End Day 7 below 100 and the town fades.</p>
        <p><b>6 · Echoes pay.</b> Build a second word that reuses a syllable you already used today and the press echoes it: <b>+2 tiles</b> at once — and the syllable rings back into your tray, so it is never spent twice. Plan your words so the syllables rhyme across buildings.</p>
      </div>
      <p class="variety">Every run draws a new book: <b>75 of the town's 105 words</b>, seeded — no two towns spell alike. The catalogue on the right lists this run's words.</p>
      <p class="controls"><b>Controls:</b> click tiles or type letters · Enter builds · Backspace undoes a syllable · Esc clears the word · Space or E ends the day · R restarts (with the word box empty) · Pause and Mute are the buttons above</p>
      <button id="btn-start" type="button" class="big">START DAY 1</button>
    </div>
  </div>
  <div id="overlay-end" class="overlay hidden">
    <div class="panel">
      <p class="kicker" id="end-kicker">DAY 7</p>
      <h1 id="end-title">THE TOWN FADES</h1>
      <p class="lede" id="end-lede"></p>
      <div class="rules" id="end-stats"></div>
      <button id="btn-again" type="button" class="big">PLAY AGAIN (R)</button>
    </div>
  </div>
  <div id="overlay-pause" class="overlay hidden">
    <div class="panel"><h1>PAUSED</h1><p class="lede">Press P to keep building.</p>
    <button id="btn-resume" type="button" class="big">RESUME (P)</button></div>
  </div>
  <p id="status" role="status" aria-live="polite"></p>`;

  const $ = (id) => root.querySelector(`#${id}`);

  function lotCard(lot, idx) {
    if (!lot) {
      const sel = ui.selectedLot === idx ? ' selected' : '';
      return `<button type="button" class="lot empty${sel}" data-lot="${idx}">
        <span class="lot-empty-label">EMPTY LOT</span>
        <span class="lot-empty-hint">build here</span></button>`;
    }
    const b = lot.building;
    const doubled = b.name.includes(game.keystone);
    const sel = ui.selectedLot === idx ? ' selected' : '';
    // v2: the lot that was just built stamps in (CSS animation, one shot).
    // ui.justBuiltLot is cleared by input.js ~650 ms after the build, so the
    // animation runs once and never replays on later re-renders.
    const anim = ui.justBuiltLot === idx ? ' just-built' : '';
    return `<button type="button" class="lot built${sel}${anim}" data-lot="${idx}">
      <span class="lot-name">${b.name}</span>
      <span class="lot-syl">${b.syllables.join(' · ')}</span>
      <span class="lot-stats">${b.folk} folk · +${b.production}${doubled ? '×2' : ''} tiles/day</span>
      ${doubled ? '<span class="lot-key">KEYSTONE ×2</span>' : ''}
    </button>`;
  }

  function catalogueRow(b) {
    const built = game.lots.filter((l) => l && l.building.name === b.name).length;
    // Affordable against the tray PLUS the returning tiles of a selected
    // lot (v2): a replace can spell with tiles that come back at build time.
    const effTray = [...game.tray, ...refundTiles()];
    const can = spellFromTray(b.name, effTray) !== null && game.phase === 'build';
    // A word can be BOTH built already and affordable again (duplicates are
    // allowed — each copy is its own building), so both classes can apply.
    const cls = [built > 0 ? 'built' : '', can ? 'affordable' : ''].filter(Boolean).join(' ');
    return `<div class="cat-row ${cls}">
      <span class="cat-name">${b.name}</span>
      <span class="cat-syl">${b.syllables.join(' · ')}</span>
      <span class="cat-stats">${b.folk} folk · +${b.production}/day${built > 0 ? ` · ×${built} built` : ''}</span>
      <span class="cat-blurb">${b.blurb}</span>
    </div>`;
  }

  function renderLedger() {
    const led = game.ledger;
    if (!led) {
      $('ledger').innerHTML = `<h3>DAY LEDGER</h3><p class="ledger-empty">End a day to see the ledger: what your buildings produced, what upkeep ate, and what crumbled.</p>`;
      return;
    }
    const rows = led.detail.map((d) => `<li>${d.name}: +${d.tiles} tiles${d.doubled ? ' (keystone ×2)' : ''}</li>`).join('');
    const echo = led.echoes > 0
      ? `<li>Echoes: +${led.echoTiles} tiles (${led.echoes} repeated syllable${led.echoes === 1 ? '' : 's'}).</li>` : '';
    const crumble = led.crumbled.length > 0
      ? `<li class="bad">Crumbled: ${led.crumbled.join(', ')} — tiles returned to the tray.</li>` : '';
    const upkeep = led.upkeep !== null ? `<li>Upkeep at dawn: ${led.upkeep} tile${led.upkeep === 1 ? '' : 's'} eaten.</li>` : '';
    $('ledger').innerHTML = `<h3>DAY ${led.day} LEDGER</h3>
      <ul><li>Production: +${led.produced} tiles</li>${rows}${echo}${upkeep}${crumble}</ul>`;
  }

  function render() {
    // HUD
    $('hud-day').textContent = `${Math.min(game.day, GAME.days)} / ${GAME.days}`;
    $('hud-folk').textContent = `${game.folk} / ${GAME.targetTownsfolk}`;
    $('folk-fill').style.width = `${Math.min(100, (game.folk / GAME.targetTownsfolk) * 100)}%`;
    $('hud-best').textContent = String(game.best);
    $('btn-mute').textContent = game.muted ? 'SOUND: OFF' : 'SOUND: ON';
    $('btn-pause').textContent = game.paused ? 'RESUME' : 'PAUSE';

    // Lots
    $('lots').innerHTML = game.lots.map((lot, i) => lotCard(lot, i)).join('');

    // Keystone
    $('keystone').innerHTML = `<span class="key-label">KEYSTONE LETTER</span>
      <span class="key-letter">${game.keystone}</span>
      <span class="key-text">Buildings with <b>${game.keystone}</b> in their name produce <b>DOUBLE</b> tiles today.</span>`;

    // Contracts
    $('contracts').innerHTML = `<h3>TOWN ORDERS</h3>` + (game.contracts.length === 0
      ? '<p class="contracts-empty">No orders today.</p>'
      : game.contracts.map((c) => {
          const b = BY_NAME.get(c.word);
          return `<div class="contract ${c.fulfilled ? 'done' : ''}">
            <span class="contract-word">${c.word}</span>
            <span class="contract-pay">+${c.bonusTiles} tiles · +${c.bonusFolk} folk</span>
            <span class="contract-state">${c.fulfilled ? 'FULFILLED ✓' : 'build it today'}</span>
            <span class="contract-syl">${b.syllables.join(' · ')}</span>
          </div>`;
        }).join(''));

    // Echo line — the twist, visible during play, not only in the rules.
    // v3: shows today's echo count and the ring-back rule at a glance.
    const et = game.echoesToday;
    $('echo-line').innerHTML = `<span class="echo-label">ECHO</span><span class="echo-text">Reuse a syllable you used today — the press echoes it: <b>+2 tiles</b>, and the syllable rings back into your tray. Echoes today: <b>${et.count}</b> (+${et.tiles} tiles)</span>`;

    // Word display — segmented against the tray PLUS returning tiles, so a
    // syllable that comes back with a replace reads as usable, not red.
    const segTray = [...game.tray, ...refundTiles()];
    const chunks = segmentTyped(ui.typed, segTray);
    $('word-display').innerHTML = ui.typed.length === 0
      ? '<span class="word-empty">Your word appears here…</span>'
      : chunks.map((c) => `<span class="chunk ${c.ok ? 'ok' : 'bad'}">${c.text}</span>`).join('<span class="chunk-sep">·</span>');
    const entry = BY_NAME.get(ui.typed);
    if (entry && game.inCatalogue(ui.typed)) {
      $('word-hint').textContent = `${entry.name}: ${entry.folk} folk · +${entry.production} tiles/day · ${entry.blurb}`;
    } else if (entry) {
      // v3: a real building that this run did NOT draw.
      $('word-hint').textContent = `“${entry.name}” is a real building, but not in this run's book — this town drew ${game.catalogue.length} of ${BUILDINGS.length} words.`;
    } else if (ui.typed.length > 0) {
      $('word-hint').textContent = 'Not a building in the catalogue — check the list on the right.';
    } else {
      $('word-hint').textContent = 'Type letters, or click syllable tiles below.';
    }

    // Tray (tiles already in the word being spelled are dimmed). Returning
    // tiles from a selected lot render dashed, after the real tiles.
    const refunds = refundTiles();
    const usedTiles = new Set(ui.segments.map((s) => s.tile).filter((t) => t !== null));
    $('tray').innerHTML = game.tray.map((t, i) =>
      `<button type="button" class="tile${usedTiles.has(i) ? ' used' : ''}" data-tile="${i}">${t.text}</button>`).join('')
      + refunds.map((t, i) =>
      `<button type="button" class="tile refund${usedTiles.has(t.id) ? ' used' : ''}" data-tile="${t.id}" title="Returns to your tray when you build here">${t.text}</button>`).join('')
      + `<span class="tray-count">${game.tray.length} tiles${refunds.length ? ` · +${refunds.length} returning` : ''}</span>`;

    // Buttons
    $('btn-build').disabled = game.phase !== 'build';
    $('btn-endday').disabled = game.phase !== 'build';
    $('btn-endday').textContent = game.day >= GAME.days ? 'END DAY 7 (E)' : `END DAY ${game.day} (E)`;

    // Message
    const msg = $('message');
    msg.textContent = message.text;
    msg.className = `msg-${message.kind}`;

    // Catalogue — v3: this run's drawn book (75 of the pool's 105).
    $('catalogue-head').textContent = `${game.catalogue.length} of ${BUILDINGS.length} words this run`;
    $('catalogue').innerHTML = game.catalogue.map(catalogueRow).join('');

    renderLedger();

    // Screen-reader status
    $('status').textContent = `Day ${game.day} of ${GAME.days}. ${game.folk} of ${GAME.targetTownsfolk} townsfolk. ${game.tray.length} tiles in the tray.`;
  }

  function setMessage(text, kind) {
    message = { text, kind: kind || 'info' };
    render();
  }

  function showHowTo() { $('overlay-howto').classList.remove('hidden'); }
  function hideHowTo() { $('overlay-howto').classList.add('hidden'); }
  function showPause() { $('overlay-pause').classList.remove('hidden'); }
  function hidePause() { $('overlay-pause').classList.add('hidden'); }

  function showEnd(result) {
    const won = result.won;
    $('end-kicker').textContent = won ? `COMPLETE · DAY ${result.day}` : `DAY ${GAME.days} · THE PRESS RUNS DRY`;
    $('end-title').textContent = won ? 'THE TOWN IS COMPLETE' : 'THE TOWN FADES';
    $('end-lede').textContent = won
      ? `One hundred townsfolk, set in type. ${result.folk} townsfolk by Day ${result.day} — the press prints your name in gold.`
      : `The town reached ${result.folk} of ${GAME.targetTownsfolk} townsfolk. The words ran out before the town did.`;
    const built = game.lots.filter(Boolean).length;
    $('end-stats').innerHTML = `<p><b>Final townsfolk:</b> ${result.folk} / ${GAME.targetTownsfolk}</p>
      <p><b>Buildings standing:</b> ${built} of ${GAME.lots}</p>
      <p><b>Words built:</b> ${game.builtCount}</p>
      <p><b>Echoes:</b> ${game.echoesTotal} repeated syllable${game.echoesTotal === 1 ? '' : 's'} across the game</p>
      <p><b>Best townsfolk:</b> ${game.best}</p>`;
    $('overlay-end').classList.remove('hidden');
  }

  function hideEnd() { $('overlay-end').classList.add('hidden'); }

  return { render, setMessage, showHowTo, hideHowTo, showEnd, hideEnd, showPause, hidePause, $ };
}
