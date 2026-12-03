import Phaser from 'phaser';
import { CSS, FONT_FAMILY } from '../ui/theme';
import { TEX } from './textures';

/** Runtime visual-comfort preferences (wired to saved settings). */
export const fxPrefs = { reduceMotion: false };

/** Particle bursts, floating text and screen shake for one scene. */
export class Effects {
  private readonly scene: Phaser.Scene;
  private readonly sparks: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly puffs: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.sparks = scene.add.particles(0, 0, TEX.spark, {
      emitting: false,
      speed: { min: 180, max: 520 },
      angle: { min: 0, max: 360 },
      scale: { start: 1.4, end: 0 },
      lifespan: { min: 300, max: 650 },
      gravityY: 500,
      tint: [0xffe066, 0xffffff, 0xffb347, 0x9be7ff],
      blendMode: Phaser.BlendModes.ADD,
    });
    this.sparks.setDepth(40);
    this.puffs = scene.add.particles(0, 0, TEX.puff, {
      emitting: false,
      speed: { min: 40, max: 140 },
      angle: { min: 0, max: 360 },
      scale: { start: 0.9, end: 1.8 },
      alpha: { start: 0.7, end: 0 },
      lifespan: 520,
    });
    this.puffs.setDepth(39);
  }

  /** Celebration burst where the right ghost was hit. */
  burst(x: number, y: number, big = false): void {
    const n = fxPrefs.reduceMotion ? 8 : big ? 36 : 22;
    this.sparks.emitParticleAt(x, y, n);
    this.puffs.emitParticleAt(x, y, fxPrefs.reduceMotion ? 3 : 7);
  }

  /** A soft grey poof for a wrong ghost. */
  poof(x: number, y: number): void {
    this.puffs.emitParticleAt(x, y, fxPrefs.reduceMotion ? 3 : 6);
  }

  floatText(x: number, y: number, text: string, opts: { color?: string; size?: number; rise?: number; duration?: number } = {}): void {
    const t = this.scene.add
      .text(x, y, text, {
        fontFamily: FONT_FAMILY,
        fontSize: `${opts.size ?? 44}px`,
        fontStyle: '700',
        color: opts.color ?? CSS.gold,
        stroke: CSS.ink,
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(60)
      .setScale(0.4);
    this.scene.tweens.add({ targets: t, scale: 1, duration: 220, ease: 'Back.Out' });
    this.scene.tweens.add({
      targets: t,
      y: y - (opts.rise ?? 90),
      alpha: 0,
      delay: 300,
      duration: opts.duration ?? 700,
      ease: 'Quad.In',
      onComplete: () => t.destroy(),
    });
  }

  shake(strength: 'light' | 'medium'): void {
    if (fxPrefs.reduceMotion) return;
    this.scene.cameras.main.shake(strength === 'light' ? 120 : 220, strength === 'light' ? 0.004 : 0.009);
  }
}
