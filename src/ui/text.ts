import type Phaser from 'phaser';
import { CSS, FONT_FAMILY } from './theme';

export interface LabelOptions {
  size?: number;
  color?: string;
  stroke?: string;
  strokeThickness?: number;
  weight?: '400' | '500' | '600' | '700';
  align?: 'left' | 'center' | 'right';
  wrapWidth?: number;
}

/** Large, rounded, outlined text that stays readable on any background. */
export function label(scene: Phaser.Scene, x: number, y: number, text: string, opts: LabelOptions = {}): Phaser.GameObjects.Text {
  const size = opts.size ?? 32;
  const t = scene.add.text(x, y, text, {
    fontFamily: FONT_FAMILY,
    fontSize: `${size}px`,
    fontStyle: opts.weight ?? '600',
    color: opts.color ?? CSS.paper,
    stroke: opts.stroke ?? CSS.ink,
    strokeThickness: opts.strokeThickness ?? Math.max(4, Math.round(size / 7)),
    align: opts.align ?? 'center',
    wordWrap: opts.wrapWidth ? { width: opts.wrapWidth } : undefined,
  });
  t.setOrigin(0.5);
  return t;
}
