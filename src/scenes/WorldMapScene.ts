import { assignments } from '../core/studio';
import Phaser from 'phaser';
import { createBackdrop, type Backdrop } from '../art/backgrounds';
import { TEX } from '../art/textures';
import { music } from '../audio/music';
import { WORLDS, type StageDef } from '../core/catalogue';
import { progress } from '../core/progress';
import { STRINGS } from '../strings';
import { button } from '../ui/button';
import { label } from '../ui/text';
import { COLORS, CSS, GAME_HEIGHT, GAME_WIDTH } from '../ui/theme';

export interface WorldMapData {
  world?: number;
}

/** One page per world, eight stage nodes along a winding path. Swipe or use the arrows to switch worlds. */
export class WorldMapScene extends Phaser.Scene {
  private world = 0;
  /** Set once a navigation starts, so a second tap in the same frame is ignored. */
  private leaving = false;
  private backdrop!: Backdrop;
  private page!: Phaser.GameObjects.Container;

  constructor() {
    super('WorldMap');
  }

  init(data: WorldMapData): void {
    this.world = Phaser.Math.Clamp(data.world ?? progress().furthestWorld(), 0, WORLDS.length - 1);
    this.leaving = false;
  }

  create(): void {
    this.buildPage();

    // Swipe left/right to change world.
    // Phaser's pointer remembers where it went down, so a swipe can be judged on release
    // even when the release lands on a button.
    const onRelease = (p: Phaser.Input.Pointer): void => {
      if (p.wasCanceled) return;
      const dx = p.upX - p.downX;
      if (Math.abs(dx) > 140 && Math.abs(dx) > Math.abs(p.upY - p.downY)) this.go(dx < 0 ? 1 : -1);
    };
    this.input.on('pointerup', onRelease);
    this.input.on('gameobjectup', (p: Phaser.Input.Pointer) => onRelease(p));
    this.input.keyboard?.on('keydown-LEFT', () => this.go(-1));
    this.input.keyboard?.on('keydown-RIGHT', () => this.go(1));
  }

  override update(_t: number, delta: number): void {
    this.backdrop?.update(delta);
  }

  private go(dir: number): void {
    const next = this.world + dir;
    if (next < 0 || next >= WORLDS.length || this.leaving) return;
    this.leaving = true;
    // A clean restart tears down every object, tween and listener of the old page.
    this.scene.restart({ world: next });
  }

  private buildPage(): void {
    const world = WORLDS[this.world];
    if (!world) return;
    const p = progress();
    this.backdrop = createBackdrop(this, world.theme);
    music.setWorld(this.world);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.nightDeep, 0.25).setOrigin(0).setDepth(-1);
    this.page = this.add.container(0, 0);

    // Header
    button(this, 90, 58, STRINGS.back, () => this.leave(() => this.scene.start('Title')), { width: 140, height: 70, color: COLORS.paper, fontSize: 30 });
    label(this, GAME_WIDTH / 2, 52, `${world.name}  ${world.symbol}`, { size: 52, weight: '700', color: CSS.gold, strokeThickness: 10 });
    for (let i = 0; i < WORLDS.length; i++) {
      const dot = this.add.circle(GAME_WIDTH / 2 + (i - 2) * 30, 104, i === this.world ? 9 : 7, i === this.world ? COLORS.gold : COLORS.paper, i === this.world ? 1 : 0.6);
      dot.setStrokeStyle(3, COLORS.ink);
    }
    this.add.image(GAME_WIDTH - 150, 58, TEX.star).setScale(0.45);
    label(this, GAME_WIDTH - 120, 58, `${p.totalStars()}`, { size: 40, weight: '700' }).setOrigin(0, 0.5);

    const unlocked = p.isWorldUnlocked(this.world);
    const nodes = world.stages.map((s, i) => ({ s, x: 170 + i * 134, y: i % 2 === 0 ? 300 : 470 }));
    nodes[7] = { ...(nodes[7] as (typeof nodes)[number]), x: 1110, y: 380 };

