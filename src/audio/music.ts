import { audio } from './sfx';

/**
 * A small background tune generated with Web Audio: a koto-like pluck melody on the
 * major pentatonic scale, a soft bass and a shaker. Nothing to download or license.
 * Each world transposes the tune so worlds feel a little different.
 */

const PENTA = [0, 2, 4, 7, 9, 12, 14, 16];
// 8 bars × 8 eighth notes; numbers index PENTA, −1 is a rest.
const MELODY = [
  2, -1, 3, 4, 5, -1, 4, 3,
  2, -1, 1, 2, 0, -1, -1, -1,
  3, -1, 4, 5, 6, -1, 5, 4,
  5, 4, 3, 2, 3, -1, -1, -1,
  5, -1, 6, 7, 6, -1, 5, 4,
  3, -1, 4, 3, 2, -1, -1, -1,
  2, 3, 4, 5, 4, 3, 2, 1,
  0, -1, 2, -1, 0, -1, -1, -1,
];
/** Bass root per bar, in semitones from the key (C, A, F, G …). */
const BASS = [0, -3, -7, -5, 0, -3, -5, 0];
/** Key per world: C, D, E♭, B♭(low), F. */
const WORLD_KEYS = [0, 2, 3, -2, 5];
const BPM = 96;

const midiHz = (m: number): number => 440 * 2 ** ((m - 69) / 12);

class MusicPlayer {
  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0;
  private nextTime = 0;
  private key = 0;
  private trial = false;

  get playing(): boolean {
    return this.timer !== null;
  }

  start(): void {
    const ctx = audio.context;
    if (!ctx || this.timer !== null) return;
    this.step = 0;
    this.nextTime = ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 50);
  }

  stop(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
  }

  setWorld(world: number, trial = false): void {
    this.trial = trial;
    this.key = WORLD_KEYS[world] ?? 0;
  }

  private schedule(): void {
    const ctx = audio.context;
    const bus = audio.musicBus;
    if (!ctx || !bus) return;
    // Skip ahead if the tab was asleep, rather than playing a burst of late notes.
    if (this.nextTime < ctx.currentTime - 0.2) this.nextTime = ctx.currentTime + 0.05;
    const eighth = 60 / (this.trial ? 122 : BPM) / 2;
    const audible = audio.musicAudible;
    while (this.nextTime < ctx.currentTime + 0.25) {
      // Keep time while muted or at zero volume, but don't build any audio nodes.
      if (audible) this.playStep(ctx, bus, this.step, this.nextTime);
      this.nextTime += eighth;
      this.step = (this.step + 1) % MELODY.length;
    }
  }

  private playStep(ctx: AudioContext, bus: GainNode, step: number, t: number): void {
    const call = [0, 3, 4, -1, 3, 2, 1, -1, 0, 4, 5, 6, 5, -1, 4, 3];
    const degree = this.trial && step % 32 < 16 ? call[step % 16]! : MELODY[step] ?? -1;
    if (degree >= 0) this.pluck(ctx, bus, midiHz(64 + this.key + (PENTA[degree] ?? 0)), t);
    const inBar = step % 8;
    const bar = Math.floor(step / 8);
    const root = 40 + this.key + (BASS[bar] ?? 0);
    if (inBar === 0) this.bass(ctx, bus, midiHz(root), t);
    if (this.trial && (inBar === 3 || inBar === 6)) this.bass(ctx, bus, midiHz(root + 12), t);
    if (inBar === 4) this.bass(ctx, bus, midiHz(root + 7), t);
    if (inBar % 2 === 1) this.shaker(ctx, bus, t, inBar === 7 ? 0.05 : 0.03);
  }

  private pluck(ctx: AudioContext, bus: GainNode, hz: number, t: number): void {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    for (const [mult, type, level] of [[1, 'triangle', 1], [2, 'sine', 0.25]] as const) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(hz * mult * 1.01, t);
      osc.frequency.exponentialRampToValueAtTime(hz * mult, t + 0.05);
      const lg = ctx.createGain();
      lg.gain.value = level;
      osc.connect(lg).connect(g);
      osc.start(t);
      osc.stop(t + 0.55);
    }
    g.connect(bus);
  }

  private bass(ctx: AudioContext, bus: GainNode, hz: number, t: number): void {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = hz;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.3, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    osc.connect(g).connect(bus);
    osc.start(t);
    osc.stop(t + 0.6);
  }

  private shaker(ctx: AudioContext, bus: GainNode, t: number, level: number): void {
    const len = Math.floor(ctx.sampleRate * 0.05);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 6500;
    const g = ctx.createGain();
    g.gain.value = level;
    src.connect(hp).connect(g).connect(bus);
    src.start(t);
  }
}

export const music = new MusicPlayer();
