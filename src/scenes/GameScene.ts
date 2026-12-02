import Phaser from 'phaser';
import { createBackdrop, type Backdrop } from '../art/backgrounds';
import { BossView } from '../art/boss';
import { Effects, fxPrefs } from '../art/effects';
import { GhostSprite } from '../art/ghostSprite';
import { Ninja } from '../art/ninja';
import { GHOST_TINT } from '../art/palette';
import { TEX } from '../art/textures';
import { music } from '../audio/music';
import { audio } from '../audio/sfx';
import { BOSS_HEALTH, findStage, levelFor, WORLDS, type StageDef } from '../core/catalogue';
import { problemText, workedAnswerText } from '../core/math';
import { newlyUnlocked, resolveScarf, resolveShuriken } from '../core/cosmetics';
import { endlessLevel, endlessParams, practiceParams, type PracticeChoice } from '../core/modes';
import { progress, type RecordOutcome } from '../core/progress';
import { StageRun, type RunEvent, type RunResult } from '../core/stageRun';
import { speakProblem, stopSpeaking, updateSettings } from '../settings';
import { STRINGS } from '../strings';
import { button, iconButton } from '../ui/button';
import { Hud } from '../ui/hud';
import { label } from '../ui/text';
import { COLORS, GAME_WIDTH } from '../ui/theme';

export type GameMode = 'stage' | 'endless' | 'practice';

export interface GameSceneData {
  mode?: GameMode;
  stageId?: string;
  practice?: PracticeChoice;
}

export interface ResultsData {
  mode: GameMode;
  stageId?: string;
  practice?: PracticeChoice;
  result: RunResult;
  outcome?: RecordOutcome;
  newBest?: boolean;
  level?: number;
  /** Names of cosmetics unlocked by this result. */
  newLooks?: string[];
}

/** Tutorial ghosts move this much slower than the stage's normal speed. */
const TUTORIAL_SPEED = 0.7;

export class GameScene extends Phaser.Scene {
  private mode: GameMode = 'stage';
  private stage: StageDef | null = null;
  private practice: PracticeChoice | undefined;
  private run!: StageRun;
  private hud!: Hud;
  private ninja!: Ninja;
  private backdrop!: Backdrop;
  private fx!: Effects;
  private boss: BossView | null = null;
  private ghostSprites = new Map<number, GhostSprite>();
  private shurikenSprites = new Map<number, Phaser.GameObjects.Image>();
  private ended = false;
  /** A Pause overlay has been requested and not yet closed. */
  private pausing = false;
  private muteIcon!: Phaser.GameObjects.Image;
  private level = 0;
  /** Save generation when this run started (see Progress.reset). */
  private generation = 0;
  private ghostTint = 0xffffff;
  private shurikenTexture: string = TEX.shuriken;
  // Tutorial
  private hand: Phaser.GameObjects.Image | null = null;
  private caption: Phaser.GameObjects.Text | null = null;

  constructor() {
    super('Game');
  }

  init(data: GameSceneData): void {
    this.mode = data.mode ?? 'stage';
    this.practice = data.practice;
    this.stage = this.mode === 'stage' ? (findStage(data.stageId ?? '') ?? WORLDS[0]?.stages[0] ?? null) : null;
    this.ended = false;
    this.pausing = false;
    this.boss = null;
    this.hand = null;
    this.caption = null;
    this.level = 0;
    this.ghostSprites = new Map();
    this.shurikenSprites = new Map();
  }

  /** Data that restarts this exact game. */
  get restartData(): GameSceneData {
    return { mode: this.mode, stageId: this.stage?.id, practice: this.practice };
  }

