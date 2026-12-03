import { describe, expect, it } from 'vitest';
import { generateRound, problemText, workedAnswerText, type Op, type ProblemSpec } from './math';
import { createRng } from './rng';

const SEEDS = Array.from({ length: 400 }, (_, i) => i + 1);

function rounds(spec: ProblemSpec, options: number) {
  return SEEDS.map((seed) => generateRound(spec, options, createRng(seed)));
}

describe('generateRound', () => {
  const specs: Array<[string, ProblemSpec]> = [
    ['addition up to 10', { ops: ['+'], max: 10 }],
    ['addition 11–20', { ops: ['+'], min: 11, max: 20 }],
    ['addition up to 100', { ops: ['+'], max: 100 }],
    ['subtraction up to 20', { ops: ['-'], max: 20 }],
    ['multiplication ×2 ×5 ×10', { ops: ['×'], tables: [2, 5, 10] }],
    ['division ×3 ×4', { ops: ['÷'], tables: [3, 4] }],
    ['mixed', { ops: ['+', '-', '×', '÷'], max: 20, tables: [2, 3, 4, 5] }],
  ];

  for (const [name, spec] of specs) {
    describe(name, () => {
      for (const optionCount of [2, 3, 5]) {
        it(`gives ${optionCount} unique, whole, non-negative options including the answer`, () => {
          for (const { problem, options } of rounds(spec, optionCount)) {
            expect(options).toHaveLength(optionCount);
            expect(new Set(options).size).toBe(optionCount);
            expect(options).toContain(problem.answer);
            for (const o of options) {
              expect(Number.isInteger(o)).toBe(true);
              expect(o).toBeGreaterThanOrEqual(0);
            }
          }
        });
      }
    });
  }

  it('makes every answer correct for its operation', () => {
    const calc: Record<Op, (a: number, b: number) => number> = {
      '+': (a, b) => a + b,
      '-': (a, b) => a - b,
      '×': (a, b) => a * b,
      '÷': (a, b) => a / b,
    };
    for (const { problem } of rounds({ ops: ['+', '-', '×', '÷'], max: 50, tables: [2, 3, 4, 5, 6, 7, 8, 9, 10] }, 4)) {
      expect(calc[problem.op](problem.a, problem.b)).toBe(problem.answer);
    }
  });

  it('keeps division whole and subtraction non-negative', () => {
    for (const { problem } of rounds({ ops: ['÷'], tables: [2, 3, 4, 5, 6, 7, 8, 9] }, 3)) {
      expect(problem.a % problem.b).toBe(0);
    }
    for (const { problem } of rounds({ ops: ['-'], max: 100 }, 3)) {
      expect(problem.a).toBeGreaterThanOrEqual(problem.b);
    }
  });

  it('respects number ranges', () => {
    for (const { problem } of rounds({ ops: ['+'], min: 11, max: 20 }, 3)) {
      expect(problem.answer).toBeGreaterThanOrEqual(11);
      expect(problem.answer).toBeLessThanOrEqual(20);
      expect(problem.a).toBeGreaterThanOrEqual(1);
      expect(problem.b).toBeGreaterThanOrEqual(1);
    }
    for (const { problem } of rounds({ ops: ['-'], max: 10 }, 3)) {
      expect(problem.a).toBeLessThanOrEqual(10);
    }
  });

  it('only uses the chosen times tables', () => {
    for (const { problem } of rounds({ ops: ['×'], tables: [3] }, 3)) {
      expect(problem.a === 3 || problem.b === 3).toBe(true);
      expect(problem.answer).toBeLessThanOrEqual(30);
    }
    for (const { problem } of rounds({ ops: ['÷'], tables: [7] }, 3)) {
      expect(problem.b).toBe(7);
    }
  });

  it('puts the correct answer in different positions', () => {
    const positions = new Set(rounds({ ops: ['+'], max: 10 }, 4).map((r) => r.options.indexOf(r.problem.answer)));
    expect(positions.size).toBe(4);
  });

  it('uses believable distractors (mostly close to the answer)', () => {
    let close = 0;
    let total = 0;
    for (const { problem, options } of rounds({ ops: ['+'], max: 20 }, 3)) {
      for (const o of options) {
        if (o === problem.answer) continue;
        total++;
        if (Math.abs(o - problem.answer) <= 10) close++;
      }
    }
    expect(close / total).toBeGreaterThan(0.85);
  });

  it('does not repeat the previous problem', () => {
    const rng = createRng(5);
    let prev = generateRound({ ops: ['×'], tables: [2], maxFactor: 3 }, 2, rng).problem;
    for (let i = 0; i < 50; i++) {
      const next = generateRound({ ops: ['×'], tables: [2], maxFactor: 3 }, 2, rng, prev).problem;
      expect(next.a === prev.a && next.b === prev.b).toBe(false);
      prev = next;
    }
  });
});

describe('text helpers', () => {
  it('formats problems and worked answers with kid-friendly symbols', () => {
    expect(problemText({ a: 9, b: 4, op: '-', answer: 5 })).toBe('9 − 4');
    expect(workedAnswerText({ a: 7, b: 4, op: '×', answer: 28 })).toBe('7 × 4 = 28');
  });
});
