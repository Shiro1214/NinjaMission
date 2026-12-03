import Phaser from 'phaser';
import { STRINGS } from '../strings';
import { label } from '../ui/text';
import { COLORS, CSS, GAME_HEIGHT, GAME_WIDTH } from '../ui/theme';

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create(): void {
    const g = this.add.graphics();
    g.fillGradientStyle(COLORS.night, COLORS.night, COLORS.violet, COLORS.violet, 1);
    g.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    label(this, GAME_WIDTH / 2, GAME_HEIGHT * 0.4, STRINGS.gameTitle, { size: 120, weight: '700', color: CSS.gold, strokeThickness: 14 });
    label(this, GAME_WIDTH / 2, GAME_HEIGHT * 0.58, STRINGS.tagline, { size: 36 });
  }
}
