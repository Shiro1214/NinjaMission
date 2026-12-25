import { ALL_STAGES, BOSS_HEALTH, levelFor } from './catalogue';
import { describe, expect, it } from 'vitest';
import { FIELD } from './layout';
import { StageRun, TIMING, type LevelParams, type RunConfig, type RunEvent } from './stageRun';

const ADDITION: LevelParams = { spec: { ops: ['+'], max: 10 }, options: 3, speed: 60, movements: ['drifter'] };

function makeRun(overrides: Partial<RunConfig> = {}): StageRun {
  return new StageRun({ problems: 10, hearts: 3, targetMs: 5000, relaxed: false, seed: 1, level: () => ADDITION, ...overrides });
}

/** Run until a condition holds; returns every event seen. */
function runUntil(run: StageRun, done: (events: RunEvent[]) => boolean, maxMs = 60_000): RunEvent[] {
  const all: RunEvent[] = [];
  for (let t = 0; t < maxMs; t += 16) {
    run.update(16);
    all.push(...run.drainEvents());
    if (done(all)) return all;
  }
  throw new Error('condition never reached');
}

const has = (type: RunEvent['type']) => (events: RunEvent[]) => events.some((e) => e.type === type);

/** Wait for a problem and for its ghosts to be well inside the screen. */
function waitForProblem(run: StageRun): void {
  runUntil(run, () => run.phase === 'active' && run.ghosts.every((g) => g.x < 1100));
}

/** Throw at a ghost and let the shuriken fly until it lands. */
function hit(run: StageRun, which: 'correct' | 'wrong'): RunEvent[] {
  const g = run.ghosts.find((x) => x.state === 'active' && x.correct === (which === 'correct'));
  if (!g) throw new Error(`no ${which} ghost`);
  expect(run.throwAt(g.x, g.y)).toBe(true);
  return runUntil(run, (ev) => ev.some((e) => e.type === 'hit-correct' || e.type === 'hit-wrong'), 3000);
}

function finishProblem(run: StageRun): void {
  runUntil(run, () => run.phase === 'waiting' || run.phase === 'done');
}

