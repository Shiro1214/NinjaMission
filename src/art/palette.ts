/** Colours for code-drawn art. */
export const ART = {
  ink: 0x1d1a2e,
  ghost: 0xf6f2ff,
  ghostShade: 0xd9d0f5,
  cheek: 0xff9fb8,
  steel: 0xe3e9f4,
  steelShade: 0x9aa6bd,
  ninja: 0x2c3150,
  ninjaShade: 0x1f2340,
  skin: 0xffd7b0,
  belt: 0xffc94a,
  scarf: 0xff4f5e,
  heart: 0xff5d6c,
  heartEmpty: 0x4a4466,
  star: 0xffcf3f,
  starEmpty: 0x4a4466,
  white: 0xffffff,
} as const;

/** A gentle per-world tint so ghosts belong to their world without hurting number contrast. */
export const GHOST_TINT: Record<string, number> = {
  dojo: 0xffffff,
  forest: 0xe9ffe9,
  mountain: 0xe6f1ff,
  temple: 0xfff1d9,
  shrine: 0xe3fbff,
};
