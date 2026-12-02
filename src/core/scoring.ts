/** Points, streak multiplier and stars — the rules a child sees on the results screen. */

export const BASE_POINTS = 100;
export const MAX_EARLY_BONUS = 100;

/** ×1 normally, ×2 from 3 correct in a row, ×3 from 6 in a row. */
export function multiplierFor(streak: number): number {
  if (streak >= 6) return 3;
  if (streak >= 3) return 2;
  return 1;
}

/**
 * Points for a correct hit.
 * @param remaining01 how much of the journey the ghost still had left (1 = just appeared, 0 = at the ninja)
 * @param streak correct answers in a row, including this one
 */
export function pointsForHit(remaining01: number, streak: number): number {
  const r = Math.min(1, Math.max(0, remaining01));
  return Math.round(BASE_POINTS + MAX_EARLY_BONUS * r) * multiplierFor(streak);
}

/** Relaxed mode gives kids more time for the speed star. */
export const RELAXED_TIME_STRETCH = 1.6;

export interface StarInput {
  completed: boolean;
  mistakes: number;
  /** Average time to answer correctly, in ms. */
  avgAnswerMs: number;
  targetMs: number;
  relaxed: boolean;
}

/** ★ finish · ★★ at most one mistake · ★★★ no mistakes and fast enough. */
export function starsFor(r: StarInput): 0 | 1 | 2 | 3 {
  if (!r.completed) return 0;
  if (r.mistakes > 1) return 1;
  const target = r.targetMs * (r.relaxed ? RELAXED_TIME_STRETCH : 1);
  if (r.mistakes === 0 && r.avgAnswerMs <= target) return 3;
  return 2;
}
