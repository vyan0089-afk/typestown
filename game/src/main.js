// TYPESTOWN — main.js
// One job: bootstrap. Read the seed/mode/shot from the URL, create the game,
// the audio, the effects, the renderer and the input, wire the game events
// to sounds, juice and overlays, and start Day 1. No game logic lives here.
//
// Screen flow: Boot (0.6 s press plate) -> Menu (Classic / Daily / Endless)
// -> Game -> GameOver. A ?shot= URL skips the boot and goes straight to the
// screenshot state, so the shots stay deterministic. A ?mode= URL starts
// that mode directly (handy for tests and deep links).

import { GAME } from './config.js';
import { BY_NAME } from './letters.js';
import { createGame, isStormDay } from './town.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createFx } from './fx.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam > 0 ? seedParam : GAME.seed;
const MODES = ['classic', 'daily', 'endless'];
const modeParam = params.get('mode');
const startMode = MODES.includes(modeParam) ? modeParam : 'classic';

// The daily puzzle's seed is today's date as YYYYMMDD — the same town for
// everyone, every day, and a new one tomorrow.
function dailySeed() {
  const d = new Date();
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}
function seedFor(mode) {
  if (mode === 'daily') return dailySeed();
  if (mode === 'endless') return (Date.now() % 100000) + 1;
  return seed;
}

const ui = { typed: '', segments: [], selectedLot: null, catalogueFull: false, redrawArmed: false, redrawMarked: new Set(), difficulty: 'normal' }; // v6 item 12
let game = createGame(seedFor(startMode), startMode);
const audio = createAudio();
const board = () => document.getElementById('board');
let fx = null;
const renderer = createRenderer(game, audio, ui, document.getElementById('app'), null);
let input = null;

// The effects module needs #board, which only exists after the renderer
// builds the page — so it is created here and handed to the renderer and
// the input through their hooks (the renderer keeps a reference too).
fx = createFx(board());
renderer.setFx(fx);

function lotEl(idx) {
  return renderer.$('lots').querySelector(`[data-lot="${idx}"]`);
}
function contractEl(word) {
  return [...renderer.$('contracts').querySelectorAll('.contract')].find((el) =>
    el.querySelector('.contract-word')?.textContent.trim() === word) || null;
}

// v6 item 14: QUICK PRESS combo state (UI timing only — the game core
// never sees it, so the Node sweep and the ?shot= states are untouched).
const COMBO_WINDOW_MS = 20000;
const COMBO_MAX = 3;
let comboLevel = 0;
let lastBuildAt = 0;
// The combo meter bar shrinks over the 20 s window; at zero the combo
// resets. A 250 ms tick is UI-only and never touches game state.
setInterval(() => {
  if (shot || comboLevel === 0) return;
  const left = COMBO_WINDOW_MS - (Date.now() - lastBuildAt);
  if (left <= 0) {
    comboLevel = 0;
    renderer.hideCombo();
  } else {
    renderer.setComboTime(left, COMBO_WINDOW_MS);
  }
}, 250);

