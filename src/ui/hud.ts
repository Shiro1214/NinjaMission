import type Phaser from 'phaser';
import type { Outcome } from '../core/stageRun';
import { TEX } from '../art/textures';
import { STRINGS, formatNumber } from '../strings';
import { label } from './text';
import { COLORS, CSS, FONT_FAMILY, GAME_WIDTH } from './theme';

const BANNER = { x: GAME_WIDTH / 2, y: 70, w: 540, h: 104 };

/** Heads-up display: problem banner, progress dots, hearts, score and ammo. */
export class Hud {
  private readonly scene: Phaser.Scene;
  private readonly bannerBg: Phaser.GameObjects.Graphics;
  readonly problemText: Phaser.GameObjects.Text;
  private readonly dots: Phaser.GameObjects.Container;
  private readonly hearts: Phaser.GameObjects.Image[] = [];
  private readonly scoreText: Phaser.GameObjects.Text;
  private readonly ammoIcons: Phaser.GameObjects.Image[] = [];
  private readonly streakBadge: Phaser.GameObjects.Container;
  private readonly streakText: Phaser.GameObjects.Text;
  private shownScore = 0;
  private targetScore = 0;
  private readonly totalProblems: number | null;

  constructor(scene: Phaser.Scene, opts: { hearts: number | null; problems: number | null; ammo: number; shurikenTexture?: string }) {
    this.scene = scene;
    this.totalProblems = opts.problems;
    this.bannerBg = scene.add.graphics().setDepth(50);
    this.drawBanner('normal');
    this.problemText = label(scene, BANNER.x, BANNER.y - 2, '', { size: 64, weight: '700', color: CSS.ink, stroke: CSS.paper, strokeThickness: 0 }).setDepth(51);

    this.dots = scene.add.container(BANNER.x, BANNER.y + BANNER.h / 2 + 24).setDepth(50);

    if (opts.hearts !== null) {
      for (let i = 0; i < opts.hearts; i++) {
        this.hearts.push(scene.add.image(52 + i * 58, 52, TEX.heart).setDepth(50));
      }
    }

    this.scoreText = scene.add
      .text(GAME_WIDTH - 36, 118, `${STRINGS.score} 0`, {
        fontFamily: FONT_FAMILY,
        fontSize: '36px',
        fontStyle: '700',
        color: CSS.gold,
        stroke: CSS.ink,
        strokeThickness: 8,
      })
      .setOrigin(1, 0.5)
      .setDepth(50);

    // Streak multiplier badge under the score.
    const badgeBg = scene.add.graphics();
    badgeBg.fillStyle(COLORS.ink, 1);
    badgeBg.fillRoundedRect(-124, -24, 248, 48, 24);
    badgeBg.fillStyle(COLORS.gold, 1);
    badgeBg.fillRoundedRect(-120, -20, 240, 40, 20);
    this.streakText = scene.add
      .text(0, -1, '', { fontFamily: FONT_FAMILY, fontSize: '26px', fontStyle: '700', color: CSS.ink })
      .setOrigin(0.5);
    this.streakBadge = scene.add.container(160, 128, [badgeBg, this.streakText]).setDepth(50).setVisible(false);

    for (let i = 0; i < opts.ammo; i++) {
      this.ammoIcons.push(scene.add.image(64 + i * 42, 462, opts.shurikenTexture ?? TEX.shuriken).setScale(0.8).setDepth(50));
    }
    this.setOutcomes([], 0);
  }