    // Path between nodes
    const path = this.add.graphics();
    for (let i = 0; i < nodes.length - 1; i++) {
      const a = nodes[i];
      const b = nodes[i + 1];
      if (!a || !b) continue;
      const done = p.starsFor(a.s.id) > 0;
      const steps = 9;
      for (let k = 1; k < steps; k++) {
        const t = k / steps;
        path.fillStyle(done ? COLORS.gold : COLORS.paper, done ? 1 : 0.55);
        path.fillCircle(Phaser.Math.Linear(a.x, b.x, t), Phaser.Math.Linear(a.y, b.y, t), 6);
      }
    }
    this.page.add(path);

    const suggested = p.suggestedStage();
    for (const { s, x, y } of nodes) this.page.add(this.stageNode(s, x, y, p.isUnlocked(s.id), p.starsFor(s.id), s.id === suggested));

    if (!unlocked) {
      const prev = WORLDS[this.world - 1];
      const bg = this.add.graphics();
      bg.fillStyle(COLORS.ink, 0.75);
      bg.fillRoundedRect(GAME_WIDTH / 2 - 380, 600, 760, 80, 24);
      this.add.image(GAME_WIDTH / 2 - 340, 640, TEX.lock).setScale(0.8);
      label(this, GAME_WIDTH / 2 + 20, 640, STRINGS.worldLocked(prev?.name ?? ''), { size: 28, wrapWidth: 640 });
    }

    const custom = assignments().length > 0;
    if (unlocked) button(this, custom ? 465 : 640, 640, 'Spirit Grove', () => this.leave(() => this.scene.start('Grove', { world: this.world })), { width: 300, height: 76 });
    if (unlocked && custom) {
      button(this, 815, 640, 'My missions', () => this.leave(() => this.scene.start('Studio', { kids: true })), { width: 300, height: 76 });
    }
    // World arrows
    if (this.world > 0) button(this, 80, 640, '◀', () => this.go(-1), { width: 100, height: 80, color: COLORS.paper, fontSize: 40 });
    if (this.world < WORLDS.length - 1) button(this, GAME_WIDTH - 80, 640, '▶', () => this.go(1), { width: 100, height: 80, color: COLORS.paper, fontSize: 40 });
  }

  private leave(go: () => void): void {
    if (this.leaving) return;
    this.leaving = true;
    go();
  }

  private stageNode(s: StageDef, x: number, y: number, unlocked: boolean, stars: number, suggested: boolean): Phaser.GameObjects.Container {
    const c = this.add.container(x, y);
    const r = s.boss ? 64 : 48;
    if (suggested && unlocked) {
      const ring = this.add.circle(0, 0, r + 14, COLORS.gold, 0.5);
      c.add(ring);
      this.tweens.add({ targets: ring, scale: 1.2, alpha: 0, duration: 1100, repeat: -1 });
    }
    const g = this.add.graphics();
    g.fillStyle(COLORS.ink, 0.35);
    g.fillCircle(3, 7, r);
    g.fillStyle(!unlocked ? 0x8f88ad : s.boss ? 0xc9b8ff : stars > 0 ? COLORS.gold : COLORS.paper, 1);
    g.fillCircle(0, 0, r);
    g.lineStyle(6, COLORS.ink, 1);
    g.strokeCircle(0, 0, r);
    c.add(g);

    if (!unlocked) {
      c.add(this.add.image(0, -2, TEX.lock));
    } else if (s.boss) {
      c.add(this.add.image(0, 0, 'spirit' + s.world).setDisplaySize(106, 106));
    } else {
      c.add(label(this, 0, -2, String(s.index + 1), { size: 48, weight: '700', color: CSS.ink, stroke: CSS.paper, strokeThickness: 0 }));
    }
    // Stars earned
    for (let i = 0; i < (unlocked ? 3 : 0); i++) {
      c.add(this.add.image((i - 1) * 32, r + 22, i < stars ? TEX.star : TEX.starEmpty).setScale(0.32));
    }

    c.setSize(r * 2 + 20, r * 2 + 20);
    if (unlocked) {
      c.setInteractive({ useHandCursor: true });
      c.on('pointerdown', () => this.tweens.add({ targets: c, scale: 0.92, duration: 80, yoyo: true }));
      c.on('pointerup', (p: Phaser.Input.Pointer) => {
        if (p.wasCanceled || p.getDistance() > 30) return; // cancelled, or a swipe rather than a tap
        this.leave(() => this.scene.start('StageIntro', { stageId: s.id }));
      });
    }
    return c;
  }
}
