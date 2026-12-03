import Phaser from 'phaser';
import { ART } from './palette';

/**
 * All sprites are drawn in code at boot and cached as textures, so the game ships with no
 * bitmap art and every piece shares one style: rounded shapes, soft shading, thick ink outlines.
 * Any of these keys can later be replaced by a real image with the same name.
 */
export const TEX = {
  ghost: 'ghost',
  ghostGlow: 'ghost-glow',
  shuriken: 'shuriken',
  heart: 'heart',
  heartEmpty: 'heart-empty',
  star: 'star',
  starEmpty: 'star-empty',
  spark: 'spark',
  puff: 'puff',
  ninjaBody: 'ninja-body',
  ninjaArm: 'ninja-arm',
  check: 'mark-check',
  cross: 'mark-cross',
} as const;

export const GHOST_TEX_W = 124;
export const GHOST_TEX_H = 132;

type G = Phaser.GameObjects.Graphics;

function make(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: G) => void): void {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({}, false);
  draw(g);
  g.generateTexture(key, w, h);
  g.destroy();
}

function ghostPath(g: G, cx: number, top: number, r: number, bottom: number): void {
  const left = cx - r;
  const right = cx + r;
  const headY = top + r;
  g.beginPath();
  g.moveTo(left, headY);
  g.arc(cx, headY, r, Math.PI, 0, false);
  g.lineTo(right, bottom);
  // Three scalloped tail bumps, right to left.
  const bumps = 3;
  const bw = (right - left) / bumps;
  for (let i = 0; i < bumps; i++) {
    const bx = right - bw * i - bw / 2;
    g.arc(bx, bottom, bw / 2, 0, Math.PI, false);
  }
  g.lineTo(left, headY);
  g.closePath();
}

function drawGhost(g: G): void {
  const cx = GHOST_TEX_W / 2;
  // Body
  g.fillStyle(ART.ghost, 1);
  ghostPath(g, cx, 8, 52, 106);
  g.fillPath();
  // Soft shade on the lower right
  g.fillStyle(ART.ghostShade, 0.55);
  g.fillEllipse(cx + 26, 84, 34, 60);
  g.fillStyle(ART.ghost, 1);
  g.fillEllipse(cx + 12, 80, 44, 64);
  // Outline
  g.lineStyle(5, ART.ink, 1);
  ghostPath(g, cx, 8, 52, 106);
  g.strokePath();
  // Eyes
  g.fillStyle(ART.ink, 1);
  g.fillEllipse(cx - 18, 38, 12, 16);
  g.fillEllipse(cx + 18, 38, 12, 16);
  g.fillStyle(ART.white, 1);
  g.fillCircle(cx - 16, 34, 3);
  g.fillCircle(cx + 20, 34, 3);
  // Cheeks
  g.fillStyle(ART.cheek, 0.7);
  g.fillEllipse(cx - 34, 50, 14, 8);
  g.fillEllipse(cx + 34, 50, 14, 8);
}

function drawGhostGlow(g: G): void {
  const cx = 90;
  for (let i = 10; i >= 1; i--) {
    g.fillStyle(0xfff3a6, 0.05 + (10 - i) * 0.012);
    g.fillCircle(cx, cx, 40 + i * 5);
  }
}