function wireEvents() {
  game.onEvent = (type, data) => {
    if (type === 'build') {
      audio.build();
      // v6 item 14: QUICK PRESS combo — a build within 20 s of the
      // previous one raises the combo (max ×3). CUT (anchor): the combo
      // was meant to grant +1 tile per level, but measured 4 Des the
      // browser bot won on Day 3 with 112 folk (Day 1 alone: 12
      // buildings, folk 90 — the tray flooded) and the v5 missed-orders
      // check broke with it (Day-1 contracts became spellable). Even
      // +1 tile per build floods the bot, so the tile bonus is CUT.
      // The combo survives as feedback: the meter, the ×N, and the best
      // combo in the lifetime record. Tiles: never. Date.now()-based,
      // NOT rng, so the game state stays deterministic; ?shot= never
      // uses it.
      if (!shot) {
        const now = Date.now();
        if (now - lastBuildAt <= COMBO_WINDOW_MS) comboLevel = Math.min(comboLevel + 1, COMBO_MAX);
        else comboLevel = 0;
        lastBuildAt = now;
        if (comboLevel > game.bestCombo) game.bestCombo = comboLevel;
        if (comboLevel > 0) {
          renderer.showCombo(comboLevel);
          // v6 item 9: just-in-time coach — the first combo.
          if (comboLevel === 1) renderer.coachJIT('combo', 'QUICK PRESS! Fast builds raise your combo — your best is on the press record.');
        } else {
          renderer.hideCombo();
        }
        // v7: QUICK PRESS ×2 earns +1 redraw (once per day). Bot-safe:
        // the greedy bot never redraws (and ?shot= never reaches this
        // branch — Date.now()-based combos are browser-only).
        if (comboLevel >= 2 && !game.comboRedrawGrantedToday) {
          game.comboRedrawGrantedToday = true;
          game.grantRedraw('QUICK PRESS');
        }
      }
      // Juice (v5, reads at full scale): a BIG ink burst (28 dots), a
      // shockwave ring, a big floating folk count, hit-stop, board shake.
      // The first build also expands the catalogue (progressive disclosure).
      // v7: Pip jumps in the skyline for 650 ms — the pressman cheers
      // every building (ui.pipCheer feeds skylineSVG; the timeout clears
      // it so the next render puts Pip back on the ground).
      ui.catalogueFull = true;
      if (!shot) {
        ui.pipCheer = true;
        renderer.render();
        setTimeout(() => { ui.pipCheer = false; renderer.render(); }, 650);
      }
      const lot = lotEl(data.lot);
      fx.burstAt(lot, undefined, 28, 10);
      fx.ringAt(lot);
      fx.floatTextAt(lot, `+${BY_NAME.get(data.word)?.folk ?? 0} folk`, 'big');
      fx.hitstop();
      fx.shake(board());
    } else if (type === 'contract') {
      audio.contract();
      const card = contractEl(data.word);
      fx.burstAt(card, ['#E9A820', '#D9482B', '#FFF3C4', '#7A9B76'], 18, 9);
      fx.floatTextAt(card, `+${data.bonusTiles} tiles`, 'gold big');
    } else if (type === 'end-day') {
      audio.day();
      // v6 item 14: the combo resets at End Day.
      comboLevel = 0;
      renderer.hideCombo();
    } else if (type === 'redraw-granted') {
      // v7: FAIR / BARD / QUICK PRESS granted an extra redraw.
      renderer.showToast(`🎲 ${data.reason} — +1 redraw today`);
    } else if (type === 'day-event') {
      // v7: GIFT — today's redraw swaps up to 5 tiles. v8: JAM — one
      // fewer tile (the icon rides with the event now).
      renderer.showToast(`${data.icon || '🎪'} ${data.event.name} — redraw swaps up to ${data.amount} tiles today`);
    } else if (type === 'achievement') {
      // v6 item 2: a new honour earns a toast.
      renderer.showToast(`🏅 ${data.name} — ${data.text}`);
    } else if (type === 'unlock') {
      // v6 item 2: a new word joins the catalogue.
      renderer.showToast(`🔓 New word unlocked: ${data.word}!`);
    }
    else if (type === 'crumble') {
      audio.crumble();
      const town = document.getElementById('town-col');
      fx.shake(town);
      fx.burstAt(town, ['#4A6B8A', '#1E2A38', '#B9AE97'], 10);
    } else if (type === 'storm') {
      audio.storm();
      fx.shake(board());
    } else if (type === 'new-day') {
      renderer.coachEvent('newday');
      // v6 item 3: storm days quicken the music and start the rain loop.
      audio.setMusicStorm(isStormDay(game, data.day));
      // Day banner (v5): the day change is an event you see. Skipped in
      // screenshot states — the shot must show the town, not the banner.
      if (!shot) renderer.showDayBanner(data.day, isStormDay(game, data.day), data.keystone);
    } else if (type === 'win') {
      audio.win();
      renderer.showEnd(data);
      // Confetti over the end panel (v5): the win is a celebration, and
      // the still frame must show it mid-flight.
      const panel = renderer.$('overlay-end').querySelector('.panel');
      fx.confetti(panel);
    } else if (type === 'lose') { audio.lose(); renderer.showEnd(data); }
  };
}

