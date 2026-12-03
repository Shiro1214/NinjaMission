import Phaser from 'phaser';
import { audio } from '../audio/sfx';
import { COLORS, CSS, FONT_FAMILY } from './theme';

export interface ButtonOptions {
  width?: number;
  height?: number;
  color?: number;
  textColor?: string;
  fontSize?: number;
  /** Optional icon texture shown left of the label (or alone if no label). */
  icon?: string;
  iconScale?: number;
  disabled?: boolean;
}

export type Button = Phaser.GameObjects.Container & { setLabel(text: string): void; setDisabled(d: boolean): void };

/** Chunky rounded button with a pressed state. Fires on release inside the button. */
export function button(scene: Phaser.Scene, x: number, y: number, text: string, onClick: () => void, opts: ButtonOptions = {}): Button {
  const w = opts.width ?? 260;
  const h = opts.height ?? 84;
  const color = opts.color ?? COLORS.gold;
  const r = Math.min(26, h / 2);
  const g = scene.add.graphics();
  let disabled = opts.disabled ?? false;
  const draw = (pressed: boolean): void => {
    g.clear();
    const fill = disabled ? 0x8f88ad : color;
    const shade = Phaser.Display.Color.ValueToColor(fill).darken(25).color;
    // The face sinks 6px when pressed, hiding most of the darker "side" below it.
    const top = -h / 2 + (pressed ? 6 : 0);
    const sideH = h - (pressed ? 6 : 0);
    g.fillStyle(COLORS.ink, 1);
    g.fillRoundedRect(-w / 2 - 4, top - 4, w + 8, sideH + 8, r + 4);
    g.fillStyle(shade, 1);
    g.fillRoundedRect(-w / 2, top, w, sideH, r);
    g.fillStyle(fill, 1);
    g.fillRoundedRect(-w / 2, top, w, h - 8, r);
    g.fillStyle(0xffffff, 0.25);
    g.fillRoundedRect(-w / 2 + 10, top + 6, w - 20, h * 0.26, { tl: r - 8, tr: r - 8, bl: 4, br: 4 });
  };
  draw(false);

  const children: Phaser.GameObjects.GameObject[] = [g];
  let icon: Phaser.GameObjects.Image | undefined;
  const fontSize = opts.fontSize ?? Math.round(h * 0.42);
  const t = scene.add
    .text(0, -4, text, {
      fontFamily: FONT_FAMILY,
      fontSize: `${fontSize}px`,
      fontStyle: '700',
      color: opts.textColor ?? CSS.ink,
    })
    .setOrigin(0.5);
  if (opts.icon) {
    icon = scene.add.image(0, -4, opts.icon).setScale(opts.iconScale ?? 1);
    children.push(icon);
  }
  children.push(t);
  const layout = (): void => {
    if (!icon) return;
    if (t.text) {
      const total = icon.displayWidth + 12 + t.width;
      icon.x = -total / 2 + icon.displayWidth / 2;
      t.x = icon.x + icon.displayWidth / 2 + 12 + t.width / 2;
    } else {
      icon.x = 0;
    }
  };
  layout();

  const c = scene.add.container(x, y, children) as Button;
  c.setSize(w + 8, h + 8);
  c.setInteractive({ useHandCursor: true });
  const offsetY = (pressed: boolean): void => {
    const dy = pressed ? 6 : 0;
    t.y = -4 + dy;
    if (icon) icon.y = -4 + dy;
  };
  // Track the pointer that pressed the button so a second finger can't release it.
  let downPointer: number | null = null;
  const release = (): void => {
    downPointer = null;
    draw(false);
    offsetY(false);
  };
  c.on('pointerdown', (p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
    ev.stopPropagation();
    audio.unlock();
    if (disabled || downPointer !== null) return;
    downPointer = p.id;
    draw(true);
    offsetY(true);
  });
  c.on('pointerout', (p: Phaser.Input.Pointer) => {
    if (p.id === downPointer) release();
  });
  c.on('pointerup', (p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
    // Only swallow releases of presses that started here, so swipes ending on a button still count.
    if (p.id !== downPointer) return;
    ev.stopPropagation();
    release();
    audio.unlock();
    if (disabled || p.wasCanceled) return;
    audio.play('click');
    onClick();
  });
  c.setLabel = (s: string) => {
    t.setText(s);
    layout();
  };
  c.setDisabled = (d: boolean) => {
    disabled = d;
    draw(false);
    t.setAlpha(d ? 0.7 : 1);
  };
  if (disabled) c.setDisabled(true);
  return c;
}

/** A dark rounded panel used behind HUD elements and dialogs. */
export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, opts: { color?: number; alpha?: number; radius?: number } = {}): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  const r = opts.radius ?? 24;
  g.fillStyle(COLORS.ink, 0.35);
  g.fillRoundedRect(x - w / 2 + 4, y - h / 2 + 8, w, h, r);
  g.fillStyle(opts.color ?? COLORS.paper, opts.alpha ?? 1);
  g.fillRoundedRect(x - w / 2, y - h / 2, w, h, r);
  g.lineStyle(5, COLORS.ink, 1);
  g.strokeRoundedRect(x - w / 2, y - h / 2, w, h, r);
  return g;
}

/** A round icon button (pause, mute, settings…) with a press bounce. */
export function iconButton(scene: Phaser.Scene, x: number, y: number, texture: string, onClick: () => void, scale = 1): Phaser.GameObjects.Image {
  const img = scene.add.image(x, y, texture).setScale(scale).setInteractive({ useHandCursor: true });
  let downPointer: number | null = null;
  img.on('pointerdown', (p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
    ev.stopPropagation();
    audio.unlock();
    downPointer = p.id;
    img.setScale(scale * 0.9);
  });
  img.on('pointerout', (p: Phaser.Input.Pointer) => {
    if (p.id !== downPointer) return;
    downPointer = null;
    img.setScale(scale);
  });
  img.on('pointerup', (p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
    if (p.id !== downPointer) return;
    ev.stopPropagation();
    downPointer = null;
    img.setScale(scale);
    if (p.wasCanceled) return;
    audio.play('click');
    onClick();
  });
  return img;
}
