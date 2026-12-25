import { expect, test } from '@playwright/test';

import { openDemo } from './demo';

test('seats that are too small to tap can be zoomed, tapped and shown whole again', async ({
  page,
}) => {
  const { guest } = await openDemo(page, 'Cinema');
  const seat = guest.locator('[aria-label^="Seat F8,"]');
  const width = async () => (await seat.boundingBox())!.width;
  const small = await width();
  expect(small).toBeLessThan(24);
  const zoomIn = guest.getByRole('button', { name: 'Zoom in' });
  await zoomIn.tap();
  await zoomIn.tap();
  await expect.poll(width).toBeGreaterThan(24);
  await seat.tap();
  await expect(seat).toHaveAttribute('aria-pressed', 'true');
  await guest.getByRole('button', { name: 'Fit to screen' }).tap();
  await expect.poll(width).toBeCloseTo(small, 0);
});

test('a partner gets a list instead of the drawing', async ({ page }) => {
  const { editor, drawing } = await openDemo(page, 'Cinema');
  await expect(drawing).toHaveCount(0);
  await editor.getByRole('button', { name: /^Row A/ }).tap();
  await expect(editor.getByRole('button', { name: 'Remove row A' })).toBeVisible();
});
