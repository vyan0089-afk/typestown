// TYPESTOWN — audio.js
// One job: all sound effects, as ZzFX parameter arrays (synth, no audio
// files, no network). ZzFX v1.4.0 (MIT, Frank Force) is vendored verbatim
// in ./zzfx.js — every sound below is one zzfx() call per layer, so a
// build is a low press-thump plus a bright chime, a contract is a rising
// arpeggio, and a crumble is a noise burst sliding down.
//
// ZzFX parameter order: volume, randomness, frequency, attack, sustain,
// release, shape (0 sine, 1 triangle, 2 saw, 3 tan, 4 noise, 5 square),
// shapeCurve, slide, deltaSlide, pitchJump, pitchJumpTime, repeatTime,
// noise, modulation, bitCrush, delay, sustainVolume, decay, tremolo, filter.
// Only the parameters a sound needs are given; the rest take ZzFX defaults.
// Mute silences everything. The AudioContext is created by ZzFX at import
// (it starts suspended until a gesture); we resume it on first input, and
// every play is guarded so audio can never crash the game.

import { zzfx, ZZFX } from './zzfx.js';

export function createAudio() {
  let muted = false;
  // v8: volume (0..1), persisted in localStorage. Scales every sound:
  // ZzFX params[0], the music notes, and the rain loop. Mute stays
  // separate (a hard off); moving the slider above 0 unmutes.
  let volume = 1;
  try {
    const v = Number(localStorage.getItem('typestown-volume'));
    if (Number.isFinite(v)) volume = Math.min(1, Math.max(0, v));
  } catch { /* storage may fail */ }
  // v6 item 21: count every play() call so the playtest can PROVE a sound
  // was triggered (headless cannot hear). The counter never affects sound.
  let calls = 0;
  // v6 item 21 (optional): consecutive keystrokes climb one semitone each
  // (a tiny typing scale, 12 steps, then back down). Pure decoration.
  let typeStep = 0;
  let lastTypeAt = 0;

  function resume() {
    try {
      const ac = ZZFX.audioContext;
      if (ac && ac.state === 'suspended') void ac.resume();
    } catch { /* audio is decoration; never crash the game */ }
  }

  function play(params, when = 0) {
    calls += 1;
    if (muted) return;
    // v8: scale the ZzFX volume (params[0]) by the slider volume.
    const p = params.slice();
    p[0] = (p[0] ?? 0.2) * volume;
    try {
      resume();
      if (when > 0) {
        setTimeout(() => { if (!muted) { try { zzfx(...p); } catch { /* ignore */ } } }, when);
      } else {
        zzfx(...p);
      }
    } catch { /* audio is decoration; never crash the game */ }
  }

  // Short melodic runs: one zzfx() call per note, staggered.
  function arpeggio(notes, step, paramsFor) {
    notes.forEach((f, i) => play(paramsFor(f), i * step));
  }

  // --- v6 item 3: procedural background music --------------------------
  // Own tiny step sequencer on the SAME AudioContext ZzFX created (no
  // second context, ever). Pentatonic melody (C-D-E-G-A) from a seeded
  // walk, ~100 BPM, triangle melody + sine bass every half bar. Storm =
  // tempo +15% + a soft rain-noise loop. Starts only after a gesture
  // (autoplay policy); mute stops it. Honest limit: headless cannot
  // hear it — what the playtest proves is that it runs error-free,
  // reports playing, and stops on mute.
  const PENTA = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];
  let musicTimer = null;
  let musicStep = 0;
  let musicMelody = [];
  let musicStorm = false;
  let rainNodes = null;
  let musicWasPlaying = false;
  let musicSeed = 20261203;

  function noteOn(freq, when, dur, type, vol) {
    try {
      const ac = ZZFX.audioContext;
      if (!ac) return;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0, when);
      g.gain.linearRampToValueAtTime(vol * volume, when + 0.02); // v8: slider volume
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      osc.connect(g).connect(ac.destination);
      osc.start(when);
      osc.stop(when + dur + 0.05);
    } catch { /* music is decoration; never crash the game */ }
  }

  function startRain() {
    try {
      const ac = ZZFX.audioContext;
      if (!ac || rainNodes) return;
      const len = ac.sampleRate * 2;
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = ac.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filt = ac.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 900;
      const g = ac.createGain();
      g.gain.value = 0.03 * volume; // v8: slider volume
      src.connect(filt).connect(g).connect(ac.destination);
      src.start();
      rainNodes = { src, g };
    } catch { /* ignore */ }
  }

  function stopRain() {
    try { if (rainNodes) { rainNodes.src.stop(); rainNodes.src.disconnect(); rainNodes = null; } } catch { rainNodes = null; }
  }

  function musicStart(seed) {
    if (musicTimer) return;
    musicSeed = seed || musicSeed;
    try {
      resume();
      const ac = ZZFX.audioContext;
      if (!ac) return;
      // Seeded melody: a 16-step random walk over the pentatonic set.
      // Seeded from the game seed so the same town always hums the same
      // tune — and so the melody never touches the game rng.
      let s = (musicSeed ^ 0xbeef) >>> 0;
      const rnd = () => {
        s |= 0; s = (s + 0x6d2b79f5) | 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      let idx = 4;
      musicMelody = [];
      for (let i = 0; i < 16; i++) {
        if (rnd() < 0.3) { musicMelody.push(0); continue; } // rest
        idx = Math.max(0, Math.min(PENTA.length - 1, idx + (rnd() < 0.5 ? -1 : 1) * (rnd() < 0.7 ? 1 : 2)));
        musicMelody.push(PENTA[idx]);
      }
      musicStep = 0;
      const stepMs = () => (musicStorm ? 130 : 150); // 16th notes at ~100 BPM
      // Recursive timeout (not setInterval) so a storm tempo change
      // takes effect on the very next step.
      const tick = () => {
        if (!musicTimer) return;
        if (!muted) {
          try {
            const ac2 = ZZFX.audioContext;
            if (ac2) {
              const when = ac2.currentTime + 0.05;
              const f = musicMelody[musicStep % 16];
              if (f) noteOn(f, when, 0.22, 'triangle', 0.07);
              if (musicStep % 8 === 0) {
                const root = (Math.floor(musicStep / 8) % 2 === 0) ? 130.81 : 196.0; // C3 / G3
                noteOn(root, when, 0.5, 'sine', 0.11);
              }
            }
          } catch { /* ignore */ }
          musicStep++;
        }
        musicTimer = setTimeout(tick, stepMs());
      };
      musicTimer = setTimeout(tick, stepMs());
      if (musicStorm) startRain();
    } catch { /* ignore */ }
  }

  function musicStop() {
    if (musicTimer) { clearTimeout(musicTimer); musicTimer = null; }
    stopRain();
  }

  function isMusicPlaying() { return musicTimer !== null; }

  function setMusicStorm(on) {
    musicStorm = !!on;
    if (musicTimer) { if (musicStorm) startRain(); else stopRain(); }
  }

  const TRI = 1; // triangle — the letterpress "ting"
  const SINE = 0;
  const SAW = 2;
  const NOISE = 4;

  return {
    setMuted(m) {
      muted = m;
      if (m) { musicWasPlaying = isMusicPlaying(); musicStop(); }
      else if (musicWasPlaying) { musicStart(musicSeed); }
    },
    isMuted() { return muted; },
    // v8: the volume slider (0..1). Persists; a playing rain loop is
    // re-scaled live.
    setVolume(v) {
      volume = Math.min(1, Math.max(0, Number(v) || 0));
      try { localStorage.setItem('typestown-volume', String(volume)); } catch { /* ignore */ }
      try { if (rainNodes) rainNodes.g.gain.value = 0.03 * volume; } catch { /* ignore */ }
    },
    getVolume() { return volume; },
    resume,
    get calls() { return calls; },
    getContext() { try { return ZZFX.audioContext || null; } catch { return null; } },
    // v6 item 3: procedural background music (own sequencer, no new
    // dependency — ZzFXM is NOT vendored without a verified source).
    musicStart, musicStop, isMusicPlaying, setMusicStorm,
    // Tile picked / letter typed: a short high blip, climbing one
    // semitone per consecutive keystroke (v6 item 21 ladder).
    click() {
      const now = Date.now();
      typeStep = (now - lastTypeAt < 500) ? (typeStep + 1) % 12 : 0;
      lastTypeAt = now;
      play([0.18, 0.05, 660 * Math.pow(2, typeStep / 12), 0, 0.04, 0.06, TRI]);
    },
    // Syllable tile clicked: a slightly brighter pop than typing.
    pop() { play([0.22, 0.05, 880, 0, 0.03, 0.05, TRI]); },
    // Build: the press stamps (low noise thump) + a bright chime.
    build() {
      play([0.5, 0.05, 140, 0, 0.08, 0.12, NOISE, 1, 0, 0, 0, 0, 0, 0.7]);
      play([0.3, 0.05, 784, 0, 0.06, 0.18, TRI, 1, 0.3], 70);
    },
    // Invalid word: a low sawtooth buzz sliding down.
    error() { play([0.28, 0.05, 180, 0, 0.12, 0.2, SAW, 1, -0.4]); },
    // Contract fulfilled: rising three-note arpeggio.
    contract() { arpeggio([659, 880, 1047], 90, (f) => [0.3, 0.05, f, 0, 0.08, 0.16, TRI]); },
    // End of day: a soft two-note chime.
    day() {
      play([0.22, 0.05, 392, 0, 0.1, 0.3, SINE]);
      play([0.22, 0.05, 523, 0, 0.1, 0.3, SINE], 110);
    },
    // Building crumbles: a noise burst sliding down.
    crumble() { play([0.35, 0.1, 200, 0, 0.15, 0.3, NOISE, 1, -0.6, 0, 0, 0, 0, 0.8]); },
    // Storm at dawn (v5): a low rumble — noise sliding down, then a low
    // sine drop, like thunder over the roofs.
    storm() {
      play([0.4, 0.1, 120, 0, 0.4, 0.5, NOISE, 1, -0.5, 0, 0, 0, 0, 0.9]);
      play([0.3, 0.05, 90, 0, 0.3, 0.5, SINE, 1, -0.4], 200);
    },
    // Win: a four-note fanfare.
    win() { arpeggio([523, 659, 784, 1047], 120, (f) => [0.3, 0.05, f, 0, 0.18, 0.24, TRI]); },
    // Lose: three descending sine notes.
    lose() { arpeggio([392, 330, 262], 160, (f) => [0.25, 0.05, f, 0, 0.22, 0.3, SINE]); },
  };
}
