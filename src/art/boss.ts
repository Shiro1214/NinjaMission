import Phaser from 'phaser';
import { STRINGS } from '../strings';
import { label } from '../ui/text';
import { COLORS, GAME_WIDTH } from '../ui/theme';
import type { Effects } from './effects';
import { TEX } from './textures';

/** The big spirit floating behind the ghosts on a boss stage, with its health bar. */
export class BossView {
  private readonly scene: Phaser.Scene;
  private readonly sprite: Phaser.GameObjects.Image;
  private readonly bar: Phaser.GameObjects.Graphics;
  private readonly max: number;
  private health: number;
  private shown: number;
  private t = 0;
  private defeated = false;

  constructor(scene: Phaser.Scene, max: number) {
    this.scene = scene;
    this.max = max;
    this.health = max;
    this.shown = max;
    this.sprite = scene.add.image(1040, 400, TEX.boss).setDepth(5).setAlpha(0).setScale(1.15);
    // Faint enough that the ghosts' numbers in front stay easy to read.
    scene.tweens.add({ targets: this.sprite, alpha: 0.5, duration: 800 });
    this.bar = scene.add.graphics().setDepth(50);
    label(scene, GAME_WIDTH / 2 - 250, 148, STRINGS.bossLabel, { size: 26, weight: '700' }).setDepth(51);
    this.drawBar();
  }

  private drawBar(): void {
    const g = this.bar;
    const x = GAME_WIDTH / 2 - 200;
    const y = 134;
    const w = 440;
    const h = 28;
    g.clear();
    g.fillStyle(COLORS.ink, 1);
    g.fillRoundedRect(x - 4, y - 4, w + 8, h + 8, 18);
    g.fillStyle(0x4a4466, 1);
    g.fillRoundedRect(x, y, w, h, 14);
    const f = this.shown / this.max;
    if (f > 0) {
      g.fillStyle(0xa77bff, 1);
      g.fillRoundedRect(x, y, Math.max(28, w * f), h, 14);
      g.fillStyle(0xffffff, 0.3);
      g.fillRoundedRect(x + 6, y + 4, Math.max(16, w * f - 12), 8, 4);
    }
  }

  damage(health: number, _x: number, _y: number): void {
    this.health = health;
    this.scene.tweens.add({ targets: this.sprite, x: this.sprite.x + 18, duration: 70, yoyo: true, repeat: 1 });
    this.sprite.setTintFill(0xffffff);
    this.scene.time.delayedCall(90, () => this.sprite.clearTint());
  }

  defeat(fx: Effects): void {
    if (this.defeated) return;
    this.defeated = true;
    for (let i = 0; i < 4; i++) {
      this.scene.time.delayedCall(i * 160, () => fx.burst(this.sprite.x + Phaser.Math.Between(-80, 80), this.sprite.y + Phaser.Math.Between(-90, 90), true));
    }
    this.sprite.setAlpha(1);
    this.scene.tweens.add({ targets: this.sprite, scale: 1.6, alpha: 0, angle: 20, duration: 900, delay: 300, ease: 'Quad.In' });
  }

  update(dtMs: number): void {
    this.t += dtMs / 1000;
    if (!this.defeated) this.sprite.y = 400 + Math.sin(this.t * 1.4) * 18;
    if (this.shown !== this.health) {
      this.shown = Math.max(this.health, this.shown - dtMs / 120);
      this.drawBar();
    }
  }
}
