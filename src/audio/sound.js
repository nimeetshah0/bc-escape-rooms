/* =====================================================================
   Mystery Manor Escape — Warm Web Audio SFX, Chime Notes & Voice-Over
   Chimes/SFX check `muted` only; speech checks `muted || narrationMuted`
   so FaceTime on another device stays crystal clear!
   ===================================================================== */

import { getState } from '../state/gameState.js';

let _ctx = null;

function ensureCtx() {
  if (typeof window === 'undefined') return null;
  if (!_ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) _ctx = new AudioCtx();
  }
  if (_ctx && _ctx.state === 'suspended') {
    _ctx.resume().catch(() => {});
  }
  return _ctx;
}

export function installAudioUnlock() {
  if (typeof window === 'undefined') return;
  const unlock = () => {
    ensureCtx();
  };
  window.addEventListener('pointerdown', unlock, { passive: true, once: false });
  window.addEventListener('keydown', unlock, { passive: true, once: false });
}

function playTone(freq, startOffset, duration, type = 'sine', gainVal = 0.08) {
  const ctx = ensureCtx();
  if (!ctx) return;
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playNote(freq, duration = 0.45) {
  if (getState()?.muted) return;
  playTone(freq, 0, duration, 'sine', 0.11);
  playTone(freq * 2, 0.01, duration * 0.6, 'triangle', 0.035);
}

export function playSound(kind = 'tap') {
  if (getState()?.muted) return;
  if (kind === 'tap') {
    playTone(580, 0, 0.07, 'sine', 0.05);
  } else if (kind === 'click') {
    playTone(760, 0, 0.045, 'square', 0.025);
  } else if (kind === 'clink') {
    playTone(1380, 0, 0.09, 'triangle', 0.06);
    playTone(1860, 0.025, 0.11, 'sine', 0.045);
  } else if (kind === 'slide') {
    playTone(220, 0, 0.12, 'triangle', 0.05);
    playTone(180, 0.08, 0.14, 'sine', 0.04);
  } else if (kind === 'creak') {
    playTone(165, 0, 0.14, 'sawtooth', 0.022);
    playTone(205, 0.1, 0.16, 'triangle', 0.03);
  } else if (kind === 'pickup') {
    playTone(587.33, 0, 0.1, 'sine', 0.07);
    playTone(880.0, 0.07, 0.18, 'triangle', 0.08);
  } else if (kind === 'inspect') {
    playTone(440, 0, 0.12, 'triangle', 0.06);
    playTone(660, 0.06, 0.16, 'sine', 0.06);
  } else if (kind === 'retry') {
    playTone(300, 0, 0.12, 'triangle', 0.06);
    playTone(240, 0.09, 0.16, 'triangle', 0.05);
  } else if (kind === 'unlock') {
    playTone(523.25, 0, 0.16, 'sine', 0.08);
    playTone(659.25, 0.09, 0.18, 'sine', 0.08);
    playTone(783.99, 0.18, 0.28, 'triangle', 0.09);
  } else if (kind === 'key') {
    playTone(659.25, 0, 0.16, 'triangle', 0.09);
    playTone(880.0, 0.1, 0.18, 'triangle', 0.09);
    playTone(1046.5, 0.22, 0.36, 'sine', 0.1);
  } else if (kind === 'doorOpen') {
    playTone(392.0, 0, 0.22, 'triangle', 0.07);
    playTone(523.25, 0.12, 0.28, 'sine', 0.08);
    playTone(659.25, 0.26, 0.38, 'sine', 0.09);
  } else if (kind === 'escape') {
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
      playTone(f, i * 0.09, 0.42, i % 2 === 0 ? 'sine' : 'triangle', 0.09);
    });
  } else if (kind === 'step') {
    playTone(115 + Math.random() * 20, 0, 0.055, 'triangle', 0.025);
  } else if (kind === 'keyTurn') {
    playTone(880, 0, 0.06, 'square', 0.022);
    playTone(1120, 0.14, 0.08, 'triangle', 0.032);
    playTone(540, 0.28, 0.12, 'triangle', 0.04);
  } else if (kind === 'draft') {
    // Crisp paper blueprint stamp + warm felt-piano royal-blue chord
    playTone(261.63, 0, 0.35, 'sine', 0.07);
    playTone(329.63, 0.05, 0.38, 'sine', 0.06);
    playTone(392.0, 0.1, 0.44, 'triangle', 0.055);
    playTone(523.25, 0.15, 0.55, 'sine', 0.05);
  }
}

export function playComboSound(streak = 1) {
  if (getState()?.muted) return;
  const clamped = Math.max(1, Math.min(5, Math.floor(Number(streak) || 1)));
  // Ascending triumphant chime ladder rising with streak 1..5
  const ladder = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
  const notes = ladder.slice(0, clamped + 1);
  notes.forEach((f, i) => {
    playTone(f, i * 0.065, 0.24 + (i === notes.length - 1 ? 0.16 : 0), i % 2 === 0 ? 'triangle' : 'sine', 0.085);
  });
}

export function playSecretSound() {
  if (getState()?.muted) return;
  // Magical discovery harp shimmer
  [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98].forEach((f, i) => {
    playTone(f, i * 0.055, 0.42, 'sine', 0.075);
  });
}

export function playBuddyCheer() {
  if (getState()?.muted) return;
  // Happy playful two-note buddy chirp
  playTone(740, 0, 0.11, 'sine', 0.08);
  playTone(1046.5, 0.09, 0.18, 'triangle', 0.09);
}

export function stopSpeaking() {
  try {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // ignore
  }
}

export function speakText(text, { onEnd } = {}) {
  const s = getState();
  if (s?.muted || s?.narrationMuted) {
    onEnd?.();
    return false;
  }
  if (typeof window === 'undefined' || !window.speechSynthesis || !text) {
    onEnd?.();
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(String(text));
    utter.rate = 0.96;
    utter.pitch = 1.06;
    if (onEnd) utter.onend = () => onEnd();
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    onEnd?.();
    return false;
  }
}
