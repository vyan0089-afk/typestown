// TYPESTOWN — render.js
// One job: turn game state into DOM. It builds the page once, then re-renders
// the changing parts (tray, lots, contracts, catalogue, HUD, ledger) from
// `game` + the shared `ui` object (typed word, selected lot). No game logic,
// no input handling — input.js calls the game and then render().
//
// The screen flow is Boot -> Menu -> Game -> GameOver (Phaser's scene
// template, in DOM form): a 0.6 s boot plate, a menu with three modes
// (Classic / Daily Puzzle / Endless), the game itself, and the end overlay.
// The full rules live behind HOW TO PLAY / "Full rules" — the menu teaches
// nothing up front. Teaching happens in the game, Nintendo 4-step style
// (Mario 3D World's four beats; Half-Life 2's invisible tutorial): the
// coach bar invites one safe action, then the next, then stops prompting
// once the player has done each thing once.

import { GAME, KEYSTONES, MODES, DISTRICTS, DIFFICULTIES, UNLOCK_WORDS, ACHIEVEMENTS, PIP_STORM_LINE } from './config.js';
import { segmentTyped } from './letters.js';
import { isStormDay } from './town.js';
import { iconSVG, emptyIconSVG, mascotSVG, skylineSVG, demoStripSVG } from './art.js';

const COACH_TEXT = [
  '👆 Click a glowing tile — or type a letter.',
  "That's a word — press BUILD (Enter) to raise it.",
  'The press works! Press END DAY when you’re done — buildings eat at dawn.',
  'New day — watch the keystone and town orders. Contracts pay extra.',
];
const COACH_DONE_KEY = 'typestown-coach-done';

