import { ALL_STAGES, WORLDS, findStage, previousStage } from './catalogue';
import { isCosmeticUnlocked, SCARVES, SHURIKENS } from './cosmetics';
import type { RunResult } from './stageRun';

/** Minimal key/value storage so tests can swap localStorage for memory. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface Settings {
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  /** Ghosts 40% slower, looser star times. */
  relaxed: boolean;
  /** No screen shake, fewer particles, calmer backgrounds. */
  reduceMotion: boolean;
  /** Read each problem aloud with the browser's speech voice. */
  readAloud: boolean;
}

export interface Cosmetics {
  scarf: string;
  shuriken: string;
}

export interface SaveData {
  version: 1;
  /** Best stars per stage id. */
  stars: Record<string, number>;
  /** Best score per stage id. */
  scores: Record<string, number>;
  endlessBest: number;
  settings: Settings;
  companion: number;
  cosmetics: Cosmetics;
  /** Bumped by Reset progress, so runs started before a reset can't write into the fresh save. */
  generation: number;
}

export const SAVE_KEY = 'ninja-mission/save';

export const DEFAULT_SETTINGS: Settings = {
  musicVolume: 0.6,
  sfxVolume: 0.8,
  muted: false,
  relaxed: false,
  reduceMotion: false,
  readAloud: false,
};

export function defaultSave(): SaveData {
  return {
    version: 1,
    stars: {},
    scores: {},
    endlessBest: 0,
    settings: { ...DEFAULT_SETTINGS },
    companion: 0,
    cosmetics: { scarf: 'red', shuriken: 'classic' },
    generation: 0,
  };
}

export interface RecordOutcome {
  /** Stars improved on the previous best. */
  newBestStars: boolean;
  newBestScore: boolean;
  /** A stage that just became playable. */
  unlockedStageId: string | null;
  /** A world that just became playable. */
  unlockedWorld: number | null;
}

const clamp01 = (n: unknown, fallback: number): number => (typeof n === 'number' && Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : fallback);
const bool = (b: unknown, fallback: boolean): boolean => (typeof b === 'boolean' ? b : fallback);

