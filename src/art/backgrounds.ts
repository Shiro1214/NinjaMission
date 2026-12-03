import Phaser from 'phaser';
import type { ThemeKey } from '../core/catalogue';

const W = 1280;
const H = 720;

type G = Phaser.GameObjects.Graphics;

interface LayerDef {
  /** Scroll speed in px/s (further layers move slower). */
  speed: number;
  draw: (g: G, rng: Phaser.Math.RandomDataGenerator) => void;
}

export interface ThemeDef {
  skyTop: number;
  skyBottom: number;
  orb: { x: number; y: number; r: number; color: number; glow: number };
  layers: LayerDef[];
  ground: { color: number; line: number };
}

/** Draw something twice so a 1280-wide tiled layer wraps seamlessly. */
function wrap(draw: (dx: number) => void): void {
  draw(0);
  draw(W);
  draw(-W);
}

function ridge(g: G, color: number, baseY: number, amp: number, step: number, rng: Phaser.Math.RandomDataGenerator): void {
  const heights: number[] = [];
  for (let x = 0; x <= W; x += step) heights.push(baseY - rng.between(0, amp));
  heights[heights.length - 1] = heights[0] as number;
  g.fillStyle(color, 1);
  g.beginPath();
  g.moveTo(0, H);
  heights.forEach((y, i) => g.lineTo(i * step, y));
  g.lineTo(W, H);
  g.closePath();
  g.fillPath();
}

function pagoda(g: G, x: number, baseY: number, s: number, color: number): void {
  g.fillStyle(color, 1);
  g.fillRect(x - 10 * s, baseY - 120 * s, 20 * s, 120 * s);
  for (let i = 0; i < 3; i++) {
    const y = baseY - 30 * s - i * 34 * s;
    const w = (70 - i * 14) * s;
    g.fillTriangle(x - w, y, x + w, y, x, y - 22 * s);
    g.fillRect(x - w * 0.6, y, w * 1.2, 12 * s);
  }
  g.fillRect(x - 2 * s, baseY - 150 * s, 4 * s, 30 * s);
}

function lantern(g: G, x: number, y: number, glow: number): void {
  g.fillStyle(glow, 0.18);
  g.fillCircle(x, y, 30);
  g.lineStyle(2, 0x1d1a2e, 1);
  g.lineBetween(x, y - 40, x, y - 16);
  g.fillStyle(0xff7a4d, 1);
  g.fillRoundedRect(x - 12, y - 16, 24, 30, 9);
  g.fillStyle(0xffd27a, 1);
  g.fillRoundedRect(x - 7, y - 11, 14, 20, 6);
  g.fillStyle(0x1d1a2e, 1);
  g.fillRect(x - 9, y - 19, 18, 4);
  g.fillRect(x - 9, y + 13, 18, 4);
}

const THEMES: Partial<Record<ThemeKey, ThemeDef>> = {
  dojo: {
    skyTop: 0x2b1d55,
    skyBottom: 0xffa66b,
    orb: { x: 930, y: 400, r: 92, color: 0xffe08a, glow: 0xffb36b },
    ground: { color: 0x6b3f2a, line: 0x4a2a1c },
    layers: [
      { speed: 4, draw: (g, rng) => ridge(g, 0x8a4a7c, 520, 140, 80, rng) },
      {
        speed: 10,
        draw: (g, rng) => {
          ridge(g, 0x5e2f5e, 600, 50, 64, rng);
          wrap((dx) => {
            pagoda(g, 300 + dx, 600, 1.1, 0x5e2f5e);
            pagoda(g, 980 + dx, 600, 0.8, 0x5e2f5e);
          });
        },
      },
      {
        speed: 26,
        draw: (g) => {
          wrap((dx) => {
            // A wooden railing with lanterns along the courtyard.
            g.fillStyle(0x3a2034, 1);
            g.fillRect(dx, 618, W, 10);
            for (let x = 0; x < W; x += 160) {
              g.fillRect(dx + x, 590, 12, 40);
              lantern(g, dx + x + 80, 560, 0xffc06b);
            }
          });
        },
      },
    ],
  },
};

/** Worlds without their own art yet fall back to the dojo. */
export function themeDef(key: ThemeKey): ThemeDef {
  return (THEMES[key] ?? THEMES.dojo) as ThemeDef;
}

export interface Backdrop {
  update(dtMs: number): void;
  /** Multiplier for parallax speed (0 freezes it — used by Reduce motion). */
  speedScale: number;
}

/** Builds a layered parallax background for a world theme. */
export function createBackdrop(scene: Phaser.Scene, key: ThemeKey, opts: { depth?: number } = {}): Backdrop {
  const theme = themeDef(key);
  const depth = opts.depth ?? -100;
  const sky = scene.add.graphics().setDepth(depth);
  sky.fillGradientStyle(theme.skyTop, theme.skyTop, theme.skyBottom, theme.skyBottom, 1);
  sky.fillRect(0, 0, W, H);
  const { orb } = theme;
  for (let i = 6; i >= 1; i--) {
    sky.fillStyle(orb.glow, 0.06);
    sky.fillCircle(orb.x, orb.y, orb.r + i * 18);
  }
  sky.fillStyle(orb.color, 1);
  sky.fillCircle(orb.x, orb.y, orb.r);

  const rng = new Phaser.Math.RandomDataGenerator([key]);
  const tiles = theme.layers.map((layer, i) => {
    const texKey = `bg-${key}-${i}`;
    if (!scene.textures.exists(texKey)) {
      const g = scene.make.graphics({}, false);
      layer.draw(g, rng);
      g.generateTexture(texKey, W, H);
      g.destroy();
    }
    return { sprite: scene.add.tileSprite(0, 0, W, H, texKey).setOrigin(0).setDepth(depth + 1 + i), speed: layer.speed };
  });

  const ground = scene.add.graphics().setDepth(depth + 10);
  ground.fillStyle(theme.ground.color, 1);
  ground.fillRect(0, 676, W, H - 676);
  ground.fillStyle(theme.ground.line, 1);
  ground.fillRect(0, 676, W, 6);
  for (let x = 0; x < W; x += 96) ground.fillRect(x, 690, 4, 30);

  const backdrop: Backdrop = {
    speedScale: 1,
    update(dtMs: number) {
      for (const t of tiles) t.sprite.tilePositionX += (t.speed * backdrop.speedScale * dtMs) / 1000;
    },
  };
  return backdrop;
}