function starPoints(cx: number, cy: number, outer: number, inner: number, points: number, rot = -Math.PI / 2): Phaser.Math.Vector2[] {
  const pts: Phaser.Math.Vector2[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = rot + (i * Math.PI) / points;
    pts.push(new Phaser.Math.Vector2(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
  }
  return pts;
}

function drawShuriken(g: G): void {
  const c = 24;
  const pts = starPoints(c, c, 21, 7, 4, 0);
  g.fillStyle(ART.steel, 1);
  g.fillPoints(pts, true);
  // Facets: shade alternate halves of each blade
  g.fillStyle(ART.steelShade, 0.8);
  for (let i = 0; i < 4; i++) {
    const tip = pts[i * 2] as Phaser.Math.Vector2;
    const side = pts[i * 2 + 1] as Phaser.Math.Vector2;
    g.fillTriangle(c, c, tip.x, tip.y, side.x, side.y);
  }
  g.lineStyle(3, ART.ink, 1);
  g.strokePoints(pts, true);
  g.fillStyle(ART.ink, 1);
  g.fillCircle(c, c, 4.5);
}

function heartPath(g: G, cx: number, cy: number, s: number): void {
  g.beginPath();
  g.moveTo(cx, cy + s * 0.95);
  g.lineTo(cx - s * 0.98, cy - s * 0.05);
  g.arc(cx - s * 0.5, cy - s * 0.35, s * 0.55, Math.PI * 0.82, Math.PI * 1.98, false);
  g.arc(cx + s * 0.5, cy - s * 0.35, s * 0.55, Math.PI * 1.02, Math.PI * 0.18 + Math.PI * 2, false);
  g.lineTo(cx, cy + s * 0.95);
  g.closePath();
}

function drawHeart(g: G, fill: number, shine: boolean): void {
  g.fillStyle(fill, 1);
  heartPath(g, 26, 25, 21);
  g.fillPath();
  if (shine) {
    g.fillStyle(ART.white, 0.6);
    g.fillEllipse(15, 15, 9, 6);
  }
  g.lineStyle(4, ART.ink, 1);
  heartPath(g, 26, 25, 21);
  g.strokePath();
}

function drawStar(g: G, fill: number, shine: boolean): void {
  const pts = starPoints(50, 52, 44, 20, 5);
  g.fillStyle(fill, 1);
  g.fillPoints(pts, true);
  if (shine) {
    g.fillStyle(ART.white, 0.45);
    g.fillEllipse(40, 36, 16, 10);
  }
  g.lineStyle(6, ART.ink, 1);
  g.strokePoints(pts, true);
}

function drawNinjaBody(g: G): void {
  // 160×190 canvas; feet at the bottom, head on top.
  const cx = 80;
  // Legs
  g.fillStyle(ART.ninjaShade, 1);
  g.fillRoundedRect(cx - 34, 150, 28, 34, 10);
  g.fillRoundedRect(cx + 6, 150, 28, 34, 10);
  // Body
  g.fillStyle(ART.ninja, 1);
  g.fillRoundedRect(cx - 42, 100, 84, 64, 22);
  // Belt
  g.fillStyle(ART.belt, 1);
  g.fillRect(cx - 42, 136, 84, 10);
  // Head
  g.fillStyle(ART.ninja, 1);
  g.fillCircle(cx, 66, 46);
  // Face opening
  g.fillStyle(ART.skin, 1);
  g.fillRoundedRect(cx - 36, 52, 72, 28, 14);
  // Eyes (determined)
  g.fillStyle(ART.ink, 1);
  g.fillEllipse(cx - 14 + 6, 66, 11, 14);
  g.fillEllipse(cx + 14 + 6, 66, 11, 14);
  g.fillStyle(ART.white, 1);
  g.fillCircle(cx - 6, 62, 2.5);
  g.fillCircle(cx + 22, 62, 2.5);
  // Brows
  g.lineStyle(4, ART.ink, 1);
  g.lineBetween(cx - 18, 54, cx - 2, 58);
  g.lineBetween(cx + 30, 54, cx + 14, 58);
  // Headband
  g.fillStyle(ART.scarf, 1);
  g.fillRect(cx - 45, 36, 90, 10);
  // Outlines
  g.lineStyle(5, ART.ink, 1);
  g.strokeCircle(cx, 66, 46);
  g.strokeRoundedRect(cx - 42, 100, 84, 64, 22);
  g.strokeRoundedRect(cx - 34, 150, 28, 34, 10);
  g.strokeRoundedRect(cx + 6, 150, 28, 34, 10);
  g.lineStyle(3, ART.ink, 1);
  g.strokeRoundedRect(cx - 36, 52, 72, 28, 14);
}

function drawNinjaArm(g: G): void {
  // Pivot at (14,14); arm points right.
  g.fillStyle(ART.ninja, 1);
  g.fillRoundedRect(4, 4, 56, 22, 11);
  g.fillStyle(ART.skin, 1);
  g.fillCircle(62, 15, 11);
  g.lineStyle(4, ART.ink, 1);
  g.strokeRoundedRect(4, 4, 56, 22, 11);
  g.strokeCircle(62, 15, 11);
}

function drawSoft(g: G, r: number, color: number): void {
  for (let i = r; i > 0; i -= 2) {
    g.fillStyle(color, 0.08 + (1 - i / r) * 0.25);
    g.fillCircle(r, r, i);
  }
}

function drawCheck(g: G): void {
  g.fillStyle(0x2fbf71, 1);
  g.fillCircle(30, 30, 27);
  g.lineStyle(4, ART.ink, 1);
  g.strokeCircle(30, 30, 27);
  g.lineStyle(8, ART.white, 1);
  g.beginPath();
  g.moveTo(17, 31);
  g.lineTo(27, 41);
  g.lineTo(44, 21);
  g.strokePath();
}

function drawCross(g: G): void {
  g.fillStyle(0xff5d5d, 1);
  g.fillCircle(30, 30, 27);
  g.lineStyle(4, ART.ink, 1);
  g.strokeCircle(30, 30, 27);
  g.lineStyle(8, ART.white, 1);
  g.lineBetween(20, 20, 40, 40);
  g.lineBetween(40, 20, 20, 40);
}

export function createTextures(scene: Phaser.Scene): void {
  make(scene, TEX.ghost, GHOST_TEX_W, GHOST_TEX_H, drawGhost);
  make(scene, TEX.ghostGlow, 180, 180, drawGhostGlow);
  make(scene, TEX.shuriken, 48, 48, drawShuriken);
  make(scene, TEX.heart, 52, 50, (g) => drawHeart(g, ART.heart, true));
  make(scene, TEX.heartEmpty, 52, 50, (g) => drawHeart(g, ART.heartEmpty, false));
  make(scene, TEX.star, 100, 100, (g) => drawStar(g, ART.star, true));
  make(scene, TEX.starEmpty, 100, 100, (g) => drawStar(g, ART.starEmpty, false));
  make(scene, TEX.spark, 16, 16, (g) => drawSoft(g, 8, ART.white));
  make(scene, TEX.puff, 64, 64, (g) => drawSoft(g, 32, ART.white));
  make(scene, TEX.ninjaBody, 160, 190, drawNinjaBody);
  make(scene, TEX.ninjaArm, 76, 30, drawNinjaArm);
  make(scene, TEX.check, 60, 60, drawCheck);
  make(scene, TEX.cross, 60, 60, drawCross);
}