  private drawBanner(mode: 'normal' | 'good' | 'review'): void {
    const g = this.bannerBg;
    const { x, y, w, h } = BANNER;
    const edge = mode === 'good' ? COLORS.green : mode === 'review' ? COLORS.gold : COLORS.ink;
    g.clear();
    g.fillStyle(COLORS.ink, 0.35);
    g.fillRoundedRect(x - w / 2 + 4, y - h / 2 + 8, w, h, 30);
    g.fillStyle(COLORS.paper, 1);
    g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 30);
    g.lineStyle(mode === 'normal' ? 5 : 8, edge, 1);
    g.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 30);
  }

  setProblem(text: string): void {
    this.drawBanner('normal');
    this.problemText.setText(`${text} = ${STRINGS.question}`);
    this.problemText.setScale(0.6);
    this.scene.tweens.add({ targets: this.problemText, scale: 1, duration: 260, ease: 'Back.Out' });
  }

  /** Show the worked answer, e.g. "7 × 4 = 28". */
  showAnswer(text: string, mode: 'good' | 'review'): void {
    this.drawBanner(mode);
    this.problemText.setText(text);
    this.scene.tweens.add({ targets: this.problemText, scale: { from: 1.15, to: 1 }, duration: 240, ease: 'Back.Out' });
  }

  setOutcomes(outcomes: readonly Outcome[], current: number): void {
    if (this.totalProblems === null) return;
    this.dots.removeAll(true);
    const n = this.totalProblems;
    const gap = Math.min(34, 510 / n);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * gap;
      const o = outcomes[i];
      if (o) {
        this.dots.add(this.scene.add.image(x, 0, o === 'correct' ? TEX.check : TEX.cross).setScale(0.42));
      } else {
        const g = this.scene.add.graphics();
        const isCurrent = i === current;
        g.fillStyle(isCurrent ? COLORS.gold : COLORS.paper, isCurrent ? 1 : 0.85);
        g.fillCircle(x, 0, isCurrent ? 11 : 8);
        g.lineStyle(4, COLORS.ink, 1);
        g.strokeCircle(x, 0, isCurrent ? 11 : 8);
        this.dots.add(g);
      }
    }
  }

  setHearts(hearts: number | null): void {
    if (hearts === null) return;
    this.hearts.forEach((h, i) => {
      const full = i < hearts;
      const wasFull = h.texture.key === TEX.heart;
      h.setTexture(full ? TEX.heart : TEX.heartEmpty);
      if (wasFull && !full) {
        this.scene.tweens.add({ targets: h, scale: { from: 1.6, to: 1 }, angle: { from: -20, to: 0 }, duration: 400, ease: 'Back.Out' });
      }
    });
  }

  setScore(score: number): void {
    this.targetScore = score;
  }

  setAmmo(ammo: number, refill: number): void {
    this.ammoIcons.forEach((icon, i) => {
      if (i < ammo) icon.setAlpha(1).setScale(0.8);
      else if (i === ammo) icon.setAlpha(0.15 + refill * 0.45).setScale(0.55 + refill * 0.2);
      else icon.setAlpha(0.15).setScale(0.55);
    });
  }

  /** Show the current streak multiplier (hidden at ×1). */
  setStreak(streak: number, multiplier: number): void {
    if (multiplier <= 1) {
      if (this.streakBadge.visible) {
        this.scene.tweens.add({ targets: this.streakBadge, scale: 0, duration: 200, onComplete: () => this.streakBadge.setVisible(false).setScale(1) });
      }
      return;
    }
    const text = `×${multiplier}  ·  ${streak} in a row`;
    const changed = this.streakText.text !== text;
    this.streakText.setText(text);
    if (!this.streakBadge.visible) this.streakBadge.setVisible(true).setScale(0);
    if (changed) this.scene.tweens.add({ targets: this.streakBadge, scale: { from: 1.3, to: 1 }, duration: 260, ease: 'Back.Out' });
  }

  /** Wobble the ammo icons when the child taps with no shurikens ready. */
  flashAmmo(): void {
    for (const icon of this.ammoIcons) {
      this.scene.tweens.add({ targets: icon, x: icon.x + 5, duration: 45, yoyo: true, repeat: 2 });
    }
  }

  update(dtMs: number): void {
    if (this.shownScore !== this.targetScore) {
      const diff = this.targetScore - this.shownScore;
      const step = Math.max(1, Math.ceil(Math.abs(diff) * Math.min(1, dtMs / 120)));
      this.shownScore += Math.sign(diff) * Math.min(Math.abs(diff), step);
      this.scoreText.setText(`${STRINGS.score} ${formatNumber(this.shownScore)}`);
    }
    for (const icon of this.ammoIcons) if (icon.alpha === 1) icon.rotation += dtMs / 900;
  }

  private levelText: Phaser.GameObjects.Text | null = null;

  /** Endless shows its level under the banner instead of progress dots. */
  setLevel(level: number): void {
    if (!this.levelText) {
      this.levelText = label(this.scene, BANNER.x, BANNER.y + BANNER.h / 2 + 26, '', { size: 30, weight: '700', color: CSS.paper }).setDepth(50);
    }
    const text = STRINGS.level(level + 1);
    if (this.levelText.text === text) return;
    this.levelText.setText(text);
    this.scene.tweens.add({ targets: this.levelText, scale: { from: 1.6, to: 1 }, duration: 380, ease: 'Back.Out' });
  }

  bannerPosition(): { x: number; y: number } {
    return { x: BANNER.x, y: BANNER.y };
  }
}
