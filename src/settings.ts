import { fxPrefs } from './art/effects';
import { audio } from './audio/sfx';
import type { Problem } from './core/math';
import { progress, type Settings } from './core/progress';

/** Push saved settings into the audio engine and visual-comfort flags. */
export function applySettings(s: Settings = progress().data.settings): void {
  audio.sfxVolume = s.sfxVolume;
  audio.musicVolume = s.musicVolume;
  audio.setMuted(s.muted);
  fxPrefs.reduceMotion = s.reduceMotion;
}

export function updateSettings(patch: Partial<Settings>): Settings {
  progress().updateSettings(patch);
  applySettings();
  if (patch.readAloud === false || patch.muted === true) stopSpeaking();
  return progress().data.settings;
}

const SPOKEN_OPS: Record<Problem['op'], string> = { '+': 'plus', '-': 'minus', '×': 'times', '÷': 'divided by' };

export function speechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

/** Read a problem aloud ("7 times 4") if the player turned that on. Fails silently when unsupported. */
export function speakProblem(p: Problem): void {
  const s = progress().data.settings;
  if (!s.readAloud || s.muted || !speechSupported()) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(`${p.a} ${SPOKEN_OPS[p.op]} ${p.b}`);
    u.rate = 0.9;
    u.pitch = 1.1;
    u.lang = 'en-US';
    window.speechSynthesis.speak(u);
  } catch {
    // Speech is a bonus; never let it break the game.
  }
}

export function stopSpeaking(): void {
  if (!speechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}
