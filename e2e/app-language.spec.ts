import { expect, test } from '@playwright/test';

import { chooseLanguage } from './demo';

test('the whole app follows the chosen language, also after signing in and loading again', async ({
  page,
}) => {
  await page.goto('/sign-in');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-IN');

  await chooseLanguage(page, 'English', 'हिन्दी');
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
  await expect(page.getByRole('heading', { name: 'डेमो अकाउंट चुनें' })).toBeVisible();

  await page.getByRole('button', { name: /Anjali Nair/ }).click();
  await expect(page.getByRole('link', { name: /^बुकिंग/ }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole('link', { name: /^बुकिंग/ }).first()).toBeVisible();

  await chooseLanguage(page, 'हिन्दी', 'മലയാളം');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ml');
  await expect(page.getByRole('link', { name: /^ബുക്കിംഗുകൾ/ }).first()).toBeVisible();

  await chooseLanguage(page, 'മലയാളം', 'English');
  await expect(page.getByRole('link', { name: /^Bookings/ }).first()).toBeVisible();
});
