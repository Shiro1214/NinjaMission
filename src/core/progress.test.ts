import { describe, expect, it } from 'vitest';
import { Progress, SAVE_KEY, type KeyValueStore } from './progress';
import type { RunResult } from './stageRun';

class MemoryStore implements KeyValueStore {
  map = new Map<string, string>();
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, v);
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
}

const win = (stars: 0 | 1 | 2 | 3, score = 1000): RunResult => ({
  completed: true,
  correct: 10,
  mistakes: 0,
  problemsPlayed: 10,
  accuracy: 1,
  avgAnswerMs: 3000,
  score,
  bestStreak: 10,
  elapsedMs: 60_000,
  stars,
});

describe('Progress', () => {
  it('starts with only the first stage unlocked', () => {
    const p = new Progress(new MemoryStore());
    expect(p.isUnlocked('w1-s1')).toBe(true);
    expect(p.isUnlocked('w1-s2')).toBe(false);
    expect(p.isWorldUnlocked(1)).toBe(false);
    expect(p.totalStars()).toBe(0);
  });

  it('unlocks the next stage with 1 star', () => {
    const p = new Progress(new MemoryStore());
    const out = p.recordResult('w1-s1', win(1));
    expect(out.unlockedStageId).toBe('w1-s2');
    expect(p.isUnlocked('w1-s2')).toBe(true);
  });

  it('does not unlock anything for a failed run', () => {
    const p = new Progress(new MemoryStore());
    p.recordResult('w1-s1', { ...win(0), completed: false });
    expect(p.isUnlocked('w1-s2')).toBe(false);
  });

  it('unlocks the next world when the boss is beaten', () => {
    const p = new Progress(new MemoryStore());
    for (let i = 1; i <= 7; i++) p.recordResult(`w1-s${i}`, win(1));
    expect(p.isWorldUnlocked(1)).toBe(false);
    const out = p.recordResult('w1-s8', win(2));
    expect(out.unlockedWorld).toBe(1);
    expect(p.isWorldUnlocked(1)).toBe(true);
    expect(p.isWorldCleared(0)).toBe(true);
    expect(p.furthestWorld()).toBe(1);
  });

  it('keeps the best stars and score only', () => {
    const p = new Progress(new MemoryStore());
    p.recordResult('w1-s1', win(3, 2000));
    const out = p.recordResult('w1-s1', win(1, 500));
    expect(out.newBestStars).toBe(false);
    expect(out.newBestScore).toBe(false);
    expect(p.starsFor('w1-s1')).toBe(3);
    expect(p.data.scores['w1-s1']).toBe(2000);
  });

  it('survives a reload through storage', () => {
    const store = new MemoryStore();
    const a = new Progress(store);
    a.recordResult('w1-s1', win(2));
    a.updateSettings({ relaxed: true });
    a.recordEndless(4200);
    const b = new Progress(store);
    expect(b.starsFor('w1-s1')).toBe(2);
    expect(b.data.settings.relaxed).toBe(true);
    expect(b.data.endlessBest).toBe(4200);
  });

  it('falls back safely on a corrupt or unknown save', () => {
    for (const bad of ['{not json', JSON.stringify({ version: 99, stars: { 'w1-s1': 3 } }), JSON.stringify(null)]) {
      const store = new MemoryStore();
      store.setItem(SAVE_KEY, bad);
      const p = new Progress(store);
      expect(p.totalStars()).toBe(0);
      expect(p.isUnlocked('w1-s1')).toBe(true);
    }
  });

  it('ignores junk values inside an otherwise valid save', () => {
    const store = new MemoryStore();
    store.setItem(SAVE_KEY, JSON.stringify({ version: 1, stars: { 'w1-s1': 9, fake: 3, 'w1-s2': 'x' }, settings: { sfxVolume: 7, relaxed: 'yes' } }));
    const p = new Progress(store);
    expect(p.data.stars).toEqual({ 'w1-s1': 3 });
    expect(p.data.settings.sfxVolume).toBe(1);
    expect(p.data.settings.relaxed).toBe(false);
  });

  it('keeps working when storage throws', () => {
    const throwing: KeyValueStore = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
      removeItem: () => undefined,
    };
    const p = new Progress(throwing);
    expect(() => p.recordResult('w1-s1', win(1))).not.toThrow();
    expect(p.isUnlocked('w1-s2')).toBe(true);
  });

  it('only keeps stars along an unbroken path from the first stage', () => {
    const store = new MemoryStore();
    store.setItem(SAVE_KEY, JSON.stringify({ version: 1, stars: { 'w1-s1': 2, 'w1-s2': 1, 'w2-s1': 3 } }));
    const p = new Progress(store);
    expect(p.data.stars).toEqual({ 'w1-s1': 2, 'w1-s2': 1 });
    expect(p.isUnlocked('w2-s2')).toBe(false);
  });

  it('ignores results for stages that are still locked', () => {
    const p = new Progress(new MemoryStore());
    const out = p.recordResult('w2-s1', win(3));
    expect(out.newBestStars).toBe(false);
    expect(p.starsFor('w2-s1')).toBe(0);
  });

  it('still loads a save when writes fail (full storage)', () => {
    const store = new MemoryStore();
    new Progress(store).recordResult('w1-s1', win(2));
    const readOnly: KeyValueStore = {
      getItem: (k) => store.getItem(k),
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => undefined,
    };
    expect(new Progress(readOnly).starsFor('w1-s1')).toBe(2);
  });

  it('does not let a stale second tab overwrite newer progress', () => {
    const store = new MemoryStore();
    const tabA = new Progress(store);
    const tabB = new Progress(store);
    tabA.recordResult('w1-s1', win(3));
    tabB.updateSettings({ sfxVolume: 0.2 });
    const fresh = new Progress(store);
    expect(fresh.starsFor('w1-s1')).toBe(3);
    expect(fresh.data.settings.sfxVolume).toBe(0.2);
  });

  it('ignores results from runs that started before a reset', () => {
    const p = new Progress(new MemoryStore());
    const startedAt = p.data.generation;
    p.reset();
    expect(p.recordResult('w1-s1', win(3), startedAt).newBestStars).toBe(false);
    expect(p.recordEndless(9000, startedAt)).toBe(false);
    expect(p.recordResult('w1-s1', win(3), p.data.generation).newBestStars).toBe(true);
  });

  it('reset wipes progress but keeps settings', () => {
    const p = new Progress(new MemoryStore());
    p.recordResult('w1-s1', win(3));
    p.updateSettings({ readAloud: true });
    p.reset();
    expect(p.totalStars()).toBe(0);
    expect(p.data.settings.readAloud).toBe(true);
  });

  it('suggests the first unlocked stage that has no stars yet', () => {
    const p = new Progress(new MemoryStore());
    expect(p.suggestedStage()).toBe('w1-s1');
    p.recordResult('w1-s1', win(2));
    expect(p.suggestedStage()).toBe('w1-s2');
  });
});

it('restores friends from prior saves and forgets the companion on reset', () => {
  const store = new MemoryStore();
  const stars = Object.fromEntries(Array.from({ length: 8 }, (_, i) => ['w1-s' + (i + 1), 1]));
  store.setItem(SAVE_KEY, JSON.stringify({ version: 1, stars: { ...stars, 'w2-s1': 1 } }));
  const p = new Progress(store);
  expect(p.rescued(0)).toBe(true);
  p.chooseCompanion(1);
  p.chooseCompanion(4);
  expect(new Progress(store).data.companion).toBe(1);
  p.reset();
  expect(p.rescued(1)).toBe(false);
  expect(p.data.companion).toBe(0);
});