function startInMode(mode) {
  game.reset(seedFor(mode), mode, ui.difficulty); // v6 item 12
  ui.typed = '';
  ui.segments = [];
  ui.selectedLot = null;
  ui.redrawArmed = false;
  ui.redrawMarked = new Set();
  comboLevel = 0; // v6 item 14: a new run starts with no combo
  renderer.hideCombo();
  renderer.hideEnd();
  renderer.hidePause();
  renderer.hideMenu();
  renderer.hideHowTo();
  renderer.setMessage(
    mode === 'daily'
      ? "Today's town — the same seed for everyone. Spell a building from your tray."
      : mode === 'endless'
        ? 'Endless — no Day 7. Upkeep grows every week. How long can the press run?'
        : 'A new town, a new press run. Spell a building from your tray.',
    'info',
  );
  renderer.startCoach();
  renderer.render();
}

function restart() {
  game.clearSave(); // v6 item 17: restart abandons the run — no save
  renderer.showMenu();
  renderer.render();
}

// v6 item 17: CONTINUE — resume the saved run, and ONLY from the menu.
// A normal start is always fresh; ?shot= never reads or writes a save.
function continueRun() {
  const save = game.getSave();
  if (!save) return;
  game.reset(save.seed, save.mode, save.difficulty);
  game.restoreSave(save);
  renderer.hideEnd();
  renderer.hidePause();
  renderer.hideMenu();
  renderer.hideHowTo();
  renderer.setMessage(`Welcome back — Day ${save.day} in ${game.townName || 'town'}. The press kept your place.`, 'info');
  renderer.startCoach();
  renderer.render();
}

// v6 item 7: share text (Wordle-style) — the town's result as one
// copyable block: headline + 12-lot grid + town name + rival line
// (v6 item 5: "Beat Inkwick by N").
function shareText() {
  const r = game.result || { won: false, folk: game.folk, day: game.day };
  const rows = [0, 1, 2].map((row) =>
    game.lots.slice(row * 4, row * 4 + 4).map((l) => (l ? '🟩' : '⬜')).join('')).join('\n');
  const rivalFolk = game.rivalFolk ? game.rivalFolk(r.day) : 0;
  const rivalDiff = r.folk - rivalFolk;
  const rivalLine = rivalDiff > 0
    ? `Beat Inkwick by ${rivalDiff}`
    : rivalDiff < 0
      ? `Inkwick beat you by ${-rivalDiff}`
      : 'Dead heat with Inkwick';
  return [
    `TYPESTOWN 🏘️ ${r.folk}/100 · Day ${r.day} · ${game.builtCount} words · streak ${game.bestStreak}`,
    rows,
    `Town of ${game.townName || 'Typestown'}`,
    rivalLine,
  ].join('\n');
}

async function share() {
  const text = shareText();
  try {
    await navigator.clipboard.writeText(text);
    renderer.hideSharePanel();
    renderer.setShareMsg('Copied — share your town!');
  } catch {
    // Headless / permission-denied: show the text so it can still be
    // copied by hand. Honest fallback, not a silent failure.
    renderer.showSharePanel(text);
    renderer.setShareMsg('Clipboard blocked — copy the text below.');
  }
}

async function copyShare() {
  const text = renderer.$('share-text').value;
  try {
    await navigator.clipboard.writeText(text);
    renderer.setShareMsg('Copied — share your town!');
  } catch {
    renderer.setShareMsg('Copy failed — select the text and copy it yourself.');
  }
}

// v6 item 18: reset the lifetime record (2-click confirm lives in the
// menu button handler in input.js).
function resetLifetime() {
  try { localStorage.removeItem('typestown-lifetime'); } catch { /* ignore */ }
  game.lifetime = { runs: 0, wins: 0, wordsBuilt: 0, contractsFulfilled: 0, bestFolk: 0, totalDays: 0, bestCombo: 0 };
}

// v6 item 12: the menu difficulty choice. It sets the run difficulty
// (applied at start) and re-renders the menu labels. It deliberately
// does NOT touch game.difficulty — the running game's tuning (storms,
// target, tray) must never change mid-run from a menu click.
function setDifficulty(d) {
  if (!['easy', 'normal', 'hard'].includes(d)) return;
  ui.difficulty = d;
  renderer.render();
}

input = createInput(game, audio, renderer, ui, { restart, fx, startInMode, share, copyShare, resetLifetime, setDifficulty, continueRun });
input.bind();

