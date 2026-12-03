import Phaser from 'phaser';
import { createTextures } from '../art/textures';
import { applySettings } from '../settings';
import { FONT_FAMILY } from '../ui/theme';

/** Draws every texture and waits for the web font so text never flashes in a fallback face. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    createTextures(this);
    applySettings();
    const fontsReady = Promise.all(['500', '600', '700'].map((w) => document.fonts.load(`${w} 32px ${FONT_FAMILY}`))).catch(() => undefined);
    const timeout = new Promise((resolve) => setTimeout(resolve, 2500));
    void Promise.race([fontsReady, timeout]).then(() => this.scene.start('Title'));
  }
}
