import Phaser from 'phaser';
import { createBackdrop, type Backdrop } from '../art/backgrounds';
import { TEX } from '../art/textures';
import { findStage, WORLDS } from '../core/catalogue';
import { STRINGS } from '../strings';
import { button, panel } from '../ui/button';
import { label } from '../ui/text';
import { COLORS, CSS, GAME_HEIGHT, GAME_WIDTH } from '../ui/theme';

/** A card that names the world, stage and focus before play starts. */
export class StageIntroScene extends Phaser.Scene {
  private stageId = 'w1-s1';
  private backdrop!: Backdrop;
  private starting = false;

  constructor() {
    super('StageIntro');
  }

  init(data: { stageId: string }): void {
    this.stageId = data.stageId;
    this.starting = false;
  }

  create(): void {
    const stage = findStage(this.stageId);
    const world = stage ? WORLDS[stage.world] : undefined;
    if (!stage || !world) {
      this.scene.start('WorldMap');
      return;
    }
    this.backdrop = createBackdrop(this, world.theme);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.nightDeep, 0.45).setOrigin(0);
    const cx = GAME_WIDTH / 2;
    const card = this.add.container(0, 0);
    card.add(panel(this, cx, 362, 660, 556, { radius: 36 }));
    card.add(label(this, cx, 136, world.name, { size: 34, color: CSS.ink, stroke: CSS.paper, strokeThickness: 0 }));
    card.add(label(this, cx, 200, stage.boss ? STRINGS.bossStage : STRINGS.stage(stage.index + 1), { size: 72, weight: '700', color: CSS.gold, strokeThickness: 12 }));

    // Focus pill
    const pill = this.add.graphics();
    pill.fillStyle(COLORS.ink, 1);
    pill.fillRoundedRect(cx - 200, 254, 400, 64, 32);
    card.add(pill);
    card.add(label(this, cx, 285, stage.focus.replace(/^Boss: /, ''), { size: 36, weight: '700', color: CSS.paper, stroke: CSS.ink, strokeThickness: 0 }));

    if (stage.boss) {
      const boss = this.add.image(cx, 396, TEX.bossFace).setScale(1.1);
      card.add(boss);
      card.add(label(this, cx, 470, STRINGS.bossIntro, { size: 30, color: CSS.ink, stroke: CSS.paper, strokeThickness: 0 }));
      this.tweens.add({ targets: boss, y: 386, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    } else {
      for (let i = 0; i < stage.options; i++) {
        const ghost = this.add.image(cx + (i - (stage.options - 1) / 2) * 76, 396, TEX.ghost).setScale(0.55);
        card.add(ghost);
        this.tweens.add({ targets: ghost, y: 386, delay: i * 120, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      }
      card.add(label(this, cx, 470, STRINGS.ghostsCount(stage.options), { size: 30, color: CSS.ink, stroke: CSS.paper, strokeThickness: 0 }));
    }

    card.add(button(this, cx + 130, 566, STRINGS.go, () => this.start(), { width: 260, height: 90 }));
    card.add(button(this, cx - 160, 566, STRINGS.back, () => this.leave(() => this.scene.start('WorldMap', { world: stage.world })), { width: 200, height: 90, color: COLORS.paper }));
    card.setY(40).setAlpha(0);
    this.tweens.add({ targets: card, y: 0, alpha: 1, duration: 280, ease: 'Back.Out' });
    this.input.keyboard?.once('keydown-ENTER', () => this.start());
    this.input.keyboard?.once('keydown-SPACE', () => this.start());
  }

  override update(_t: number, delta: number): void {
    this.backdrop?.update(delta);
  }

  private start(): void {
    this.leave(() => this.scene.start('Game', { stageId: this.stageId }));
  }

  /** One-shot guard shared by Go and Back. */
  private leave(go: () => void): void {
    if (this.starting) return;
    this.starting = true;
    go();
  }
}
