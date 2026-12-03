import { describe, expect, it } from 'vitest';
import { newlyUnlocked, resolveScarf, resolveShuriken, SCARVES, SHURIKENS } from './cosmetics';
import { Progress, type KeyValueStore } from './progress';
import type { RunResult } from './stageRun';

const memory = (): KeyValueStore => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
};
const win = (stars: 0 | 1 | 2 | 3): RunResult => ({ completed: true, correct: 10, mistakes: 0, problemsPlayed: 10, accuracy: 1, avgAnswerMs: 1, score: 1, bestStreak: 1, elapsedMs: 1, stars });

describe('cosmetics', () => {
  it('offers 6 scarves and 4 shurikens, with free defaults', () => {
    expect(SCARVES).toHaveLength(6);
    expect(SHURIKENS).toHaveLength(4);
    expect(SCARVES[0]?.stars).toBe(0);
    expect(SHURIKENS[0]?.stars).toBe(0);
  });

  it('falls back to the default when an item is locked or unknown', () => {
    expect(resolveScarf('gold', 10).id).toBe('red');
    expect(resolveScarf('gold', 50).id).toBe('gold');
    expect(resolveShuriken('nope', 999).id).toBe('classic');
  });

  it('reports items unlocked by a star gain', () => {
    expect(newlyUnlocked(5, 10).map((i) => i.id).sort()).toEqual(['blue', 'gold']);
    expect(newlyUnlocked(10, 10)).toEqual([]);
  });

  it('only lets the player select unlocked items, and remembers the choice', () => {
    const store = memory();
    const p = new Progress(store);
    expect(p.selectCosmetic('scarf', 'blue')).toBe(false);
    p.recordResult('w1-s1', win(3));
    p.recordResult('w1-s2', win(3));
    expect(p.totalStars()).toBe(6);
    expect(p.selectCosmetic('scarf', 'blue')).toBe(true);
    expect(new Progress(store).data.cosmetics.scarf).toBe('blue');
    expect(p.selectCosmetic('shuriken', 'crystal')).toBe(false);
  });
});
