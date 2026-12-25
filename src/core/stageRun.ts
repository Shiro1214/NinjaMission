import { FIELD, GHOST_RADIUS, SHURIKEN_RADIUS } from './layout';
import { generateDistractors, generateRound, type Problem, type ProblemSpec } from './math';
import { createRng, type Rng } from './rng';
import { multiplierFor, pointsForHit, starsFor } from './scoring';

/** How a group of ghosts moves across the field. */
export type Movement = 'drifter' | 'zigzag' | 'dasher' | 'spark' | 'pulse' | 'glide' | 'swoop';

/** Difficulty for one problem. Stages return the same params every time; Endless ramps them up. */
export interface LevelParams {
  spec: ProblemSpec;
  /** Ghosts per problem (answer + distractors). */
  options: number;
  /** Base ghost speed in px/s. */
  speed: number;
  movements: readonly Movement[];
}

export interface RunConfig {
  companion?: boolean;
  questions?: readonly Problem[];
  /** Problems in the stage; null = keep going until the player stops (Practice) or runs out of hearts (Endless). */
  problems: number | null;
  /** Boss stages end when this many correct answers have been reached. */
  goalCorrect?: number | null;
  /** Starting hearts; null = hearts are never lost (tutorial, Practice). */
  hearts: number | null;
  /** Average answer time needed for the third star. */
  targetMs: number;
  /** Relaxed mode: slower ghosts, looser star time. */
  relaxed: boolean;
  level: (progress: { problemIndex: number; correct: number }) => LevelParams;
  seed?: number;
  ammoCapacity?: number;
  ammoRefillMs?: number;
}

export type Phase = 'waiting' | 'active' | 'resolved' | 'review' | 'done';
export type Outcome = 'correct' | 'wrong' | 'escaped';

export interface GhostState {
  id: number;
  value: number;
  correct: boolean;
  x: number;
  y: number;
  laneY: number;
  movement: Movement;
  /** Visual and hit-box scale (dashers are smaller). */
  scale: number;
  state: 'active' | 'hit' | 'leaving';
  /** ms since this ghost started leaving or was hit. */
  exitMs: number;
}

export interface ShurikenState {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Ghost this shuriken was aimed at (aim assist); it only hits that ghost. */
  targetId: number | null;
}

export interface RunResult {
  completed: boolean;
  correct: number;
  mistakes: number;
  problemsPlayed: number;
  accuracy: number;
  avgAnswerMs: number;
  score: number;
  bestStreak: number;
  elapsedMs: number;
  stars: 0 | 1 | 2 | 3;
}

export type RunEvent =
  | { type: 'problem-start'; problem: Problem; index: number }
  | { type: 'throw'; shurikenId: number; x: number; y: number }
  | { type: 'throw-blocked' }
  | { type: 'hit-correct'; ghostId: number; x: number; y: number; points: number; streak: number; multiplier: number }
  | { type: 'hit-wrong'; ghostId: number; correctGhostId: number; x: number; y: number; hearts: number | null }
  | { type: 'escaped'; ghostId: number; hearts: number | null }
  | { type: 'review-end' }
  | { type: 'stage-complete'; result: RunResult }
  | { type: 'stage-failed'; result: RunResult };

export const TIMING = {
  /** Pause before the next group of ghosts appears. */
  waitMs: 450,
  /** After a correct hit, the other ghosts float away. */
  resolveMs: 700,
  /** After a mistake: slow motion + worked answer. */
  reviewMs: 1600,
  /** Ghost speed multiplier during review. */
  reviewTimeScale: 0.12,
  leaveMs: 600,
} as const;

export const SHURIKEN_SPEED = 1500;
const ASSIST_RADIUS = 130;
const HOMING_TURN_RATE = 4.5; // rad/s
const MAX_STEP_MS = 5;
export const RELAXED_SPEED = 0.6;

export class StageRun {
  config: RunConfig;
  private readonly rng: Rng;

  charge = 0;
  freezeMs = 0;

  freeze(): boolean {
    if (this.phase !== 'active' || this.charge < 3) return false;
    this.charge = 0;
    this.freezeMs = 5000;
    return true;
  }

  phase: Phase = 'waiting';
  hearts: number | null;
  score = 0;
  streak = 0;
  bestStreak = 0;
  correct = 0;
  mistakes = 0;
  ammo: number;
  readonly ammoCapacity: number;
  /** Index of the current (or most recent) problem; −1 before the first. */
  problemIndex = -1;
  problem: Problem | null = null;
  outcomes: Outcome[] = [];
  ghosts: GhostState[] = [];
  shurikens: ShurikenState[] = [];
  elapsedMs = 0;
  /** 0..1 progress through the current timed phase (resolve/review). */
  phaseProgress = 0;

