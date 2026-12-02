import type { ProblemSpec } from './math';
import type { LevelParams, Movement } from './stageRun';

export type ThemeKey = 'dojo' | 'forest' | 'mountain' | 'temple' | 'shrine';

export interface StageDef {
  /** Stable id used for saves, e.g. "w1-s3". */
  id: string;
  world: number;
  index: number;
  /** Short focus label for the intro card, e.g. "Up to 10" or "×2 ×5". */
  focus: string;
  spec: ProblemSpec;
  options: number;
  speed: number;
  movements: readonly Movement[];
  problems: number;
  /** Average answer time needed for the third star. */
  targetMs: number;
  boss?: boolean;
  tutorial?: boolean;
}

export interface WorldDef {
  index: number;
  name: string;
  theme: ThemeKey;
  stages: StageDef[];
}

export function levelFor(stage: StageDef): LevelParams {
  return { spec: stage.spec, options: stage.options, speed: stage.speed, movements: stage.movements };
}

// M1: a single addition stage. The full 5-world catalogue arrives with the world map.
export const WORLDS: WorldDef[] = [
  {
    index: 0,
    name: 'Addition Dojo',
    theme: 'dojo',
    stages: [
      {
        id: 'w1-s1',
        world: 0,
        index: 0,
        focus: 'Up to 10',
        spec: { ops: ['+'], max: 10 },
        options: 3,
        speed: 70,
        movements: ['drifter'],
        problems: 10,
        targetMs: 6000,
      },
    ],
  },
];

export function findStage(id: string): StageDef | undefined {
  for (const w of WORLDS) for (const s of w.stages) if (s.id === id) return s;
  return undefined;
}
