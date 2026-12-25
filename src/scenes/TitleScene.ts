import { assignments } from '../core/studio';
import Phaser from 'phaser';
import { createBackdrop, type Backdrop } from '../art/backgrounds';
import { fxPrefs } from '../art/effects';
import { TEX } from '../art/textures';
import { music } from '../audio/music';
import { progress } from '../core/progress';
import { STRINGS, formatNumber } from '../strings';
import { button, iconButton } from '../ui/button';
import { label } from '../ui/text';
import { COLORS, CSS, GAME_WIDTH } from '../ui/theme';

export class TitleScene extends Phaser.Scene {
  private backdrop!: Backdrop;
  private hero!: Phaser.GameObjects.Image;
  private ghosts: Phaser.GameObjects.Image[] = [];
  private t = 0;
  private leaving = false;

  constructor() {
    super('Title');
  }

  create(): void {
    this.leaving = false;
    const p = progress();
    this.backdrop = createBackdrop(this, 'dojo');
    this.hero = this.add.image(189, 371, 'hero').setScale(0.68).setAngle(-9);
    music.setWorld(0);
    this.ghosts = [0, 1, 2].map((i) => this.add.image([1110, 1190, 1060][i] ?? 0, 0, TEX.ghost).setScale(1.25 - i * 0.21));

    const title = label(this, 640, 132, STRINGS.gameTitle, { size: 128, weight: '700', color: CSS.gold, strokeThickness: 19 });
    title.setShadow(0, 9, '#351938', 0, true, true);
    label(this, 640, 241, STRINGS.tagline, { size: 34, strokeThickness: 8 });

    button(this, GAME_WIDTH / 2, 360, STRINGS.play, () => this.play(), { width: 340, height: 110, fontSize: 52 });
    const go = (key: string, data?: object) => () => this.go(key, data);

    const endlessOpen = p.isWorldCleared(0);
    button(this, GAME_WIDTH / 2 - 250, 546, STRINGS.endless, go('Game', { mode: 'endless' }), {
      width: 220,
      height: 80,
      color: COLORS.sky,
      disabled: !endlessOpen,
      icon: endlessOpen ? undefined : TEX.lock,
      iconScale: 0.6,
      fontSize: 32,
    });
    label(this, GAME_WIDTH / 2 - 250, 625, endlessOpen ? STRINGS.best(formatNumber(p.data.endlessBest)) : STRINGS.endlessLocked, {
      size: endlessOpen ? 26 : 20,
      wrapWidth: 240,
    });
    button(this, GAME_WIDTH / 2, 546, STRINGS.practice, go('PracticeSetup'), { width: 220, height: 80, color: COLORS.green, fontSize: 32 });
    button(this, GAME_WIDTH / 2 + 250, 546, STRINGS.dojo, go('Dojo'), { width: 220, height: 80, color: COLORS.violet, fontSize: 32 });

    button(this, 780, 644, 'Sensei Studio', go('Studio', { kids: false }), { width: 284, height: 64, color: COLORS.paper, fontSize: 30 });
    if (assignments().length) button(this, 640, 456, 'My missions', go('Studio', { kids: true }), { width: 300, height: 62, color: COLORS.sky, fontSize: 30 });

    iconButton(this, GAME_WIDTH - 56, 56, TEX.iconGear, () => !this.leaving && this.scene.launch('Settings', { opener: 'Title' }), 1.1);
    this.add.image(64, 56, TEX.star).setScale(0.42);
    label(this, 96, 56, String(p.totalStars()), { size: 38, weight: '700' }).setOrigin(0, 0.5);

    this.input.keyboard?.once('keydown-ENTER', () => this.play());
  }

  /** One-shot navigation, so two fingers can't start two scenes. */
  private go(key: string, data?: object): void {
    if (this.leaving) return;
    this.leaving = true;
    this.scene.start(key, data);
  }

  private play(): void {
    if (this.leaving) return;
    // Brand-new players go straight into the tutorial stage.
    if (progress().totalStars() === 0) this.go('StageIntro', { stageId: 'w1-s1' });
    // Pass {} so the map picks the furthest world instead of reusing its last payload.
    else this.go('WorldMap', {});
  }

  override update(_t: number, delta: number): void {
    this.t += delta / 1000;
    this.backdrop.update(delta);
    const motion = fxPrefs.reduceMotion ? 0 : 1;
    this.hero.y = 371 + motion * Math.sin(this.t * 2) * 9;
    this.ghosts.forEach((g, i) => {
      g.y = 265 + i * 138 + motion * Math.sin(this.t * 1.6 + i) * 12;
      g.angle = (i === 1 ? 14 : -12) + motion * Math.sin(this.t * 2 + i) * 5;
    });
  }
}