  private events: RunEvent[] = [];
  private phaseMs = 0;
  private nextId = 1;
  private refillMs = 0;
  private problemStartMs = 0;
  private answerMsTotal = 0;
  private groupAgeMs = 0;
  private groupSpeed = 0;
  private finished = false;
  private lastCompleted = false;

  constructor(config: RunConfig) {
    this.config = config;
    this.rng = createRng(config.seed ?? Date.now());
    this.hearts = config.hearts;
    this.ammoCapacity = config.ammoCapacity ?? 3;
    this.ammo = this.ammoCapacity;
  }

  /** Events produced since the last call. */
  drainEvents(): RunEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  /**
   * A ghost can be hit (or aimed at) once its number is on screen, and the correct ghost
   * stops being hittable the moment it crosses the escape line.
   */
  private targetable(g: GhostState): boolean {
    if (g.state !== 'active') return false;
    if (g.x > FIELD.width - GHOST_RADIUS * 0.5) return false;
    return !(g.correct && g.x <= FIELD.escapeX);
  }

  /** Turn Relaxed mode on or off mid-run: speed changes from the next problem, star time at the end. */
  setRelaxed(relaxed: boolean): void {
    this.config.relaxed = relaxed;
  }

  /** Remaining boss health for goal-based runs (null for normal stages). */
  get bossHealth(): number | null {
    const goal = this.config.goalCorrect;
    return goal == null ? null : Math.max(0, goal - this.correct);
  }

  get correctGhost(): GhostState | undefined {
    return this.ghosts.find((g) => g.correct);
  }

  /** Advance the simulation. Large frames are split into small steps so fast shurikens never tunnel. */
  update(dtMs: number): void {
    let remaining = Math.min(Math.max(dtMs, 0), 250);
    while (remaining > 0 && this.phase !== 'done') {
      const step = Math.min(remaining, MAX_STEP_MS);
      this.step(step);
      remaining -= step;
    }
  }

  /** Throw a shuriken from the ninja toward a point (in field coordinates). */
  throwAt(x: number, y: number): boolean {
    if (this.phase !== 'active') return false;
    if (this.ammo < 1) {
      this.events.push({ type: 'throw-blocked' });
      return false;
    }
    const o = FIELD.throwOrigin;
    let dx = x - o.x;
    let dy = y - o.y;
    const len = Math.hypot(dx, dy);
    if (len < 1) {
      dx = 1;
      dy = 0;
    } else {
      dx /= len;
      dy /= len;
    }
    // Aim assist: home toward the ghost closest to where the child tapped.
    let targetId: number | null = null;
    let best = ASSIST_RADIUS;
    for (const g of this.ghosts) {
      if (!this.targetable(g)) continue;
      const d = Math.hypot(g.x - x, g.y - y);
      if (d < best) {
        best = d;
        targetId = g.id;
      }
    }
    const s: ShurikenState = { id: this.nextId++, x: o.x, y: o.y, vx: dx * SHURIKEN_SPEED, vy: dy * SHURIKEN_SPEED, targetId };
    this.shurikens.push(s);
    this.ammo -= 1;
    this.events.push({ type: 'throw', shurikenId: s.id, x, y });
    return true;
  }

  /** End an open-ended run (Practice) as a success. */
  finish(): void {
    if (this.phase === 'done') return;
    this.end(true);
  }

  result(completed = this.phase === 'done' ? this.lastCompleted : false): RunResult {
    const played = this.outcomes.length;
    const avgAnswerMs = this.correct > 0 ? this.answerMsTotal / this.correct : 0;
    return {
      completed,
      correct: this.correct,
      mistakes: this.mistakes,
      problemsPlayed: played,
      accuracy: played > 0 ? this.correct / played : 0,
      avgAnswerMs,
      score: this.score,
      bestStreak: this.bestStreak,
      elapsedMs: this.elapsedMs,
      stars: starsFor({ completed, mistakes: this.mistakes, avgAnswerMs, targetMs: this.config.targetMs, relaxed: this.config.relaxed }),
    };
  }

  private step(dt: number): void {
    this.elapsedMs += dt;
    this.phaseMs += dt;
    this.refillAmmo(dt);

    switch (this.phase) {
      case 'waiting':
        if (this.phaseMs >= TIMING.waitMs) this.spawnProblem();
        break;
      case 'active':
        if (this.freezeMs > 0) this.freezeMs = Math.max(0, this.freezeMs - dt);
        else this.moveGhosts(dt, 1);
        this.moveShurikens(dt);
        this.checkHits();
        if (this.phase === 'active') this.checkEscape();
        break;
      case 'resolved':
        this.phaseProgress = Math.min(1, this.phaseMs / TIMING.resolveMs);
        this.moveGhosts(dt, 1);
        this.moveShurikens(dt);
        if (this.phaseMs >= TIMING.resolveMs) this.afterProblem();
        break;
      case 'review':
        this.phaseProgress = Math.min(1, this.phaseMs / TIMING.reviewMs);
        this.moveGhosts(dt, TIMING.reviewTimeScale);
        this.moveShurikens(dt);
        if (this.phaseMs >= TIMING.reviewMs) {
          this.events.push({ type: 'review-end' });
          this.afterProblem();
        }
        break;
      case 'done':
        break;
    }
    this.cleanup(dt);
  }

