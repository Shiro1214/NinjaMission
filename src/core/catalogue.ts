import { trialMovement } from './spirits';
import type { Op, ProblemSpec } from './math';
import type { LevelParams, Movement } from './stageRun';

export type ThemeKey = 'dojo' | 'forest' | 'mountain' | 'temple' | 'shrine';

export interface StageDef {
  /** Stable id used for saves, e.g. "w1-s3". */
  id: string;
  world: number;
  index: number;
  /** Short focus label for the map and intro card, e.g. "Up to 10" or "× 2 and 10". */
  focus: string;
  spec: ProblemSpec;
  /** Ghosts per problem. */
  options: number;
  /** Base ghost speed in px/s. */
  speed: number;
  movements: readonly Movement[];
  /** Problems in the stage (boss stages instead end when the boss is out of health). */
  problems: number;
  /** Average answer time needed for the third star. */
  targetMs: number;
  boss?: boolean;
  tutorial?: boolean;
}

export interface WorldDef {
  index: number;
  name: string;
  /** Operation symbol(s) shown on the map. */
  symbol: string;
  theme: ThemeKey;
  stages: StageDef[];
}

export const STAGES_PER_WORLD = 8;
export const PROBLEMS_PER_STAGE = 10;
/** Correct answers needed to defeat a boss. */
export const BOSS_HEALTH = 10;
export const TUTORIAL_PROBLEMS = 6;

/** Ghosts per problem across a world's 8 stages (2 → 5). */
const OPTIONS = [2, 3, 3, 4, 4, 4, 5, 5] as const;
/** Ghosts get ~12% faster each stage. */
const SPEED_GROWTH = 1.12;
const BASE_SPEED = 62;

function movementsFor(index: number, boss: boolean): Movement[] {
  if (boss) return ['drifter', 'zigzag', 'dasher'];
  if (index < 3) return ['drifter'];
  if (index < 5) return ['drifter', 'zigzag'];
  return ['drifter', 'zigzag', 'dasher'];
}

const ALL_TABLES = [2, 3, 4, 5, 6, 7, 8, 9, 10];

/** Each world: theme plus 8 problem specs with their focus labels. */
const WORLD_PLANS: Array<{ name: string; symbol: string; theme: ThemeKey; baseTargetMs: number; stages: Array<[string, ProblemSpec]> }> = [
  {
    name: 'Addition Dojo',
    symbol: '+',
    theme: 'dojo',
    baseTargetMs: 6000,
    stages: [
      ['Up to 10', { ops: ['+'], max: 10 }],
      ['Up to 10', { ops: ['+'], max: 10 }],
      ['Make 6 to 10', { ops: ['+'], min: 6, max: 10 }],
      ['11 to 20', { ops: ['+'], min: 11, max: 20 }],
      ['Up to 20', { ops: ['+'], max: 20 }],
      ['10 to 20', { ops: ['+'], min: 10, max: 20 }],
      ['Up to 100', { ops: ['+'], min: 20, max: 100 }],
      ['Boss: up to 50', { ops: ['+'], min: 10, max: 50 }],
    ],
  },
  {
    name: 'Subtraction Forest',
    symbol: '−',
    theme: 'forest',
    baseTargetMs: 6500,
    stages: [
      ['From 10', { ops: ['-'], max: 10 }],
      ['From 10', { ops: ['-'], max: 10 }],
      ['From 6 to 10', { ops: ['-'], min: 6, max: 10 }],
      ['From 11 to 20', { ops: ['-'], min: 11, max: 20 }],
      ['From 20', { ops: ['-'], max: 20 }],
      ['+ and −', { ops: ['+', '-'], max: 20 }],
      ['From 100', { ops: ['-'], min: 20, max: 100 }],
      ['Boss: from 50', { ops: ['-'], min: 10, max: 50 }],
    ],
  },
  {
    name: 'Multiplication Mountain',
    symbol: '×',
    theme: 'mountain',
    baseTargetMs: 6500,
    stages: [
      ['× 2 and 10', { ops: ['×'], tables: [2, 10] }],
      ['× 5', { ops: ['×'], tables: [5] }],
      ['× 2, 5, 10', { ops: ['×'], tables: [2, 5, 10] }],
      ['× 3 and 4', { ops: ['×'], tables: [3, 4] }],
      ['× 6', { ops: ['×'], tables: [6] }],
      ['× 7 and 8', { ops: ['×'], tables: [7, 8] }],
      ['× 9', { ops: ['×'], tables: [9] }],
      ['Boss: all tables', { ops: ['×'], tables: ALL_TABLES }],
    ],
  },
  {
    name: 'Division Temple',
    symbol: '÷',
    theme: 'temple',
    baseTargetMs: 7000,
    stages: [
      ['÷ 2 and 10', { ops: ['÷'], tables: [2, 10] }],
      ['÷ 5', { ops: ['÷'], tables: [5] }],
      ['÷ 2, 5, 10', { ops: ['÷'], tables: [2, 5, 10] }],
      ['÷ 3 and 4', { ops: ['÷'], tables: [3, 4] }],
      ['÷ 6', { ops: ['÷'], tables: [6] }],
      ['÷ 7 and 8', { ops: ['÷'], tables: [7, 8] }],
      ['÷ 9', { ops: ['÷'], tables: [9] }],
      ['Boss: all tables', { ops: ['÷'], tables: ALL_TABLES }],
    ],
  },
  {
    name: 'Mixed Shrine',
    symbol: '+−×÷',
    theme: 'shrine',
    baseTargetMs: 7000,
    stages: [
      ['+ and − to 20', { ops: ['+', '-'], max: 20 }],
      ['+ − × easy', { ops: ['+', '-', '×'], max: 20, tables: [2, 5, 10] }],
      ['× and ÷ easy', { ops: ['×', '÷'], tables: [2, 5, 10] }],
      ['All four, to 20', { ops: ['+', '-', '×', '÷'], max: 20, tables: [2, 3, 4, 5, 10] }],
      ['× and ÷ all', { ops: ['×', '÷'], tables: ALL_TABLES }],
      ['All four, to 50', { ops: ['+', '-', '×', '÷'], max: 50, tables: [2, 3, 4, 5, 6, 10] }],
      ['All four, to 100', { ops: ['+', '-', '×', '÷'], max: 100, tables: ALL_TABLES }],
      ['Boss: everything', { ops: ['+', '-', '×', '÷'], max: 100, tables: ALL_TABLES }],
    ],
  },
];

