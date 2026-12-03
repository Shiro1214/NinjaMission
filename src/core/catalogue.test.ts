import { describe, expect, it } from 'vitest';
import { generateRound } from './math';
import { createRng } from './rng';
import { ALL_STAGES, findStage, nextStage, opsUpToWorld, STAGES_PER_WORLD, WORLDS } from './catalogue';

describe('stage catalogue', () => {
  it('has 5 worlds of 8 stages with unique ids', () => {
    expect(WORLDS.map((w) => w.name)).toEqual(['Addition Dojo', 'Subtraction Forest', 'Multiplication Mountain', 'Division Temple', 'Mixed Shrine']);
    for (const w of WORLDS) expect(w.stages).toHaveLength(STAGES_PER_WORLD);
    expect(new Set(ALL_STAGES.map((s) => s.id)).size).toBe(40);
  });

  it('ends every world with a boss stage, and only there', () => {
    for (const w of WORLDS) {
      expect(w.stages.map((s) => !!s.boss)).toEqual([false, false, false, false, false, false, false, true]);
    }
  });

  it('never makes ghosts fewer or slower within a world, from 2 to 5 ghosts', () => {
    for (const w of WORLDS) {
      const opts = w.stages.map((s) => s.options);
      const speeds = w.stages.map((s) => s.speed);
      expect(opts[0]).toBe(2);
      expect(opts.at(-1)).toBe(5);
      for (let i = 1; i < opts.length; i++) {
        expect(opts[i]).toBeGreaterThanOrEqual(opts[i - 1] as number);
        expect(speeds[i]).toBeGreaterThan(speeds[i - 1] as number);
      }
    }
  });

  it('adds new ghost movements as a world goes on', () => {
    const w = WORLDS[0];
    expect(w?.stages[0]?.movements).toEqual(['drifter']);
    expect(w?.stages[4]?.movements).toContain('zigzag');
    expect(w?.stages[6]?.movements).toContain('dasher');
  });

  it('can generate a valid round for every stage', () => {
    for (const s of ALL_STAGES) {
      const rng = createRng(s.id.length * 97);
      for (let i = 0; i < 30; i++) {
        const r = generateRound(s.spec, s.options, rng);
        expect(new Set(r.options).size).toBe(s.options);
        expect(r.options.every((o) => Number.isInteger(o) && o >= 0)).toBe(true);
      }
    }
  });

  it('marks only the very first stage as the tutorial', () => {
    expect(ALL_STAGES.filter((s) => s.tutorial).map((s) => s.id)).toEqual(['w1-s1']);
  });

  it('walks to the next stage across worlds', () => {
    expect(nextStage('w1-s3')?.id).toBe('w1-s4');
    expect(nextStage('w1-s8')?.id).toBe('w2-s1');
    expect(nextStage('w5-s8')).toBeUndefined();
    expect(findStage('nope')).toBeUndefined();
  });

  it('lists the operations met so far', () => {
    expect(opsUpToWorld(0)).toEqual(['+']);
    expect(opsUpToWorld(1).sort()).toEqual(['+', '-']);
    expect(opsUpToWorld(4).sort()).toEqual(['+', '-', '×', '÷'].sort());
  });
});
