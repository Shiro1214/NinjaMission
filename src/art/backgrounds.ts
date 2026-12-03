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
  // Finish exactly at the tile edge at the starting height, so the tile wraps without a seam.
  g.lineTo(W, heights[0] as number);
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


function bamboo(g: G, x: number, color: number, width: number, top: number, lean: number): void {
  g.fillStyle(color, 1);
  for (let y = top; y < H; y += 46) {
    const dx = ((y - top) / (H - top)) * lean;
    g.fillRoundedRect(x + dx - width / 2, y, width, 42, width / 3);
  }
  // Leaves
  for (let i = 0; i < 3; i++) {
    const ly = top + 40 + i * 70;
    g.fillTriangle(x, ly, x + 46, ly - 14, x + 8, ly + 8);
    g.fillTriangle(x, ly + 20, x - 42, ly + 6, x - 6, ly + 28);
  }
}

function peak(g: G, x: number, baseY: number, w: number, h: number, color: number, snow: number): void {
  g.fillStyle(color, 1);
  g.fillTriangle(x - w / 2, baseY, x + w / 2, baseY, x, baseY - h);
  g.fillStyle(snow, 1);
  const f = 0.3;
  g.fillTriangle(x - (w / 2) * f, baseY - h * (1 - f), x + (w / 2) * f, baseY - h * (1 - f), x, baseY - h);
  // A jagged snow line
  g.fillTriangle(x - (w / 2) * f, baseY - h * (1 - f), x - (w / 2) * f * 0.4, baseY - h * (1 - f) + 14, x, baseY - h * (1 - f));
  g.fillTriangle(x, baseY - h * (1 - f), x + (w / 2) * f * 0.5, baseY - h * (1 - f) + 12, x + (w / 2) * f, baseY - h * (1 - f));
}

function pine(g: G, x: number, baseY: number, s: number, color: number): void {
  g.fillStyle(color, 1);
  for (let i = 0; i < 3; i++) {
    const w = (44 - i * 10) * s;
    const y = baseY - i * 26 * s;
    g.fillTriangle(x - w, y, x + w, y, x, y - 48 * s);
  }
  g.fillRect(x - 4 * s, baseY, 8 * s, 14 * s);
}

function torii(g: G, x: number, baseY: number, s: number, color: number, dark: number): void {
  g.fillStyle(color, 1);
  g.fillRect(x - 70 * s, baseY - 150 * s, 16 * s, 150 * s);
  g.fillRect(x + 54 * s, baseY - 150 * s, 16 * s, 150 * s);
  g.fillRect(x - 86 * s, baseY - 128 * s, 172 * s, 12 * s);
  g.fillStyle(dark, 1);
  g.fillRoundedRect(x - 104 * s, baseY - 166 * s, 208 * s, 18 * s, 6 * s);
  g.fillRect(x - 6 * s, baseY - 150 * s, 12 * s, 24 * s);
}

function pillarRow(g: G, color: number, cap: number): void {
  wrap((dx) => {
    for (let x = 40; x < W; x += 210) {
      g.fillStyle(color, 1);
      g.fillRect(dx + x, 440, 26, 240);
      g.fillStyle(cap, 1);
      g.fillRect(dx + x - 8, 432, 42, 14);
    }
    g.fillStyle(cap, 1);
    g.fillRect(dx, 420, W, 14);
  });
}

function stoneLantern(g: G, x: number, baseY: number, color: number, glow: number): void {
  g.fillStyle(glow, 0.2);
  g.fillCircle(x, baseY - 62, 34);
  g.fillStyle(color, 1);
  g.fillRect(x - 6, baseY - 44, 12, 44);
  g.fillRect(x - 22, baseY - 8, 44, 10);
  g.fillRect(x - 18, baseY - 76, 36, 30);
  g.fillTriangle(x - 30, baseY - 76, x + 30, baseY - 76, x, baseY - 100);
  g.fillStyle(glow, 1);
  g.fillRect(x - 9, baseY - 70, 18, 18);
}

function hangingLanterns(g: G, y: number, glow: number): void {
  wrap((dx) => {
    g.lineStyle(3, 0x1d1a2e, 1);
    g.beginPath();
    g.moveTo(dx, y - 40);
    for (let x = 0; x <= W; x += 40) g.lineTo(dx + x, y - 40 + Math.sin((x / W) * Math.PI * 4) * 24);
    g.strokePath();
    for (let x = 80; x < W; x += 160) lantern(g, dx + x, y + Math.sin((x / W) * Math.PI * 4) * 24, glow);
  });
}

