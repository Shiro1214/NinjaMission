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
  await clickGame(page, 640, 500); // Practice
  await waitForScene(page, 'PracticeSetup');
  await clickGame(page, 100, 60); // Back
  await waitForScene(page, 'Title');
  await clickGame(page, 890, 500); // Dojo
  await waitForScene(page, 'Dojo');
  expect(errors).toEqual([]);
});
