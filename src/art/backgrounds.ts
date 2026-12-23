import type Phaser from 'phaser';
import type { ThemeKey } from '../core/catalogue';
import { GAME_HEIGHT as H, GAME_WIDTH as W } from '../ui/theme';
import { fxPrefs } from './effects';

export interface Backdrop {
  update(dtMs: number): void;
}

const motes = {
  dojo: 0xffc0c8, forest: 0xffff99, mountain: 0xffffff, temple: 0xffaa48, shrine: 0x9bffff,
};

/** Slow foreground drift gives the still landscape depth without moving the targets. */
export function createBackdrop(scene: Phaser.Scene, key: ThemeKey): Backdrop {
  scene.add.image(W / 2, H / 2, key).setDisplaySize(W, H).setDepth(-100);
  scene.add.rectangle(W / 2, H / 2, W, H, 0x1b143a, scene.scene.key === 'Game' ? 0.29 : 0.12).setDepth(-99);
  const falling = key === 'dojo' || key === 'temple' || key === 'mountain';
  const particles = Array.from({ length: 34 }, () => {
    const size = 2 + Math.random() * 5;
    const dot = scene.add.ellipse(Math.random() * W, Math.random() * H, size, falling ? size * 0.54 : size, motes[key]).setDepth(-98);
    return { dot, speed: size * 5, phase: Math.random() * 6 };
  });
  let time = 0;
  return {
    update(dt) {
      if (fxPrefs.reduceMotion) return;
      const seconds = dt / 1000;
      time += seconds;
      for (const { dot, speed, phase } of particles) {
        dot.x = (dot.x + seconds * (speed + 14 * Math.sin(time + phase)) + W) % W;
        dot.y = (dot.y + seconds * speed * (falling ? 1 : -0.55) + H) % H;
        dot.rotation = phase + time;
        dot.alpha = 0.56 + 0.32 * Math.sin(time * 2 + phase);
      }
    },
  };
}
