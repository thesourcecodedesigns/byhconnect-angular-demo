import { expect, test } from '@playwright/test';

import { openDemo } from './demo';

test('the layout tools follow the chosen language, also after the page loads again', async ({
  page,
}) => {
  await openDemo(page, 'Restaurant');
  const undo = (name: string) => page.getByRole('button', { name, exact: true });
  await expect(undo('Undo')).toBeVisible();

  await page.getByLabel('Language of the tools').selectOption('हिन्दी');
  await expect(undo('पूर्ववत करें')).toBeVisible();
  await page.reload();
  await expect(undo('पूर्ववत करें')).toBeVisible();

  await page.getByLabel('Language of the tools').selectOption('മലയാളം');
  await expect(undo('പഴയപടിയാക്കുക')).toBeVisible();

  await page.getByLabel('Language of the tools').selectOption('English');
  await expect(undo('Undo')).toBeVisible();
});
