/**
 * Every player-facing string lives here so the game can be translated later.
 * Keep text short — the players are 6–11 years old.
 */
export const STRINGS = {
  gameTitle: 'Ninja Mission',
  tagline: 'Throw at the ghost with the right answer!',
  loading: 'Loading…',
  play: 'Play',
  retry: 'Retry',
  next: 'Next',
  map: 'Map',
  home: 'Home',
  stageClear: 'Stage clear!',
  tryAgain: 'Try again!',
  tryAgainSub: 'You can do it — have another go!',
  correct: 'Correct',
  time: 'Time',
  score: 'Score',
  bestStreak: 'Best streak',
  question: '?',
} as const;

export function formatTime(ms: number): string {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function formatNumber(n: number): string {
  return n.toLocaleString('en-US');
}
