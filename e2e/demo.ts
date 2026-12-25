import { type Locator, type Page, expect } from '@playwright/test';

/** Opens the demo of the layout library with one category. */
export const openDemo = async (page: Page, category: string) => {
  await page.goto('/layout-demo');
  await page.getByRole('button', { name: category, exact: true }).click();
  const editor = page.getByRole('region', { name: 'Partner editor' });
  const guest = page.getByRole('region', { name: 'Guest view' });
  await expect(guest.locator('[data-item]').first()).toBeVisible();
  return { editor, guest, drawing: editor.locator('.lv-canvas') };
};

/** Where an item is on the plan. */
export const placeOf = async (item: Locator): Promise<number[]> => {
  const moved = (await item.getAttribute('transform'))!.match(/translate\(([-\d.]+) ([-\d.]+)\)/)!;
  return [Number(moved[1]), Number(moved[2])];
};
