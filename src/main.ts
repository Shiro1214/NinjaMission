import { GroveScene } from './scenes/GroveScene';
import { StudioScene } from './scenes/StudioScene';
import { ReviewScene } from './scenes/ReviewScene';
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { DojoScene } from './scenes/DojoScene';
import { GameScene } from './scenes/GameScene';
import { PauseScene } from './scenes/PauseScene';
import { PracticeSetupScene } from './scenes/PracticeSetupScene';
import { SettingsScene } from './scenes/SettingsScene';
import { ResultsScene } from './scenes/ResultsScene';
import { StageIntroScene } from './scenes/StageIntroScene';
import { TitleScene } from './scenes/TitleScene';
import { WorldMapScene } from './scenes/WorldMapScene';
import { audio } from './audio/sfx';
import { music } from './audio/music';
import { STRINGS } from './strings';
import { COLORS, GAME_HEIGHT, GAME_WIDTH } from './ui/theme';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: COLORS.night,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  input: { activePointers: 3 },
  render: { antialias: true, roundPixels: false },
  scene: [BootScene, GroveScene, StudioScene, TitleScene, WorldMapScene, StageIntroScene, GameScene, ResultsScene, ReviewScene, PauseScene, SettingsScene, PracticeSetupScene, DojoScene],
});

// Background music starts with the first tap (browsers block audio before that).
audio.onFirstUnlock = () => music.start();

// Phones held upright get a "turn sideways" screen, and the game pauses behind it.
const rotate = document.getElementById('rotate');
const rotateText = document.getElementById('rotate-text');
if (rotateText) rotateText.textContent = STRINGS.rotate;
const portraitPhone = window.matchMedia('(orientation: portrait) and (max-width: 900px)');
const syncOrientation = (): void => {
  const show = portraitPhone.matches;
  rotate?.classList.toggle('show', show);
  // Hidden controls must not react to taps or keys while the prompt covers them.
  game.input.enabled = !show;
  if (game.input.keyboard) game.input.keyboard.enabled = !show;
  if (show) {
    game.pause();
    music.stop();
  } else {
    game.resume();
    if (audio.context) music.start();
    // The scale manager doesn't track resizes while paused, so re-fit once the game is back.
    requestAnimationFrame(() => { if (game.canvas) game.scale.refresh(); });
  }
};
portraitPhone.addEventListener('change', syncOrientation);

// No music from a hidden tab.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) music.stop();
  else if (audio.context && !portraitPhone.matches) music.start();
});

syncOrientation();

// Handy for debugging and for the browser smoke test.
(window as unknown as { __NINJA__?: Phaser.Game }).__NINJA__ = game;
