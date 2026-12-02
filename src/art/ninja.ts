import Phaser from 'phaser';
import { FIELD } from '../core/layout';
import { ART } from './palette';
import { TEX } from './textures';

/** The player's ninja: a body, a throwing arm and a scarf that flows in the wind. */
export class Ninja {
  readonly container: Phaser.GameObjects.Container;
  private readonly body: Phaser.GameObjects.Image;
  private readonly arm: Phaser.GameObjects.Image;
  private readonly scarf: Phaser.GameObjects.Graphics;
  private readonly band: Phaser.GameObjects.Graphics;
  private readonly scene: Phaser.Scene;
  private scarfColor: number = ART.scarf;

  /** Recolour the scarf and headband (cosmetics). */
  setScarfColor(color: number): void {
    this.scarfColor = color;
    this.drawBand();
  }

  private drawBand(): void {
    // Matches the head outline in the body texture: head centre is 124px above the feet.
    this.band.clear();
    this.band.fillStyle(this.scarfColor, 1);
    this.band.fillRoundedRect(-46, -156, 92, 13, 5);
    this.band.lineStyle(3, ART.ink, 1);
    this.band.strokeRoundedRect(-46, -156, 92, 13, 5);
  }
  private t = 0;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const { x, y } = FIELD.ninjaFeet;
    this.scarf = scene.add.graphics();
    this.body = scene.add.image(0, 0, TEX.ninjaBody).setOrigin(0.5, 1);
    // Shoulder sits on the right side of the body.
    this.arm = scene.add.image(18, -78, TEX.ninjaArm).setOrigin(14 / 76, 0.5);
    this.arm.setRotation(0.9);
    this.band = scene.add.graphics();
    this.container = scene.add.container(x, y, [this.scarf, this.body, this.band, this.arm]);
    this.container.setDepth(20);
    this.drawBand();
  }

  update(dtMs: number): void {
    this.t += dtMs / 1000;
    // Idle breathing
    this.body.setScale(1, 1 + Math.sin(this.t * 3) * 0.012);
    this.drawScarf();
  }

  private drawScarf(): void {
    const g = this.scarf;
    g.clear();
    // Two tails from the back of the headband (left side), waving in the wind.
    const ox = -44;
    const oy = -149;
    for (let tail = 0; tail < 2; tail++) {
      const pts: Phaser.Math.Vector2[] = [];
      const top: Phaser.Math.Vector2[] = [];
      const bottom: Phaser.Math.Vector2[] = [];
      const len = tail === 0 ? 70 : 54;
      for (let i = 0; i <= 10; i++) {
        const f = i / 10;
        const x = ox - f * len;
        const y = oy + tail * 8 + f * 14 + Math.sin(this.t * 7 - f * 4 + tail) * 7 * f;
        const w = 7 - f * 3;
        pts.push(new Phaser.Math.Vector2(x, y));
        top.push(new Phaser.Math.Vector2(x, y - w));
        bottom.push(new Phaser.Math.Vector2(x, y + w));
      }
      const poly = [...top, ...bottom.reverse()];
      g.fillStyle(this.scarfColor, 1);
      g.fillPoints(poly, true);
      g.lineStyle(3, ART.ink, 1);
      g.strokePoints(poly, true);
    }
  }

  /** Swing the arm toward a point in field coordinates. */
  throwToward(x: number, y: number): void {
    const sx = this.container.x + this.arm.x;
    const sy = this.container.y + this.arm.y;
    const angle = Math.atan2(y - sy, x - sx);
    this.scene.tweens.killTweensOf(this.arm);
    this.arm.setRotation(angle - 1.6);
    this.scene.tweens.add({ targets: this.arm, rotation: angle, duration: 70, ease: 'Back.Out' });
    this.scene.tweens.add({ targets: this.arm, rotation: 0.9, delay: 220, duration: 260, ease: 'Sine.InOut' });
  }

  cheer(): void {
    this.scene.tweens.killTweensOf(this.container);
    this.container.y = FIELD.ninjaFeet.y;
    this.scene.tweens.add({ targets: this.container, y: FIELD.ninjaFeet.y - 26, duration: 160, yoyo: true, ease: 'Quad.Out' });
  }

  flinch(): void {
    this.scene.tweens.killTweensOf(this.container);
    this.container.x = FIELD.ninjaFeet.x;
    this.scene.tweens.add({ targets: this.container, x: FIELD.ninjaFeet.x - 10, duration: 60, yoyo: true, repeat: 2 });
  }
}
