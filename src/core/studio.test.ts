import { describe, expect, it } from 'vitest';
import { createRng } from './rng';
import { StageRun } from './stageRun';
import { bossGoal, makeSet, missionConfig, parseQuestions, type Mission } from './studio';

const demo: Mission = {
  id: 'demo', name: 'Test', world: 3, choices: 5, seconds: 0, boss: true, message: '', reward: '',
  questions: parseQuestions('9+1, 12 x 12, 24/6, 9−9, 4 * 0'),
};

describe('Sensei Studio', () => {
  it('accepts pasted equations, repeated facts and common keyboard operators', () => {
    expect(parseQuestions(' 5 X 4 = 20\n 5 × 4 = ?; 0 ÷ 5, 9 - 3 =').map(q => q.answer)).toEqual([20,20,0,6]);
    expect(demo.questions.map(q => q.answer)).toEqual([10,144,4,0,0]);
    expect(bossGoal(demo)).toBe(4);
  });
  it.each(['', '5-6', '12/0', '7/2', '6*13', '3+4=9', '100+1', '2**2', '2+3,'.repeat(21)])('rejects %s', text => {
    expect(() => parseQuestions(text)).toThrow();
  });
  it('respects selected tables and requested count', () => {
    const questions = makeSet({ops:['÷'], tables:[7], maxFactor:12}, 12, createRng(10));
    expect(questions).toHaveLength(12);
    expect(questions.every(q => q.b === 7 && q.answer * q.b === q.a)).toBe(true);
  });
  it('plays the exact ordered set with no timeout or campaign heart limit', () => {
    const run = new StageRun(missionConfig(demo, false));
    for (const q of demo.questions) {
      for (let i = 0; i < 18 && run.phase !== 'active'; i++) run.update(200);
      expect(run.problem).toEqual(q);
      for (let i = 0; i < 200; i++) run.update(250);
      expect(run.phase).toBe('active');
      expect(new Set(run.ghosts.map(g => g.value)).size).toBe(5);
      const wrong = run.ghosts.find(g => !g.correct)!;
      run.throwAt(wrong.x, wrong.y);
      for (let i = 0; i < 6; i++) run.update(200);
    }
    for (let i = 0; i < 10; i++) run.update(200);
    expect(run.result()).toMatchObject({completed:true,mistakes:5});
  });
  it('records a timeout when a timed ghost escapes', () => {
    const run = new StageRun(missionConfig({...demo, seconds:8}, false));
    for (let i = 0; i < 36; i++) run.update(250);
    expect(run.outcomes).toEqual(['escaped']);
  });
});
