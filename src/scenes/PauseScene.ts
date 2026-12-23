import Phaser from 'phaser';
import { STRINGS } from '../strings';
import { button, iconButton, panel } from '../ui/button';
import { label } from '../ui/text';
import { COLORS, CSS, GAME_HEIGHT, GAME_WIDTH } from '../ui/theme';
import { TEX } from '../art/textures';
import { findStage } from '../core/catalogue';
import type { GameSceneData } from './GameScene';

/** Overlay shown while the Game scene is paused. */
export class PauseScene extends Phaser.Scene {
  private game_!: GameSceneData;
  private leaving = false;

  constructor() {
    super('Pause');
  }

  init(data: GameSceneData): void {
    this.game_ = data;
    this.leaving = false;
  }

  create(): void {
    const cx = GAME_WIDTH / 2;
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.nightDeep, 0.65).setOrigin(0).setInteractive();
    panel(this, cx, 360, 520, 500, { radius: 36 });
    label(this, cx, 170, STRINGS.paused, { size: 72, weight: '700', color: CSS.gold, strokeThickness: 12 });
    button(this, cx, 290, STRINGS.resume, () => this.resume(), { width: 360, height: 90 });
    button(this, cx, 400, STRINGS.restart, () => this.leave(() => this.scene.start('Game', this.game_)), { width: 360, height: 84, color: COLORS.paper });
    const toMap = this.game_.mode === 'stage' || this.game_.mode === undefined;
    button(this, cx, 504, toMap ? STRINGS.map : STRINGS.home, () => this.leave(() => this.exit()), { width: 360, height: 84, color: COLORS.paper });
    iconButton(this, cx + 210, 140, TEX.iconGear, () => this.scene.launch('Settings', { opener: 'Pause' }), 1.1);
    if (this.sys.game.device.os.desktop) label(this, cx, 657, STRINGS.keyboardHint, { size: 30 });
    this.input.keyboard?.on('keydown-ESC', () => this.resume());
  }

  private resume(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.scene.stop('Settings');
    this.scene.resume('Game');
    this.scene.stop();
  }

  private leave(go: () => void): void {
    if (this.leaving) return;
    this.leaving = true;
    this.scene.stop('Settings');
    this.scene.stop('Game');
    go();
  }

  private exit(): void {
    if (this.game_.mode === 'stage' || this.game_.mode === undefined) {
      this.scene.start('WorldMap', { world: findStage(this.game_.stageId ?? '')?.world ?? 0 });
    } else {
      this.scene.start('Title');
    }
  }
}