// v8: the Pip easter egg — click Pip (any mascot: skyline, menu, coach)
// three times within 2 s and he tips his cap: a cheer jump, a toast,
// and a small burst. No game state changes (no folk, no tiles, no
// redraw) — it is pure decoration, and it never fires in ?shot= mode
// because screenshots never click. The listener is on `document` because
// the mascots are re-rendered (a delegated listener survives that).
let pipClicks = 0;
let pipClickAt = 0;
document.addEventListener('click', (ev) => {
  const pip = ev.target.closest('.mascot');
  if (!pip) return;
  const now = Date.now();
  pipClicks = (now - pipClickAt < 2000) ? pipClicks + 1 : 1;
  pipClickAt = now;
  if (pipClicks < 3) return;
  pipClicks = 0;
  ui.pipCheer = true;
  renderer.render();
  setTimeout(() => { ui.pipCheer = false; renderer.render(); }, 650);
  renderer.showToast('Pip tips his cap — you found the pressman’s secret!');
  // The burst anchors on #board; a menu Pip sits outside it, so only
  // burst when the clicked mascot is inside the board.
  if (pip.closest('#board')) fx.burstAt(pip, ['#E9A820', '#D9482B', '#7A9B76'], 12, 8);
  audio.pop();
});
// Screenshot states (?shot=...) drive the real game and skip the boot;
// a normal visit gets the boot plate, then the menu. `shot` is read
// here — before wireEvents/game.start — because init() already emits
// 'new-day' and the handler reads it.
const shot = params.get('shot');
// v6 item 17: ?shot= states never read or write a save.
game.shotMode = !!shot;
// v6: freeze decorative animations in shot mode so the four dossier
// screenshots stay byte-identical across runs (see style.css).
if (shot) document.body.classList.add('shot-mode');
wireEvents();
game.start();

// ZzFX creates its AudioContext at import (suspended until a gesture).
// Resume it on the first interaction so the first sound is heard — and
// start the background music (v6 item 3) on that same first gesture.
const resumeAudio = () => { audio.resume(); audio.musicStart(game.seed); };
window.addEventListener('pointerdown', resumeAudio, { once: true });
window.addEventListener('keydown', resumeAudio, { once: true });

// Screenshot states (?shot=...) drive the real game and skip the boot;
// a normal visit gets the boot plate, then the menu.
if (shot) {
  applyShot(game, ui, renderer, input);
  if (shot === 'play') {
    // The cover: replay the last build's burst on the RENDERED lot. The
    // build events fired before any render, when no lot element existed
    // yet, so their bursts had nothing to anchor to — without this the
    // cover shows a static town and no juice at all. (v5: the replay is
    // BIG — 28 dots, a ring, a big float — so it reads at full scale.)
    const today = game.lots.map((l, i) => (l && l.builtDay === game.day ? i : -1)).filter((i) => i >= 0);
    const last = today[today.length - 1];
    if (last !== undefined && last >= 0) {
      const el = lotEl(last);
      const b = game.lots[last].building;
      fx.burstAt(el, undefined, 28, 10);
      fx.ringAt(el);
      fx.floatTextAt(el, `+${b.folk} folk`, 'big');
      const prev = today[today.length - 2];
      if (prev !== undefined && prev >= 0) fx.burstAt(lotEl(prev), undefined, 14, 8);
    }
  } else if (shot === 'win') {
    // The win event's confetti fired during applyShot, before the page
    // settled — replay it fresh so the still shows it mid-flight.
    const panel = renderer.$('overlay-end').querySelector('.panel');
    if (panel) fx.confetti(panel);
  }
} else {
  renderer.showBoot();
  setTimeout(() => {
    renderer.hideBoot();
    renderer.showMenu();
    renderer.render();
  }, 650);
}
renderer.render();

// Exposed for the automated playtests (and for curious players): the live
// game object, read-only in practice. The playtests drive the real UI;
// this handle only lets them read state and check results.
window.__typestown = {
  get game() { return game; },
  shot,
  startInMode,
  shareText,
  get audioCalls() { return audio.calls; },
  get volume() { return audio.getVolume(); }, // v8: the slider volume (playtests)
  get musicPlaying() { return audio.isMusicPlaying(); },
  get audioContext() { return audio.getContext(); },
  get comboLevel() { return comboLevel; }, // v6 item 14 (playtests)
};
