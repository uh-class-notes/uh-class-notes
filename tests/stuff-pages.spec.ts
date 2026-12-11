import { expect, test } from '@playwright/test';

for (const path of [
  '/admin',
  '/classes',
  '/classes/add',
  '/create',
  '/notes/1/edit',
  '/yournote',
]) {
  test(`${path} requires a signed-in user`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/auth\/signin$/);
  });
}
