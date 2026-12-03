import Phaser from 'phaser';
import { createBackdrop, type Backdrop } from '../art/backgrounds';
import { fxPrefs } from '../art/effects';
import { Ninja } from '../art/ninja';
import { TEX } from '../art/textures';
import { music } from '../audio/music';
import { resolveScarf } from '../core/cosmetics';
import { progress } from '../core/progress';
import { STRINGS, formatNumber } from '../strings';
import { button, iconButton } from '../ui/button';
import { label } from '../ui/text';
import { COLORS, CSS, GAME_WIDTH } from '../ui/theme';

export class TitleScene extends Phaser.Scene {
  private backdrop!: Backdrop;
  private ninja!: Ninja;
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
    this.backdrop.speedScale = fxPrefs.reduceMotion ? 0.2 : 1;
    this.ninja = new Ninja(this);
    this.ninja.setScarfColor(resolveScarf(p.data.cosmetics.scarf, p.totalStars()).color);
    music.setWorld(0);
    this.ghosts = [0, 1, 2].map((i) => this.add.image(1010 + i * 90, 300 + i * 120, TEX.ghost).setScale(0.6 - i * 0.05).setAlpha(0.9));

    const title = label(this, GAME_WIDTH / 2, 140, STRINGS.gameTitle, { size: 124, weight: '700', color: CSS.gold, strokeThickness: 16 });
    if (!fxPrefs.reduceMotion) this.tweens.add({ targets: title, y: 150, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    label(this, GAME_WIDTH / 2, 240, STRINGS.tagline, { size: 36 });

    button(this, GAME_WIDTH / 2, 360, STRINGS.play, () => this.play(), { width: 340, height: 110, fontSize: 52 });
    const go = (key: string, data?: object) => () => this.go(key, data);

    const endlessOpen = p.isWorldCleared(0);
    button(this, GAME_WIDTH / 2 - 250, 500, STRINGS.endless, go('Game', { mode: 'endless' }), {
      width: 220,
      height: 80,
      color: COLORS.sky,
      disabled: !endlessOpen,
      icon: endlessOpen ? undefined : TEX.lock,
      iconScale: 0.6,
      fontSize: 32,
    });
    label(this, GAME_WIDTH / 2 - 250, 570, endlessOpen ? STRINGS.best(formatNumber(p.data.endlessBest)) : STRINGS.endlessLocked, {
      size: endlessOpen ? 26 : 20,
      wrapWidth: 240,
    });
    button(this, GAME_WIDTH / 2, 500, STRINGS.practice, go('PracticeSetup'), { width: 220, height: 80, color: COLORS.green, fontSize: 32 });
    button(this, GAME_WIDTH / 2 + 250, 500, STRINGS.dojo, go('Dojo'), { width: 220, height: 80, color: COLORS.violet, fontSize: 32 });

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
    this.ninja.update(delta);
    this.ghosts.forEach((g, i) => {
      g.y = 300 + i * 120 + Math.sin(this.t * 1.6 + i) * 12;
      g.angle = Math.sin(this.t * 2 + i) * 5;
    });
  }
}
