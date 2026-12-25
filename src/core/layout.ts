/** Play-field geometry in game units (the canvas is always 1280×720). */
export const FIELD = {
  width: 1280,
  height: 720,
  /** All choices appear together so reading time is independent of movement speed. */
  spawnX: 1200,
  /** When the correct ghost's centre crosses this line, it has escaped past the ninja. */
  escapeX: 190,
  /** Vertical band ghosts travel in (below the problem banner). */
  laneTop: 230,
  laneBottom: 660,
  /** Where shurikens leave the ninja's hand. */
  throwOrigin: { x: 170, y: 598 },
  /** Where the ninja's feet stand. */
  ninjaFeet: { x: 105, y: 690 },
} as const;

export const GHOST_RADIUS = 48;
export const SHURIKEN_RADIUS = 18;