export const WORLDS: WorldDef[] = WORLD_PLANS.map((plan, w) => ({
  index: w,
  name: plan.name,
  symbol: plan.symbol,
  theme: plan.theme,
  stages: plan.stages.map(([focus, spec], i): StageDef => {
    const boss = i === STAGES_PER_WORLD - 1;
    return {
      id: stageId(w, i),
      world: w,
      index: i,
      focus,
      spec,
      options: OPTIONS[i] ?? 5,
      speed: Math.round(BASE_SPEED * SPEED_GROWTH ** i),
      movements: movementsFor(i, boss),
      // The tutorial is short and sweet.
      problems: w === 0 && i === 0 ? TUTORIAL_PROBLEMS : PROBLEMS_PER_STAGE,
      // More ghosts to read → a little more time for the speed star.
      targetMs: Math.round(plan.baseTargetMs * (1 + (OPTIONS[i] ?? 5) * 0.04)),
      boss,
      tutorial: w === 0 && i === 0,
    };
  }),
}));

export function stageId(world: number, index: number): string {
  return `w${world + 1}-s${index + 1}`;
}

export const ALL_STAGES: StageDef[] = WORLDS.flatMap((w) => w.stages);

export function findStage(id: string): StageDef | undefined {
  return ALL_STAGES.find((s) => s.id === id);
}

/** The stage after this one (crossing into the next world), if any. */
export function nextStage(id: string): StageDef | undefined {
  const i = ALL_STAGES.findIndex((s) => s.id === id);
  return i >= 0 ? ALL_STAGES[i + 1] : undefined;
}

export function previousStage(id: string): StageDef | undefined {
  const i = ALL_STAGES.findIndex((s) => s.id === id);
  return i > 0 ? ALL_STAGES[i - 1] : undefined;
}

export function levelFor(stage: StageDef, wave = 0): LevelParams {
  return { spec: stage.spec, options: stage.options, speed: stage.speed, movements: stage.boss ? [trialMovement(stage.world, wave)] : stage.movements };
}

/** Operations a player has met once they've reached a world (used by Endless mode). */
export function opsUpToWorld(world: number): Op[] {
  const ops = new Set<Op>();
  for (const w of WORLDS.slice(0, world + 1)) for (const s of w.stages) for (const op of s.spec.ops) ops.add(op);
  return [...ops];
}
