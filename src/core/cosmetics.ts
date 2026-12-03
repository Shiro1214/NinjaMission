/** Collectable looks, unlocked by total stars. Purely visual — they never change gameplay. */

export interface CosmeticItem {
  id: string;
  name: string;
  /** Total stars needed to unlock. */
  stars: number;
}

export interface Scarf extends CosmeticItem {
  color: number;
}

export interface ShurikenStyle extends CosmeticItem {
  texture: string;
}

export const SCARVES: readonly Scarf[] = [
  { id: 'red', name: 'Ember', stars: 0, color: 0xff4f5e },
  { id: 'blue', name: 'Ocean', stars: 6, color: 0x3fa7ff },
  { id: 'green', name: 'Bamboo', stars: 15, color: 0x3fcf7f },
  { id: 'purple', name: 'Spirit', stars: 30, color: 0xa77bff },
  { id: 'gold', name: 'Sunrise', stars: 50, color: 0xffc23a },
  { id: 'pink', name: 'Sakura', stars: 75, color: 0xff8fc8 },
];

export const SHURIKENS: readonly ShurikenStyle[] = [
  { id: 'classic', name: 'Classic', stars: 0, texture: 'shuriken' },
  { id: 'gold', name: 'Golden', stars: 10, texture: 'shuriken-gold' },
  { id: 'star', name: 'Star', stars: 25, texture: 'shuriken-star' },
  { id: 'crystal', name: 'Crystal', stars: 60, texture: 'shuriken-crystal' },
];

export function isCosmeticUnlocked(item: CosmeticItem, totalStars: number): boolean {
  return totalStars >= item.stars;
}

/** The selected scarf, falling back to the default if it's unknown or no longer unlocked. */
export function resolveScarf(id: string, totalStars: number): Scarf {
  const item = SCARVES.find((s) => s.id === id);
  return item && isCosmeticUnlocked(item, totalStars) ? item : (SCARVES[0] as Scarf);
}

export function resolveShuriken(id: string, totalStars: number): ShurikenStyle {
  const item = SHURIKENS.find((s) => s.id === id);
  return item && isCosmeticUnlocked(item, totalStars) ? item : (SHURIKENS[0] as ShurikenStyle);
}

/** Items that became available when total stars went from `before` to `after`. */
export function newlyUnlocked(before: number, after: number): CosmeticItem[] {
  return [...SCARVES, ...SHURIKENS].filter((i) => i.stars > before && i.stars <= after);
}
