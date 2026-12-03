import { describe, expect, it } from 'vitest';
import { generateRound } from './math';
import { endlessLevel, endlessParams, practiceParams } from './modes';
import { createRng } from './rng';

describe('Endless mode', () => {
  it('steps up every 5 correct answers', () => {
    expect([0, 4, 5, 9, 10, 27].map(endlessLevel)).toEqual([0, 0, 1, 1, 2, 5]);
  });

  it('gets harder: more ghosts, faster, bigger numbers', () => {
    const a = endlessParams(0, 4);
    const b = endlessParams(25, 4);
    expect(b.options).toBeGreaterThan(a.options);
    expect(b.speed).toBeGreaterThan(a.speed);
    expect(b.spec.max ?? 0).toBeGreaterThan(a.spec.max ?? 0);
    expect(endlessParams(500, 4).options).toBe(5);
    expect(endlessParams(500, 4).speed).toBeLessThanOrEqual(170);
  });

  it('only uses operations from worlds the player has reached', () => {
    expect(endlessParams(40, 0).spec.ops).toEqual(['+']);
    expect([...endlessParams(40, 1).spec.ops].sort()).toEqual(['+', '-']);
    for (let correct = 0; correct < 60; correct += 5) {
      const p = endlessParams(correct, 2);
      expect(p.spec.ops).not.toContain('÷');
      const rng = createRng(correct + 1);
      for (let i = 0; i < 20; i++) expect(generateRound(p.spec, p.options, rng).problem.op).not.toBe('÷');
    }
  });
});

describe('Practice mode', () => {
  it('honours a custom times-table selection', () => {
    const p = practiceParams({ op: '×', max: 10, tables: [7, 3] });
    expect(p.spec.tables).toEqual([3, 7]);
    const rng = createRng(9);
    for (let i = 0; i < 100; i++) {
      const { problem } = generateRound(p.spec, p.options, rng);
      expect(problem.a === 3 || problem.a === 7 || problem.b === 3 || problem.b === 7).toBe(true);
    }
  });

  it('uses the chosen range for + and −', () => {
    const p = practiceParams({ op: '-', max: 20, tables: [] });
    const rng = createRng(4);
    for (let i = 0; i < 100; i++) expect(generateRound(p.spec, 3, rng).problem.a).toBeLessThanOrEqual(20);
  });

  it('mixes all four operations', () => {
    expect(practiceParams({ op: 'mix', max: 20, tables: [2] }).spec.ops).toEqual(['+', '-', '×', '÷']);
  });
});
