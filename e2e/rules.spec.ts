import { expect, test } from '@playwright/test';

test('an owner changes a price, switches a rule off, and finds both after a reload', async ({
  page,
}) => {
  await page.goto('/sign-in');
  await page.getByRole('button', { name: /Anjali/ }).click();
  await page.waitForURL('**/today');
  await page.goto('/rules');
  const share = page.getByLabel('Each hour, of the nightly rate');
  const save = page.getByRole('button', { name: 'Save changes' });
  await expect(share).toHaveValue('10');
  await expect(save).toBeDisabled();

  await share.fill('0');
  await expect(page.getByText('Enter a whole percentage from 1 to 100.')).toBeVisible();
  await expect(save).toBeDisabled();
  await share.fill('5');
  await page.getByRole('switch', { name: 'Extra nights' }).click();
  await expect(page.getByLabel('At most, at once')).toHaveCount(0);
  await save.click();
  await expect(save).toBeDisabled();

  await page.reload();
  await expect(share).toHaveValue('5');
  await expect(page.getByRole('switch', { name: 'Extra nights' })).not.toBeChecked();
});