describe('StageRun', () => {
  it('starts a problem with the configured number of ghosts, exactly one correct', () => {
    const run = makeRun();
    const events = runUntil(run, has('problem-start'));
    expect(events[0]).toMatchObject({ type: 'problem-start', index: 0 });
    expect(run.ghosts).toHaveLength(3);
    expect(run.ghosts.filter((g) => g.correct)).toHaveLength(1);
    expect(run.correctGhost?.value).toBe(run.problem?.answer);
  });

  it('scores a correct hit and moves on to the next problem', () => {
    const run = makeRun();
    waitForProblem(run);
    const events = hit(run, 'correct');
    const e = events.find((x) => x.type === 'hit-correct');
    expect(e && e.type === 'hit-correct' && e.points).toBeGreaterThanOrEqual(100);
    expect(run.correct).toBe(1);
    expect(run.hearts).toBe(3);
    finishProblem(run);
    runUntil(run, has('problem-start'));
    expect(run.problemIndex).toBe(1);
  });

  it('costs a heart and shows a review pause when a wrong ghost is hit', () => {
    const run = makeRun();
    waitForProblem(run);
    const events = hit(run, 'wrong');
    expect(events.find((e) => e.type === 'hit-wrong')).toMatchObject({ hearts: 2 });
    expect(run.phase).toBe('review');
    expect(run.streak).toBe(0);
    // No throwing during the review.
    expect(run.throwAt(600, 400)).toBe(false);
    const after = runUntil(run, has('review-end'), TIMING.reviewMs + 100);
    expect(after.some((e) => e.type === 'review-end')).toBe(true);
    expect(run.outcomes).toEqual(['wrong']);
  });

  it('costs a heart when the correct ghost escapes past the ninja', () => {
    const run = makeRun();
    const events = runUntil(run, has('escaped'));
    expect(events.find((e) => e.type === 'escaped')).toMatchObject({ hearts: 2 });
    expect(run.outcomes).toEqual(['escaped']);
  });

  it('fails the stage when all hearts are gone', () => {
    const run = makeRun();
    const events = runUntil(run, has('stage-failed'), 200_000);
    const failed = events.find((e) => e.type === 'stage-failed');
    expect(failed && failed.type === 'stage-failed' && failed.result).toMatchObject({ completed: false, stars: 0, mistakes: 3 });
    expect(run.phase).toBe('done');
  });

  it('completes the stage after the last problem with stars', () => {
    const run = makeRun({ targetMs: 20_000 });
    for (let i = 0; i < 10; i++) {
      waitForProblem(run);
      hit(run, 'correct');
      finishProblem(run);
    }
    const events = runUntil(run, () => run.phase === 'done', 100);
    void events;
    const r = run.result();
    expect(r).toMatchObject({ completed: true, correct: 10, mistakes: 0, accuracy: 1, stars: 3, bestStreak: 10 });
  });

  it('applies the streak multiplier from the third correct answer', () => {
    const run = makeRun();
    const multipliers: number[] = [];
    for (let i = 0; i < 6; i++) {
      waitForProblem(run);
      const e = hit(run, 'correct').find((x) => x.type === 'hit-correct');
      if (e?.type === 'hit-correct') multipliers.push(e.multiplier);
      finishProblem(run);
    }
    expect(multipliers).toEqual([1, 1, 2, 2, 2, 3]);
  });

  it('limits throws by ammo and refills over time', () => {
    const run = makeRun({ ammoCapacity: 3, ammoRefillMs: 500 });
    waitForProblem(run);
    expect(run.throwAt(640, 100)).toBe(true);
    expect(run.throwAt(640, 100)).toBe(true);
    expect(run.throwAt(640, 100)).toBe(true);
    expect(run.throwAt(640, 100)).toBe(false);
    expect(run.drainEvents().some((e) => e.type === 'throw-blocked')).toBe(true);
    for (let t = 0; t < 520; t += 10) run.update(10);
    expect(run.ammo).toBe(1);
  });

  it('moves shurikens at the same speed regardless of frame rate', () => {
    const a = makeRun();
    const b = makeRun();
    waitForProblem(a);
    waitForProblem(b);
    a.throwAt(FIELD.throwOrigin.x + 1000, FIELD.throwOrigin.y - 400); // far from ghosts: no homing
    b.throwAt(FIELD.throwOrigin.x + 1000, FIELD.throwOrigin.y - 400);
    a.update(100);
    for (let i = 0; i < 10; i++) b.update(10);
    expect(a.shurikens[0]?.x).toBeCloseTo(b.shurikens[0]?.x ?? 0, 3);
  });

  it('homes toward a ghost when the throw is close but not exact (aim assist)', () => {
    const run = makeRun();
    waitForProblem(run);
    const g = run.ghosts[0];
    if (!g) throw new Error('no ghost');
    run.throwAt(g.x, g.y + 70); // a near miss
    const events = runUntil(run, (ev) => ev.some((e) => e.type === 'hit-correct' || e.type === 'hit-wrong'), 3000);
    const hitEvent = events.find((e) => e.type === 'hit-correct' || e.type === 'hit-wrong');
    expect(hitEvent && 'ghostId' in hitEvent && hitEvent.ghostId).toBe(g.id);
  });

  it('never loses hearts when hearts are disabled (tutorial / practice)', () => {
    const run = makeRun({ hearts: null, problems: null });
    waitForProblem(run);
    hit(run, 'wrong');
    expect(run.hearts).toBeNull();
    runUntil(run, () => run.outcomes.length >= 4, 200_000);
    expect(run.phase).not.toBe('done');
    run.finish();
    expect(run.drainEvents().find((e) => e.type === 'stage-complete')).toBeTruthy();
  });

  it('ends a goal-based (boss) run once enough correct answers are reached', () => {
    const run = makeRun({ problems: null, goalCorrect: 2 });
    expect(run.bossHealth).toBe(2);
    waitForProblem(run);
    hit(run, 'wrong');
    expect(run.bossHealth).toBe(2);
    finishProblem(run);
    for (let i = 0; i < 2; i++) {
      waitForProblem(run);
      hit(run, 'correct');
      finishProblem(run);
    }
    expect(run.phase).toBe('done');
    expect(run.bossHealth).toBe(0);
    expect(run.result()).toMatchObject({ completed: true, correct: 2, mistakes: 1, problemsPlayed: 3 });
  });

  it('applies Relaxed mode switched on mid-run from the next problem', () => {
    const run = makeRun();
    waitForProblem(run);
    run.setRelaxed(true);
    hit(run, 'correct');
    finishProblem(run);
    runUntil(run, () => run.phase === 'active');
    const x0 = run.ghosts[0]?.x ?? 0;
    run.update(1000);
    expect(x0 - (run.ghosts[0]?.x ?? 0)).toBeLessThan(60 * 0.6 + 2);
  });

  it('slows ghosts in Relaxed mode', () => {
    const normal = makeRun();
    const relaxed = makeRun({ relaxed: true });
    waitForProblem(normal);
    waitForProblem(relaxed);
    const n0 = normal.ghosts.map((g) => g.x);
    const r0 = relaxed.ghosts.map((g) => g.x);
    normal.update(1000);
    relaxed.update(1000);
    const nMoved = (n0[0] ?? 0) - (normal.ghosts[0]?.x ?? 0);
    const rMoved = (r0[0] ?? 0) - (relaxed.ghosts[0]?.x ?? 0);
    expect(rMoved / nMoved).toBeCloseTo(0.6, 1);
  });
});