export function createRenderer(game, audio, ui, root, fx) {
  let fxRef = fx || null; // set later via setFx: fx needs #board, which this
  // constructor builds, so main.js creates it after us and hands it back.
  let message = { text: 'Spell a building from your tray, then press BUILD.', kind: 'info' };
  let lastLedgerDay = null;
  let coachStep = null; // null = done/inactive; 0..3 = active step
  // v6 item 19: demo-strip cycling (menu only, never in ?shot= mode).
  let demoTimer = null;
  let demoIdx = -1;
  const DEMO_BUILDINGS = ['INN', 'MARKET', 'LIBRARY', 'THEATRE', 'FARM', 'MILL', 'BAKERY', 'TOWER'];

  root.innerHTML = `
  <header id="hud">
    <div class="brand"><span class="logo">TYPESTOWN</span><span class="tag">a letterpress town</span><span class="town-name" id="hud-town"></span></div>
    <div class="hud-stat"><span class="hud-label">MODE</span><span class="hud-value" id="hud-mode">CLASSIC</span></div>
    <div class="hud-stat"><span class="hud-label">DAY</span><span class="hud-value" id="hud-day">1 / 7</span><span class="day-dots" id="day-dots"></span></div>
    <div class="hud-stat folk"><span class="hud-label">TOWNSFOLK</span>
      <span class="folk-bar"><span id="folk-fill"></span></span>
      <span class="hud-value" id="hud-folk">0 / 100</span></div>
    <div class="hud-stat"><span class="hud-label">BEST</span><span class="hud-value" id="hud-best">0</span></div>
    <div class="hud-buttons">
      <button id="btn-howto" type="button">HOW TO PLAY</button>
      <button id="btn-pause" type="button">PAUSE</button>
      <button id="btn-mute" type="button">SOUND: ON</button>
      <input id="vol-slider" type="range" min="0" max="100" value="100" aria-label="Volume" title="Volume">
      <button id="btn-contrast" type="button" aria-pressed="false">CONTRAST</button>
      <button id="btn-restart" type="button">RESTART (R)</button>
    </div>
  </header>
  <main id="board">
    <section id="town-col" aria-label="Town">
      <h2>THE TOWN <span class="hint">12 lots — click a lot, then build into it</span></h2>
      <div id="skyline" aria-label="Town skyline"></div>
      <div id="season" aria-label="Season"></div>
      <div id="event" aria-label="Today's event"></div>
      <div id="pip-line" aria-label="Pip says"></div>
      <div id="lots"></div>
      <div id="ledger" aria-label="Day ledger"></div>
    </section>
    <section id="play-col" aria-label="Play">
      <div id="storm" aria-label="Storm warning"></div>
      <div id="keystone" aria-label="Keystone letter"></div>
      <div id="contracts" aria-label="Town orders"></div>
      <div id="streak" aria-label="Contract streak"></div>
      <div id="rival" aria-label="Rival town"></div>
      <div id="wordbox">
        <div id="word-display" aria-label="Word you are spelling"></div>
        <div id="word-hint">Type letters, or click syllable tiles below.</div>
      </div>
      <div id="combo" aria-label="Speed combo"></div>
      <div id="coach" class="hidden"><span id="coach-mascot"></span><span id="coach-text"></span><button id="btn-coach-done" type="button">GOT IT</button></div>
      <div id="tray-row"><div id="tray" aria-label="Syllable tray"></div><button id="btn-redraw" type="button" title="Swap up to 3 tiles, once a day">REDRAW</button></div>
      <div id="actions">
        <button id="btn-build" type="button">BUILD (Enter)</button>
        <button id="btn-clear" type="button">CLEAR</button>
        <button id="btn-endday" type="button">END DAY (E)</button>
      </div>
      <div id="message" role="status"></div>
    </section>
    <aside id="side-col" aria-label="Catalogue">
      <h2>BUILDING CATALOGUE <span class="hint">every word you can spell</span></h2>
      <div id="cat-toggle-row"><span id="cat-count"></span><button id="btn-cat-toggle" type="button">SHOW ALL</button></div>
      <div id="catalogue"></div>
    </aside>
    <div id="day-banner" aria-hidden="true"></div>
  </main>
  <div id="overlay-boot" class="overlay boot hidden">
    <div class="boot-plate"><span class="boot-logo">TYPESTOWN</span><span class="boot-sub">SETTING TYPE…</span><span class="boot-bar"><span id="boot-fill"></span></span></div>
  </div>
  <div id="overlay-menu" class="overlay hidden">
    <div class="panel">
      <div id="menu-mascot"></div>
      <p class="kicker">A LETTERPRESS TOWN</p>
      <h1>TYPESTOWN</h1>
      <p class="lede" id="menu-lede">Buildings are words. The currency is syllables. Spell a building, feed it at dawn, and fill the town to 100 townsfolk.</p>
      <p class="hook">Spell a building. Feed it at dawn. Fill the town.</p>
      <div id="menu-skyline"></div>
      <p id="demo-line" class="demo-line"></p>
      <div class="modes">
        <button id="btn-start" type="button" class="mode big">CLASSIC · 7 DAYS<span id="classic-sub">Reach 100 townsfolk in 7 days.</span></button>
        <button id="btn-daily" type="button" class="mode big">DAILY PUZZLE<span>Today’s town — the same seed for everyone.</span></button>
        <button id="btn-endless" type="button" class="mode big">ENDLESS<span>How many days can the press run?</span></button>
      </div>
      <button id="btn-continue" type="button" class="mode big hidden">CONTINUE<span id="continue-sub"></span></button>
      <div class="difficulty" id="difficulty-row" aria-label="Difficulty — Classic only">
        <span class="difficulty-label">DIFFICULTY — CLASSIC ONLY</span>
        <button id="btn-diff-easy" type="button" class="diff" aria-pressed="false">EASY<span>80 folk · no storms · tray 14</span></button>
        <button id="btn-diff-normal" type="button" class="diff" aria-pressed="true">NORMAL<span>100 folk · one storm · tray 12</span></button>
        <button id="btn-diff-hard" type="button" class="diff" aria-pressed="false">HARD<span>100 folk · storms Days 2–4 · upkeep +2</span></button>
      </div>
      <button id="btn-menu-rules" type="button" class="linklike">Full rules &amp; controls →</button>
      <div id="menu-record"></div>
      <div id="honours"></div>
    </div>
  </div>
  <div id="overlay-howto" class="overlay hidden">
    <div class="panel">
      <p class="kicker">A LETTERPRESS TOWN</p>
      <h1>TYPESTOWN</h1>
      <p class="lede" id="howto-lede">Buildings are words. The currency is syllables. Build a town of <span id="howto-target">100</span> townsfolk in 7 days — before the press runs dry.</p>
      <div class="howto-cards">
        <div class="howto-card"><span class="howto-icon">✎</span><h3>SPELL TO BUILD</h3><p>Your tray holds syllable tiles. Spell a word from the catalogue, then BUILD — it rises on an empty lot, or replaces the building there.</p></div>
        <div class="howto-card"><span class="howto-icon">🍞</span><h3>FEED AT DAWN</h3><p>Every building eats 1 tile at dawn. Short on tiles? The smallest building crumbles and its tiles return.</p></div>
        <div class="howto-card"><span class="howto-icon">🏆</span><h3>WIN THE TOWN</h3><p>Reach <span id="howto-target-5">100</span> townsfolk by Day 7. Town orders pay extra tiles + folk — fill them day after day for a streak. The keystone letter doubles production.</p></div>
      </div>
      <p class="controls"><b>Controls:</b> click tiles or type letters · Enter builds · Backspace undoes a syllable · Esc clears the word · Space or E ends the day · R restarts (with the word box empty) · Pause and Mute are the buttons above</p>
      <button id="btn-full-rules" type="button" class="linklike">Full rules →</button>
      <div class="rules hidden" id="full-rules">
        <p><b>1 · Spell to build.</b> Your tray holds syllable tiles (BAK · ER · Y). Click tiles or type letters to assemble a word from the catalogue, then BUILD. The word rises on an empty lot — or on a lot you clicked, REPLACING the building there (its tiles return to your tray).</p>
        <p><b>2 · Every building eats.</b> At dawn each building eats 1 tile from your tray. Short on tiles? The smallest building crumbles and its tiles return.</p>
        <p><b>3 · Town orders pay.</b> Each day the town orders 2 words. Build one while the order is live for bonus tiles + townsfolk. Fill orders on consecutive days to build a streak — a live streak pays extra tiles.</p>
        <p><b>4 · The keystone doubles.</b> Each day one letter is the keystone — buildings whose name holds it produce DOUBLE tiles at End Day.</p>
        <p><b>5 · Win or fade.</b> Reach <b><span id="howto-target-5b">100</span> townsfolk</b> and the town is complete at once. End Day 7 below <span id="howto-target-5c">100</span> and the town fades. In Endless there is no Day 7 — upkeep grows every week, and the town fades the dawn its last building crumbles.</p>
      </div>
      <button id="btn-close-howto" type="button" class="big">CLOSE — BACK TO THE PRESS</button>
    </div>
  </div>
  <div id="overlay-end" class="overlay hidden">
    <div class="panel">
      <div id="end-mascot"></div>
      <p class="kicker" id="end-kicker">DAY 7</p>
      <h1 id="end-title">THE TOWN FADES</h1>
      <p class="lede" id="end-lede"></p>
      <div class="rules" id="end-stats"></div>
      <button id="btn-share" type="button" class="big share">SHARE YOUR TOWN</button>
      <div id="share-panel" class="hidden">
        <textarea id="share-text" readonly rows="5" aria-label="Share text"></textarea>
        <button id="btn-copy-share" type="button">COPY</button>
        <span id="share-msg"></span>
      </div>
      <button id="btn-again" type="button" class="big">PLAY AGAIN (R)</button>
      <button id="btn-onemore" type="button" class="big onemore">ONE MORE RUN</button>
    </div>
  </div>
  <div id="overlay-pause" class="overlay hidden">
    <div class="panel"><h1>PAUSED</h1><p class="lede">Press P to keep building.</p>
    <button id="btn-resume" type="button" class="big">RESUME (P)</button></div>
  </div>
  <div id="toast" aria-live="polite"></div>
  <p id="status" role="status" aria-live="polite"></p>`;

  const $ = (id) => root.querySelector(`#${id}`);

  // --- coach (Nintendo 4-step onboarding, in-game, no text wall) ---------
  // v6 item 9: just-in-time tips join the intro coach. Each JIT fires once
  // per run (jitShown); while the intro is running they queue behind it,
  // and GOT IT drains the queue one tip at a time. The bar is one element,
  // so intro and JIT never overlap.
  let jitQueue = [];
  let jitActive = null;
  let jitShown = new Set();
  function coachDone() {
    coachStep = null;
    jitActive = null;
    $('coach').classList.add('hidden');
    try { localStorage.setItem(COACH_DONE_KEY, '1'); } catch { /* storage may fail */ }
    // Drain the just-in-time queue, one tip at a time.
    if (jitQueue.length > 0) showJIT(jitQueue.shift());
  }
  function showJIT(item) {
    jitActive = item.key;
    $('coach-text').textContent = item.text;
    $('coach').classList.remove('hidden');
  }
  function coachJIT(key, text) {
    if (jitShown.has(key)) return;
    jitShown.add(key);
    const item = { key, text };
    if (coachStep !== null || jitActive) { jitQueue.push(item); return; }
    showJIT(item);
  }
  function setCoach(step) {
    coachStep = step;
    if (step === null) { coachDone(); return; }
    $('coach-text').textContent = COACH_TEXT[step];
    $('coach').classList.remove('hidden');
  }
  function startCoach() {
    // A new run resets the just-in-time tips (they are per-run, one-shot).
    jitQueue = [];
    jitActive = null;
    jitShown = new Set();
    let done = false;
    try { done = localStorage.getItem(COACH_DONE_KEY) === '1'; } catch { done = false; }
    if (done || game.phase !== 'build') { coachStep = null; $('coach').classList.add('hidden'); return; }
    setCoach(0);
  }
  // Events that move the coach: 'tile' (a tile clicked or a letter typed),
  // 'build' (a building raised), 'newday' (a new day begins), 'dismiss'.
  function coachEvent(name) {
    // GOT IT dismisses whatever the bar shows — the intro OR a
    // just-in-time tip. (v6 bug found by the V6 playtest group: the
    // dismiss used to be ignored once the intro was done/skipped, so a
    // JIT tip could never be closed by a returning player.)
    if (name === 'dismiss') { coachDone(); return; }
    if (coachStep === null) return;
    if (name === 'build' && coachStep <= 1) setCoach(2);
    else if (name === 'newday' && coachStep === 2) setCoach(3);
    else if (name === 'tile' && coachStep === 3) coachDone();
  }

  function dailyLabel(seed) {
    const s = String(seed);
    const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    if (!/^\d{8}$/.test(s)) return 'DAILY';
    return `DAILY · ${Number(s.slice(6, 8))} ${months[Number(s.slice(4, 6)) - 1] || ''}`;
  }

  function lotCard(lot, idx) {
    if (!lot) {
      const sel = ui.selectedLot === idx ? ' selected' : '';
      return `<button type="button" class="lot empty${sel}" data-lot="${idx}">
        ${emptyIconSVG(30)}
        <span class="lot-empty-label">EMPTY LOT</span>
        <span class="lot-empty-hint">build here</span></button>`;
    }
    const b = lot.building;
    const doubled = b.name.includes(game.keystone);
    const sel = ui.selectedLot === idx ? ' selected' : '';
    // v6 item 1: chimney smoke — fire buildings puff while they stand
    // (two rising circles, CSS animation; frozen in ?shot= mode).
    // v7: the list matches the chimneys drawn in art.js iconInner.
    // v8: SMITH + POTTERY join (their chimneys were added in art.js).
    const smoke = ['FACTORY', 'FORGE', 'KILN', 'SMITHY', 'BAKERY', 'BREWERY', 'SMITH', 'POTTERY'].includes(b.name)
      ? '<span class="smoke" aria-hidden="true"><i></i><i></i></span>' : '';
    // v6 item 6: neighbor bonus — effective folk + a label when it applies.
    const nb = game.neighborBonus ? game.neighborBonus(idx) : { folk: 0, production: 0 };
    const effFolk = b.folk + nb.folk;
    return `<button type="button" class="lot built${sel}" data-lot="${idx}">
      ${smoke}${iconSVG(b.name, 34)}
      <span class="lot-name">${b.name}</span>
      <span class="lot-syl">${b.syllables.join(' · ')}</span>
      <span class="lot-stats">${effFolk} folk · +${b.production + nb.production}${doubled ? '×2' : ''} tiles/day</span>
      ${nb.production > 0 ? '<span class="lot-bonus">+1 NEIGHBOR</span>' : ''}
      ${game.isWellProtected && game.isWellProtected(idx) ? '<span class="lot-watered">💧 WATERED</span>' : ''}
      ${doubled ? '<span class="lot-key">KEYSTONE ×2</span>' : ''}
    </button>`;
  }

  // Catalogue rows: in compact mode (before the first build) only the rows
  // that matter right now are shown — affordable words, live contracts,
  // and buildings already standing. Everything else collapses until the
  // player asks for it (or builds their first word, which expands it).
  function catalogueRow(b, showFull) {
    const built = game.lots.filter((l) => l && l.building.name === b.name).length;
    const can = game.spellFromTray(b.name) !== null && game.phase === 'build';
    const isContract = game.contracts.some((c) => c.word === b.name && !c.fulfilled);
    // A word can be BOTH built already and affordable again (duplicates are
    // allowed — each copy is its own building), so both classes can apply.
    const cls = [built > 0 ? 'built' : '', can ? 'affordable' : '', isContract ? 'contract' : '',
      game.bonusDistrict && DISTRICTS[b.name] === game.bonusDistrict ? 'season-bonus' : '',
      (!showFull && !can && !isContract && built === 0) ? 'collapsed' : ''].filter(Boolean).join(' ');
    return `<div class="cat-row ${cls}">
      <span class="cat-name">${b.name}</span>
      <span class="cat-syl">${b.syllables.join(' · ')}</span>
      <span class="cat-stats">${b.folk} folk · +${b.production}/day${built > 0 ? ` · ×${built} built` : ''}</span>
      <span class="cat-blurb">${b.blurb}</span>
      ${b.def ? `<span class="cat-def">${b.def}</span>` : ''}
      <span class="cat-district">${DISTRICTS[b.name] || ''}</span>
      ${can ? '<span class="cat-can">✓ CAN BUILD</span>' : ''}
    </div>`;
  }

  function renderLedger() {
    const led = game.ledger;
    if (!led) {
      $('ledger').innerHTML = `<h3>DAY LEDGER</h3><p class="ledger-empty">End a day to see the ledger: what your buildings produced, what upkeep ate, and what crumbled.</p>`;
      return;
    }
    const fresh = led.day !== lastLedgerDay;
    lastLedgerDay = led.day;
    const rows = led.detail.map((d) => `<li>${d.name}: +${d.tiles} tiles${d.doubled ? ' (keystone ×2)' : ''}${d.neighborBonus ? ` (+${d.neighborBonus} neighbor)` : ''}</li>`).join('');
    const season = led.day === 1 && led.season
      ? `<li>${led.season} in ${game.townName || 'town'} — ${led.bonusDistrict} in season (orders there earn +1 redraw).</li>` : '';
    // v6 item 4: the day's event and what it did (some events pay a
    // small redraw effect — see config.js EVENTS).
    const eventLines = led.event ? `<li>Event: ${led.event.name} — ${led.event.text}</li>` : '';
    // v6 item 5: the day's new residents move in on the ledger.
    const residents = (led.residents || []).length > 0
      ? `<li>New residents: ${(led.residents || []).map((r) => `${r.resident} (${r.word})`).join(', ')}.</li>` : '';
    const crumble = led.crumbled.length > 0
      ? `<li class="bad">Crumbled: ${led.crumbled.join(', ')} — tiles returned to the tray.</li>` : '';
    const neighbor = (led.neighborTiles ?? 0) > 0
      ? `<li>Neighbor bonuses: +${led.neighborTiles} tiles.</li>` : '';
    const upkeep = led.upkeep !== null ? `<li>Upkeep at dawn: ${led.upkeep} tile${led.upkeep === 1 ? '' : 's'} eaten.</li>` : '';
    const missed = (led.missed ?? 0) > 0
      ? `<li class="bad">Missed orders: ${led.missed} — ${led.wasted} tile${led.wasted === 1 ? '' : 's'} wasted.</li>` : '';
    const storm = led.storm
      ? `<li class="bad">⛈ Storm at dawn — upkeep doubled.</li>`
      : (led.stormWarning ? `<li class="warn">⚠ Storm coming tomorrow — upkeep doubles at dawn. Stock tiles!</li>` : '');
    $('ledger').innerHTML = `<h3>DAY ${led.day} LEDGER</h3>
      <ul class="${fresh ? 'fresh' : ''}">${season}${eventLines}${residents}<li>Production: +${led.produced} tiles</li>${rows}${upkeep}${crumble}${missed}${neighbor}${storm}</ul>`;
  }

  function render() {
    // HUD
    $('hud-town').textContent = game.townName ? `town of ${game.townName}` : '';
    // v6 item 12: the difficulty label lives in the HUD (Classic only).
    $('hud-mode').textContent = game.mode === 'daily' ? dailyLabel(game.seed)
      : game.mode === 'classic' ? `CLASSIC · ${DIFFICULTIES[game.difficulty].label}`
      : MODES[game.mode].label;
    $('hud-day').textContent = game.mode === 'endless'
      ? `DAY ${game.day}`
      : `${Math.min(game.day, GAME.days)} / ${GAME.days}`;
    $('day-dots').innerHTML = game.mode === 'endless' ? '' : Array.from({ length: GAME.days }, (_, i) =>
      `<span class="day-dot${i + 1 < game.day ? ' done' : i + 1 === game.day ? ' now' : ''}"></span>`).join('');
    $('hud-folk').textContent = game.mode === 'endless'
      ? `${game.folk} folk`
      : `${game.folk} / ${game.target}`; // v6 item 12: target by difficulty
    $('folk-fill').style.width = game.mode === 'endless'
      ? '100%'
      : `${Math.min(100, (game.folk / game.target) * 100)}%`;
    $('hud-best').textContent = game.mode === 'endless' && game.bestDays > 0
      ? `${game.best} (${game.bestDays}d)`
      : String(game.best);
    $('btn-mute').textContent = game.muted ? 'SOUND: OFF' : 'SOUND: ON';
    // v8: the volume slider follows the audio volume (set by the slider
    // itself, or restored from localStorage at boot).
    const vs = $('vol-slider');
    if (vs && audio && audio.getVolume) vs.value = String(Math.round(audio.getVolume() * 100));
    $('btn-pause').textContent = game.paused ? 'RESUME' : 'PAUSE';

    // Skyline: the town as a place — it grows as buildings rise.
    // v6 item 1: clouds come from the town name (deterministic sky).
    // v6 item 10: the sun takes the season's colour.
    // v7: ui.pipCheer jumps Pip in the skyline for 650 ms after a build.
    // v8: the sun also follows the day phase (morning gold / noon season
    // / dusk vermilion) — the same rule as the board tint below, so the
    // sky, the sun and the board change together.
    $('skyline').innerHTML = skylineSVG(game.lots, game.townName, game.season, ui.pipCheer, game.day <= 2 ? 'morning' : game.day <= 5 ? 'noon' : 'dusk');
    // v6 item 10: season chip — the season and its in-season quarter.
    // v8: the quarter's orders earn +1 redraw (once a day) — the chip
    // says so, so the mechanic is visible before the first order.
    $('season').innerHTML = game.season
      ? `<span class="season-dot season-${game.season.toLowerCase()}"></span>${game.season} in ${game.townName || 'town'} · <b>${game.bonusDistrict}</b> in season · orders earn +1 redraw`
      : '';
    // v6 item 4: today's event chip (empty on Day 1 — no event).
    $('event').innerHTML = game.todayEvent
      ? `<span class="event-dot"></span><b>${game.todayEvent.name}</b> — ${game.todayEvent.text}`
      : '';
    // v6 item 5: Pip's line of the day (storm days get the storm line).
    $('pip-line').innerHTML = game.pipLine
      ? `<span class="pip-quote">“${game.pipLine(game.day)}”</span> — Pip`
      : '';
    // Mascots with moods (v6 item 1): menu Pip is proud on a streak of
    // 2+, the end Pip is happy/determined by the result, the coach Pip
    // worries when a storm is coming. The skyline Pip stays neutral.
    $('menu-mascot').innerHTML = mascotSVG(64, game.bestStreak >= 2 ? 'proud' : 'neutral');
    // v8: Pip waves his type block on a win (the .pip-wave animation).
    $('end-mascot').innerHTML = mascotSVG(56, !game.result ? 'neutral' : game.result.won ? 'happy' : 'determined', !!(game.result && game.result.won));
    $('coach-mascot').innerHTML = mascotSVG(28, (isStormDay(game, game.day) || isStormDay(game, game.day + 1)) ? 'worried' : 'neutral');
    // v6 item 19: the demo strip is set once (re-rendering it would wipe
    // the cycling highlight); the interval pops one building at a time.
    if (!$('menu-skyline').dataset.done) {
      $('menu-skyline').innerHTML = demoStripSVG();
      $('menu-skyline').dataset.done = '1';
      $('demo-line').textContent = 'LIVE FROM THE PRESS — a busy town, one word at a time.';
    }
    // v6 item 18: lifetime record in the menu.
    const l = game.lifetime || { runs: 0, wins: 0, wordsBuilt: 0, bestFolk: 0, bestCombo: 0 };
    $('menu-record').innerHTML = l.runs > 0
      ? `<span class="record-line">PRESS RECORD — ${l.runs} run${l.runs === 1 ? '' : 's'} · ${l.wins} win${l.wins === 1 ? '' : 's'} · ${l.wordsBuilt} words · best ${l.bestFolk}${(l.bestCombo ?? 0) > 0 ? ` · best combo ×${l.bestCombo}` : ''}</span> <button id="btn-reset-record" type="button" class="linklike">RESET RECORD</button>`
      : '<span class="record-line">PRESS RECORD — no runs yet. Your first town awaits.</span>';
    // v6 item 2: PRESS HONOURS — achievements, unlock words, daily stamps.
    renderHonours();
    // v6 item 17: CONTINUE — shown only while the menu is open and a
    // save exists (never automatic; a normal start is always fresh).
    if (!$('overlay-menu').classList.contains('hidden')) {
      const save = game.getSave ? game.getSave() : null;
      const cb = $('btn-continue');
      if (cb) {
        cb.classList.toggle('hidden', !save);
        if (save) {
          const modeLabel = save.mode === 'daily' ? 'Daily' : save.mode === 'endless' ? 'Endless' : `Classic · ${DIFFICULTIES[save.difficulty]?.label || 'Normal'}`;
          $('continue-sub').textContent = `Day ${save.day} · ${save.folk} folk · ${modeLabel} — pick up where you left off.`;
        }
      }
    }
    // v6 item 15: the menu lede names the town.
    // v6 item 12: the menu labels follow the SELECTED difficulty
    // (ui.difficulty) — the running game's tuning (game.target) is only
    // for the HUD and the end screen, never the menu choice.
    const selDiff = DIFFICULTIES[ui.difficulty] || DIFFICULTIES.normal;
    $('menu-lede').textContent = `Buildings are words. The currency is syllables. Spell a building, feed it at dawn, and fill ${game.townName || 'the town'} to ${selDiff.target} townsfolk.`;
    // v6 item 12: the difficulty buttons show the current selection, and
    // the Classic button + how-to follow the selected target.
    for (const d of ['easy', 'normal', 'hard']) {
      const btn = $(`btn-diff-${d}`);
      if (btn) btn.setAttribute('aria-pressed', String(ui.difficulty === d));
    }
    $('classic-sub').textContent = `Reach ${selDiff.target} townsfolk in 7 days.`;
    $('howto-target').textContent = String(selDiff.target);
    $('howto-target-5').textContent = String(selDiff.target);
    $('howto-target-5b').textContent = String(selDiff.target);
    $('howto-target-5c').textContent = String(selDiff.target);
    // v6 item 1: day phases — morning (days 1-2), noon (3-5), dusk (6+).
    // Pure CSS tint on the board; the class is state, not animation.
    const phase = game.day <= 2 ? 'morning' : game.day <= 5 ? 'noon' : 'dusk';
    $('board').classList.remove('day-phase-morning', 'day-phase-noon', 'day-phase-dusk');
    $('board').classList.add(`day-phase-${phase}`);

    // Storm (v5): today's storm doubles upkeep; tomorrow's storm is
    // warned in advance so the player can stock tiles.
    const stormToday = isStormDay(game, game.day);
    const stormTomorrow = isStormDay(game, game.day + 1);
    // v6 item 9: just-in-time coach — the first storm warning, once.
    if (stormTomorrow && game.phase === 'build') {
      coachJIT('storm', '⚠ Storm tomorrow — upkeep doubles at dawn. Stock tiles!');
    }
    $('storm').innerHTML = stormToday
      ? `<span class="storm-chip today">⛈ STORM TODAY — each building eats 2 tiles at dawn</span>`
      : stormTomorrow
        ? `<span class="storm-chip warn">⚠ STORM TOMORROW — upkeep doubles at dawn. Stock tiles!</span>`
        : '';
    $('board').classList.toggle('storm-today', stormToday);

    // Lots
    $('lots').innerHTML = game.lots.map((lot, i) => lotCard(lot, i)).join('');

    // Keystone (today + tomorrow's letter: a preview, not just a gauge)
    const nextKey = KEYSTONES[game.day % KEYSTONES.length];
    $('keystone').innerHTML = `<span class="key-label">KEYSTONE LETTER</span>
      <span class="key-letter">${game.keystone}</span>
      <span class="key-text">Buildings with <b>${game.keystone}</b> in their name produce <b>DOUBLE</b> tiles today.</span>
      <span class="key-next">Tomorrow: <b>${nextKey}</b></span>`;

    // Contracts (a contract you can fulfil RIGHT NOW gets a pulsing ring)
    $('contracts').innerHTML = `<h3>TOWN ORDERS</h3>` + (game.contracts.length === 0
      ? '<p class="contracts-empty">No orders today.</p>'
      : game.contracts.map((c) => {
          const b = game.byName.get(c.word); // v6 item 2: the run catalogue
          const ready = !c.fulfilled && game.spellFromTray(c.word) !== null && game.phase === 'build';
          return `<div class="contract ${c.fulfilled ? 'done' : ''}${ready ? ' ready' : ''}">
            <span class="contract-word">${c.word}</span>
            <span class="contract-pay">+${c.bonusTiles} tiles · +${c.bonusFolk} folk</span>
            <span class="contract-state">${c.fulfilled ? 'FULFILLED ✓' : ready ? 'READY — BUILD IT NOW' : 'TODAY ONLY — expires at dawn'}</span>
            <span class="contract-syl">${b.syllables.join(' · ')}</span>
          </div>`;
        }).join(''));

    // Streak chip (only when a streak is live — less is more)
    $('streak').innerHTML = game.streak >= 1
      ? `<span class="streak-fire">🔥</span> STREAK ${game.streak} — town orders ${game.streak} day${game.streak === 1 ? '' : 's'} running · best ${game.bestStreak}`
      : '';

    // v6 item 5: the rival — Mayor Bramble of Inkwick. A benchmark, never
    // a lose condition: the chip shows who's ahead, nothing more.
    const rival = game.rivalFolk ? game.rivalFolk(game.day) : 0;
    const diff = game.folk - rival;
    $('rival').innerHTML = game.phase === 'build' || game.result
      ? `<span class="rival-flag">🏰</span> RIVAL INKWICK: <b>${rival} folk</b> — ${diff > 0 ? `you lead by ${diff}` : diff < 0 ? `Inkwick leads by ${-diff}` : 'dead heat'}`
      : '';

    // Word display
    const chunks = segmentTyped(ui.typed, game.tray);
    $('word-display').innerHTML = ui.typed.length === 0
      ? '<span class="word-empty">Your word appears here…</span>'
      : chunks.map((c) => `<span class="chunk ${c.ok ? 'ok' : 'bad'}">${c.text}</span>`).join('<span class="chunk-sep">·</span>');
    const entry = game.byName.get(ui.typed); // v6 item 2: the run catalogue
    if (entry) {
      $('word-hint').textContent = `${entry.name}: ${entry.folk} folk · +${entry.production} tiles/day · ${entry.blurb}`;
    } else if (ui.typed.length > 0) {
      $('word-hint').textContent = 'Not a building in the catalogue — check the list on the right.';
    } else {
      $('word-hint').textContent = 'Type letters, or click syllable tiles below.';
    }
    // Coach step 0 -> 1 the moment a real building is assembled.
    if (coachStep === 0 && entry) setCoach(1);

    // Tray (tiles already in the word being spelled are dimmed; the coach
    // glows the first tile of the first spellable word on step 0; v6 item
    // 11: tiles marked for redraw get a mustard outline instead).
    const usedTiles = new Set(ui.segments.map((s) => s.tile).filter((t) => t !== null));
    let glowIdx = -1;
    if (coachStep === 0) {
      const first = game.catalogue.find((b) => game.spellFromTray(b.name) !== null); // v6 item 2
      if (first) {
        const used = game.spellFromTray(first.name) || [];
        glowIdx = game.tray.findIndex((t) => t.id === used[0]);
      }
    }
    $('tray').innerHTML = game.tray.map((t, i) =>
      `<button type="button" class="tile${usedTiles.has(i) ? ' used' : ''}${i === glowIdx ? ' coach-glow' : ''}${ui.redrawMarked && ui.redrawMarked.has(t.id) ? ' marked' : ''}" data-tile="${i}">${t.text}</button>`).join('')
      + `<span class="tray-count">${game.tray.length} tiles</span>`;

    // v6 item 11: redraw button — armed (mark tiles) / ready / used today.
    // v7: the button shows the allowance (1 left, 2 on a FAIR day).
    const rb = $('btn-redraw');
    const markedN = ui.redrawMarked ? ui.redrawMarked.size : 0;
    rb.disabled = game.phase !== 'build' || game.redrawsLeftToday <= 0;
    rb.textContent = game.redrawsLeftToday <= 0
      ? 'REDRAW — TOMORROW'
      : ui.redrawArmed
        ? (markedN > 0 ? `SWAP ${markedN} TILE${markedN === 1 ? '' : 'S'}` : `SWAP ${game.redrawMaxToday} OLDEST`)
        : `REDRAW (${game.redrawsLeftToday} LEFT)`;
    rb.classList.toggle('armed', !!ui.redrawArmed);

    // Buttons
    $('btn-build').disabled = game.phase !== 'build';
    $('btn-build').classList.toggle('ready', coachStep === 1);
    $('btn-endday').disabled = game.phase !== 'build';
    $('btn-endday').textContent = game.mode === 'endless'
      ? `END DAY ${game.day} (E)`
      : game.day >= GAME.days ? 'END DAY 7 (E)' : `END DAY ${game.day} (E)`;

    // Message
    const msg = $('message');
    msg.textContent = message.text;
    msg.className = `msg-${message.kind}`;

    // Catalogue (v5): compact until the first build — only the rows that
    // matter right now (affordable, contracted, standing). The toggle
    // always shows the full list; the first build expands it on its own.
    const showFull = ui.catalogueFull;
    $('catalogue').innerHTML = game.catalogue.map((b) => catalogueRow(b, showFull)).join(''); // v6 item 2
    const visibleCount = showFull
      ? game.catalogue.length
      : $('catalogue').querySelectorAll('.cat-row:not(.collapsed)').length;
    $('cat-count').textContent = showFull
      ? `${game.catalogue.length} words`
      : `${visibleCount} of ${game.catalogue.length} words — relevant now`;
    $('btn-cat-toggle').textContent = showFull ? 'SHOW RELEVANT ONLY' : `SHOW ALL (${game.catalogue.length})`;

    renderLedger();

    // Screen-reader status
    $('status').textContent = `Day ${game.day} of ${game.mode === 'endless' ? 'endless' : GAME.days}. ${game.folk} townsfolk. ${game.tray.length} tiles in the tray.`;
  }

  // v6 item 2: PRESS HONOURS — the menu panel: achievements (locked
  // ones greyed), unlock words (locked ones show how to earn them), and
  // this week's daily stamps (7 dots, today last). 3 stamps in a week
  // unlocks a word.
  const UNLOCK_HOW = {
    'first-contract': 'Fulfil your first town order',
    'streak-3': 'Reach a 3-day order streak',
    'first-storm': 'Survive your first storm',
    'first-win': 'Win your first town',
    'full-town': 'Have all 12 lots standing',
    'endless-10': 'Reach Day 10 in Endless',
  };
  function renderHonours() {
    const el = $('honours');
    if (!el) return;
    const ach = ACHIEVEMENTS.map((a) => {
      const got = (game.achievements || []).includes(a.id);
      return `<li class="${got ? 'got' : 'locked'}">${got ? '🏅' : '·'} <b>${a.name}</b> — ${a.text}</li>`;
    }).join('');
    const words = UNLOCK_WORDS.map((w) => {
      const got = (game.unlocks || []).includes(w.name);
      return `<li class="${got ? 'got' : 'locked'}">${got ? '🔓' : '·'} <b>${w.name}</b> — ${got ? w.blurb : `Unlock: ${UNLOCK_HOW[w.trigger] || w.trigger}.`}</li>`;
    }).join('');
    // This week's stamps: the last 7 days ending today.
    const stamps = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
      const s = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      stamps.push(`<span class="stamp${(game.stamps || []).includes(s) ? ' got' : ''}" title="${s}">${(game.stamps || []).includes(s) ? '●' : '○'}</span>`);
    }
    el.innerHTML = `<h3>PRESS HONOURS</h3>
      <ul class="honours-list">${ach}</ul>
      <h3>UNLOCKED WORDS</h3>
      <ul class="honours-list">${words}</ul>
      <p class="stamps-line">DAILY STAMPS — 3 in a week unlocks a word: ${stamps.join(' ')}</p>`;
  }

  // v6 item 2: toast — a short, non-blocking announcement for a new
  // achievement or unlock (pointer-events none; it never blocks input).
  let toastTimer = null;
  function showToast(text) {
    const el = $('toast');
    el.textContent = text;
    el.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }

  function setMessage(text, kind) {
    message = { text, kind: kind || 'info' };
    render();
  }

  // v6 item 9: the full rules live behind a toggle — the how-to opens
  // with 3 cards, not the 5-paragraph wall.
  function toggleFullRules() {
    const el = $('full-rules');
    const hidden = el.classList.toggle('hidden');
    $('btn-full-rules').textContent = hidden ? 'Full rules →' : 'Hide full rules';
  }

  function showHowTo() { $('overlay-howto').classList.remove('hidden'); }
  function hideHowTo() { $('overlay-howto').classList.add('hidden'); }
  function showMenu() { $('overlay-menu').classList.remove('hidden'); startDemo(); }
  function hideMenu() { $('overlay-menu').classList.add('hidden'); stopDemo(); }
  function showBoot() { $('overlay-boot').classList.remove('hidden'); }
  function hideBoot() { $('overlay-boot').classList.add('hidden'); }
  function showPause() { $('overlay-pause').classList.remove('hidden'); }
  function hidePause() { $('overlay-pause').classList.add('hidden'); }

  function showEnd(result) {
    const won = result.won;
    const endless = game.mode === 'endless';
    const town = game.townName || 'the town';
    $('end-kicker').textContent = won
      ? `COMPLETE · DAY ${result.day}`
      : endless
        ? `DAY ${result.day} · THE PRESS RUNS DRY`
        : `DAY ${GAME.days} · THE PRESS RUNS DRY`;
    $('end-title').textContent = won ? 'THE TOWN IS COMPLETE' : 'THE TOWN FADES';
    // v6 item 16: "what happened" — the biggest cause of the fade, from
    // the run's loss stats (storm tiles / missed orders / crumbles). An
    // idle run names the missed orders; a run with no cause at all keeps
    // the old line.
    const ls = game.lossStats || { stormTiles: 0, missedContracts: 0, crumbled: 0 };
    const cause = ls.missedContracts >= ls.stormTiles && ls.missedContracts >= ls.crumbled && ls.missedContracts > 0
      ? `${ls.missedContracts} town order${ls.missedContracts === 1 ? '' : 's'} went unfulfilled.`
      : ls.stormTiles >= ls.crumbled && ls.stormTiles > 0
        ? `The storm ate ${ls.stormTiles} extra tile${ls.stormTiles === 1 ? '' : 's'}.`
        : ls.crumbled > 0
          ? `${ls.crumbled} building${ls.crumbled === 1 ? '' : 's'} crumbled for lack of tiles.`
          : 'The words ran out before the town did.';
    $('end-lede').textContent = won
      ? `One hundred townsfolk, set in type. ${result.folk} townsfolk by Day ${result.day} — ${town} is complete, and the press prints your name in gold.`
      : endless
        ? `${town} ran ${result.day} day${result.day === 1 ? '' : 's'} before the press ran dry. Upkeep grows every week — how much longer next time?`
        : `${town} reached ${result.folk} of ${game.target} townsfolk. ${cause}`;
    const built = game.lots.filter(Boolean).length;
    // v6 item 5: the rival comparison on the end screen (benchmark only).
    const rivalFolk = game.rivalFolk ? game.rivalFolk(result.day) : 0;
    const rivalDiff = result.folk - rivalFolk;
    const rivalLine = rivalDiff > 0
      ? `You beat Inkwick by ${rivalDiff} folk!`
      : rivalDiff < 0
        ? `Inkwick beat you by ${-rivalDiff} — rematch?`
        : 'A dead heat with Inkwick!';
    const l = game.lifetime || { runs: 0, wins: 0, wordsBuilt: 0, bestFolk: 0 };
    $('end-stats').innerHTML = `<p><b>Final townsfolk:</b> ${result.folk}${endless ? '' : ` / ${game.target}`}</p>
      <p><b>Buildings standing:</b> ${built} of ${GAME.lots}</p>
      <p><b>Words built:</b> ${game.builtCount}</p>
      <p><b>Best townsfolk:</b> ${game.best}</p>
      ${endless ? `<p><b>Days survived:</b> ${result.day} (best ${game.bestDays})</p>` : ''}
      <p><b>Best contract streak:</b> ${game.bestStreak} day${game.bestStreak === 1 ? '' : 's'}</p>
      ${(game.bestCombo ?? 0) > 0 ? `<p><b>Best combo:</b> QUICK PRESS ×${game.bestCombo}</p>` : ''}
      <p><b>Rival Inkwick:</b> ${rivalFolk} folk — ${rivalLine}</p>
      <p><b>Press record:</b> ${l.runs} run${l.runs === 1 ? '' : 's'} · ${l.wins} win${l.wins === 1 ? '' : 's'} · ${l.wordsBuilt} words</p>`;
    $('share-panel').classList.add('hidden');
    $('share-msg').textContent = '';
    $('overlay-end').classList.remove('hidden');
  }

  function hideEnd() { $('overlay-end').classList.add('hidden'); }

  // Flash the word box red (invalid word) — via fx so the shake is the
  // same reusable effect as everywhere else.
  function flashWordbox() { if (fxRef) fxRef.flashWordbox($('wordbox')); }

  // v6 item 14: QUICK PRESS combo meter — "COMBO ×2" with a bar that
  // shrinks over the 20 s window. setComboTime is called by a 250 ms UI
  // tick in main.js; it never touches game state. (The tile bonus was
  // cut for the anchor — the meter is feedback only.)
  function showCombo(level) {
    const el = $('combo');
    el.innerHTML = `<span class="combo-label">QUICK PRESS ×${level}</span><span class="combo-bar"><i style="width:100%"></i></span>`;
    el.classList.add('show');
  }
  function hideCombo() {
    const el = $('combo');
    el.classList.remove('show');
    el.innerHTML = '';
  }
  function setComboTime(leftMs, windowMs) {
    const el = $('combo');
    const bar = el.querySelector('.combo-bar i');
    if (!bar) return;
    bar.style.width = `${Math.max(0, Math.min(100, (leftMs / windowMs) * 100))}%`;
  }

  // Day banner (v5): a strip that sweeps across the board at each new
  // day — the day change is an event you see, not a number that ticks.
  // Storm days get the storm wording. Pointer-events none; it never
  // blocks input.
  function showDayBanner(day, storm, keystone) {
    const el = $('day-banner');
    el.textContent = storm
      ? `⛈ DAY ${day} — STORM · upkeep doubled`
      : `DAY ${day} · KEYSTONE ${keystone}`;
    el.classList.toggle('storm', storm);
    el.classList.remove('show');
    void el.offsetWidth; // restart the animation
    el.classList.add('show');
  }

  // v6 item 19: the demo strip cycles one building every ~2.5 s while
  // the menu is open — a living town behind the mode buttons. Never in
  // ?shot= mode (the menu screenshot must stay deterministic), and never
  // touching game state.
  function startDemo() {
    if (demoTimer) return;
    if (document.body.classList.contains('shot-mode')) return;
    demoIdx = -1;
    demoTimer = setInterval(() => {
      const strip = $('menu-skyline');
      if (!strip || $('overlay-menu').classList.contains('hidden')) return;
      const els = [...strip.querySelectorAll('.demo-bldg')];
      if (els.length === 0) return;
      els.forEach((el) => el.classList.remove('demo-active'));
      demoIdx = (demoIdx + 1) % els.length;
      const el = els[demoIdx];
      el.classList.remove('demo-active');
      void el.getBoundingClientRect(); // restart the pop animation
      el.classList.add('demo-active');
      const name = DEMO_BUILDINGS[demoIdx] || '';
      const line = $('demo-line');
      if (line) line.textContent = `LIVE FROM THE PRESS — the ${name} rises!`;
    }, 2500);
  }
  function stopDemo() {
    if (demoTimer) { clearInterval(demoTimer); demoTimer = null; }
  }

  // v6 item 13: high-contrast mode. Every important signal already has
  // text or an icon; the .hc rules (style.css) add shape + labels so no
  // signal is colour-only.
  function toggleContrast() {
    const on = document.body.classList.toggle('hc');
    const btn = $('btn-contrast');
    if (btn) btn.setAttribute('aria-pressed', String(on));
    return on;
  }

  // v6 item 7: share panel (Wordle-style). The text itself is built in
  // main.js (it owns the game state); this only shows/hides the panel.
  function showSharePanel(text) {
    const panel = $('share-panel');
    const ta = $('share-text');
    ta.value = text;
    panel.classList.remove('hidden');
  }
  function hideSharePanel() { $('share-panel').classList.add('hidden'); }
  function setShareMsg(text) { $('share-msg').textContent = text; }

  function setFx(f) { fxRef = f; }

  return {
    render, setMessage, showHowTo, hideHowTo, showMenu, hideMenu,
    showBoot, hideBoot, showEnd, hideEnd, showPause, hidePause,
    startCoach, coachEvent, flashWordbox, setFx, showDayBanner, $,
    toggleContrast, showSharePanel, hideSharePanel, setShareMsg,
    startDemo, stopDemo,
    showCombo, hideCombo, setComboTime, // v6 item 14
    showToast, // v6 item 2
    coachJIT, toggleFullRules, // v6 item 9
  };
}
