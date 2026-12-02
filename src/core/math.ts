import type { Rng } from './rng';

export type Op = '+' | '-' | '×' | '÷';

/** What kind of problems to generate. */
export interface ProblemSpec {
  /** Operations to choose from (one per problem). */
  ops: readonly Op[];
  /** + and −: the largest number that appears anywhere in the problem (sum / minuend). */
  max?: number;
  /** + and −: the smallest answer (for +) or minuend (for −) — lets "up to 20" stages focus on 11–20. */
  min?: number;
  /** × and ÷: which times tables to use. */
  tables?: readonly number[];
  /** × and ÷: largest other factor / quotient. Default 10. */
  maxFactor?: number;
}

export interface Problem {
  a: number;
  b: number;
  op: Op;
  answer: number;
}

export interface Round {
  problem: Problem;
  /** All ghost values (answer + distractors), already shuffled. */
  options: number[];
}

const DEFAULT_MAX = 10;
const DEFAULT_TABLES = [2, 5, 10] as const;

export function problemText(p: Problem): string {
  const op = p.op === '-' ? '−' : p.op;
  return `${p.a} ${op} ${p.b}`;
}

export function workedAnswerText(p: Problem): string {
  return `${problemText(p)} = ${p.answer}`;
}

export function generateProblem(spec: ProblemSpec, rng: Rng): Problem {
  const op = rng.pick(spec.ops);
  const max = Math.max(2, spec.max ?? DEFAULT_MAX);
  const min = Math.min(Math.max(spec.min ?? 2, 2), max);
  const tables = spec.tables && spec.tables.length > 0 ? spec.tables : DEFAULT_TABLES;
  const maxFactor = Math.max(1, spec.maxFactor ?? 10);

  switch (op) {
    case '+': {
      const answer = rng.int(min, max);
      const a = rng.int(1, answer - 1);
      return { a, b: answer - a, op, answer };
    }
    case '-': {
      // a − b with b ≤ a, so the answer is never negative.
      const a = rng.int(min, max);
      const b = rng.int(1, a);
      return { a, b, op, answer: a - b };
    }
    case '×': {
      const t = rng.pick(tables);
      const f = rng.int(1, maxFactor);
      return rng.chance(0.5) ? { a: t, b: f, op, answer: t * f } : { a: f, b: t, op, answer: t * f };
    }
    case '÷': {
      // Built backwards from a multiplication, so the answer is always whole.
      const t = Math.max(1, rng.pick(tables));
      const q = rng.int(1, maxFactor);
      return { a: t * q, b: t, op, answer: q };
    }
  }
}

/**
 * Believable wrong answers: off by one or two, off by ten, a wrong-operation result,
 * a neighbouring times-table fact, or swapped digits. Never negative, never a duplicate,
 * never the answer itself.
 */
export function generateDistractors(p: Problem, count: number, rng: Rng): number[] {
  const { a, b, answer } = p;
  const candidates = new Set<number>();
  const add = (n: number): void => {
    if (Number.isInteger(n) && n >= 0 && n !== answer) candidates.add(n);
  };

  add(answer + 1);
  add(answer - 1);
  add(answer + 2);
  add(answer - 2);
  if (answer >= 10 || a >= 10 || b >= 10) {
    add(answer + 10);
    add(answer - 10);
  }
  if (answer >= 10) {
    const s = String(answer);
    if (s.length === 2 && s[0] !== s[1]) add(Number(`${s[1]}${s[0]}`));
  }
  switch (p.op) {
    case '+':
      add(Math.abs(a - b));
      if (a * b <= Math.max(20, answer * 2)) add(a * b);
      break;
    case '-':
      add(a + b);
      break;
    case '×':
      add(a + b);
      add(answer + a);
      add(answer - a);
      add(answer + b);
      add(answer - b);
      break;
    case '÷':
      add(b);
      add(a - b);
      break;
  }

  // Random order, biased toward the closest-looking mistakes.
  const chosen = [...candidates]
    .map((n) => ({ n, key: Math.abs(n - answer) + rng.next() * 12 }))
    .sort((x, y) => x.key - y.key)
    .slice(0, count)
    .map((c) => c.n);

  // Pad with nearby numbers if the pool ran short.
  for (let k = 3; chosen.length < count; k++) {
    for (const n of [answer + k, answer - k]) {
      if (chosen.length < count && n >= 0 && n !== answer && !chosen.includes(n)) chosen.push(n);
    }
  }
  return chosen;
}

/** A full round: problem plus shuffled options (answer + count−1 distractors). */
export function generateRound(spec: ProblemSpec, optionCount: number, rng: Rng, previous?: Problem): Round {
  let problem = generateProblem(spec, rng);
  // Avoid repeating the exact same problem twice in a row.
  for (let tries = 0; previous && tries < 8 && sameProblem(problem, previous); tries++) {
    problem = generateProblem(spec, rng);
  }
  const distractors = generateDistractors(problem, Math.max(0, optionCount - 1), rng);
  return { problem, options: rng.shuffle([problem.answer, ...distractors]) };
}

function sameProblem(x: Problem, y: Problem): boolean {
  return x.op === y.op && x.a === y.a && x.b === y.b;
}
