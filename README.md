# Ninja Mission

A math-practice game for kids aged 6–11. Tap to throw shurikens at the ghost carrying the answer to the problem, before the ghosts slip past your ninja.

**▶ Play it: [shiro1214.github.io/NinjaMission](https://shiro1214.github.io/NinjaMission/)** (works on phones, tablets and desktop browsers)

![Addition Dojo tutorial](docs/screenshots/game.jpg)

Run `npm run demo` after installing dependencies to make a standalone copy of the current build. Open `dist/Ninja-Mission.html` directly in a browser. The hosted version may differ until deployment.

## Spirit Grove

Help Rin bring five spirits home. Clear the first stage of each world to rescue its companion. Visit **Spirit Grove** from the map or Dojo to pick a friend. Each lit lantern marks a cleared stage.

In the campaign, three correct answers charge a freeze. Tap your companion or press **F** during a question to hold the ghosts still for up to five seconds. Shots keep flying. A freeze ends when the question is resolved, and the next correct answer starts refilling the charge.

Each spirit runs a different trial. Kiko accelerates, Boba moves to a beat, Yuki slides backwards, Momo swoops, and Luna cycles through all four patterns.

![Spirit Grove with all five friends rescued](docs/screenshots/grove.jpg)

## Sensei Studio

From the title screen choose **Sensei Studio → Try a sample → Save & play** for a five-question boss battle. Parents can type or paste 1–20 questions in order, or generate a set using an operation, number range and selected tables. Use one question per line or separate them with commas. Examples include `8+4`, `14-6`, `3x5` and `20/4`. The game checks supplied answers. Addition and subtraction stay within 100, and multiplication and division use whole-number facts through 12 × 12.

Choose any world, two to five ghosts, untimed play or approximate timing. Relaxed mode extends timed questions. Each question appears once. Finishing shows the optional message and reward, and 80% accuracy defeats an optional boss. Rewards are promises for a parent to fulfil. Custom play leaves campaign progress unchanged.

**My missions** appears on the title screen and unlocked maps after saving. Use **Results** to see the last ten attempts per mission and create a follow-up from missed questions. Editing the question list asks before clearing results. Studio data stays in the same browser and is separate from campaign reset. Anyone using the same browser can manage missions. Delete a mission in Studio to remove its history.

![Sensei Studio editor](docs/screenshots/studio.jpg)

## A second chance

The results screen offers **Review** after a mistake. Players can revisit up to six distinct missed questions from a regular run or all distinct misses in a Studio mission, at their own pace. Dots show how to combine sets, cross out a subtracted amount, count equal rows or split a total into groups. Solving these questions leaves the original stars and score intact.

![A visual hint during untimed review](docs/screenshots/review.jpg)

## Before and after

Version 1 was an Android app (Java, 2023–2024). Version 2 is a rebuild for the web. The core idea is unchanged: a ninja on the left throws shurikens at ghosts carrying numbers, and you hit the one with the right answer. Everything around that core was redesigned.

| | v1 (Android) | v2 (web) |
|---|---|---|
| Look | ![v1 title](docs/screenshots/v1-title.jpg) | ![v2 title](docs/screenshots/title.jpg) |
| Answers | Could be decimals (`7 ÷ 9 = 0.78`) or negative | Always whole numbers; division is built from multiplication facts |
| Wrong answers | Random numbers, sometimes duplicates | Believable mistakes (off by one, off by ten, wrong operation, swapped digits), never duplicates |
| Progress | "Level" = number of ghosts; speed and range set in Settings | 5 worlds × 8 stages with a learning path, stars, unlocks and boss stages |
| Mistakes | Counted toward "YOU'VE LOST" | 3 hearts; the correct ghost glows and the worked answer is shown: a teaching moment |
| Feedback | A sound effect | Sparks, floating points, streak multiplier, screen shake, generated sound effects and music |
| Controls | Dead zone on the left; game speed tied to frame rate | Tap anywhere; gentle aim assist; frame-rate-independent movement |
| Access | Install an APK | Open a link. No ads, no accounts, no tracking |

## Features

- **Five worlds:** Addition Dojo, Subtraction Forest, Multiplication Mountain, Division Temple and Mixed Shrine. Within each world, number ranges grow (up to 10 → 20 → 100) and times tables arrive in school order (×2, ×5, ×10 first).
- **Stages:** 10 problems and 3 hearts each. The first stage is a 6-problem tutorial that can't be failed, and boss stages last until you've landed 10 correct hits.
  - ★ for finishing, ★★ for at most one mistake, ★★★ for no mistakes and fast answers.
  - One star unlocks the next stage.
- **Boss stages:** each world ends with a big spirit that loses health with every correct answer.
- **Ghost variety:** drifters, zigzaggers and dashers join as a world goes on.
- **Guided tutorial:** the first stage uses a pointing hand and slow ghosts, so no reading is needed.
- **Endless mode:** gets harder every 5 correct answers, using only the operations the player has reached, and saves the best score.
- **Practice mode:** a parent or child picks an operation and number range or times tables and drills freely.
- **The Dojo:** stars unlock 6 scarf colours and 4 shuriken designs.
- **Accessibility:**
  - Press ↑ or ↓ to select a ghost and Space or Enter to throw. Escape pauses the game.
  - Large outlined text, and right or wrong is never shown by colour alone.
  - **Relaxed mode** (slower ghosts, more time for stars) and **Reduce motion**.
  - Optional **read-aloud** of each problem.
  - Separate music and sound-effect volumes.
- **Phones:** always landscape, with a "turn your device" prompt when held upright. Progress is saved in the browser.

| World map | Boss stage | Dojo |
|---|---|---|
| ![map](docs/screenshots/map.jpg) | ![boss](docs/screenshots/boss.jpg) | ![dojo](docs/screenshots/dojo.jpg) |

| Subtraction Forest | Multiplication Mountain | Division Temple | Mixed Shrine |
|---|---|---|---|
| ![forest](docs/screenshots/world2.jpg) | ![mountain](docs/screenshots/world3.jpg) | ![temple](docs/screenshots/world4.jpg) | ![shrine](docs/screenshots/world5.jpg) |

## Development

Requires Node 22.12 or newer.

```bash
npm install
npm run dev        # dev server at http://localhost:5173
npm run check      # typecheck, lint, unit tests and production build
npx playwright install chromium   # once, for the browser smoke test
npm run test:e2e   # headless browser smoke test against the production build
```

### How it's built

- **[Phaser 3](https://phaser.io/) + TypeScript (strict) + Vite.** The game is drawn at 1280×720 and scaled to fit any screen.
- **`src/core/`** holds every game rule as plain TypeScript with no Phaser imports, enforced by a lint rule, so it can be unit tested with Vitest:
  - the math generator
  - the stage simulation (`update(dt)` / `throwAt(x, y)` → events)
  - scoring and stars
  - the stage catalogue
  - saved progress
  - Endless and Practice difficulty
  - cosmetics
- **`src/scenes/`** renders that state and turns taps into core calls.
- WebP illustrations in `src/art/worlds/` provide the five landscapes, companions and ninja poses. Ghosts, shurikens and effects are drawn in code.
- **Sound effects and music are synthesised with the Web Audio API** (`src/audio/`), so there are no audio files to license.
- **CI** (`.github/workflows/ci.yml`) runs typecheck, lint, unit tests, build and the smoke test on every pull request.
- **Deployment** (`.github/workflows/deploy.yml`) publishes `master` to GitHub Pages. This needs a one-time setting: **Settings → Pages → Source: GitHub Actions**.
- **Android later:** the build uses relative paths, so it can be wrapped with [Capacitor](https://capacitorjs.com/) for Google Play without changes.

## The original Android version

The v1 Android project is preserved in [`legacy/android/`](legacy/android/) and at the [`v1-android`](https://github.com/Shiro1214/NinjaMission/tree/v1-android) tag.

## Credits

- Font: [Fredoka](https://fonts.google.com/specimen/Fredoka) (SIL Open Font License), self-hosted via [Fontsource](https://fontsource.org/).
- Engine: [Phaser](https://phaser.io/) (MIT).
- Rin, the five guardian spirits and the landscapes were generated with OpenAI image generation for this project. The numbered ghosts, music and sound effects are generated in code.

## License

Distributed under the MIT License. See [`LICENSE`](LICENSE).
