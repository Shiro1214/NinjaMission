import Phaser from 'phaser';
import { createBackdrop, type Backdrop } from '../art/backgrounds';
import { audio } from '../audio/sfx';
import { Effects } from '../art/effects';
import { GhostSprite } from '../art/ghostSprite';
import { Ninja } from '../art/ninja';
import { TEX } from '../art/textures';
import { BOSS_HEALTH, findStage, levelFor, WORLDS, type StageDef } from '../core/catalogue';
import { progress, type RecordOutcome } from '../core/progress';
import { problemText, workedAnswerText } from '../core/math';
import { StageRun, type RunEvent, type RunResult } from '../core/stageRun';
import { Hud } from '../ui/hud';
import { BossView } from '../art/boss';

export interface GameSceneData {
  stageId: string;
}

export interface ResultsData {
  stageId: string;
  result: RunResult;
  outcome?: RecordOutcome;
}

export class GameScene extends Phaser.Scene {
  private run!: StageRun;
  private stage!: StageDef;
  private hud!: Hud;
  private ninja!: Ninja;
  private backdrop!: Backdrop;
  private fx!: Effects;
  private ghostSprites = new Map<number, GhostSprite>();
  private shurikenSprites = new Map<number, Phaser.GameObjects.Image>();
  private ended = false;
  private boss: BossView | null = null;

  constructor() {
    super('Game');
  }

  init(data: GameSceneData): void {
    const stage = findStage(data.stageId) ?? WORLDS[0]?.stages[0];
    if (!stage) throw new Error('No stages defined');
    this.stage = stage;
    this.ended = false;
    this.boss = null;
    this.ghostSprites = new Map();
    this.shurikenSprites = new Map();
  }

  create(): void {
    const stage = this.stage;
    const world = WORLDS[stage.world];
    this.backdrop = createBackdrop(this, world?.theme ?? 'dojo');
    this.ninja = new Ninja(this);
    this.fx = new Effects(this);
    const settings = progress().data.settings;
    this.run = new StageRun({
      problems: stage.boss ? null : stage.problems,
      goalCorrect: stage.boss ? BOSS_HEALTH : null,
      hearts: 3,
      targetMs: stage.targetMs,
      relaxed: settings.relaxed,
      level: () => levelFor(stage),
    });
    this.hud = new Hud(this, { hearts: this.run.hearts, problems: stage.boss ? null : stage.problems, ammo: this.run.ammoCapacity });
    if (stage.boss) this.boss = new BossView(this, BOSS_HEALTH);

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      audio.unlock();
      if (this.ended) return;
      if (this.run.throwAt(p.x, p.y)) {
        this.ninja.throwToward(p.x, p.y);
        audio.play('throw');
      }
    });
  }

  override update(_time: number, delta: number): void {
    // The simulation sub-steps internally; only clamp huge gaps (e.g. after a tab switch).
    const dt = Math.min(delta, 250);
    this.backdrop.update(dt);
    this.ninja.update(dt);
    this.boss?.update(dt);
    this.run.update(dt);
    for (const e of this.run.drainEvents()) this.handle(e);
    this.syncSprites(dt);
    this.hud.setAmmo(this.run.ammo, this.run.refillProgress);
    this.hud.update(dt);
  }

  private handle(e: RunEvent): void {
    switch (e.type) {
      case 'problem-start':
        this.hud.setProblem(problemText(e.problem));
        this.hud.setOutcomes(this.run.outcomes, e.index);
        break;
      case 'throw-blocked':
        this.hud.flashAmmo();
        break;
      case 'hit-correct':
        this.onCorrect(e.ghostId, e.x, e.y, e.points, e.streak, e.multiplier);
        break;
      case 'hit-wrong':
        this.ghostSprites.get(e.ghostId)?.hit(false);
        this.ghostSprites.get(e.correctGhostId)?.highlight();
        this.fx.poof(e.x, e.y);
        this.fx.shake('medium');
        audio.play('wrong');
        this.onMistake(e.hearts);
        break;
      case 'escaped':
        this.ghostSprites.get(e.ghostId)?.highlight();
        audio.play('heart');
        this.onMistake(e.hearts);
        break;
      case 'stage-complete':
        audio.play('clear');
        this.endStage(e.result);
        break;
      case 'stage-failed':
        audio.play('fail');
        this.endStage(e.result);
        break;
      default:
        break;
    }
  }

  private onCorrect(ghostId: number, x: number, y: number, points: number, streak: number, multiplier: number): void {
    this.ghostSprites.get(ghostId)?.hit(true);
    this.ninja.cheer();
    this.fx.burst(x, y, multiplier > 1);
    this.fx.shake('light');
    this.fx.floatText(x, y - 40, `+${points}`);
    audio.play('correct', { streak });
    if (streak === 3 || streak === 6 || (streak > 6 && streak % 5 === 0)) {
      this.time.delayedCall(180, () => {
        this.fx.floatText(this.ninja.container.x + 120, this.ninja.container.y - 250, streak >= 6 ? `${streak} in a row! ×3` : `${streak} in a row! ×2`, { size: 40, color: '#ffffff', rise: 60, duration: 900 });
        audio.play('streak');
      });
    }
    if (this.run.problem) this.hud.showAnswer(workedAnswerText(this.run.problem), 'good');
    this.hud.setScore(this.run.score);
    this.hud.setStreak(streak, multiplier);
    if (this.boss) this.boss.damage(this.run.bossHealth ?? 0, x, y);
    this.hud.setOutcomes(this.run.outcomes, -1);
  }

  private onMistake(hearts: number | null): void {
    this.hud.setStreak(0, 1);
    this.ninja.flinch();
    this.hud.setHearts(hearts);
    if (this.run.problem) this.hud.showAnswer(workedAnswerText(this.run.problem), 'review');
    this.hud.setOutcomes(this.run.outcomes, -1);
  }

  private syncSprites(dt: number): void {
    const liveGhosts = new Set<number>();
    for (const g of this.run.ghosts) {
      liveGhosts.add(g.id);
      let s = this.ghostSprites.get(g.id);
      if (!s) {
        s = new GhostSprite(this, g);
        this.ghostSprites.set(g.id, s);
      }
      s.sync(g, dt);
    }
    for (const [id, s] of this.ghostSprites) {
      if (!liveGhosts.has(id)) {
        s.destroy();
        this.ghostSprites.delete(id);
      }
    }

    const liveShurikens = new Set<number>();
    for (const sh of this.run.shurikens) {
      liveShurikens.add(sh.id);
      let img = this.shurikenSprites.get(sh.id);
      if (!img) {
        img = this.add.image(sh.x, sh.y, TEX.shuriken).setDepth(30);
        this.shurikenSprites.set(sh.id, img);
      }
      img.setPosition(sh.x, sh.y);
      img.rotation += dt / 40;
    }
    for (const [id, img] of this.shurikenSprites) {
      if (!liveShurikens.has(id)) {
        img.destroy();
        this.shurikenSprites.delete(id);
      }
    }
  }

  private endStage(result: RunResult): void {
    if (this.ended) return;
    this.ended = true;
    const outcome = progress().recordResult(this.stage.id, result);
    if (this.boss && result.completed) this.boss.defeat(this.fx);
    this.time.delayedCall(this.boss && result.completed ? 1500 : 700, () => {
      const data: ResultsData = { stageId: this.stage.id, result, outcome };
      this.scene.launch('Results', data);
      this.scene.pause();
    });
  }
}
