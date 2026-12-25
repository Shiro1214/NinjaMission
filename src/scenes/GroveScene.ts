import Phaser from 'phaser';
import { createBackdrop, type Backdrop } from '../art/backgrounds';
import { SPIRITS } from '../core/spirits';
import { WORLDS } from '../core/catalogue';
import { progress } from '../core/progress';
import { button, panel } from '../ui/button';
import { label } from '../ui/text';
import { COLORS, CSS } from '../ui/theme';
import { TEX } from '../art/textures';
import { audio } from '../audio/sfx';
import { music } from '../audio/music';

/** Each lit lantern is a completed stage. Old saves unlock their companions immediately. */
export class GroveScene extends Phaser.Scene {
  private backdrop!: Backdrop;

  constructor() { super('Grove'); }

  create({ world, dojo }: { world: number; dojo?: boolean }): void {
    const p = progress();
    const back = () => this.scene.start(dojo ? 'Dojo' : 'WorldMap', { world });
    this.backdrop = createBackdrop(this, 'shrine');
    music.setWorld(4);
    button(this, 100, 62, 'Back', back, { width: 150, height: 70, color: COLORS.paper });
    this.input.keyboard?.once('keydown-ESC', back);
    label(this, 640, 65, 'Spirit Grove', { size: 70, color: CSS.gold, weight: '700' });
    label(this, 640, 143, 'Choose a friend. Get 3 right, then tap your friend to freeze time!', { size: 31 });
    SPIRITS.forEach((spirit, i) => {
      const x = 166 + 237 * i;
      const free = p.rescued(i);
      const active = free && p.data.companion === i;
      const stages = WORLDS[i]!.stages;
      panel(this, x, 385, 213, 360, { color: active ? COLORS.gold : COLORS.paper });
      label(this, x, 247, spirit.name, { size: 37, strokeThickness: 0, color: CSS.ink, weight: '700' });
      const pet = this.add.image(x, 351, 'spirit' + i).setDisplaySize(147, 147);
      if (!free) {
        pet.setTintFill(0x493d61);
        this.add.image(x, 355, TEX.lock);
      }
      label(this, x, 449, spirit.home, { size: 23, color: CSS.ink, strokeThickness: 0 });
      stages.forEach((stage, j) => {
        const lit = p.starsFor(stage.id) > 0;
        this.add.ellipse(x + (j - 3.5) * 22, 485, 16, 21, lit ? 0xff6244 : 0xcac2d2).setStrokeStyle(2, COLORS.ink);
      });
      label(this, x, 529, free ? (p.isWorldCleared(i) ? 'Trial won!' : 'Friend') : 'Clear ' + (i + 1) + '–1', { size: 24, color: CSS.ink, strokeThickness: 0 });
      button(this, x, 620, active ? 'With Rin' : free ? 'Choose' : 'Locked', () => {
        p.chooseCompanion(i);
        audio.play('star');
        this.scene.restart({ world, dojo });
      }, { width: 190, height: 70, color: active ? COLORS.green : COLORS.gold, disabled: !free });
    });
  }

  override update(_time: number, delta: number): void { this.backdrop.update(delta); }
}
