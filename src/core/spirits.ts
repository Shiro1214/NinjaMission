import type { Movement } from './stageRun';

export const SPIRITS = [
  { name: 'Kiko', home: 'Lantern Hill', story: 'Help Rin light the lanterns and lead Kiko home!', trial: 'Catch the sparks as they speed up!', move: 'spark' },
  { name: 'Boba', home: 'Bamboo Brook', story: 'Boba lost the tune that wakes the forest.', trial: 'Follow the rhythm. Throw on the pause!', move: 'pulse' },
  { name: 'Yuki', home: 'Snowcap Peak', story: 'Find Yuki’s footprints in the snow.', trial: 'Watch the ghosts slide back and forth!', move: 'glide' },
  { name: 'Momo', home: 'Maple Lake', story: 'Momo needs a guide through the falling leaves.', trial: 'Aim between the swoops!', move: 'swoop' },
  { name: 'Luna', home: 'Moon Gate', story: 'Guide Luna home to bring back the moonlight.', trial: 'Each wave brings a different trick!', move: 'shuffle' },
] as const;

export function trialMovement(world: number, wave: number): Movement {
  const move = SPIRITS[world]?.move;
  if (move === 'shuffle') return trialMovement(wave % 4, wave);
  return move ?? 'drifter';
}
