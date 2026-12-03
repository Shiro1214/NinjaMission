import Phaser from 'phaser';
import type { GhostState } from '../core/stageRun';
import { CSS, FONT_FAMILY } from '../ui/theme';
import { TEX } from './textures';

/** A ghost on screen: body, its number printed big on the belly, and optional ✓/✗ marks. */
export class GhostSprite {
  readonly container: Phaser.GameObjects.Container;
  private readonly glow: Phaser.GameObjects.Image;
  private readonly body: Phaser.GameObjects.Image;
  private readonly mark: Phaser.GameObjects.Image;
  private readonly scene: Phaser.Scene;
  private bob = Math.random() * Math.PI * 2;
  private exiting = false;

  constructor(scene: Phaser.Scene, ghost: GhostState, tint = 0xffffff) {
    this.scene = scene;
    this.glow = scene.add.image(0, 0, TEX.ghostGlow).setVisible(false).setBlendMode(Phaser.BlendModes.ADD);
    this.body = scene.add.image(0, 0, TEX.ghost).setTint(tint);
    const digits = String(ghost.value).length;
    const num = scene.add
      .text(0, 16, String(ghost.value), {
        fontFamily: FONT_FAMILY,
        fontSize: `${digits >= 3 ? 42 : 52}px`,
        fontStyle: '700',
        color: CSS.ink,
      })
      .setOrigin(0.5);
    this.mark = scene.add.image(40, -44, TEX.check).setVisible(false).setScale(0.7);
    this.container = scene.add.container(ghost.x, ghost.y, [this.glow, this.body, num, this.mark]);
    this.container.setScale(ghost.scale * 0.85).setDepth(10);
    this.container.setAlpha(0);
    scene.tweens.add({ targets: this.container, alpha: 1, duration: 300 });
  }

  sync(g: GhostState, dtMs: number): void {
    this.container.setPosition(g.x, g.y);
    this.bob += dtMs / 240;
    if (g.state === 'active') this.body.setAngle(Math.sin(this.bob) * 4);
    if (g.state === 'leaving' && !this.exiting) {
      this.exiting = true;
      this.scene.tweens.add({ targets: this.container, alpha: 0, duration: 500 });
    }
    if (this.glow.visible) this.glow.setScale(1 + Math.sin(this.bob * 1.5) * 0.08);
  }

  /** Highlight as the right answer (shape + glow, never colour alone). */
  highlight(): void {
    this.glow.setVisible(true);
    this.mark.setTexture(TEX.check).setVisible(true);
    this.scene.tweens.add({ targets: this.mark, scale: { from: 1.4, to: 0.7 }, duration: 300, ease: 'Back.Out' });
  }

  /** Hit by a shuriken: correct ghosts pop happily, wrong ones get a ✗ and shake. */
  hit(correct: boolean): void {
    this.exiting = true;
    if (correct) {
      this.mark.setTexture(TEX.check).setVisible(true);
      this.scene.tweens.add({ targets: this.container, scale: this.container.scale * 1.35, alpha: 0, duration: 320, ease: 'Quad.Out' });
    } else {
      this.mark.setTexture(TEX.cross).setVisible(true);
      this.body.setTint(0xb7b0cc);
      // Shake the body (a child), not the container, which follows the simulation every frame.
      this.scene.tweens.add({ targets: this.body, x: 8, duration: 50, yoyo: true, repeat: 3 });
      this.scene.tweens.add({ targets: this.container, alpha: 0, delay: 900, duration: 400 });
    }
  }

  destroy(): void {
    this.scene.tweens.killTweensOf(this.container);
    this.scene.tweens.killTweensOf(this.mark);
    this.container.destroy();
  }
}
