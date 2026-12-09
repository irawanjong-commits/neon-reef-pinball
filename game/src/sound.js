// Neon Reef's sounds: every effect is a small WebAudio synth, no audio files.
// The context is created lazily on the first user gesture, so the page stays silent
// until the player interacts. M toggles mute.
import { EVENT_BUMPER, EVENT_DRAIN, EVENT_EXTRA, EVENT_FLIP, EVENT_LANE, EVENT_LAUNCH, EVENT_OVER, EVENT_RAMP, EVENT_ROLLOVER, EVENT_RUSH, EVENT_SLING, EVENT_TARGET } from './world.js';

export function createSound() {
  let context = null;
  let muted = false;
  let master = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.25;
      master.connect(context.destination);
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, duration, type, volume, slideTo) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function noise(duration, volume, lowpass) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const now = ctx.currentTime;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
  }

  return {
    /** Unlock audio from a user gesture (a key press or a click). */
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    playEvents(events) {
      if (events & EVENT_FLIP) tone(320, 0.05, 'square', 0.12, 520);
      if (events & EVENT_BUMPER) {
        tone(180, 0.12, 'sine', 0.5, 90);
        tone(740, 0.08, 'triangle', 0.2, 990);
      }
      if (events & EVENT_TARGET) tone(660, 0.09, 'triangle', 0.3, 880);
      if (events & EVENT_ROLLOVER) tone(520, 0.07, 'sine', 0.25, 780);
      if (events & EVENT_SLING) tone(240, 0.07, 'square', 0.16, 180);
      if (events & EVENT_RAMP) {
        tone(440, 0.08, 'triangle', 0.28, 440);
        setTimeout(() => tone(660, 0.08, 'triangle', 0.28, 660), 70);
        setTimeout(() => tone(880, 0.12, 'triangle', 0.28, 880), 140);
      }
      if (events & EVENT_LANE) {
        tone(523, 0.1, 'triangle', 0.3, 523);
        setTimeout(() => tone(784, 0.14, 'triangle', 0.3, 784), 90);
      }
      if (events & EVENT_RUSH) {
        [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.16, 'triangle', 0.32, f), i * 90));
      }
      if (events & EVENT_EXTRA) {
        [784, 988, 1175].forEach((f, i) => setTimeout(() => tone(f, 0.14, 'sine', 0.3, f), i * 110));
      }
      if (events & EVENT_LAUNCH) noise(0.25, 0.2, 2400);
      if (events & EVENT_DRAIN) tone(392, 0.5, 'sawtooth', 0.2, 98);
      if (events & EVENT_OVER) {
        [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.28, f), i * 160));
      }
    },
  };
}
