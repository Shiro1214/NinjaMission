import type { StageRun } from '../../src/core/stageRun';
import { expect, test, type Page } from '@playwright/test';

type Game = { scene: { isActive(key: string): boolean; getScenes(active: boolean): Array<{ scene: { key: string } }> } };

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

async function waitForScene(page: Page, key: string): Promise<void> {
  await page.waitForFunction((k) => (window as unknown as { __NINJA__?: Game }).__NINJA__?.scene.isActive(k) === true, key);
}

/** Click at a point in game coordinates (the canvas is 1280×720, scaled to fit). */
async function clickGame(page: Page, x: number, y: number): Promise<void> {
  const box = await page.locator('#game canvas').boundingBox();
  if (!box) throw new Error('no canvas');
  await page.mouse.click(box.x + (x * box.width) / 1280, box.y + (y * box.height) / 720);
}

test('the game boots to the title screen without errors', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/');
  await expect(page.locator('#game canvas')).toBeVisible();
  await waitForScene(page, 'Title');
  expect(errors).toEqual([]);
});

test('a new player goes from the title into the tutorial and can pause', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitForScene(page, 'Title');
  await clickGame(page, 640, 360); // Play
  await waitForScene(page, 'StageIntro');
  await clickGame(page, 770, 566); // Go!
  await waitForScene(page, 'Game');
  await page.keyboard.press('Escape');
  await waitForScene(page, 'Pause');
  await clickGame(page, 640, 290); // Resume
  await waitForScene(page, 'Game');
  expect(errors).toEqual([]);
});

test('menus open: settings, practice and dojo', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/');
  await waitForScene(page, 'Title');
  await clickGame(page, 1224, 56); // gear
  await waitForScene(page, 'Settings');
  await page.keyboard.press('Escape');
  await waitForScene(page, 'Title');
  await page.waitForFunction(() => (window as unknown as { __NINJA__?: Game }).__NINJA__?.scene.isActive('Settings') === false);
  await clickGame(page, 640, 546); // Practice
  await waitForScene(page, 'PracticeSetup');
  await clickGame(page, 100, 60); // Back
  await waitForScene(page, 'Title');
  await clickGame(page, 890, 546); // Dojo
  await waitForScene(page, 'Dojo');
  expect(errors).toEqual([]);
});

type PlayState = { __NINJA__: { scene: { getScene(key: string): { run: StageRun } } } };

test('a missed tutorial question can be solved without changing the save, then play continues', async ({ page }) => {
  test.setTimeout(60000);
  const errors = collectErrors(page);
  await page.goto('/');
  await waitForScene(page, 'Title');
  await clickGame(page, 640, 360);
  await waitForScene(page, 'StageIntro');
  await page.keyboard.press('Enter');
  await waitForScene(page, 'Game');
  for (let index = 0; index < 6; index++) {
    await page.waitForFunction((i) => {
      const { run } = (window as unknown as PlayState).__NINJA__.scene.getScene('Game');
      return run.problemIndex === i && run.phase === 'active';
    }, index);
    const target = await page.evaluate((correct) => {
      const { run } = (window as unknown as PlayState).__NINJA__.scene.getScene('Game');
      return run.ghosts.find((ghost) => ghost.correct === correct);
    }, index !== 0);
    if (!target) throw new Error('Missing answer');
    await clickGame(page, target.x, target.y);
  }
  await waitForScene(page, 'Results');
  await page.waitForFunction(() => {
    type Scene = { root: { y: number; alpha: number } };
    const results = (window as unknown as PlayState).__NINJA__.scene.getScene('Results') as unknown as Scene;
    return results.root.alpha === 1 && results.root.y === 0;
  });
  const save = await page.evaluate(() => JSON.stringify(localStorage));
  await clickGame(page, 325, 590);
  await waitForScene(page, 'Review');
  for (const x of [640, 420, 860]) await clickGame(page, x, 580);
  // Newly created buttons join Phaser's input list at the next frame.
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await clickGame(page, 640, 594);
  await waitForScene(page, 'Results');
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toBe(save);
  await clickGame(page, 955, 590);
  await waitForScene(page, 'StageIntro');
  expect(errors).toEqual([]);
});

test('a phone can rotate into landscape and start play by touch', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const errors = collectErrors(page);
  await page.goto('/');
  await expect(page.locator('#rotate')).toBeVisible();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator('#rotate')).toBeHidden();
  await waitForScene(page, 'Title');
  await page.touchscreen.tap(422, 195);
  await waitForScene(page, 'StageIntro');
  expect(errors).toEqual([]);
  await page.close();
});

