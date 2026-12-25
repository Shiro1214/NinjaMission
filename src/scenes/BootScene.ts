import Phaser from 'phaser';
import { createTextures } from '../art/textures';
import { applySettings } from '../settings';
import { FONT_FAMILY } from '../ui/theme';

const images = import.meta.glob<string>('../art/worlds/*.webp', { eager: true, import: 'default' });

/** Draws every texture and waits for the web font so text never flashes in a fallback face. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    const bar = this.add.rectangle(340, 360, 1, 12, 0xffc94a).setOrigin(0, 0.5);
    this.load.on('progress', (value: number) => bar.setDisplaySize(600 * value, 12));
    for (const [path, url] of Object.entries(images)) {
      this.load.image(path.slice(path.lastIndexOf('/') + 1, -5), url);
    }
  }

  create(): void {
    createTextures(this);
    applySettings();
    const fontsReady = Promise.all(['500', '600', '700'].map((w) => document.fonts.load(`${w} 32px ${FONT_FAMILY}`))).catch(() => undefined);
    const timeout = new Promise((resolve) => setTimeout(resolve, 2500));
    void Promise.race([fontsReady, timeout]).then(() => this.scene.start('Title'));
  }
}
