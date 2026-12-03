// TYPESTOWN — main.js
// One job: bootstrap. Read the seed/shot from the URL, create the game, the
// audio, the renderer and the input, wire the game events to sounds and
// overlays, and start Day 1. No game logic lives here.

import { GAME } from './config.js';
import { createGame } from './town.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam > 0 ? seedParam : GAME.seed;

const ui = { typed: '', segments: [], selectedLot: null, justBuiltLot: null };
let game = createGame(seed);
const audio = createAudio();
const renderer = createRenderer(game, audio, ui, document.getElementById('app'));
let input = null;

function wireEvents() {
  game.onEvent = (type, data) => {
    if (type === 'build') audio.build();
    else if (type === 'contract') audio.contract();
    else if (type === 'echo') audio.echo();
    else if (type === 'end-day') audio.day();
    else if (type === 'crumble') audio.crumble();
    else if (type === 'win') { audio.win(); renderer.showEnd(data); }
    else if (type === 'lose') { audio.lose(); renderer.showEnd(data); }
  };
}

function restart() {
  const freshSeed = (Date.now() % 100000) + 1;
  game.reset(freshSeed); // in place: renderer + input keep working
  ui.typed = '';
  ui.segments = [];
  ui.selectedLot = null;
  ui.justBuiltLot = null;
  renderer.hideEnd();
  renderer.hidePause();
  renderer.showHowTo();
  renderer.setMessage('A new town, a new press run. Spell a building from your tray.', 'info');
  renderer.render();
}

input = createInput(game, audio, renderer, ui, { restart });
input.bind();
wireEvents();
game.start();

// Screenshot states (?shot=...) drive the real game; a normal visit shows
// the how-to overlay over a fresh Day 1 town.
const shot = applyShot(game, ui, renderer, input);
if (!params.get('shot')) renderer.showHowTo();
renderer.render();

// Exposed for the automated playtests (and for curious players): the live
// game object, read-only in practice. The playtests drive the real UI;
// this handle only lets them read state and check results.
window.__typestown = { get game() { return game; }, shot };
