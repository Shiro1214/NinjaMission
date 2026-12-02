import Phaser from 'phaser';
import { TEX } from '../art/textures';
import { audio } from '../audio/sfx';
import { findStage, nextStage, WORLDS } from '../core/catalogue';
import { progress } from '../core/progress';
import { STRINGS, formatNumber, formatTime } from '../strings';
import { button, panel } from '../ui/button';
import { label } from '../ui/text';
import { COLORS, CSS, GAME_HEIGHT, GAME_WIDTH } from '../ui/theme';
import type { ResultsData } from './GameScene';

/** Shown over the frozen game: stars and stats for stages, a summary for Endless and Practice. */
export class ResultsScene extends Phaser.Scene {
  private payload!: ResultsData;
  /** Only the first navigation button press counts. */
  private leaving = false;
  private root!: Phaser.GameObjects.Container;

  constructor() {
    super('Results');
  }

  init(data: ResultsData): void {
    this.payload = data;
    this.leaving = false;
  }

  create(): void {
    const cx = GAME_WIDTH / 2;
    const dim = this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.nightDeep, 0.6).setOrigin(0).setInteractive();
    dim.setAlpha(0);
    this.tweens.add({ targets: dim, alpha: 1, duration: 250 });
    this.root = this.add.container(0, 0);
    this.root.add(panel(this, cx, 362, 720, 600, { radius: 36 }));

    if (this.payload.mode === 'endless') this.endless();
    else if (this.payload.mode === 'practice') this.practice();
    else this.stage();

