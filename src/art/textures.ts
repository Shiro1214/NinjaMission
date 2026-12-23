import Phaser from 'phaser';
import { ART } from './palette';

/** Gameplay sprites are drawn at boot and cached as textures. */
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
  check: 'mark-check',
  lock: 'lock',
  hand: 'hand',
  iconPause: 'icon-pause',
  iconSound: 'icon-sound',
  iconMute: 'icon-mute',
  iconGear: 'icon-gear',
  iconHome: 'icon-home',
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

function drawShuriken(g: G, fill: number = ART.steel, shade: number = ART.steelShade, points = 4, inner = 7): void {
  const c = 24;
  const pts = starPoints(c, c, 21, inner, points, 0);
  g.fillStyle(fill, 1);
  g.fillPoints(pts, true);
  // Facets: shade alternate halves of each blade
  g.fillStyle(shade, 0.8);
  for (let i = 0; i < points; i++) {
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

function drawLock(g: G): void {
  g.lineStyle(7, ART.ink, 1);
  g.beginPath();
  g.arc(24, 24, 12, Math.PI, 0, false);
  g.strokePath();
  g.lineStyle(4, 0xb9b3d1, 1);
  g.beginPath();
  g.arc(24, 24, 12, Math.PI, 0, false);
  g.strokePath();
  g.fillStyle(0xffc94a, 1);
  g.fillRoundedRect(8, 22, 32, 26, 6);
  g.lineStyle(4, ART.ink, 1);
  g.strokeRoundedRect(8, 22, 32, 26, 6);
  g.fillStyle(ART.ink, 1);
  g.fillCircle(24, 33, 4);
  g.fillRect(22, 33, 4, 8);
}

/** A friendly pointing glove for the tutorial (fingertip at top-left). */
function drawHand(g: G): void {
  const ink = ART.ink;
  g.fillStyle(ART.white, 1);
  g.lineStyle(5, ink, 1);
  // Index finger pointing up-left
  g.fillRoundedRect(14, 6, 22, 52, 11);
  g.strokeRoundedRect(14, 6, 22, 52, 11);
  // Palm
  g.fillRoundedRect(14, 40, 62, 50, 20);
  g.strokeRoundedRect(14, 40, 62, 50, 20);
  // Folded fingers
  for (let i = 0; i < 3; i++) {
    g.fillStyle(ART.white, 1);
    g.fillRoundedRect(36 + i * 14, 34, 16, 26, 8);
    g.strokeRoundedRect(36 + i * 14, 34, 16, 26, 8);
  }
  // Cuff
  g.fillStyle(ART.scarf, 1);
  g.fillRoundedRect(22, 84, 50, 16, 6);
  g.strokeRoundedRect(22, 84, 50, 16, 6);
}

function iconBase(g: G): void {
  g.fillStyle(ART.ink, 1);
  g.fillCircle(32, 32, 31);
  g.fillStyle(0xfff7e8, 1);
  g.fillCircle(32, 32, 26);
}

function drawPause(g: G): void {
  iconBase(g);
  g.fillStyle(ART.ink, 1);
  g.fillRoundedRect(20, 18, 9, 28, 3);
  g.fillRoundedRect(35, 18, 9, 28, 3);
}

function speaker(g: G): void {
  g.fillStyle(ART.ink, 1);
  g.fillRect(14, 25, 10, 14);
  g.fillTriangle(22, 25, 34, 14, 34, 50);
  g.fillTriangle(22, 39, 34, 50, 34, 14);
}

function drawSound(g: G): void {
  iconBase(g);
  speaker(g);
  g.lineStyle(4, ART.ink, 1);
  g.beginPath();
  g.arc(36, 32, 8, -0.9, 0.9, false);
  g.strokePath();
  g.beginPath();
  g.arc(36, 32, 15, -0.9, 0.9, false);
  g.strokePath();
}

function drawMute(g: G): void {
  iconBase(g);
  speaker(g);
  g.lineStyle(5, 0xff5d5d, 1);
  g.lineBetween(40, 24, 52, 40);
  g.lineBetween(52, 24, 40, 40);
}

function drawGear(g: G): void {
  iconBase(g);
  g.fillStyle(ART.ink, 1);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    g.fillCircle(32 + Math.cos(a) * 14, 32 + Math.sin(a) * 14, 6);
  }
  g.fillCircle(32, 32, 14);
  g.fillStyle(0xfff7e8, 1);
  g.fillCircle(32, 32, 6);
}

function drawHome(g: G): void {
  iconBase(g);
  g.fillStyle(ART.ink, 1);
  g.fillTriangle(14, 32, 32, 15, 50, 32);
  g.fillRect(19, 31, 26, 18);
  g.fillStyle(0xfff7e8, 1);
  g.fillRect(28, 38, 8, 11);
}

export function createTextures(scene: Phaser.Scene): void {
  make(scene, TEX.hand, 92, 104, drawHand);
  make(scene, TEX.iconPause, 64, 64, drawPause);
  make(scene, TEX.iconSound, 64, 64, drawSound);
  make(scene, TEX.iconMute, 64, 64, drawMute);
  make(scene, TEX.iconGear, 64, 64, drawGear);
  make(scene, TEX.iconHome, 64, 64, drawHome);
  make(scene, TEX.lock, 48, 52, drawLock);
  make(scene, TEX.ghost, GHOST_TEX_W, GHOST_TEX_H, drawGhost);
  make(scene, TEX.ghostGlow, 180, 180, drawGhostGlow);
  make(scene, TEX.shuriken, 48, 48, (g) => drawShuriken(g));
  make(scene, 'shuriken-gold', 48, 48, (g) => drawShuriken(g, 0xffd95a, 0xd99a1e));
  make(scene, 'shuriken-star', 48, 48, (g) => drawShuriken(g, 0xffe9f4, 0xff8fc8, 5, 9));
  make(scene, 'shuriken-crystal', 48, 48, (g) => drawShuriken(g, 0xc9f3ff, 0x5ac8ff, 6, 10));
  make(scene, TEX.heart, 52, 50, (g) => drawHeart(g, ART.heart, true));
  make(scene, TEX.heartEmpty, 52, 50, (g) => drawHeart(g, ART.heartEmpty, false));
  make(scene, TEX.star, 100, 100, (g) => drawStar(g, ART.star, true));
  make(scene, TEX.starEmpty, 100, 100, (g) => drawStar(g, ART.starEmpty, false));
  make(scene, TEX.spark, 16, 16, (g) => drawSoft(g, 8, ART.white));
  make(scene, TEX.puff, 64, 64, (g) => drawSoft(g, 32, ART.white));
  make(scene, TEX.check, 60, 60, drawCheck);
  make(scene, TEX.cross, 60, 60, drawCross);
}