function starsIn(g: G, rng: Phaser.Math.RandomDataGenerator, n: number): void {
  for (let i = 0; i < n; i++) {
    g.fillStyle(0xffffff, rng.realInRange(0.3, 0.9));
    g.fillCircle(rng.between(0, W), rng.between(0, 360), rng.realInRange(1, 2.6));
  }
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
  forest: {
    skyTop: 0x1d3b3c,
    skyBottom: 0xb9e6c4,
    orb: { x: 980, y: 210, r: 70, color: 0xf6ffd9, glow: 0xdfffd0 },
    ground: { color: 0x40603a, line: 0x2c4628 },
    layers: [
      { speed: 4, draw: (g, rng) => ridge(g, 0x86bf9b, 470, 110, 90, rng) },
      {
        speed: 11,
        draw: (g, rng) => {
          ridge(g, 0x4f8f6d, 560, 50, 70, rng);
          wrap((dx) => {
            for (let x = 30; x < W; x += 150) bamboo(g, dx + x, 0x5f9a7a, 14, rng.between(80, 220), rng.between(-20, 20));
          });
          // Mist bands
          g.fillStyle(0xffffff, 0.16);
          g.fillRect(0, 430, W, 50);
          g.fillRect(0, 520, W, 30);
        },
      },
      {
        speed: 26,
        draw: (g) => {
          wrap((dx) => {
            for (let x = 60; x < W; x += 320) bamboo(g, dx + x, 0x2a5a42, 24, 40, 10);
          });
        },
      },
    ],
  },
  mountain: {
    skyTop: 0x1b2f5e,
    skyBottom: 0xa9d3ff,
    orb: { x: 300, y: 190, r: 64, color: 0xfffbe8, glow: 0xdff0ff },
    ground: { color: 0xe3edf8, line: 0xa9bfd9 },
    layers: [
      {
        speed: 8,
        draw: (g) => {
          wrap((dx) => {
            peak(g, dx + 200, 560, 520, 330, 0x5b7fb5, 0xf4f9ff);
            peak(g, dx + 640, 560, 640, 400, 0x4a6ea6, 0xffffff);
            peak(g, dx + 1060, 560, 520, 300, 0x5b7fb5, 0xf4f9ff);
          });
          g.fillStyle(0x3d5f93, 1);
          g.fillRect(0, 556, W, H - 556);
        },
      },
      {
        speed: 24,
        draw: (g, rng) => {
          wrap((dx) => {
            for (let x = 20; x < W; x += 70) pine(g, dx + x, 640 - rng.between(0, 20), rng.realInRange(0.9, 1.3), 0x23436e);
          });
          g.fillStyle(0xeef5ff, 1);
          wrap((dx) => {
            for (let x = 0; x < W; x += 160) g.fillEllipse(dx + x + 80, 664, 220, 60);
          });
        },
      },
    ],
  },
  temple: {
    skyTop: 0x150d2f,
    skyBottom: 0x5a2f73,
    orb: { x: 1000, y: 170, r: 66, color: 0xffd98a, glow: 0xffb96b },
    ground: { color: 0x3a2f4f, line: 0x261e36 },
    layers: [
      {
        speed: 3,
        draw: (g, rng) => {
          starsIn(g, rng, 70);
          ridge(g, 0x2b1a48, 540, 60, 120, rng);
          wrap((dx) => {
            pagoda(g, dx + 260, 560, 1.5, 0x2b1a48);
            pagoda(g, dx + 860, 560, 1.2, 0x2b1a48);
          });
        },
      },
      { speed: 10, draw: (g) => pillarRow(g, 0x8b2c3c, 0x4a1f35) },
      { speed: 22, draw: (g) => hangingLanterns(g, 150, 0xffc06b) },
    ],
  },
  shrine: {
    skyTop: 0x0c2433,
    skyBottom: 0x2f8088,
    orb: { x: 960, y: 200, r: 96, color: 0xeaf7ff, glow: 0xbfe9ff },
    ground: { color: 0x23414a, line: 0x152a31 },
    layers: [
      {
        speed: 3,
        draw: (g, rng) => {
          starsIn(g, rng, 90);
          ridge(g, 0x1b5560, 520, 120, 100, rng);
        },
      },
      {
        speed: 10,
        draw: (g) => {
          wrap((dx) => {
            for (let x = 180; x < W; x += 420) torii(g, dx + x, 640, 1.1, 0xe2563c, 0x3a1a1a);
          });
        },
      },
      {
        speed: 24,
        draw: (g) => {
          wrap((dx) => {
            for (let x = 100; x < W; x += 320) stoneLantern(g, dx + x, 676, 0x9fb3b8, 0xffe7a6);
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
