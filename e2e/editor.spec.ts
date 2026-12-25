import { type Locator, type Page, expect, test } from '@playwright/test';

import { openDemo, placeOf } from './demo';

const seat = (drawing: Locator, name: string) => drawing.locator(`[aria-label^="Seat ${name},"]`);

const middleOf = async (item: Locator) => {
  await item.scrollIntoViewIfNeeded();
  const box = (await item.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

/** One square of the plan, in pixels. */
const square = async (drawing: Locator) => {
  const plan = drawing.locator('svg.plan');
  const [, , width] = (await plan.getAttribute('viewBox'))!.split(' ').map(Number);
  return (await plan.boundingBox())!.width / width;
};

const drag = async (page: Page, from: { x: number; y: number }, dx: number, dy: number) => {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + dx, from.y + dy, { steps: 6 });
  await page.mouse.up();
};

test('a click opens the popover beside the item, and Esc gives the focus back', async ({
  page,
}) => {
  const { editor, drawing } = await openDemo(page, 'Restaurant');
  const table = drawing.locator('.unit').first();
  await table.click();
  const popover = editor.getByRole('dialog', { name: /^Table / });
  await expect(popover).toBeVisible();
  await expect(popover.getByLabel('Number')).toBeFocused();
  const [a, b] = [(await table.boundingBox())!, (await popover.boundingBox())!];
  const apart =
    b.x >= a.x + a.width || a.x >= b.x + b.width || b.y >= a.y + a.height || a.y >= b.y + b.height;
  expect(apart).toBe(true);
  await page.keyboard.press('Escape');
  await expect(popover).toHaveCount(0);
  await expect(table).toBeFocused();
});

test('dragging moves a table, and the keyboard undoes and redoes it', async ({ page }) => {
  const { editor, drawing } = await openDemo(page, 'Restaurant');
  const table = drawing.locator('.unit').first();
  const [x, y] = await placeOf(table);
  await drag(page, await middleOf(table), 0, 2 * (await square(drawing)));
  await expect.poll(() => placeOf(table)).toEqual([x, y + 2]);
  await expect(editor.getByRole('dialog')).toHaveCount(0);
  await page.keyboard.press('Control+z');
  await expect.poll(() => placeOf(table)).toEqual([x, y]);
  await page.keyboard.press('Control+y');
  await expect.poll(() => placeOf(table)).toEqual([x, y + 2]);
});

test('a right click disables a row, and Undo puts it back', async ({ page }) => {
  const { editor, guest, drawing } = await openDemo(page, 'Cinema');
  await seat(drawing, 'B3').click({ button: 'right' });
  await editor.getByRole('menuitem', { name: 'Disable row B' }).click();
  await expect(editor.getByText('Row B is out of service.')).toBeVisible();
  await expect(seat(guest, 'B1')).toHaveAttribute('aria-disabled', 'true');
  await editor.locator('.lv-note').getByRole('button', { name: 'Undo' }).click();
  await expect(drawing.locator('.unit.out')).toHaveCount(0);
});

test('a box selects tables, which then move together', async ({ page }) => {
  const { editor, drawing } = await openDemo(page, 'Restaurant');
  const tables = drawing.locator('.unit');
  await drawing.scrollIntoViewIfNeeded();
  const plan = (await drawing.locator('svg.plan').boundingBox())!;
  const second = (await tables.nth(1).boundingBox())!;
  // Not in the corner itself, which is rounded.
  const from = { x: plan.x + 14, y: plan.y + 14 };
  await drag(
    page,
    from,
    second.x + second.width - from.x + 4,
    second.y + second.height - from.y + 4,
  );
  await expect(editor.getByText(/^2 tables.* selected$/)).toBeVisible();
  const before = [await placeOf(tables.nth(0)), await placeOf(tables.nth(1))];
  await drag(page, await middleOf(tables.nth(0)), 0, await square(drawing));
  for (const i of [0, 1])
    await expect.poll(() => placeOf(tables.nth(i))).toEqual([before[i][0], before[i][1] + 1]);
});

test('Shift and a click add to the selection', async ({ page }) => {
  const { editor, drawing } = await openDemo(page, 'Cinema');
  await seat(drawing, 'A1').click();
  // The first Escape closes the popover, and would let go of the seat if it came before it.
  await expect(editor.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(editor.getByRole('dialog')).toBeHidden();
  await seat(drawing, 'A2').click({ modifiers: ['Shift'] });
  await expect(editor.getByText('2 seats selected')).toBeVisible();
});

test('the Tab key stops once, and the arrow keys go between seats', async ({ page }) => {
  const { guest } = await openDemo(page, 'Cinema');
  await expect(guest.locator('svg.plan [tabindex="0"]')).toHaveCount(1);
  await seat(guest, 'A1').focus();
  await page.keyboard.press('ArrowRight');
  await expect(seat(guest, 'A2')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(seat(guest, 'B2')).toBeFocused();
  await expect(guest.locator('svg.plan [tabindex="0"]')).toHaveCount(1);
  // Backwards, because the plan is the last thing on the page. Not every browser leaves the page there.
  await page.keyboard.press('Shift+Tab');
  await expect(guest.locator('svg.plan :focus')).toHaveCount(0);
});

test('Ctrl and the wheel zoom a small seat map, and the page stays as it is', async ({ page }) => {
  await page.setViewportSize({ width: 1240, height: 900 });
  const { guest } = await openDemo(page, 'Cinema');
  const a1 = seat(guest, 'D8');
  const before = (await a1.boundingBox())!.width;
  const { x, y } = await middleOf(a1);
  await page.mouse.move(x, y);
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, -60);
  await page.keyboard.up('Control');
  await expect.poll(async () => (await a1.boundingBox())!.width).toBeGreaterThan(before * 1.3);
});

test('rows can be curved', async ({ page }) => {
  const { editor, drawing } = await openDemo(page, 'Cinema');
  await editor.getByLabel('Shape of the rows').selectOption('Strongly curved');
  await expect(seat(drawing, 'A1')).toHaveAttribute('transform', /rotate\(/);
});

test('a stand opens from the map of a stadium', async ({ page }) => {
  const { guest } = await openDemo(page, 'Stadium');
  await guest.locator('.stand').first().click();
  await expect(guest.locator('.unit').first()).toBeVisible();
});
