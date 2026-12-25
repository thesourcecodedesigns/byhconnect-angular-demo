import type { Box, Landmark, LandmarkKind, LayoutFloor } from './format';
import { newId } from './ids';

/** A landmark a partner can add, with the size it starts with. */
export interface LandmarkChoice {
  kind: LandmarkKind;
  label: string;
  w: number;
  h: number;
}

export const landmarks = (): readonly LandmarkChoice[] => [
  { kind: 'entrance', label: $localize`:@@layout.landmark.entrance:Entrance`, w: 6, h: 1 },
  { kind: 'bar', label: $localize`:@@layout.landmark.bar:Bar`, w: 8, h: 3 },
  { kind: 'window', label: $localize`:@@layout.landmark.window:Windows`, w: 12, h: 2 },
  { kind: 'pool', label: $localize`:@@layout.landmark.pool:Pool`, w: 12, h: 5 },
  { kind: 'stage', label: $localize`:@@layout.landmark.stage:Stage`, w: 10, h: 4 },
  { kind: 'lobby', label: $localize`:@@layout.landmark.lobby:Lobby`, w: 8, h: 4 },
  { kind: 'kitchen', label: $localize`:@@layout.landmark.kitchen:Kitchen`, w: 8, h: 4 },
  { kind: 'restroom', label: $localize`:@@layout.landmark.restroom:Restrooms`, w: 5, h: 3 },
];

export const boxesOverlap = (a: Box, b: Box): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export const keepInside = (item: Box, floor: LayoutFloor): void => {
  item.x = Math.max(0, Math.min(item.x, floor.width - item.w));
  item.y = Math.max(0, Math.min(item.y, floor.height - item.h));
};

/** The first clear space with a one-square gap. The floor grows when it is full. */
export const freeSpot = (floor: LayoutFloor, w: number, h: number): { x: number; y: number } => {
  const items = [...floor.units, ...floor.landmarks];
  for (let y = 1; ; y++) {
    if (y + h > floor.height) floor.height = y + h + 1;
    // Something as wide as the floor has no gap at its sides.
    for (let x = Math.max(0, Math.min(1, floor.width - w)); x === 0 || x + w <= floor.width; x++) {
      if (!items.some((i) => boxesOverlap({ x: x - 1, y: y - 1, w: w + 2, h: h + 2 }, i)))
        return { x, y };
    }
  }
};

/** Moves several items at once. Seats move with their row, which is called `row:` and its letter. */
export const moveItems = (
  floor: LayoutFloor,
  ids: readonly string[],
  dx: number,
  dy: number,
): void => {
  const moving = new Set(ids);
  const items = [
    ...floor.units.filter((u) => moving.has(u.row ? `row:${u.row}` : u.unitId)),
    ...floor.landmarks.filter((l) => moving.has(l.id)),
  ];
  for (const item of items) {
    item.x += dx;
    item.y += dy;
  }
};

export type Edge = 'left' | 'right' | 'top' | 'bottom';

/** Puts items in one line along an edge of the outermost one. */
export const alignItems = (items: readonly Box[], edge: Edge): void => {
  const left = Math.min(...items.map((i) => i.x));
  const right = Math.max(...items.map((i) => i.x + i.w));
  const top = Math.min(...items.map((i) => i.y));
  const bottom = Math.max(...items.map((i) => i.y + i.h));
  for (const item of items) {
    if (edge === 'left') item.x = left;
    else if (edge === 'right') item.x = right - item.w;
    else if (edge === 'top') item.y = top;
    else item.y = bottom - item.h;
  }
};

export const newLandmark = (floor: LayoutFloor, choice: LandmarkChoice): Landmark => ({
  id: newId('l'),
  ...choice,
  ...freeSpot(floor, choice.w, choice.h),
});

export const resizeItem = (item: Box, floor: LayoutFloor, size: Partial<Box>): void => {
  Object.assign(item, size);
  item.w = Math.max(1, Math.min(floor.width, Math.floor(item.w) || 1));
  item.h = Math.max(1, Math.min(floor.height, Math.floor(item.h) || 1));
  keepInside(item, floor);
};

export const turnItem = (item: Box, floor: LayoutFloor): void =>
  resizeItem(item, floor, { w: item.h, h: item.w });
