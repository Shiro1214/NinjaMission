/**
 * Sound effects synthesised with the Web Audio API — no audio files, nothing to license.
 * The AudioContext is created lazily on the first user gesture (browsers require that).
 */

export type SfxName = 'throw' | 'correct' | 'wrong' | 'streak' | 'click' | 'clear' | 'fail' | 'star' | 'heart';

class AudioEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  /** Called once, right after the AudioContext is first created. */
  onFirstUnlock: (() => void) | null = null;
  sfxVolume = 0.8;
  musicVolume = 0.5;
  muted = false;

  /** Call from a user gesture (pointerdown) to unlock audio. */
  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain.connect(this.ctx.destination);
      this.musicGain.connect(this.ctx.destination);
      // Start at the saved levels (no ramp), so a muted player never hears a blip.
      this.applyVolumes(true);
      this.onFirstUnlock?.();
    }
    // 'suspended' before the first gesture; Safari also uses 'interrupted' after calls or Siri.
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => undefined);
  }

  get context(): AudioContext | null {
    return this.ctx;
  }

  get musicBus(): GainNode | null {
    return this.musicGain;
  }

  applyVolumes(immediate = false): void {
    if (!this.ctx || !this.sfxGain || !this.musicGain) return;
    const sfx = this.muted ? 0 : this.sfxVolume * 0.7;
    const mus = this.muted ? 0 : this.musicVolume * 0.35;
    if (immediate) {
      this.sfxGain.gain.value = sfx;
      this.musicGain.gain.value = mus;
      return;
    }
    const t = this.ctx.currentTime;
    this.sfxGain.gain.setTargetAtTime(sfx, t, 0.02);
    this.musicGain.gain.setTargetAtTime(mus, t, 0.05);
  }

  /** Whether music would be audible at all (lets the music scheduler idle). */
  get musicAudible(): boolean {
    return !this.muted && this.musicVolume > 0 && this.ctx?.state === 'running';
  }

  setMuted(m: boolean): void {
    this.muted = m;
    this.applyVolumes();
  }

  private noiseBuffer(ctx: AudioContext): AudioBuffer {
    if (!this.noise) {
      const len = Math.floor(ctx.sampleRate * 0.5);
      this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    return this.noise;
  }

  private tone(freq: number, start: number, dur: number, opts: { type?: OscillatorType; gain?: number; slideTo?: number } = {}): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxGain) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(freq, start);
    if (opts.slideTo) osc.frequency.exponentialRampToValueAtTime(opts.slideTo, start + dur);
    const peak = opts.gain ?? 0.3;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(peak, start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g).connect(this.sfxGain);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  private whoosh(start: number, dur: number, from: number, to: number, gain: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxGain) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 2.5;
    bp.frequency.setValueAtTime(from, start);
    bp.frequency.exponentialRampToValueAtTime(to, start + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(bp).connect(g).connect(this.sfxGain);
    src.start(start);
    src.stop(start + dur + 0.05);
  }

  play(name: SfxName, opts: { streak?: number } = {}): void {
    const ctx = this.ctx;
    if (!ctx || this.muted || this.sfxVolume <= 0) return;
    const t = ctx.currentTime + 0.005;
    switch (name) {
      case 'throw':
        this.whoosh(t, 0.16, 900, 3800, 0.5);
        break;
      case 'correct': {
        // Rising two-note chime; pitch climbs a little with the streak.
        const lift = Math.pow(2, Math.min(opts.streak ?? 0, 8) / 24);
        this.tone(660 * lift, t, 0.18, { type: 'triangle', gain: 0.35 });
        this.tone(990 * lift, t + 0.08, 0.3, { type: 'triangle', gain: 0.32 });
        this.whoosh(t, 0.12, 3000, 6000, 0.25);
        break;
      }
      case 'wrong':
        this.tone(220, t, 0.32, { type: 'square', gain: 0.12, slideTo: 140 });
        this.tone(165, t + 0.06, 0.32, { type: 'triangle', gain: 0.2, slideTo: 110 });
        break;
      case 'heart':
        this.tone(330, t, 0.25, { type: 'sine', gain: 0.25, slideTo: 196 });
        break;
      case 'streak':
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, t + i * 0.06, 0.22, { type: 'triangle', gain: 0.22 }));
        break;
      case 'click':
        this.tone(880, t, 0.06, { type: 'triangle', gain: 0.2, slideTo: 1200 });
        break;
      case 'star':
        this.tone(1047, t, 0.25, { type: 'triangle', gain: 0.25 });
        this.tone(1568, t + 0.05, 0.3, { type: 'sine', gain: 0.15 });
        break;
      case 'clear':
        [523, 659, 784].forEach((f, i) => this.tone(f, t + i * 0.12, 0.25, { type: 'triangle', gain: 0.28 }));
        this.tone(1047, t + 0.36, 0.6, { type: 'triangle', gain: 0.3 });
        break;
      case 'fail':
        [392, 349, 330].forEach((f, i) => this.tone(f, t + i * 0.16, 0.3, { type: 'triangle', gain: 0.22 }));
        break;
    }
  }
}

export const audio = new AudioEngine();

// Browsers only allow audio after a completed gesture (touch *release* on iOS), so retry
// unlocking on every release and key press. It's a no-op once the context is running.
if (typeof window !== 'undefined') {
  for (const type of ['pointerup', 'touchend', 'keydown'] as const) {
    window.addEventListener(type, () => audio.unlock(), { passive: true });
  }
}
