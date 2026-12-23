import Phaser from 'phaser';
import { createBackdrop, type Backdrop } from '../art/backgrounds';
import { Ninja } from '../art/ninja';
import { TEX } from '../art/textures';
import { isCosmeticUnlocked, resolveScarf, resolveShuriken, SCARVES, SHURIKENS, type CosmeticItem } from '../core/cosmetics';
import { progress } from '../core/progress';
import { STRINGS } from '../strings';
import { button, panel } from '../ui/button';
import { label } from '../ui/text';
import { COLORS, CSS, GAME_WIDTH } from '../ui/theme';

/** Pick a scarf colour and shuriken style. Items unlock with total stars. */
export class DojoScene extends Phaser.Scene {
  private backdrop!: Backdrop;
  private ninja!: Ninja;
  private spinner!: Phaser.GameObjects.Image;
  private dynamic: Phaser.GameObjects.GameObject[] = [];

  constructor() {
    super('Dojo');
  }

  create(): void {
    this.backdrop = createBackdrop(this, 'dojo');
    this.dynamic = [];
    panel(this, 790, 390, 860, 600, { radius: 36 });
    label(this, GAME_WIDTH / 2, 56, STRINGS.dojo, { size: 64, weight: '700', color: CSS.gold, strokeThickness: 12 });
    button(this, 100, 56, STRINGS.back, () => this.scene.start('Title'), { width: 150, height: 70, color: COLORS.paper, fontSize: 30 });
    this.add.image(GAME_WIDTH - 150, 56, TEX.star).setScale(0.42);
    label(this, GAME_WIDTH - 118, 56, String(progress().totalStars()), { size: 38, weight: '700' }).setOrigin(0, 0.5);

    this.ninja = new Ninja(this);
    this.ninja.container.setPosition(190, 560).setScale(1.5);
    button(this, 185, 633, 'Spirit Grove', () => this.scene.start('Grove', { world: 0, dojo: true }), { width: 265, height: 74 });
    this.spinner = this.add.image(190, 185, TEX.shuriken).setScale(2.2);
    this.render();
  }

  override update(_t: number, dt: number): void {
    this.backdrop.update(dt);
    this.ninja.update(dt);
    this.spinner.rotation += dt / 300;
  }

  private render(): void {
    this.dynamic.forEach((o) => o.destroy());
    this.dynamic = [];
    const keep = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.dynamic.push(o);
      return o;
    };
    const p = progress();
    const stars = p.totalStars();
    const scarf = resolveScarf(p.data.cosmetics.scarf, stars);
    const shuriken = resolveShuriken(p.data.cosmetics.shuriken, stars);
    this.ninja.setScarfColor(scarf.color);
    this.spinner.setTexture(shuriken.texture);

    keep(label(this, 790, 140, STRINGS.scarves, { size: 34, color: CSS.ink, stroke: CSS.paper, strokeThickness: 0 }));
    SCARVES.forEach((item, i) => {
      keep(this.tile(470 + i * 128, 240, item, item.id === scarf.id, isCosmeticUnlocked(item, stars), (x, y) => {
        const g = this.add.graphics();
        g.fillStyle(item.color, 1);
        g.fillRoundedRect(x - 34, y - 22, 68, 44, 14);
        g.lineStyle(4, COLORS.ink, 1);
        g.strokeRoundedRect(x - 34, y - 22, 68, 44, 14);
        return g;
      }, () => p.selectCosmetic('scarf', item.id)));
    });

    keep(label(this, 790, 380, STRINGS.shurikens, { size: 34, color: CSS.ink, stroke: CSS.paper, strokeThickness: 0 }));
    SHURIKENS.forEach((item, i) => {
      keep(this.tile(560 + i * 152, 480, item, item.id === shuriken.id, isCosmeticUnlocked(item, stars), (x, y) => this.add.image(x, y, item.texture).setScale(1.4), () => p.selectCosmetic('shuriken', item.id)));
    });
    keep(label(this, 790, 630, STRINGS.dojoHint, { size: 26, color: '#5b5575', stroke: CSS.paper, strokeThickness: 0 }));
  }

  /** One collectable: preview, name or star cost, ✓ when selected, lock when not yet earned. */
  private tile(
    x: number,
    y: number,
    item: CosmeticItem,
    selected: boolean,
    unlocked: boolean,
    preview: (x: number, y: number) => Phaser.GameObjects.GameObject,
    select: () => boolean,
  ): Phaser.GameObjects.Container {
    const c = this.add.container(0, 0);
    const g = this.add.graphics();
    g.fillStyle(selected ? COLORS.gold : unlocked ? 0xffffff : 0xd8d2ec, 1);
    g.fillRoundedRect(x - 56, y - 56, 112, 112, 22);
    g.lineStyle(selected ? 7 : 4, COLORS.ink, 1);
    g.strokeRoundedRect(x - 56, y - 56, 112, 112, 22);
    c.add(g);
    const prev = preview(x, y - 6) as Phaser.GameObjects.Components.Alpha & Phaser.GameObjects.GameObject;
    if (!unlocked) prev.setAlpha(0.35);
    c.add(prev);
    if (unlocked) {
      c.add(label(this, x, y + 74, item.name, { size: 22, color: CSS.ink, stroke: CSS.paper, strokeThickness: 0 }));
    } else {
      c.add(this.add.image(x, y - 6, TEX.lock).setScale(0.8));
      c.add(this.add.image(x - 20, y + 74, TEX.star).setScale(0.26));
      c.add(label(this, x + 10, y + 74, String(item.stars), { size: 24, color: CSS.ink, stroke: CSS.paper, strokeThickness: 0 }));
    }
    if (selected) c.add(this.add.image(x + 46, y - 46, TEX.check).setScale(0.55));
    const hit = this.add.rectangle(x, y, 112, 112, 0xffffff, 0.001).setInteractive({ useHandCursor: unlocked });
    hit.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (p.wasCanceled || !unlocked || selected) return;
      if (select()) this.render();
    });
    c.add(hit);
    return c;
  }
}
