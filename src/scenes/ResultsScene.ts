import Phaser from 'phaser';
import { audio } from '../audio/sfx';
import { TEX } from '../art/textures';
import { STRINGS, formatNumber, formatTime } from '../strings';
import { button, panel } from '../ui/button';
import { label } from '../ui/text';
import { COLORS, CSS, GAME_HEIGHT, GAME_WIDTH } from '../ui/theme';
import type { ResultsData } from './GameScene';

/** Shown over the frozen stage: stars, accuracy, time and what to do next. */
export class ResultsScene extends Phaser.Scene {
  private payload!: ResultsData;
  /** Only the first navigation button press counts. */
  private leaving = false;

  constructor() {
    super('Results');
  }

  init(data: ResultsData): void {
    this.payload = data;
    this.leaving = false;
  }

  create(): void {
    const { result, stageId } = this.payload;
    const cx = GAME_WIDTH / 2;
    const dim = this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.nightDeep, 0.6).setOrigin(0).setInteractive();
    dim.setAlpha(0);
    this.tweens.add({ targets: dim, alpha: 1, duration: 250 });

    const root = this.add.container(0, 0);
    root.add(panel(this, cx, 362, 680, 590, { radius: 36 }));
    const won = result.completed;
    root.add(label(this, cx, 132, won ? STRINGS.stageClear : STRINGS.tryAgain, { size: 64, weight: '700', color: won ? CSS.gold : CSS.paper, strokeThickness: 10 }));

    // Stars pop in one by one.
    for (let i = 0; i < 3; i++) {
      const x = cx + (i - 1) * 120;
      const y = i === 1 ? 226 : 244;
      root.add(this.add.image(x, y, TEX.starEmpty).setScale(i === 1 ? 1.05 : 0.9));
      if (i < result.stars) {
        const star = this.add.image(x, y, TEX.star).setScale(0);
        root.add(star);
        this.tweens.add({
          targets: star,
          scale: i === 1 ? 1.05 : 0.9,
          angle: { from: -90, to: 0 },
          delay: 400 + i * 280,
          duration: 420,
          ease: 'Back.Out',
          onStart: () => audio.play('star'),
        });
      }
    }

    if (won) {
      const rows: Array<[string, string]> = [
        [STRINGS.correct, `${result.correct} / ${result.problemsPlayed}`],
        [STRINGS.time, formatTime(result.elapsedMs)],
        [STRINGS.bestStreak, String(result.bestStreak)],
        [STRINGS.score, formatNumber(result.score)],
      ];
      rows.forEach(([k, v], i) => {
        const y = 326 + i * 46;
        root.add(label(this, cx - 150, y, k, { size: 32, color: CSS.ink, stroke: CSS.paper, strokeThickness: 0, align: 'left' }).setOrigin(0, 0.5));
        root.add(label(this, cx + 170, y, v, { size: 34, weight: '700', color: CSS.ink, stroke: CSS.paper, strokeThickness: 0 }).setOrigin(1, 0.5));
      });
    } else {
      root.add(label(this, cx, 370, STRINGS.tryAgainSub, { size: 34, color: CSS.ink, stroke: CSS.paper, strokeThickness: 0, wrapWidth: 560 }));
    }

    const buttons = [
      button(this, cx - 150, 568, STRINGS.retry, () => this.restart(stageId), { width: 240, color: won ? COLORS.paper : COLORS.gold }),
      button(this, cx + 150, 568, STRINGS.home, () => this.home(), { width: 240, color: won ? COLORS.gold : COLORS.paper }),
    ];
    buttons.forEach((b) => root.add(b));

    root.setScale(0.8).setAlpha(0);
    this.tweens.add({ targets: root, scale: 1, alpha: 1, duration: 320, ease: 'Back.Out' });
  }

  private restart(stageId: string): void {
    if (this.leaving) return;
    this.leaving = true;
    this.scene.stop('Game');
    this.scene.start('Game', { stageId });
  }

  private home(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.scene.stop('Game');
    this.scene.start('Title');
  }
}
