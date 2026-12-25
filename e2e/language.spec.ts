import { expect, test } from '@playwright/test';

import { chooseLanguage, openDemo } from './demo';

test('the layout tools follow the chosen language, also after the page loads again', async ({
  page,
}) => {
  await openDemo(page, 'Restaurant');
  const undo = (name: string) => page.getByRole('button', { name, exact: true });
  await expect(undo('Undo')).toBeVisible();

  await chooseLanguage(page, 'English', 'हिन्दी');
  await expect(undo('पूर्ववत करें')).toBeVisible();
  await page.reload();
  await expect(undo('पूर्ववत करें')).toBeVisible();

  await chooseLanguage(page, 'हिन्दी', 'മലയാളം');
  await expect(undo('പഴയപടിയാക്കുക')).toBeVisible();

  await chooseLanguage(page, 'മലയാളം', 'English');
  await expect(undo('Undo')).toBeVisible();
});
