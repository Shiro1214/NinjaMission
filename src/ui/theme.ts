/** Design tokens shared by every scene. */
export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;

export const FONT_FAMILY = '"Fredoka", "Trebuchet MS", system-ui, sans-serif';

export const COLORS = {
  night: 0x1b1530,
  nightDeep: 0x110d20,
  ink: 0x1d1a2e,
  paper: 0xfff7e8,
  gold: 0xffc94a,
  goldDeep: 0xe0a21c,
  red: 0xff5d5d,
  green: 0x4fd18b,
  sky: 0x7cc8ff,
  violet: 0x9b7bff,
  white: 0xffffff,
} as const;

export const CSS = {
  ink: '#1d1a2e',
  paper: '#fff7e8',
  gold: '#ffc94a',
  red: '#ff5d5d',
  green: '#4fd18b',
  white: '#ffffff',
  muted: '#c9c3e6',
} as const;