  create(): void {
    const settings = progress().data.settings;
    this.generation = progress().data.generation;
    const stage = this.stage;
    const theme = stage ? (WORLDS[stage.world]?.theme ?? 'dojo') : (WORLDS[progress().furthestWorld()]?.theme ?? 'dojo');
    this.backdrop = createBackdrop(this, theme);
    this.ghostTint = GHOST_TINT[theme] ?? 0xffffff;
    music.setWorld(stage ? stage.world : progress().furthestWorld());
    this.backdrop.speedScale = fxPrefs.reduceMotion ? 0.2 : 1;
    const looks = progress();
    this.ninja = new Ninja(this);
    this.ninja.setScarfColor(resolveScarf(looks.data.cosmetics.scarf, looks.totalStars()).color);
    this.shurikenTexture = resolveShuriken(looks.data.cosmetics.shuriken, looks.totalStars()).texture;
    this.fx = new Effects(this);

    const tutorial = !!stage?.tutorial;
    if (this.mode === 'stage' && stage) {
      this.run = new StageRun({
        problems: stage.boss ? null : stage.problems,
        goalCorrect: stage.boss ? BOSS_HEALTH : null,
        hearts: tutorial ? null : 3,
        targetMs: stage.targetMs,
        relaxed: settings.relaxed,
        level: () => {
          const p = levelFor(stage);
          return tutorial ? { ...p, speed: p.speed * TUTORIAL_SPEED } : p;
        },
      });
    } else if (this.mode === 'endless') {
      const furthest = progress().furthestWorld();
      this.run = new StageRun({
        problems: null,
        hearts: 3,
        targetMs: 6000,
        relaxed: settings.relaxed,
        level: ({ correct }) => endlessParams(correct, furthest),
      });
    } else {
      const choice = this.practice ?? { op: '+', max: 10, tables: [2, 5, 10] };
      this.run = new StageRun({ problems: null, hearts: null, targetMs: 6000, relaxed: settings.relaxed, level: () => practiceParams(choice) });
    }

    this.hud = new Hud(this, {
      hearts: this.run.hearts,
      problems: this.mode === 'stage' && stage && !stage.boss ? stage.problems : null,
      ammo: this.run.ammoCapacity,
      shurikenTexture: this.shurikenTexture,
    });
    if (stage?.boss) this.boss = new BossView(this, BOSS_HEALTH);
    if (this.mode === 'endless') this.hud.setLevel(0);
    if (this.mode === 'practice') {
      button(this, 100, 52, STRINGS.done, () => this.run.finish(), { width: 160, height: 70, fontSize: 30, color: COLORS.paper }).setDepth(60);
    }
    if (tutorial) this.setupTutorial();

    // Top-right controls
    iconButton(this, GAME_WIDTH - 52, 52, TEX.iconPause, () => this.openPause(), 1.05).setDepth(60);
    this.muteIcon = iconButton(this, GAME_WIDTH - 130, 52, settings.muted ? TEX.iconMute : TEX.iconSound, () => this.toggleMute(), 1.05).setDepth(60);

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      audio.unlock();
      if (this.ended) return;
      if (this.run.throwAt(p.x, p.y)) {
        this.ninja.throwToward(p.x, p.y);
        audio.play('throw');
      }
    });
    this.input.keyboard?.on('keydown-ESC', () => this.openPause());
    this.input.keyboard?.on('keydown-P', () => this.openPause());
    // Pause when the tab is hidden so kids don't come back to lost hearts.
    const onHidden = (): void => this.openPause();
    this.game.events.on(Phaser.Core.Events.HIDDEN, onHidden);
    // Settings may have changed while paused: apply them as play resumes.
    const onResume = (): void => {
      this.pausing = false;
      const s = progress().data.settings;
      this.backdrop.speedScale = fxPrefs.reduceMotion ? 0.2 : 1;
      this.run.setRelaxed(s.relaxed);
      this.muteIcon.setTexture(s.muted ? TEX.iconMute : TEX.iconSound);
    };
    this.events.on(Phaser.Scenes.Events.RESUME, onResume);
    // Scene event emitters outlive restarts, so remove what we added.
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.HIDDEN, onHidden);
      this.events.off(Phaser.Scenes.Events.RESUME, onResume);
      stopSpeaking();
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
    this.updateTutorial();
    this.hud.setAmmo(this.run.ammo, this.run.refillProgress);
    this.hud.update(dt);
  }

  private openPause(): void {
    if (this.ended || this.pausing || this.run.phase === 'done' || !this.scene.isActive()) return;
    this.pausing = true;
    stopSpeaking();
    this.scene.launch('Pause', this.restartData);
    this.scene.pause();
  }

  private toggleMute(): void {
    const muted = !progress().data.settings.muted;
    updateSettings({ muted });
    this.muteIcon.setTexture(muted ? TEX.iconMute : TEX.iconSound);
  }

  private handle(e: RunEvent): void {
    switch (e.type) {
      case 'problem-start':
        this.hud.setProblem(problemText(e.problem));
        this.hud.setOutcomes(this.run.outcomes, e.index);
        speakProblem(e.problem);
        if (this.mode === 'endless') this.checkLevelUp();
        this.tutorialCaption(e.index === 0 ? STRINGS.tutorialTap : e.index === 1 ? STRINGS.tutorialSolve : null);
        break;
      case 'throw-blocked':
        this.hud.flashAmmo();
        break;
      case 'hit-correct':
        this.onCorrect(e.ghostId, e.x, e.y, e.points, e.streak, e.multiplier);
        this.tutorialCaption(STRINGS.tutorialGreat);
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
        this.endRun(e.result);
        break;
      case 'stage-failed':
        audio.play(this.mode === 'endless' ? 'clear' : 'fail');
        this.endRun(e.result);
        break;
      default:
        break;
    }
  }

  private checkLevelUp(): void {
    const level = endlessLevel(this.run.correct);
    if (level === this.level) return;
    this.level = level;
    this.hud.setLevel(level);
    this.fx.floatText(GAME_WIDTH / 2, 330, STRINGS.levelUp(level + 1), { size: 64, rise: 40, duration: 900 });
    audio.play('streak');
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
    this.hud.setOutcomes(this.run.outcomes, -1);
    if (this.boss) this.boss.damage(this.run.bossHealth ?? 0);
  }

  private onMistake(hearts: number | null): void {
    this.hud.setStreak(0, 1);
    this.ninja.flinch();
    this.hud.setHearts(hearts);
    if (this.run.problem) this.hud.showAnswer(workedAnswerText(this.run.problem), 'review');
    this.hud.setOutcomes(this.run.outcomes, -1);
    this.tutorialCaption(STRINGS.tutorialOops);
  }

  // ---- Tutorial -------------------------------------------------------------

  private setupTutorial(): void {
    this.hand = this.add.image(0, 0, TEX.hand).setOrigin(0.2, 0.05).setDepth(70).setVisible(false);
    this.caption = label(this, GAME_WIDTH / 2, 616, '', { size: 36, weight: '700', wrapWidth: 900 }).setDepth(70);
  }

  /** Show a caption; null clears it. */
  private tutorialCaption(text: string | null): void {
    if (!this.caption) return;
    this.caption.setText(text ?? '');
    if (text === null) return;
    this.tweens.add({ targets: this.caption, scale: { from: 1.15, to: 1 }, duration: 260, ease: 'Back.Out' });
  }

  /** Point the hand at the correct ghost for the first two problems. */
  private updateTutorial(): void {
    if (!this.hand) return;
    const c = this.run.correctGhost;
    const show = this.run.problemIndex < 2 && this.run.phase === 'active' && !!c && c.x < GAME_WIDTH - 60;
    this.hand.setVisible(show);
    if (show && c) {
      const bob = Math.sin(this.time.now / 180) * 10;
      this.hand.setPosition(c.x + 10 + bob, c.y + 20 + bob);
    }
  }

  // ---- Rendering --------------------------------------------------------------

  private syncSprites(dt: number): void {
    const liveGhosts = new Set<number>();
    for (const g of this.run.ghosts) {
      liveGhosts.add(g.id);
      let s = this.ghostSprites.get(g.id);
      if (!s) {
        s = new GhostSprite(this, g, this.ghostTint);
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
        img = this.add.image(sh.x, sh.y, this.shurikenTexture).setDepth(30);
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

  private endRun(result: RunResult): void {
    if (this.ended) return;
    this.ended = true;
    stopSpeaking();
    this.hand?.setVisible(false);
    const data: ResultsData = { mode: this.mode, stageId: this.stage?.id, practice: this.practice, result };
    if (this.mode === 'stage' && this.stage) {
      const before = progress().totalStars();
      data.outcome = progress().recordResult(this.stage.id, result, this.generation);
      data.newLooks = newlyUnlocked(before, progress().totalStars()).map((i) => i.name);
    }
    if (this.mode === 'endless') {
      data.newBest = progress().recordEndless(result.score, this.generation);
      data.level = endlessLevel(result.correct) + 1;
    }
    const bossDown = !!this.boss && result.completed;
    if (this.boss && bossDown) this.boss.defeat(this.fx);
    this.time.delayedCall(bossDown ? 1500 : 700, () => {
      this.scene.launch('Results', data);
      this.scene.pause();
    });
  }
}
