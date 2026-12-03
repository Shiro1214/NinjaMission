import { expect, test } from '@playwright/test';

type SceneProbe = { __NINJA__?: { scene: { isActive(key: string): boolean } } };

test('the game boots to the title screen without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });

  await page.goto('/');
  await expect(page.locator('#game canvas')).toBeVisible();
  await page.waitForFunction(() => (window as unknown as SceneProbe).__NINJA__?.scene.isActive('Title') === true);
  expect(errors).toEqual([]);
});