test('Sensei Studio saves a mission, reports mistakes and builds a targeted retry', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/');
  await waitForScene(page, 'Title');
  await clickGame(page, 780, 644);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button('Create mission').click();
  await page.locator('#name').fill('Moon training');
  await page.locator('#questions').fill('12/5');
  await expect(page.locator('#preview')).toContainText('whole answer');
  await page.locator('#questions').fill('7x4, 18/3');
  await page.locator('#world').selectOption('4');
  await page.locator('#boss').check();
  await page.locator('#reward').fill('Choose dinner');
  await button('Save & play').click();
  await waitForScene(page, 'Game');
  for (let i = 0; i < 2; i++) {
    await page.waitForFunction(index => {
      const { run } = (window as unknown as PlayState).__NINJA__.scene.getScene('Game');
      return run.phase === 'active' && run.problemIndex === index;
    }, i);
    const ghost = await page.evaluate(correct => {
      const { run } = (window as unknown as PlayState).__NINJA__.scene.getScene('Game');
      return run.ghosts.find(g => g.correct === correct)!;
    }, i === 1);
    await clickGame(page, ghost.x, ghost.y);
  }
  await waitForScene(page, 'Results');
  await page.waitForFunction(() => {
    const scene = (window as unknown as PlayState).__NINJA__.scene.getScene('Results');
    return (scene as unknown as {root:{y:number}}).root.y === 0;
  });
  await clickGame(page, 745, 590);
  await expect(page.locator('#detail')).toContainText('50% correct');
  await expect(page.locator('#detail')).toContainText('7 × 4 = 28');
  await button('Make a mission from missed questions').click();
  await expect(page.locator('#questions')).toHaveValue('7 × 4');
  await button('Save mission').click();
  await expect(page.locator('.mission')).toHaveCount(2);
  await page.reload();
  await waitForScene(page, 'Title');
  await clickGame(page, 640, 456);
  await expect(page.locator('.mission')).toHaveCount(2);
  await button('Sensei Studio').click();
  await button('Results').last().click();
  await expect(page.locator('#detail')).toContainText('Wrong ghost');
  expect(errors).toEqual([]);
});

test('Studio on a narrow landscape screen generates and edits a table mission', async ({ page }) => {
  await page.setViewportSize({width: 812, height: 375});
  await page.goto('/');
  await waitForScene(page, 'Title');
  await clickGame(page, 780, 644);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button('Create mission').click();
  await page.locator('#name').fill('Times tables');
  await page.locator('#operation').selectOption('÷');
  await page.locator('#count').fill('4');
  await button('Generate').click();
  await expect(page.locator('#questions')).toHaveValue(/÷/);
  await button('Save mission').click();
  await button('Edit').click();
  await page.locator('#name').fill('Division');
  await button('Save mission').click();
  await expect(page.locator('.mission h2')).toHaveText('Division');
  page.once('dialog', dialog => dialog.accept());
  await button('Delete').click();
  await expect(button('Create mission')).toBeVisible();
});

test('editing questions asks before discarding a result earned in another tab', async ({ page, context }) => {
  await page.goto('/');
  await waitForScene(page, 'Title');
  await clickGame(page, 780, 644);
  await page.getByText('Create mission', { exact: true }).click();
  await page.locator('#name').fill('Shared challenge');
  await page.locator('#count').fill('21');
  await page.locator('#questions').fill('3+2');
  await page.getByText('Save mission', { exact: true }).click();
  await page.getByText('Edit', { exact: true }).click();

  const player = await context.newPage();
  await player.goto('/');
  await waitForScene(player, 'Title');
  await clickGame(player, 640, 456);
  await player.getByRole('button', { name: 'Play' }).click();
  await waitForScene(player, 'Game');
  const target = await player.waitForFunction(() =>
    (window as unknown as PlayState).__NINJA__.scene.getScene('Game').run.correctGhost);
  const ghost = await target.jsonValue();
  if (!ghost) throw Error('No ghost');
  await clickGame(player, ghost.x, ghost.y);
  await waitForScene(player, 'Results');
  await player.close();

  await page.locator('#questions').fill('7+3');
  let warning = '';
  page.once('dialog', async dialog => {
    warning = dialog.message();
    await dialog.dismiss();
  });
  await page.getByText('Save mission', { exact: true }).click();
  expect(warning).toContain('clears earlier results');
  await page.reload();
  await waitForScene(page, 'Title');
  await clickGame(page, 780, 644);
  await page.getByRole('button', { name: 'Results' }).click();
  await expect(page.locator('#detail')).toContainText('3 + 2 = 5');
});

test('tapping the charged freeze label activates the companion without throwing', async ({ page }) => {
  await page.goto('/');
  await waitForScene(page, 'Title');
  await page.evaluate(() => {
    localStorage.setItem('ninja-mission/save', JSON.stringify({version: 1, stars: {'w1-s1': 1}}));
  });
  await page.reload();
  await waitForScene(page, 'Title');
  await clickGame(page, 640, 360);
  await waitForScene(page, 'WorldMap');
  await clickGame(page, 304, 470);
  await waitForScene(page, 'StageIntro');
  await page.keyboard.press('Enter');
  await waitForScene(page, 'Game');
  await page.waitForFunction(() => (window as unknown as PlayState).__NINJA__.scene.getScene('Game').run.phase === 'active');
  const ammo = await page.evaluate(() => {
    const { run } = (window as unknown as PlayState).__NINJA__.scene.getScene('Game');
    run.charge = 3;
    return run.ammo;
  });
  await clickGame(page, 101, 402);
  const result = await page.evaluate(() => {
    const { run } = (window as unknown as PlayState).__NINJA__.scene.getScene('Game');
    return { ammo: run.ammo, frozen: run.freezeMs > 0 };
  });
  expect(result).toEqual({ ammo, frozen: true });
});
