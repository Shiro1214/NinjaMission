import Phaser from 'phaser';
import { FIELD } from '../core/layout';
import { fxPrefs } from './effects';

// Recolour only the red cloth in each illustrated pose, keeping the painted shadows.
function costume(scene: Phaser.Scene, pose: string, color: number): string {
  if (color === 0xff4f5e) return pose;
  const key = pose + '-' + color;
  if (scene.textures.exists(key)) return key;
  const source = scene.textures.get(pose).getSourceImage() as HTMLImageElement;
  const texture = scene.textures.createCanvas(key, source.width, source.height);
  if (!texture) return pose;
  const ctx = texture.context;
  ctx.drawImage(source, 0, 0);
  const pixels = ctx.getImageData(0, 0, source.width, source.height);
  const d = pixels.data;
  const rgb = Phaser.Display.Color.IntegerToRGB(color);
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i]!, g = d[i+1]!, b = d[i+2]!;
    if (r < 45 || g > r * 0.53 || b > r * 0.72 || g > b * 1.6) continue;
    d[i] = rgb.r * r / 255;
    d[i+1] = rgb.g * r / 255;
    d[i+2] = rgb.b * r / 255;
  }
  ctx.putImageData(pixels, 0, 0);
  texture.refresh();
  return key;
}

export class Ninja {
  readonly container: Phaser.GameObjects.Container;
  private readonly body: Phaser.GameObjects.Image;
  private ready = 'ready';
  private attack = 'throw';
  private timer = 0;
  private time = 0;

  constructor(private scene: Phaser.Scene) {
    this.body = scene.add.image(0, 18, this.ready).setOrigin(0.5, 1).setDisplaySize(228, 228);
    const shadow = scene.add.ellipse(5, -4, 144, 20, 0x100725, 0.48);
    this.container = scene.add.container(FIELD.ninjaFeet.x, FIELD.ninjaFeet.y, [shadow, this.body]).setDepth(20);
  }

  setScarfColor(color: number): void {
    this.ready = costume(this.scene, 'ready', color);
    this.attack = costume(this.scene, 'throw', color);
    this.body.setTexture(this.ready);
  }

  update(dt: number): void {
    this.time += dt;
    if (this.timer > 0) {
      this.timer -= dt;
      if (this.timer <= 0) this.body.setTexture(this.ready);
    }
    this.body.y = 18 + (fxPrefs.reduceMotion ? 0 : Math.sin(this.time / 300) * 2);
  }

  throwToward(): void {
    this.timer = 280;
    this.body.setTexture(this.attack);
  }

  cheer(): void {
    if (!fxPrefs.reduceMotion) this.scene.tweens.add({ targets: this.body, x: 12, duration: 110, yoyo: true });
  }

  flinch(): void {
    this.body.setTint(0xff9999);
    this.scene.time.delayedCall(240, () => this.body.clearTint());
  }
}
