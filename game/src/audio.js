// Synthesised WebAudio sounds: every effect is a few oscillators or filtered noise,
// no audio files and no network. The context is created on the first user gesture;
// every call is guarded so the game also runs headless (screenshots) without error.
import { STEP } from './config.js';

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.25;
      master.connect(context.destination);
      return true;
    } catch {
      context = null;
      return false;
    }
  }

  function tone(frequency, duration, type, volume, when) {
    if (!ensure()) return;
    try {
      const start = context.currentTime + (when || 0);
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type || 'sine';
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(volume || 0.5, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      oscillator.connect(gain);
      gain.connect(master);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.05);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  function noise(duration, filterFrequency, volume) {
    if (!ensure()) return;
    try {
      const length = Math.max(1, Math.floor(context.sampleRate * duration));
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1;
      const source = context.createBufferSource();
      source.buffer = buffer;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFrequency;
      const gain = context.createGain();
      gain.gain.setValueAtTime(volume, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      source.start();
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  return {
    /** Unlock the context from a user gesture (click or key). */
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
    },
    /** Mute or unmute everything; returns the new muted state. */
    toggleMute() {
      muted = !muted;
      if (master !== null) master.gain.value = muted ? 0 : 0.25;
      return muted;
    },
    isMuted() {
      return muted;
    },
    playTill() {
      noise(0.12, 300, 0.7);
      tone(90, 0.12, 'triangle', 0.6);
    },
    playPlant() {
      tone(520, 0.1, 'sine', 0.5);
      tone(780, 0.14, 'sine', 0.4, 0.07);
    },
    playWater() {
      noise(0.35, 1400, 0.35);
    },
    playHarvest() {
      tone(660, 0.1, 'triangle', 0.5);
      tone(880, 0.16, 'triangle', 0.5, 0.08);
    },
    playCoin() {
      tone(988, 0.09, 'sine', 0.5);
      tone(1319, 0.18, 'sine', 0.5, 0.08);
    },
    playError() {
      tone(160, 0.16, 'square', 0.25);
    },
    playClick() {
      tone(700, 0.05, 'sine', 0.35);
    },
    playSeason() {
      tone(523, 0.18, 'triangle', 0.4);
      tone(659, 0.18, 'triangle', 0.4, 0.12);
      tone(784, 0.3, 'triangle', 0.4, 0.24);
    },
    playDay() {
      tone(392, 0.15, 'sine', 0.4);
      tone(523, 0.22, 'sine', 0.4, 0.1);
    },
  };
}
