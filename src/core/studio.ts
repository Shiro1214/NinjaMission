import { generateProblem, problemText, type Op, type Problem, type ProblemSpec } from './math';
import { createRng } from './rng';
import type { Outcome, RunConfig } from './stageRun';

export interface Mission {
  id: string;
  name: string;
  questions: Problem[];
  world: number;
  choices: number;
  seconds: number;
  boss: boolean;
  message: string;
  reward: string;
}

export interface Attempt {
  date: number;
  elapsed: number;
  outcomes: Outcome[];
}

export interface Assignment extends Mission {
  attempts: Attempt[];
}

export function parseQuestions(input: string): Problem[] {
  const lines = input.split(/[\n,;]/).map(line => line.trim()).filter(Boolean);
  if (!lines.length || lines.length > 20) throw Error('Enter 1 to 20 questions.');
  return lines.map((line, i) => {
    const match = /^(\d{1,3})\s*([+−×÷xX*/-])\s*(\d{1,3})(?:\s*=\s*(\d{1,3}|\?)?)?$/.exec(line);
    const prefix = `Question ${i + 1} • `;
    if (!match) throw Error(prefix + 'Try 7 + 5, 9 − 3, 6 × 4 or 24 ÷ 6.');
    const a = Number(match[1]);
    const b = Number(match[3]);
    const op = match[2]!.replace(/[xX*]/, '×').replace('/', '÷').replace('−', '-') as Op;
    const answer = { '+': a + b, '-': a - b, '×': a * b, '÷': a / b }[op];
    if (!Number.isInteger(answer) || answer < 0) throw Error(prefix + 'Use a whole answer of zero or more. Never divide by zero.');
    if (op === '+' || op === '-') {
      if (Math.max(a, b, answer) > 100) throw Error(prefix + 'Keep addition and subtraction within 100.');
    } else if (b > 12 || (op === '×' ? a : answer) > 12) {
      throw Error(prefix + 'Use multiplication facts up to 12 × 12.');
    }
    if (match[4] && match[4] !== '?' && Number(match[4]) !== answer) throw Error(prefix + `The answer is ${answer}.`);
    return { a, b, op, answer };
  });
}

export function makeSet(spec: ProblemSpec, count: number, rng = createRng()): Problem[] {
  const set: Problem[] = [];
  const used = new Set<string>();
  for (let i = 0; i < count; i++) {
    let p = generateProblem(spec, rng);
    for (let tries = 0; tries < 32 && used.has(problemText(p)); tries++) p = generateProblem(spec, rng);
    set.push(p);
    used.add(problemText(p));
  }
  return set;
}

export const bossGoal = (m: Mission): number => Math.ceil(m.questions.length * 0.8);

export function missionConfig(m: Mission, relaxed: boolean): RunConfig {
  return {
    questions: m.questions, problems: m.questions.length, hearts: null, targetMs: 6000, relaxed,
    level: () => ({ spec: { ops: ['+'] }, options: m.choices, speed: m.seconds ? 1000 / m.seconds : 0, movements: ['drifter'] }),
  };
}

const KEY = 'ninja-mission.studio.v1';

function valid(m: Assignment): boolean {
  try {
    return typeof m.id === 'string' && [m.name, m.message, m.reward].every(s => typeof s === 'string')
      && [0,1,2,3,4].includes(m.world) && [2,3,4,5].includes(m.choices) && [0,8,15,30].includes(m.seconds)
      && typeof m.boss === 'boolean' && Array.isArray(m.questions) && m.questions.length > 0 && m.questions.length <= 20
      && m.questions.every(p => ['+', '-', '×', '÷'].includes(p.op) && parseQuestions(problemText(p))[0]?.answer === p.answer && typeof p.a === 'number' && typeof p.b === 'number')
      && Array.isArray(m.attempts) && m.attempts.every(a => Number.isFinite(a.date) && Number.isFinite(a.elapsed)
        && a.outcomes.length === m.questions.length && a.outcomes.every(o => ['correct','wrong','escaped'].includes(o)));
  } catch { return false; }
}

export function assignments(): Assignment[] {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(data) ? data.filter(valid) : [];
  } catch { return []; }
}

function write(items: Assignment[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
    return true;
  } catch { return false; }
}

export function removeMission(id: string): boolean {
  return write(assignments().filter(m => m.id !== id));
}

export function saveMission(m: Mission): boolean {
  const items = assignments();
  const prev = items.find(item => item.id === m.id);
  const same = JSON.stringify(prev?.questions) === JSON.stringify(m.questions);
  const next = { ...m, attempts: same && prev ? prev.attempts : [] };
  return valid(next) && write([next, ...items.filter(item => item.id !== m.id)]);
}

export function recordAttempt(m: Mission, attempt: Attempt): boolean {
  const items = assignments();
  const saved = items.find(item => item.id === m.id);
  if (!saved || JSON.stringify(saved.questions) !== JSON.stringify(m.questions)) return false;
  saved.attempts = [attempt, ...saved.attempts].slice(0, 10);
  return write(items);
}
