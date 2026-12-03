// TYPESTOWN — audio.js
// One job: tiny WebAudio blips (build, error, contract, echo, win, lose, day).
// No audio files, no network. Mute silences everything. Lazily creates the
// AudioContext on first use, so it never blocks page load.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      return ctx;
    } catch {
      return null;
    }
  }

  function tone(freq, dur, type, vol, when = 0) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(vol, ac.currentTime + when);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + when + dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(ac.currentTime + when);
      osc.stop(ac.currentTime + when + dur);
    } catch { /* audio is decoration; never crash the game */ }
  }

  return {
    setMuted(m) { muted = m; },
    isMuted() { return muted; },
    click() { tone(660, 0.06, 'triangle', 0.08); },
    build() { tone(523, 0.1, 'triangle', 0.12); tone(784, 0.14, 'triangle', 0.12, 0.08); },
    error() { tone(180, 0.16, 'sawtooth', 0.06); },
    contract() { tone(659, 0.1, 'triangle', 0.12); tone(880, 0.12, 'triangle', 0.12, 0.09); tone(1047, 0.16, 'triangle', 0.1, 0.18); },
    echo() { tone(880, 0.08, 'triangle', 0.1); tone(880, 0.1, 'triangle', 0.1, 0.09); },
    day() { tone(392, 0.12, 'sine', 0.1); tone(523, 0.16, 'sine', 0.1, 0.1); },
    crumble() { tone(220, 0.2, 'sawtooth', 0.05); tone(147, 0.28, 'sawtooth', 0.05, 0.12); },
    win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.12, i * 0.12)); },
    lose() { [392, 330, 262].forEach((f, i) => tone(f, 0.3, 'sine', 0.1, i * 0.16)); },
  };
}