  private setPhase(p: Phase): void {
    this.freezeMs = 0;
    this.phase = p;
    this.phaseMs = 0;
    this.phaseProgress = 0;
  }

  private refillAmmo(dt: number): void {
    if (this.ammo >= this.ammoCapacity) {
      this.refillMs = 0;
      return;
    }
    this.refillMs += dt;
    const every = this.config.ammoRefillMs ?? 650;
    if (this.refillMs >= every) {
      this.ammo += 1;
      this.refillMs -= every;
    }
  }

  /** 0..1 progress of the next shuriken refill (for the HUD). */
  get refillProgress(): number {
    if (this.ammo >= this.ammoCapacity) return 1;
    return Math.min(1, this.refillMs / (this.config.ammoRefillMs ?? 650));
  }

  private spawnProblem(): void {
    this.problemIndex += 1;
    const params = this.config.level({ problemIndex: this.problemIndex, correct: this.correct });
    const question = this.config.questions?.[this.problemIndex];
    const round = question ? {
      problem: question,
      options: this.rng.shuffle([question.answer, ...generateDistractors(question, params.options - 1, this.rng)]),
    } : generateRound(params.spec, params.options, this.rng, this.problem ?? undefined);
    this.problem = round.problem;
    this.groupAgeMs = 0;
    this.groupSpeed = params.speed * (this.config.relaxed ? RELAXED_SPEED : 1);
    const movement = this.rng.pick(params.movements.length > 0 ? params.movements : (['drifter'] as const));

    const n = round.options.length;
    const span = FIELD.laneBottom - FIELD.laneTop;
    const gap = n > 1 ? Math.min(span / (n - 1), 170) : 0;
    const first = FIELD.laneTop + (span - gap * (n - 1)) / 2;
    const scale = movement === 'dasher' ? 0.88 : 1;

    this.ghosts = round.options.map((value, i) => {
      const laneY = first + gap * i + this.rng.range(-4, 4);
      return {
        id: this.nextId++,
        value,
        correct: value === round.problem.answer,
        // Stagger crowded formations so adjacent silhouettes stay distinct mid-zigzag.
        x: FIELD.spawnX - (n >= 5 ? (i % 2) * 84 + this.rng.range(0, 10) : this.rng.range(0, 94)),
        y: laneY,
        laneY,
        movement,
        scale,
        state: 'active' as const,
        exitMs: 0,
      };
    });
    this.problemStartMs = this.elapsedMs;
    this.setPhase('active');
    this.events.push({ type: 'problem-start', problem: round.problem, index: this.problemIndex });
  }

  private moveGhosts(dt: number, timeScale: number): void {
    const sdt = (dt / 1000) * timeScale;
    this.groupAgeMs += dt * timeScale;
    const t = this.groupAgeMs / 1000;
    for (const g of this.ghosts) {
      if (g.state === 'leaving') {
        g.y -= 260 * (dt / 1000);
        g.x += 60 * (dt / 1000);
        continue;
      }
      if (g.state === 'hit') continue;
      let speedFactor = 1;
      let offset = 0;
      switch (g.movement) {
        case 'spark':
          speedFactor = Math.min(1.85, 0.45 + t * 0.18);
          break;
        case 'pulse':
          speedFactor = t % 1.8 < 0.9 ? 1.9 : 0;
          break;
        case 'glide':
          speedFactor = 1 + 1.65 * Math.cos(t * 3);
          break;
        case 'swoop':
          speedFactor = 0.95 + 0.65 * Math.sin(t * 4);
          offset = 55 * Math.sin(t * 4);
          break;
        case 'drifter':
          offset = Math.sin(t * 2.2 + g.id) * 10;
          break;
        case 'zigzag': {
          // Triangle wave shared by the whole group so neighbours never collide.
          const p = (t * 0.55) % 1;
          offset = (p < 0.5 ? p * 4 - 1 : 3 - p * 4) * 40;
          break;
        }
        case 'dasher': {
          // Burst, then hover. Averages ~1.1× the base speed.
          const p = (t % 1.2) / 1.2;
          speedFactor = p < 0.375 ? 2.7 : 0.15;
          offset = Math.sin(t * 3 + g.id) * 6;
          break;
        }
      }
      g.x -= this.groupSpeed * speedFactor * sdt;
      // Bend the formation around its centre instead of stacking neighbours at the edges.
      const edge = Math.min(g.laneY - FIELD.laneTop, FIELD.laneBottom - g.laneY);
      g.y = g.laneY + offset * Math.min(1, Math.max(0, edge / 230));
    }
  }

