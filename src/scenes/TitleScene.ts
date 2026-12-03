import Phaser from 'phaser';
import { createBackdrop, type Backdrop } from '../art/backgrounds';
import { STRINGS } from '../strings';
import { button } from '../ui/button';
import { label } from '../ui/text';
import { CSS, GAME_WIDTH } from '../ui/theme';

export class TitleScene extends Phaser.Scene {
  private backdrop!: Backdrop;

  constructor() {
    super('Title');
  }

  create(): void {
    this.backdrop = createBackdrop(this, 'dojo');
    const title = label(this, GAME_WIDTH / 2, 190, STRINGS.gameTitle, { size: 128, weight: '700', color: CSS.gold, strokeThickness: 16 });
    this.tweens.add({ targets: title, y: 200, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    label(this, GAME_WIDTH / 2, 300, STRINGS.tagline, { size: 38 });
    button(this, GAME_WIDTH / 2, 440, STRINGS.play, () => this.scene.start('Game', { stageId: 'w1-s1' }), { width: 320, height: 100 });
  }

  override update(_t: number, delta: number): void {
    this.backdrop.update(delta);
  }
}
