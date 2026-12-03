import Phaser from 'phaser';
import { progress } from '../core/progress';
import { speechSupported, updateSettings } from '../settings';
import { STRINGS } from '../strings';
import { button, panel } from '../ui/button';
import { confirmDialog, slider, toggle } from '../ui/controls';
import { label } from '../ui/text';
import { COLORS, CSS, GAME_HEIGHT, GAME_WIDTH } from '../ui/theme';

/** Settings, shown as an overlay over the title screen or the pause menu. */
export class SettingsScene extends Phaser.Scene {
  /** The scene underneath (Title or Pause); paused while Settings is open so it gets no keys or taps. */
  private opener = 'Title';
  private closing = false;

  constructor() {
    super('Settings');
  }

  init(data: { opener?: string }): void {
    this.opener = data.opener ?? 'Title';
    this.closing = false;
  }

  create(): void {
    this.scene.bringToTop();
    this.scene.pause(this.opener);
    const s = progress().data.settings;
    const cx = GAME_WIDTH / 2;
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.nightDeep, 0.7).setOrigin(0).setInteractive();
    panel(this, cx, 360, 940, 660, { radius: 36 });
    label(this, cx, 82, STRINGS.settings, { size: 60, weight: '700', color: CSS.gold, strokeThickness: 10 });

    const left = cx - 420;
    const rowLabel = (y: number, title: string, hint?: string): void => {
      label(this, left, hint ? y - 14 : y, title, { size: 34, weight: '700', color: CSS.ink, stroke: CSS.paper, strokeThickness: 0 }).setOrigin(0, 0.5);
      if (hint) label(this, left, y + 22, hint, { size: 22, weight: '500', color: '#5b5575', stroke: CSS.paper, strokeThickness: 0 }).setOrigin(0, 0.5);
    };

    rowLabel(160, STRINGS.musicVolume);
    slider(this, cx + 170, 160, 360, s.musicVolume, (v) => updateSettings({ musicVolume: v }));
    rowLabel(230, STRINGS.sfxVolume);
    slider(this, cx + 170, 230, 360, s.sfxVolume, (v) => updateSettings({ sfxVolume: v }));

    rowLabel(310, STRINGS.relaxed, STRINGS.relaxedHint);
    toggle(this, cx + 300, 310, s.relaxed, (v) => updateSettings({ relaxed: v }));
    rowLabel(390, STRINGS.reduceMotion, STRINGS.reduceMotionHint);
    toggle(this, cx + 300, 390, s.reduceMotion, (v) => updateSettings({ reduceMotion: v }));
    const canSpeak = speechSupported();
    rowLabel(470, STRINGS.readAloud, canSpeak ? STRINGS.readAloudHint : STRINGS.readAloudUnsupported);
    const speak = toggle(this, cx + 300, 470, s.readAloud && canSpeak, (v) => updateSettings({ readAloud: v }));
    if (!canSpeak) speak.disableInteractive().setAlpha(0.4);

    button(this, cx - 200, 600, STRINGS.resetProgress, () => {
      confirmDialog(this, STRINGS.resetConfirm, STRINGS.yesReset, STRINGS.cancel, () => {
        progress().reset();
        // Any run in progress belongs to the old progress: end it and start fresh on the title screen.
        this.closing = true;
        for (const key of ['Pause', 'Game', 'Results']) this.scene.stop(key);
        this.scene.stop(this.opener);
        this.scene.start('Title');
      });
    }, { width: 320, height: 80, color: COLORS.red, textColor: CSS.white, fontSize: 30 });
    button(this, cx + 220, 600, STRINGS.done, () => this.close(), { width: 280, height: 84 });
    this.input.keyboard?.on('keydown-ESC', () => this.close());
  }

  private close(): void {
    if (this.closing) return;
    this.closing = true;
    this.scene.resume(this.opener);
    this.scene.stop();
  }
}