    this.root.setY(50).setAlpha(0);
    this.tweens.add({ targets: this.root, y: 0, alpha: 1, duration: 320, ease: 'Back.Out' });
  }

  private title(text: string, gold: boolean): void {
    this.root.add(label(this, GAME_WIDTH / 2, 132, text, { size: 64, weight: '700', color: gold ? CSS.gold : CSS.paper, strokeThickness: 10 }));
  }

  private stars(count: number): void {
    const cx = GAME_WIDTH / 2;
    for (let i = 0; i < 3; i++) {
      const x = cx + (i - 1) * 120;
      const y = i === 1 ? 226 : 244;
      this.root.add(this.add.image(x, y, TEX.starEmpty).setScale(i === 1 ? 1.05 : 0.9));
      if (i < count) {
        const star = this.add.image(x, y, TEX.star).setScale(0);
        this.root.add(star);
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
  }

  private rows(rows: Array<[string, string]>, top: number): void {
    const cx = GAME_WIDTH / 2;
    rows.forEach(([k, v], i) => {
      const y = top + i * 46;
      this.root.add(label(this, cx - 150, y, k, { size: 32, color: CSS.ink, stroke: CSS.paper, strokeThickness: 0, align: 'left' }).setOrigin(0, 0.5));
      this.root.add(label(this, cx + 170, y, v, { size: 34, weight: '700', color: CSS.ink, stroke: CSS.paper, strokeThickness: 0 }).setOrigin(1, 0.5));
    });
  }

  private ribbon(text: string | null): void {
    if (!text) return;
    const r = label(this, GAME_WIDTH / 2, 512, text, { size: 32, weight: '700', color: CSS.gold, strokeThickness: 8 });
    this.root.add(r);
    this.tweens.add({ targets: r, scale: { from: 0, to: 1 }, delay: 1300, duration: 400, ease: 'Back.Out' });
  }

  private buttons(defs: Array<{ text: string; onClick: () => void; primary?: boolean; disabled?: boolean }>): void {
    const cx = GAME_WIDTH / 2;
    const gap = 210;
    defs.forEach((d, i) => {
      const x = cx + (i - (defs.length - 1) / 2) * gap;
      this.root.add(button(this, x, 590, d.text, d.onClick, { width: 190, height: 80, color: d.primary ? COLORS.gold : COLORS.paper, disabled: d.disabled }));
    });
  }

  private stage(): void {
    const { result, outcome } = this.payload;
    const stageId = this.payload.stageId ?? 'w1-s1';
    const won = result.completed;
    this.title(won ? STRINGS.stageClear : STRINGS.tryAgain, won);
    this.stars(result.stars);
    if (won) {
      this.rows(
        [
          [STRINGS.correct, `${result.correct} / ${result.problemsPlayed}`],
          [STRINGS.time, formatTime(result.elapsedMs)],
          [STRINGS.bestStreak, String(result.bestStreak)],
          [STRINGS.score, formatNumber(result.score)],
        ],
        326,
      );
    } else {
      this.root.add(label(this, GAME_WIDTH / 2, 370, STRINGS.tryAgainSub, { size: 34, color: CSS.ink, stroke: CSS.paper, strokeThickness: 0, wrapWidth: 560 }));
    }
    const next = nextStage(stageId);
    const canGoNext = won && !!next && progress().isUnlocked(next.id);
    this.ribbon(
      outcome?.unlockedWorld != null
        ? STRINGS.newWorld(WORLDS[outcome.unlockedWorld]?.name ?? '')
        : outcome?.unlockedStageId
          ? STRINGS.newStage
          : won && outcome?.newBestScore
              ? STRINGS.newBest
              : won && !next
                ? STRINGS.allDone
                : null,
    );
    // New cosmetics get their own toast above the panel, so they never hide an unlock message.
    const look = this.payload.newLooks?.[0];
    if (look) {
      const toast = label(this, GAME_WIDTH / 2, 30, STRINGS.newLook(look), { size: 30, weight: '700', color: CSS.gold, strokeThickness: 8 });
      this.tweens.add({ targets: toast, scale: { from: 0, to: 1 }, delay: 1700, duration: 400, ease: 'Back.Out' });
    }
    const world = findStage(stageId)?.world ?? 0;
    this.buttons([
      { text: STRINGS.retry, onClick: () => this.go('Game', { mode: 'stage', stageId }), primary: !won },
      { text: STRINGS.map, onClick: () => this.go('WorldMap', { world }) },
      { text: STRINGS.next, onClick: () => next && this.go('StageIntro', { stageId: next.id }), primary: won, disabled: !canGoNext },
    ]);
  }

  private endless(): void {
    const { result, newBest, level } = this.payload;
    this.title(STRINGS.greatRun, true);
    this.root.add(label(this, GAME_WIDTH / 2, 230, formatNumber(result.score), { size: 88, weight: '700', color: CSS.ink, stroke: CSS.paper, strokeThickness: 0 }));
    this.rows(
      [
        [STRINGS.levelReached, String(level ?? 1)],
        [STRINGS.correct, String(result.correct)],
        [STRINGS.bestStreak, String(result.bestStreak)],
        [STRINGS.bestScore, formatNumber(progress().data.endlessBest)],
      ],
      326,
    );
    this.ribbon(newBest ? STRINGS.newBest : null);
    this.buttons([
      { text: STRINGS.again, onClick: () => this.go('Game', { mode: 'endless' }), primary: true },
      { text: STRINGS.home, onClick: () => this.go('Title') },
    ]);
  }

  private practice(): void {
    const { result, practice } = this.payload;
    this.title(STRINGS.practiceDone, true);
    this.rows(
      [
        [STRINGS.correct, `${result.correct} / ${result.problemsPlayed}`],
        [STRINGS.accuracy, result.problemsPlayed > 0 ? `${Math.round(result.accuracy * 100)}%` : '—'],
        [STRINGS.bestStreak, String(result.bestStreak)],
        [STRINGS.time, formatTime(result.elapsedMs)],
      ],
      230,
    );
    this.buttons([
      { text: STRINGS.again, onClick: () => this.go('Game', { mode: 'practice', practice }), primary: true },
      { text: STRINGS.change, onClick: () => this.go('PracticeSetup', { choice: practice }) },
      { text: STRINGS.home, onClick: () => this.go('Title') },
    ]);
  }

  private go(key: string, data?: object): void {
    if (this.leaving) return;
    this.leaving = true;
    this.scene.stop('Game');
    this.scene.start(key, data);
  }
}
