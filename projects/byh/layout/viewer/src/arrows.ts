import type { Box } from '@byh/layout';

export interface Stop extends Box {
  id: string;
}

const middle = (s: Stop): number => s.x + s.w / 2;

/** The item nearest to this one in the next line above or below. */
const vertical = (stops: readonly Stop[], from: Stop, down: boolean): Stop | undefined => {
  const gap = (s: Stop) => (down ? s.y - (from.y + from.h) : from.y - (s.y + s.h));
  const beyond = stops.filter((s) => s !== from && gap(s) >= 0);
  const next = Math.min(...beyond.map(gap));
  const away = (s: Stop) => Math.abs(middle(s) - middle(from));
  return beyond.filter((s) => gap(s) < next + 1).sort((a, b) => away(a) - away(b))[0];
};

/**
 * Where a key goes from one item. Left and right go through every item in reading order, so all of them can be
 * reached. Home and End go to the ends of the line, or with Ctrl to the first and the last item.
 */
export const stopAfter = (
  key: string,
  stops: readonly Stop[],
  id: string,
  ctrl = false,
): string | undefined => {
  const order = [...stops].sort((a, b) => a.y - b.y || a.x - b.x);
  const at = order.findIndex((s) => s.id === id);
  if (at < 0) return undefined;
  const line = ctrl ? order : order.filter((s) => s.y === order[at].y);
  switch (key) {
    case 'ArrowLeft':
      return order[at - 1]?.id;
    case 'ArrowRight':
      return order[at + 1]?.id;
    case 'ArrowUp':
      return vertical(order, order[at], false)?.id;
    case 'ArrowDown':
      return vertical(order, order[at], true)?.id;
    case 'Home':
      return line[0].id;
    case 'End':
      return line.at(-1)!.id;
    default:
      return undefined;
  }
};

/** Moves the focus to an item of a drawing, which has its ID in `data-item`. */
export const focusItem = (drawing: Element, id: string | undefined): void => {
  const items = drawing.querySelectorAll<SVGElement>('[data-item]');
  [...items].find((i) => i.dataset['item'] === id)?.focus();
};

/** The ID of the item that this event happened in. */
export const itemOf = (event: Event): string | null =>
  (event.target as Element).closest<SVGElement>('[data-item]')?.dataset['item'] ?? null;
