import { opsUpToWorld } from './catalogue';
import type { Op } from './math';
import type { LevelParams, Movement } from './stageRun';

/** Endless gets harder every this many correct answers. */
export const ENDLESS_STEP = 5;

/** Endless difficulty level (0-based) for a number of correct answers. */
export function endlessLevel(correct: number): number {
  return Math.floor(Math.max(0, correct) / ENDLESS_STEP);
}

const RANGES = [10, 20, 20, 50, 50, 100] as const;
const TABLE_STEPS = [[2, 5, 10], [2, 3, 4, 5, 10], [2, 3, 4, 5, 6, 10], [2, 3, 4, 5, 6, 7, 8, 9, 10]] as const;

/**
 * Endless difficulty: more ghosts, faster, bigger numbers — using only the operations
 * from worlds the player has reached, so nobody meets division before they've learned it.
 */
export function endlessParams(correct: number, furthestWorld: number): LevelParams {
  const level = endlessLevel(correct);
  const movements: Movement[] = level < 2 ? ['drifter'] : level < 4 ? ['drifter', 'zigzag'] : ['drifter', 'zigzag', 'dasher'];
  return {
    spec: {
      ops: opsUpToWorld(furthestWorld),
      max: RANGES[Math.min(level, RANGES.length - 1)],
      tables: [...(TABLE_STEPS[Math.min(Math.floor(level / 2), TABLE_STEPS.length - 1)] ?? [2, 5, 10])],
    },
    options: Math.min(5, 2 + level),
    speed: Math.round(Math.min(170, 64 * 1.09 ** level)),
    movements,
  };
}

export type PracticeOp = Op | 'mix';

export interface PracticeChoice {
  op: PracticeOp;
  /** + and −: largest number. */
  max: 10 | 20 | 100;
  /** × and ÷: which times tables. */
  tables: number[];
}

export const DEFAULT_PRACTICE: PracticeChoice = { op: '+', max: 10, tables: [2, 5, 10] };

/** Practice: a calm, fixed difficulty built from what the parent or child picked. */
export function practiceParams(choice: PracticeChoice): LevelParams {
  const ops: Op[] = choice.op === 'mix' ? ['+', '-', '×', '÷'] : [choice.op];
  const tables = choice.tables.length > 0 ? [...choice.tables].sort((a, b) => a - b) : [2, 5, 10];
  return { spec: { ops, max: choice.max, tables }, options: 3, speed: 60, movements: ['drifter'] };
}