  private moveShurikens(dt: number): void {
    const s = dt / 1000;
    for (const sh of this.shurikens) {
      if (sh.targetId !== null) {
        // If the target escaped, stop steering but keep the id: the shuriken still can't hit other ghosts.
        const target = this.ghosts.find((g) => g.id === sh.targetId && this.targetable(g));
        if (target) {
          const want = Math.atan2(target.y - sh.y, target.x - sh.x);
          const cur = Math.atan2(sh.vy, sh.vx);
          let diff = want - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const turn = Math.max(-HOMING_TURN_RATE * s, Math.min(HOMING_TURN_RATE * s, diff));
          const a = cur + turn;
          sh.vx = Math.cos(a) * SHURIKEN_SPEED;
          sh.vy = Math.sin(a) * SHURIKEN_SPEED;
        }
      }
      sh.x += sh.vx * s;
      sh.y += sh.vy * s;
    }
  }

  private checkHits(): void {
    for (const sh of this.shurikens) {
      for (const g of this.ghosts) {
        if (!this.targetable(g)) continue;
        // A throw aimed at a ghost flies past the others: children pick an answer, not a path.
        if (sh.targetId !== null && sh.targetId !== g.id) continue;
        if (Math.hypot(g.x - sh.x, g.y - sh.y) > GHOST_RADIUS * g.scale + SHURIKEN_RADIUS) continue;
        sh.x = Number.POSITIVE_INFINITY; // consumed
        if (g.correct) this.onCorrect(g);
        else this.onWrong(g);
        return;
      }
    }
  }

  private onCorrect(g: GhostState): void {
    g.state = 'hit';
    this.correct += 1;
    if (this.config.companion) this.charge = Math.min(3, this.charge + 1);
    this.streak += 1;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    this.answerMsTotal += this.elapsedMs - this.problemStartMs;
    const remaining = (g.x - FIELD.escapeX) / (FIELD.width - FIELD.escapeX);
    const points = pointsForHit(remaining, this.streak);
    this.score += points;
    this.outcomes.push('correct');
    for (const other of this.ghosts) if (other !== g) other.state = 'leaving';
    this.shurikens = [];
    this.setPhase('resolved');
    this.events.push({ type: 'hit-correct', ghostId: g.id, x: g.x, y: g.y, points, streak: this.streak, multiplier: multiplierFor(this.streak) });
  }

  private onWrong(g: GhostState): void {
    g.state = 'hit';
    this.registerMistake('wrong');
    const correct = this.correctGhost;
    this.events.push({ type: 'hit-wrong', ghostId: g.id, correctGhostId: correct?.id ?? -1, x: g.x, y: g.y, hearts: this.hearts });
  }

  private checkEscape(): void {
    const c = this.correctGhost;
    if (!c || c.state !== 'active' || c.x > FIELD.escapeX) return;
    this.registerMistake('escaped');
    this.events.push({ type: 'escaped', ghostId: c.id, hearts: this.hearts });
  }

  private registerMistake(kind: Outcome): void {
    this.mistakes += 1;
    this.streak = 0;
    if (this.hearts !== null) this.hearts = Math.max(0, this.hearts - 1);
    this.outcomes.push(kind);
    this.shurikens = [];
    this.setPhase('review');
  }

  private afterProblem(): void {
    for (const g of this.ghosts) if (g.state === 'active') g.state = 'leaving';
    const { problems, goalCorrect } = this.config;
    if (this.hearts !== null && this.hearts <= 0) return this.end(false);
    if (goalCorrect != null) {
      if (this.correct >= goalCorrect) return this.end(true);
    } else if (problems !== null && this.outcomes.length >= problems) {
      return this.end(true);
    }
    this.setPhase('waiting');
  }

  private end(completed: boolean): void {
    if (this.finished) return;
    this.finished = true;
    this.lastCompleted = completed;
    this.setPhase('done');
    const result = this.result(completed);
    this.events.push(completed ? { type: 'stage-complete', result } : { type: 'stage-failed', result });
  }

  private cleanup(dt: number): void {
    this.shurikens = this.shurikens.filter((s) => s.x > -60 && s.x < FIELD.width + 200 && s.y > -60 && s.y < FIELD.height + 60);
    for (const g of this.ghosts) if (g.state !== 'active') g.exitMs += dt;
    this.ghosts = this.ghosts.filter((g) => {
      if (g.state === 'leaving' && g.exitMs > TIMING.leaveMs) return false;
      if (g.state === 'hit' && g.exitMs > TIMING.leaveMs && this.phase !== 'review') return false;
      return g.x > -120;
    });
  }
}
