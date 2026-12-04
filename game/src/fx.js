// TYPESTOWN — fx.js
// One job: game feel. Particles, floating score text, screen shake,
// hit-stop, squash & stretch — all DOM/CSS, no canvas, no files.
// Deterministic on purpose: particle directions come from a golden-angle
// spiral (angle = i * 2.39996), never Math.random, so the same build
// always bursts the same way and the ?shot= states stay reproducible.
//
// Juice, per the winning references (GMTK "Secrets of Game Feel and Juice";
// "Juice it or lose it"; Vlambeer's screenshake talk):
//   - every build stamps the lot, bursts ink dots, floats "+N folk", and
//     freezes the frame for 60 ms (hit-stop)
//   - every tile click pops (squash & stretch)
//   - an invalid word shakes the word box and flashes it red
//   - a fulfilled contract bursts gold; a crumble shakes the town
// All effects are decoration: they never block input and never throw.

const PARTICLE_COLORS = ['#D9482B', '#E9A820', '#7A9B76', '#1E2A38', '#4A6B8A'];
const GOLDEN_ANGLE = 2.39996; // radians — spreads directions evenly

export function createFx(boardEl) {
  // boardEl (#board) is the positioning context: particles and floating
  // text are absolutely positioned inside it (CSS: #board { position:
  // relative }). Elements outside the board (HUD, overlays) are not
  // valid burst targets — bursts are a board-local effect.
  function centerOf(el) {
    const b = boardEl.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return {
      x: r.left - b.left + r.width / 2,
      y: r.top - b.top + r.height / 2,
    };
  }

  function burstAt(el, colors = PARTICLE_COLORS, count = 14, size = 7) {
    if (!el || !boardEl.isConnected) return;
    const { x, y } = centerOf(el);
    for (let i = 0; i < count; i++) {
      const angle = i * GOLDEN_ANGLE;
      const dist = 26 + (i % 3) * 14; // 26 / 40 / 54 px rings
      const p = document.createElement('span');
      p.className = 'fx-particle';
      p.style.left = `${x}px`;
      p.style.top = `${y}px`;
      p.style.width = `${size}px`;
      p.style.height = `${size}px`;
      p.style.background = colors[i % colors.length];
      p.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
      p.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
      boardEl.appendChild(p);
      setTimeout(() => p.remove(), 1850);
    }
  }

  // A shockwave ring that expands from an element's centre (v5: the press
  // slam on a build). One element, one animation, impossible to miss.
  function ringAt(el, color = '#D9482B') {
    if (!el || !boardEl.isConnected) return;
    const { x, y } = centerOf(el);
    const r = document.createElement('span');
    r.className = 'fx-ring';
    r.style.left = `${x}px`;
    r.style.top = `${y}px`;
    r.style.borderColor = color;
    boardEl.appendChild(r);
    setTimeout(() => r.remove(), 700);
  }

  // Confetti (v5): a big deterministic burst across a container — the win
  // moment. Golden-angle spiral again, so the same win always confettis
  // the same way and the ?shot=win still stays reproducible.
  function confetti(container) {
    const host = container || boardEl;
    if (!host || !host.isConnected) return;
    // v7: the burst starts BELOW the title (46% of the panel) and only
    // ever falls DOWNWARD — v6's burst started at 28%, on the title, and
    // its particles rose into the word "COMPLETE". The title stays clean;
    // the confetti rains over the lede/stats, where dots are decoration.
    const b = host.getBoundingClientRect();
    for (let i = 0; i < 56; i++) {
      const angle = i * GOLDEN_ANGLE;
      const dist = 30 + (i % 5) * 12; // 30..78 px sideways (was 30..134)
      const p = document.createElement('span');
      p.className = 'fx-particle confetti';
      p.style.left = `${b.width / 2}px`;
      p.style.top = `${b.height * 0.46}px`;
      p.style.width = `${7 + (i % 3) * 2}px`;
      p.style.height = `${7 + (i % 3) * 2}px`;
      p.style.background = PARTICLE_COLORS[i % PARTICLE_COLORS.length];
      p.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
      p.style.setProperty('--dy', `${30 + (i % 5) * 18}px`); // 30..102 down, never up
      host.appendChild(p);
      setTimeout(() => p.remove(), 2600);
    }
    // v5.1: NO gold float text here. The end panel's own title already
    // says "THE TOWN IS COMPLETE" — a float with the same words at the
    // same spot doubled the title and looked like a glitch. The 56
    // confetti dots above are the celebration; the title stands alone.
  }

  // v7: the float anchors ABOVE its element (top edge, not centre) — v6's
  // centred float sat on the just-built lot's own text (the cover showed
  // "+12 folk" over the MEADERY card). It rises from there, so in a still
  // it reads as a popup above the building, arcade-style.
  function floatTextAt(el, text, cls = '') {
    if (!el || !boardEl.isConnected) return;
    const b = boardEl.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const x = r.left - b.left + r.width / 2;
    // v8: the float is a BADGE pinned to the target's top border (its
    // centre sits 4 px below the top edge), not a rising label — the old
    // 46 px rise carried it over the card ABOVE, covering that card's
    // bottom text (the v7 defect: the name was clean, the stats were not).
    // A badge this size spans at most 11 px above the lot's top edge:
    // the 8 px grid gap + 3 px of the card above's empty bottom padding.
    // No card text can ever be covered. The badge pops and holds — it
    // never travels up (see the float-badge keyframes in style.css).
    const y = r.top - b.top + 4;
    const s = document.createElement('span');
    s.className = `fx-float ${cls}`.trim();
    s.style.left = `${x}px`;
    s.style.top = `${y}px`;
    s.textContent = text;
    boardEl.appendChild(s);
    setTimeout(() => s.remove(), 2050);
  }

  function addClassOnce(el, cls, ms) {
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth; // restart the animation
    el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), ms);
  }

  return {
    // Ink-dot burst at an element's centre (builds, contracts). Bigger
    // counts + sizes in v5 so the burst reads at full-page scale, not
    // just under a magnifier.
    burstAt,
    // Shockwave ring at an element's centre (builds).
    ringAt,
    // Confetti across a container (the win moment).
    confetti,
    // Rising score text, e.g. "+12 folk" (builds) or "+4 tiles" (contracts).
    floatTextAt,
    // Squash & stretch pop on a tile or the word display (clicks, typing).
    pop(el) { addClassOnce(el, 'pop', 200); },
    // The press stamp on a freshly built lot (scale 1.4 -> 1, quick).
    stamp(el) { addClassOnce(el, 'just-built', 300); },
    // Screen shake on a container (board on build, town column on crumble).
    shake(el) { addClassOnce(el, 'shake', 320); },
    // Hard shake (v5): invalid words shake the whole board, bigger.
    shakeHard(el) { addClassOnce(el, 'shake-hard', 420); },
    // Invalid word: the word box shakes and flashes red.
    flashWordbox(el) { addClassOnce(el, 'flash-err', 380); },
    // Hit-stop: freeze every CSS animation for ~60 ms (2-3 frames).
    hitstop(ms = 60) {
      document.body.classList.add('hitstop');
      setTimeout(() => document.body.classList.remove('hitstop'), ms);
    },
  };
}