/** Validate untrusted JSON, keeping whatever is usable. */
function sanitize(raw: unknown): SaveData {
  const base = defaultSave();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<Record<keyof SaveData, unknown>>;
  if (r.version !== 1) return base;
  const nums = (o: unknown, max: number): Record<string, number> => {
    const out: Record<string, number> = {};
    if (o && typeof o === 'object') {
      for (const [k, v] of Object.entries(o)) {
        if (typeof v === 'number' && Number.isFinite(v) && v >= 0 && findStage(k)) out[k] = Math.min(max, Math.floor(v));
      }
    }
    return out;
  };
  const s = (r.settings ?? {}) as Partial<Record<keyof Settings, unknown>>;
  const c = (r.cosmetics ?? {}) as Partial<Record<keyof Cosmetics, unknown>>;
  // Stars only count along an unbroken path from the first stage, so a hand-edited save
  // can't open a stage whose world is still locked.
  const rawStars = nums(r.stars, 3);
  const stars: Record<string, number> = {};
  for (const s of ALL_STAGES) {
    const v = rawStars[s.id] ?? 0;
    if (v < 1) break;
    stars[s.id] = v;
  }
  return {
    version: 1,
    stars,
    scores: nums(r.scores, Number.MAX_SAFE_INTEGER),
    endlessBest: typeof r.endlessBest === 'number' && Number.isFinite(r.endlessBest) && r.endlessBest > 0 ? Math.floor(r.endlessBest) : 0,
    settings: {
      musicVolume: clamp01(s.musicVolume, DEFAULT_SETTINGS.musicVolume),
      sfxVolume: clamp01(s.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
      muted: bool(s.muted, DEFAULT_SETTINGS.muted),
      relaxed: bool(s.relaxed, DEFAULT_SETTINGS.relaxed),
      reduceMotion: bool(s.reduceMotion, DEFAULT_SETTINGS.reduceMotion),
      readAloud: bool(s.readAloud, DEFAULT_SETTINGS.readAloud),
    },
    companion: typeof r.companion === 'number' && WORLDS[r.companion] ? r.companion : 0,
    cosmetics: {
      scarf: typeof c.scarf === 'string' ? c.scarf : base.cosmetics.scarf,
      shuriken: typeof c.shuriken === 'string' ? c.shuriken : base.cosmetics.shuriken,
    },
    generation: typeof r.generation === 'number' && Number.isInteger(r.generation) && r.generation >= 0 ? r.generation : 0,
  };
}

/** Saved progress: stars, unlocks, best scores and settings. */
export class Progress {
  private store: KeyValueStore | null;
  data: SaveData;

  constructor(store: KeyValueStore | null) {
    this.store = store;
    this.data = this.load();
  }

  /** True when the last write failed, so memory is newer than storage. */
  private unsaved = false;

  /**
   * Re-read storage before every change, so a second open tab can't overwrite newer progress
   * with its stale copy. Skipped when our own last write failed (memory is the newest copy then).
   */
  private sync(): void {
    if (!this.store || this.unsaved) return;
    try {
      const raw = this.store.getItem(SAVE_KEY);
      if (raw) this.data = sanitize(JSON.parse(raw));
    } catch {
      // Keep the in-memory copy.
    }
  }

  private load(): SaveData {
    try {
      const raw = this.store?.getItem(SAVE_KEY);
      return raw ? sanitize(JSON.parse(raw)) : defaultSave();
    } catch {
      return defaultSave();
    }
  }

  save(): void {
    try {
      this.store?.setItem(SAVE_KEY, JSON.stringify(this.data));
      this.unsaved = false;
    } catch {
      this.unsaved = true;
      // Private mode or full storage: keep playing with in-memory progress.
    }
  }

  starsFor(stageId: string): number {
    return this.data.stars[stageId] ?? 0;
  }

  totalStars(): number {
    return Object.values(this.data.stars).reduce((a, b) => a + b, 0);
  }

  worldStars(world: number): number {
    return WORLDS[world]?.stages.reduce((sum, s) => sum + this.starsFor(s.id), 0) ?? 0;
  }

  /** The first stage is always open; every other stage needs 1 star on the one before it. */
  isUnlocked(stageId: string): boolean {
    if (!findStage(stageId)) return false;
    const prev = previousStage(stageId);
    return !prev || this.starsFor(prev.id) >= 1;
  }

  /** A world opens when the previous world's boss has been beaten. */
  isWorldUnlocked(world: number): boolean {
    const first = WORLDS[world]?.stages[0];
    return !!first && this.isUnlocked(first.id);
  }

  isWorldCleared(world: number): boolean {
    const boss = WORLDS[world]?.stages.at(-1);
    return !!boss && this.starsFor(boss.id) >= 1;
  }

  /** Highest world index the player has reached. */
  furthestWorld(): number {
    let w = 0;
    while (w + 1 < WORLDS.length && this.isWorldUnlocked(w + 1)) w++;
    return w;
  }

  /** The stage to suggest next: the first unlocked stage without 3 stars, else the last unlocked one. */
  suggestedStage(): string {
    const unlocked = ALL_STAGES.filter((s) => this.isUnlocked(s.id));
    const fresh = unlocked.find((s) => this.starsFor(s.id) === 0);
    return (fresh ?? unlocked.at(-1) ?? ALL_STAGES[0])?.id ?? 'w1-s1';
  }

  /**
   * Save a finished stage. Pass the `generation` read when the run started: results from
   * runs that began before a Reset progress are ignored.
   */
  recordResult(stageId: string, result: RunResult, generation?: number): RecordOutcome {
    this.sync();
    const stage = findStage(stageId);
    const outcome: RecordOutcome = { newBestStars: false, newBestScore: false, unlockedStageId: null, unlockedWorld: null };
    if (generation !== undefined && generation !== this.data.generation) return outcome;
    if (!stage || !result.completed || !this.isUnlocked(stageId)) return outcome;
    const unlockedBefore = new Set(ALL_STAGES.filter((s) => this.isUnlocked(s.id)).map((s) => s.id));
    const worldsBefore = WORLDS.map((_, i) => this.isWorldUnlocked(i));

    if (result.stars > this.starsFor(stageId)) {
      this.data.stars[stageId] = result.stars;
      outcome.newBestStars = true;
    }
    if (result.score > (this.data.scores[stageId] ?? 0)) {
      this.data.scores[stageId] = result.score;
      outcome.newBestScore = true;
    }
    outcome.unlockedStageId = ALL_STAGES.find((s) => !unlockedBefore.has(s.id) && this.isUnlocked(s.id))?.id ?? null;
    const w = WORLDS.findIndex((_, i) => !worldsBefore[i] && this.isWorldUnlocked(i));
    outcome.unlockedWorld = w >= 0 ? w : null;
    this.save();
    return outcome;
  }

  recordEndless(score: number, generation?: number): boolean {
    this.sync();
    if (generation !== undefined && generation !== this.data.generation) return false;
    if (score <= this.data.endlessBest) return false;
    this.data.endlessBest = score;
    this.save();
    return true;
  }

  /** Choose a scarf or shuriken; ignored if it's unknown or still locked. */
  selectCosmetic(kind: 'scarf' | 'shuriken', id: string): boolean {
    this.sync();
    const list = kind === 'scarf' ? SCARVES : SHURIKENS;
    const item = list.find((i) => i.id === id);
    if (!item || !isCosmeticUnlocked(item, this.totalStars())) return false;
    this.data.cosmetics = { ...this.data.cosmetics, [kind]: id };
    this.save();
    return true;
  }

  rescued(world: number): boolean {
    const first = WORLDS[world]?.stages[0];
    return !!first && this.starsFor(first.id) > 0;
  }

  chooseCompanion(world: number): void {
    this.sync();
    if (!this.rescued(world)) return;
    this.data.companion = world;
    this.save();
  }

  updateSettings(patch: Partial<Settings>): void {
    this.sync();
    this.data.settings = { ...this.data.settings, ...patch };
    this.save();
  }

  /** Wipe stars and scores (settings are kept). */
  reset(): void {
    this.sync();
    const { settings, generation } = this.data;
    this.data = { ...defaultSave(), settings, generation: generation + 1 };
    this.save();
  }
}

function browserStore(): KeyValueStore | null {
  // Progress already tolerates read and write failures separately, so a full quota
  // (writes throw) still lets an existing save load.
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

let shared: Progress | null = null;
/** The game's single progress instance, backed by localStorage when available. */
export function progress(): Progress {
  shared ??= new Progress(browserStore());
  return shared;
}
