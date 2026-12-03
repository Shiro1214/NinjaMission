import Phaser from 'phaser';
import { audio } from '../audio/sfx';
import { button } from './button';
import { label } from './text';
import { COLORS, CSS, FONT_FAMILY, GAME_HEIGHT, GAME_WIDTH } from './theme';

/** A chunky horizontal slider (0..1). */
export function slider(scene: Phaser.Scene, x: number, y: number, width: number, value: number, onChange: (v: number) => void): Phaser.GameObjects.Container {
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  const knob = scene.add.circle(0, 0, 22, COLORS.gold).setStrokeStyle(5, COLORS.ink);
  let v = Phaser.Math.Clamp(value, 0, 1);
  const pct = scene.add.text(width / 2 + 24, 0, '', { fontFamily: FONT_FAMILY, fontSize: '28px', fontStyle: '700', color: CSS.ink }).setOrigin(0, 0.5);
  const draw = (): void => {
    g.clear();
    g.fillStyle(COLORS.ink, 1);
    g.fillRoundedRect(-width / 2 - 4, -12, width + 8, 24, 12);
    g.fillStyle(0xd8d2ec, 1);
    g.fillRoundedRect(-width / 2, -8, width, 16, 8);
    g.fillStyle(COLORS.green, 1);
    g.fillRoundedRect(-width / 2, -8, Math.max(16, width * v), 16, 8);
    knob.x = -width / 2 + width * v;
    pct.setText(`${Math.round(v * 100)}%`);
  };
  draw();
  c.add([g, knob, pct]);
  const hit = scene.add.rectangle(0, 0, width + 60, 64, 0xffffff, 0.001);
  c.addAt(hit, 0);
  hit.setInteractive({ useHandCursor: true });
  // The pointer that grabbed this slider; other fingers and releases elsewhere are ignored.
  let owner: number | null = null;
  const setFromPointer = (p: Phaser.Input.Pointer): void => {
    const local = p.x - (c.x + (c.parentContainer?.x ?? 0));
    v = Phaser.Math.Clamp((local + width / 2) / width, 0, 1);
    draw();
    onChange(v);
  };
  hit.on('pointerdown', (p: Phaser.Input.Pointer) => {
    audio.unlock();
    if (owner !== null) return;
    owner = p.id;
    setFromPointer(p);
  });
  scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
    if (p.id === owner && p.isDown) setFromPointer(p);
  });
  const end = (p: Phaser.Input.Pointer): void => {
    if (p.id !== owner) return;
    owner = null;
    if (!p.wasCanceled) audio.play('click');
  };
  scene.input.on('pointerup', end);
  scene.input.on('pointerupoutside', end);
  scene.input.on('gameobjectup', (p: Phaser.Input.Pointer) => end(p));
  return c;
}

/** An On/Off switch that shows its state with words and an icon, not colour alone. */
export function toggle(scene: Phaser.Scene, x: number, y: number, value: boolean, onChange: (v: boolean) => void): Phaser.GameObjects.Container {
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  const knob = scene.add.circle(0, 0, 22, COLORS.paper).setStrokeStyle(5, COLORS.ink);
  const text = scene.add.text(0, 0, '', { fontFamily: FONT_FAMILY, fontSize: '24px', fontStyle: '700', color: CSS.ink }).setOrigin(0.5);
  let v = value;
  const draw = (): void => {
    g.clear();
    g.fillStyle(COLORS.ink, 1);
    g.fillRoundedRect(-64, -30, 128, 60, 30);
    g.fillStyle(v ? COLORS.green : 0xb9b3d1, 1);
    g.fillRoundedRect(-60, -26, 120, 52, 26);
    knob.x = v ? 34 : -34;
    text.setText(v ? 'On ✓' : 'Off');
    text.x = v ? -18 : 18;
  };
  draw();
  c.add([g, text, knob]);
  c.setSize(140, 64).setInteractive({ useHandCursor: true });
  // Only a press that starts on the switch can flip it.
  let owner: number | null = null;
  c.on('pointerdown', (p: Phaser.Input.Pointer) => (owner = p.id));
  c.on('pointerout', (p: Phaser.Input.Pointer) => p.id === owner && (owner = null));
  c.on('pointerup', (p: Phaser.Input.Pointer) => {
    if (p.id !== owner) return;
    owner = null;
    if (p.wasCanceled) return;
    audio.unlock();
    v = !v;
    draw();
    audio.play('click');
    onChange(v);
  });
  return c;
}

/** A modal yes/no question that blocks input to everything behind it. */
export function confirmDialog(scene: Phaser.Scene, message: string, yes: string, no: string, onYes: () => void): void {
  const blocker = scene.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.nightDeep, 0.65).setOrigin(0).setDepth(1000).setInteractive();
  const box = scene.add.container(0, 0).setDepth(1001);
  const g = scene.add.graphics();
  g.fillStyle(COLORS.paper, 1);
  g.fillRoundedRect(GAME_WIDTH / 2 - 300, 220, 600, 280, 32);
  g.lineStyle(6, COLORS.ink, 1);
  g.strokeRoundedRect(GAME_WIDTH / 2 - 300, 220, 600, 280, 32);
  box.add(g);
  box.add(label(scene, GAME_WIDTH / 2, 320, message, { size: 34, color: CSS.ink, stroke: CSS.paper, strokeThickness: 0, wrapWidth: 520 }));
  const close = (): void => {
    blocker.destroy();
    box.destroy();
  };
  box.add(button(scene, GAME_WIDTH / 2 - 130, 430, no, close, { width: 220, height: 80, color: COLORS.paper }));
  box.add(
    button(scene, GAME_WIDTH / 2 + 130, 430, yes, () => {
      close();
      onYes();
    }, { width: 220, height: 80, color: COLORS.red }),
  );
}
