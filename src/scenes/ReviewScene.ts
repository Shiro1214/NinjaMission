import Phaser from 'phaser';
import { TEX } from '../art/textures';
import { audio } from '../audio/sfx';
import { generateDistractors, problemText, workedAnswerText, type Problem } from '../core/math';
import { createRng } from '../core/rng';
import { speakProblem, stopSpeaking } from '../settings';
import { STRINGS } from '../strings';
import { button, panel } from '../ui/button';
import { label } from '../ui/text';
import { COLORS, CSS } from '../ui/theme';

/** Untimed practice with the actual questions missed. No access to scoring or saves. */
export class ReviewScene extends Phaser.Scene {
  private card!: Phaser.GameObjects.Container;
  private readonly rng = createRng();

  constructor() {
    super('Review');
  }

  create({ problems }: { problems: Problem[] }): void {
    this.add.rectangle(640, 360, 1280, 720, COLORS.nightDeep, 0.94).setInteractive();
    panel(this, 640, 360, 850, 648, { radius: 38 });
    button(this, 106, 80, STRINGS.back, () => this.close(false), { width: 154, height: 76, color: COLORS.paper });
    this.input.keyboard?.once('keydown-ESC', () => this.close(false));
    this.card = this.add.container();
    this.question(problems, 0);
  }

  private close(solved: boolean): void {
    stopSpeaking();
    this.scene.resume('Results', { solved });
    this.scene.stop();
  }

  private question(problems: Problem[], index: number): void {
    const p = problems[index];
    if (!p) return;
    this.card.removeAll(true);
    speakProblem(p);
    const ink = { color: CSS.ink, strokeThickness: 0 };
    const equation = label(this, 640, 168, problemText(p) + ' = ?', { ...ink, size: 66, weight: '700' });
    this.card.add([label(this, 640, 88, STRINGS.reviewCount(index + 1, problems.length), { size: 34, color: CSS.gold }), equation]);
    this.drawHint(p);
    const options = this.rng.shuffle([p.answer, ...generateDistractors(p, 2, this.rng)]);
    const answers = this.add.container();
    this.card.add(answers);
    options.forEach((value, i) => {
      const choice = button(this, 420 + i * 220, 580, String(value), () => {
        if (value !== p.answer) {
          choice.setDisabled(true);
          choice.setLabel('×');
          audio.play('wrong');
          return;
        }
        stopSpeaking();
        audio.play('correct');
        equation.setText(workedAnswerText(p));
        answers.removeAll(true);
        const last = index + 1 === problems.length;
        this.card.add(this.add.image(640 + equation.width / 2 + 44, 168, TEX.check));
        this.card.add(button(this, 640, 594, last ? STRINGS.done : STRINGS.next, () => {
          if (last) this.close(true);
          else this.question(problems, index + 1);
        }, { color: COLORS.green }));
      }, { width: 184, height: 100, fontSize: 54 });
      answers.add(choice);
    });
  }

  private drawHint({ a, b, op, answer }: Problem): void {
    const groups = op === '×' || op === '÷';
    const count = op === '+' || op === '×' ? answer : a;
    if (!count) {
      this.card.add(label(this, 640, 328, '0', { size: 96, color: CSS.ink, strokeThickness: 0 }));
      return;
    }
    const columns = groups ? b : Math.min(count, 10);
    const rows = Math.ceil(count / columns);
    const pitch = Math.min(52, 212 / rows, 620 / columns);
    const radius = pitch * 0.37;
    const g = this.add.graphics();
    this.card.add(g);
    for (let i = 0; i < count; i++) {
      const x = 640 + ((i % columns) - (columns - 1) / 2) * pitch;
      const row = Math.floor(i / columns);
      const y = 328 + (row - (rows - 1) / 2) * pitch;
      const crossed = op === '-' && i >= answer;
      const second = groups ? row % 2 === 1 : i >= a;
      g.fillStyle(crossed ? 0xddd7cf : second ? 0xf39b32 : 0x3969bf);
      g.fillCircle(x, y, radius);
      if (crossed) {
        g.lineStyle(3, COLORS.ink);
        g.lineBetween(x - radius, y + radius, x + radius, y - radius);
      }
    }
    const hint = { '+': STRINGS.hintAdd, '-': STRINGS.hintSubtract, '×': STRINGS.hintTimes(a, b), '÷': STRINGS.hintDivide(b) };
    this.card.add(label(this, 640, 465, hint[op], { size: 30, color: CSS.ink, strokeThickness: 0 }));
  }
}