describe('StageRun review fixes', () => {
  it('a throw aimed at one ghost passes through the others on the way', () => {
    // Five ghosts make paths cross; every aimed throw must land on the ghost that was tapped.
    const five: LevelParams = { ...ADDITION, options: 5, movements: ['drifter'] };
    for (let seed = 1; seed <= 15; seed++) {
      const run = makeRun({ seed, level: () => five, hearts: null, problems: null });
      waitForProblem(run);
      const target = run.ghosts[run.ghosts.length - 1];
      if (!target) throw new Error('no ghost');
      run.throwAt(target.x, target.y);
      const events = runUntil(run, (ev) => ev.some((e) => e.type === 'hit-correct' || e.type === 'hit-wrong'), 3000);
      const hitEvent = events.find((e) => e.type === 'hit-correct' || e.type === 'hit-wrong');
      expect(hitEvent && 'ghostId' in hitEvent && hitEvent.ghostId).toBe(target.id);
    }
  });

  it('cannot hit a ghost whose number is still off screen', () => {
    const run = makeRun();
    runUntil(run, () => run.phase === 'active');
    // Force the whole formation off screen to exercise the visibility guard.
    for (const ghost of run.ghosts) ghost.x = FIELD.width + 100;
    expect(run.ghosts.every((g) => g.x > FIELD.width - 30)).toBe(true);
    run.throwAt(FIELD.width - 1, run.ghosts[0]?.y ?? 300);
    run.update(400);
    expect(run.outcomes).toEqual([]);
  });

  it('an aimed shuriken never hits a different ghost, even after its target escapes', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const run = makeRun({ seed, hearts: null, problems: null, level: () => ({ ...ADDITION, options: 5 }) });
      let aimedAt: number | null = null;
      for (let t = 0; t < 40_000; t += 16) {
        const c = run.correctGhost;
        if (aimedAt === null && run.phase === 'active' && c && c.state === 'active' && c.x < FIELD.escapeX + 8) {
          run.throwAt(c.x, c.y);
          aimedAt = c.id;
        }
        run.update(16);
        for (const e of run.drainEvents()) {
          if ((e.type === 'hit-correct' || e.type === 'hit-wrong') && aimedAt !== null) expect(e.ghostId).toBe(aimedAt);
          if (e.type === 'problem-start') aimedAt = null;
        }
      }
    }
  });

  it('never scores a correct hit after the ghost has crossed the escape line', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const run = makeRun({ seed, hearts: null, problems: null });
      let thrown = false;
      for (let t = 0; t < 40_000; t += 16) {
        const c = run.correctGhost;
        // Throw just before the correct ghost reaches the line, so hit and escape race.
        if (!thrown && run.phase === 'active' && c && c.state === 'active' && c.x < FIELD.escapeX + 6) {
          run.throwAt(c.x, c.y);
          thrown = true;
        }
        run.update(16);
        for (const e of run.drainEvents()) {
          if (e.type === 'hit-correct') expect(e.x).toBeGreaterThan(FIELD.escapeX);
          if (e.type === 'problem-start') thrown = false;
        }
      }
    }
  });
});

describe('campaign playthrough', () => {
  it.each(ALL_STAGES)('can earn three stars on $id with visible targets', (stage) => {
    const run = makeRun({
      seed: stage.world * 8 + stage.index + 1,
      problems: stage.boss ? null : stage.problems,
      goalCorrect: stage.boss ? BOSS_HEALTH : null,
      targetMs: stage.targetMs,
      level: ({ problemIndex }) => levelFor(stage, problemIndex),
    });
    for (let i = 0; i < (stage.boss ? BOSS_HEALTH : stage.problems); i++) {
      runUntil(run, has('problem-start'));
      expect(run.ghosts.every((g) => g.x + 60 <= FIELD.width && g.y + 56 <= FIELD.height)).toBe(true);
      for (let frame = 0; frame < 60; frame++) run.update(16);
      hit(run, 'correct');
      finishProblem(run);
    }
    expect(run.result()).toMatchObject({ completed: true, mistakes: 0, stars: 3 });
  });
});

it('banks a companion freeze for the next question without stopping throws', () => {
  const run = makeRun({ companion: true });
  for (let i = 0; i < 3; i++) {
    waitForProblem(run);
    expect(run.freeze()).toBe(false);
    hit(run, 'correct');
    finishProblem(run);
  }
  waitForProblem(run);
  const before = run.ghosts.map(g => [g.x, g.y]);
  expect(run.freeze()).toBe(true);
  expect(run.freeze()).toBe(false);
  for (let i = 0; i < 16; i++) run.update(250);
  expect(run.ghosts.map(g => [g.x, g.y])).toEqual(before);
  hit(run, 'correct');
  expect(run.freezeMs).toBe(0);
  expect(run.charge).toBe(1);
});
