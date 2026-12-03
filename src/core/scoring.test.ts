import { describe, expect, it } from 'vitest';
import { multiplierFor, pointsForHit, starsFor } from './scoring';

describe('scoring', () => {
  it('rewards early hits with up to 100 bonus points', () => {
    expect(pointsForHit(1, 1)).toBe(200);
    expect(pointsForHit(0.5, 1)).toBe(150);
    expect(pointsForHit(0, 1)).toBe(100);
    expect(pointsForHit(-3, 1)).toBe(100);
  });

  it('multiplies by ×2 from 3 in a row and caps at ×3 from 6 in a row', () => {
    expect([1, 2, 3, 5, 6, 20].map(multiplierFor)).toEqual([1, 1, 2, 2, 3, 3]);
    expect(pointsForHit(0, 3)).toBe(200);
    expect(pointsForHit(1, 9)).toBe(600);
  });
});

describe('starsFor', () => {
  const base = { completed: true, mistakes: 0, avgAnswerMs: 3000, targetMs: 4000, relaxed: false };

  it('gives no stars when the stage was not finished', () => {
    expect(starsFor({ ...base, completed: false })).toBe(0);
  });
  it('gives 1 star for finishing with 2 mistakes', () => {
    expect(starsFor({ ...base, mistakes: 2 })).toBe(1);
  });
  it('gives 2 stars for at most one mistake', () => {
    expect(starsFor({ ...base, mistakes: 1 })).toBe(2);
  });
  it('gives 3 stars only for no mistakes and fast answers', () => {
    expect(starsFor(base)).toBe(3);
    expect(starsFor({ ...base, avgAnswerMs: 5000 })).toBe(2);
  });
  it('stretches the speed target in Relaxed mode', () => {
    expect(starsFor({ ...base, avgAnswerMs: 6000, relaxed: true })).toBe(3);
  });
});
