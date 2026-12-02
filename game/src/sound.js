// Sound: tiny synthesized blips from the Web Audio API, no audio files and
// no network. A toggle mutes everything.
export function createSound() {
  let context = null;
  let enabled = true;

  function ensure() {
    if (context) return context;
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return null;
    context = new AudioContext();
    return context;
  }

  function tone(frequency, seconds, type, gainValue, delay = 0) {
    if (!enabled) return;
    const ctx = ensure();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.05);
  }

  return {
    tick() {
      tone(660, 0.05, 'sine', 0.05);
    },
    play() {
      tone(523, 0.09, 'triangle', 0.12);
      tone(784, 0.12, 'triangle', 0.12, 0.07);
    },
    refuse() {
      tone(180, 0.14, 'sawtooth', 0.06);
    },
    roundClear() {
      tone(523, 0.1, 'triangle', 0.12);
      tone(659, 0.1, 'triangle', 0.12, 0.09);
      tone(784, 0.16, 'triangle', 0.12, 0.18);
    },
    roundFail() {
      tone(392, 0.14, 'triangle', 0.1);
      tone(311, 0.2, 'triangle', 0.1, 0.12);
    },
    toggle() {
      enabled = !enabled;
      return enabled;
    },
    get enabled() {
      return enabled;
    },
  };
}
