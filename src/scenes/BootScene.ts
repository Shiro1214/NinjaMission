import Phaser from 'phaser';
import { FONT_FAMILY } from '../ui/theme';

/** Waits for the web font so the first frame of text is not drawn in a fallback face. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    const fontsReady = Promise.all(
      ['500', '600', '700'].map((w) => document.fonts.load(`${w} 32px ${FONT_FAMILY}`)),
    ).catch(() => undefined);
    // Never block forever on a font.
    const timeout = new Promise((resolve) => setTimeout(resolve, 2500));
    void Promise.race([fontsReady, timeout]).then(() => this.scene.start('Title'));
  }
}
