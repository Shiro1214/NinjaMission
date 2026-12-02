import Phaser from 'phaser';
import { createBackdrop, type Backdrop } from '../art/backgrounds';
import { DEFAULT_PRACTICE, type PracticeChoice, type PracticeOp } from '../core/modes';
import { STRINGS } from '../strings';
import { button, panel, type Button } from '../ui/button';
import { label } from '../ui/text';
import { COLORS, CSS, GAME_HEIGHT, GAME_WIDTH } from '../ui/theme';

const OPS: Array<[PracticeOp, string]> = [
  ['+', '+'],
  ['-', '−'],
  ['×', '×'],
  ['÷', '÷'],
  ['mix', STRINGS.mix],
];
const RANGES: Array<PracticeChoice['max']> = [10, 20, 100];
const TABLES = [2, 3, 4, 5, 6, 7, 8, 9, 10];

/** Pick what to drill: an operation and a number range or set of times tables. */
export class PracticeSetupScene extends Phaser.Scene {
  private choice: PracticeChoice = { ...DEFAULT_PRACTICE, tables: [...DEFAULT_PRACTICE.tables] };
  private backdrop!: Backdrop;
  private dynamic: Phaser.GameObjects.GameObject[] = [];

  constructor() {
    super('PracticeSetup');
  }

  init(data: { choice?: PracticeChoice }): void {
    if (data.choice) this.choice = { ...data.choice, tables: [...data.choice.tables] };
  }

  create(): void {
    this.backdrop = createBackdrop(this, 'dojo');
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.nightDeep, 0.4).setOrigin(0);
    panel(this, GAME_WIDTH / 2, 380, 1000, 600, { radius: 36 });
    label(this, GAME_WIDTH / 2, 60, STRINGS.practice, { size: 64, weight: '700', color: CSS.gold, strokeThickness: 12 });
    button(this, 100, 60, STRINGS.back, () => this.scene.start('Title'), { width: 150, height: 70, color: COLORS.paper, fontSize: 30 });
    this.render();
  }

  override update(_t: number, dt: number): void {
    this.backdrop.update(dt);
  }

  private render(): void {
    this.dynamic.forEach((o) => o.destroy());
    this.dynamic = [];
    const keep = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.dynamic.push(o);
      return o;
    };
    const cx = GAME_WIDTH / 2;
    keep(label(this, cx, 130, STRINGS.pickOperation, { size: 32, color: CSS.ink, stroke: CSS.paper, strokeThickness: 0 }));
    OPS.forEach(([op, text], i) => {
      const selected = this.choice.op === op;
      keep(this.chip(cx + (i - 2) * 150, 200, text, selected, () => {
        this.choice.op = op;
        this.render();
      }, 130, op === 'mix' ? 30 : 48));
    });

    const usesRange = this.choice.op === '+' || this.choice.op === '-' || this.choice.op === 'mix';
    const usesTables = this.choice.op === '×' || this.choice.op === '÷' || this.choice.op === 'mix';
    let y = 290;
    if (usesRange) {
      keep(label(this, cx, y, STRINGS.pickRange, { size: 30, color: CSS.ink, stroke: CSS.paper, strokeThickness: 0 }));
      RANGES.forEach((r, i) => {
        keep(this.chip(cx + (i - 1) * 160, y + 62, String(r), this.choice.max === r, () => {
          this.choice.max = r;
          this.render();
        }, 140));
      });
      y += 140;
    }
    if (usesTables) {
      keep(label(this, cx, y, STRINGS.pickTables, { size: 30, color: CSS.ink, stroke: CSS.paper, strokeThickness: 0 }));
      TABLES.forEach((t, i) => {
        const on = this.choice.tables.includes(t);
        keep(this.chip(cx + (i - 4) * 100, y + 62, `×${t}`, on, () => {
          const set = new Set(this.choice.tables);
          if (set.has(t) && set.size > 1) set.delete(t);
          else set.add(t);
          this.choice.tables = [...set].sort((a, b) => a - b);
          this.render();
        }, 88));
      });
    }
    keep(button(this, cx, 610, STRINGS.start, () => this.scene.start('Game', { mode: 'practice', practice: this.choice }), { width: 320, height: 90 }));
  }

  private chip(x: number, y: number, text: string, selected: boolean, onClick: () => void, width: number, fontSize = 30): Button {
    // Selected chips are gold with a ✓ so the choice isn't shown by colour alone.
    return button(this, x, y, selected ? `✓ ${text}` : text, onClick, { width, height: 70, fontSize, color: selected ? COLORS.gold : COLORS.paper });
  }
}
