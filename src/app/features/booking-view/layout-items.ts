import { boxesOverlap } from '../../core/data/layout-checks';
import { newId } from '../../core/ids';
import type { Box, Landmark, LandmarkKind, LayoutFloor } from '../../core/models';

export const LANDMARKS: { kind: LandmarkKind; label: string; w: number; h: number }[] = [
  { kind: 'entrance', label: 'Entrance', w: 6, h: 1 },
  { kind: 'bar', label: 'Bar', w: 8, h: 3 },
  { kind: 'window', label: 'Windows', w: 12, h: 2 },
  { kind: 'pool', label: 'Pool', w: 12, h: 5 },
  { kind: 'stage', label: 'Stage', w: 10, h: 4 },
  { kind: 'lobby', label: 'Lobby', w: 8, h: 4 },
  { kind: 'kitchen', label: 'Kitchen', w: 8, h: 4 },
  { kind: 'restroom', label: 'Restrooms', w: 5, h: 3 },
];

export const keepInside = (item: Box, floor: LayoutFloor): void => {
  item.x = Math.max(0, Math.min(item.x, floor.width - item.w));
  item.y = Math.max(0, Math.min(item.y, floor.height - item.h));
};

/** The first clear space with a one-square gap. The floor grows when it is full. */
export const freeSpot = (floor: LayoutFloor, w: number, h: number): { x: number; y: number } => {
  const items = [...floor.units, ...floor.landmarks];
  for (let y = 1; ; y++) {
    if (y + h > floor.height) floor.height = y + h + 1;
    for (let x = 1; x + w <= floor.width; x++) {
      if (!items.some((i) => boxesOverlap({ x: x - 1, y: y - 1, w: w + 2, h: h + 2 }, i)))
        return { x, y };
    }
  }
};

export const newLandmark = (floor: LayoutFloor, kind: LandmarkKind): Landmark => {
  const { label, w, h } = LANDMARKS.find((l) => l.kind === kind)!;
  return { id: newId('l'), kind, label, w, h, ...freeSpot(floor, w, h) };
};

export const resizeItem = (item: Box, floor: LayoutFloor, size: Partial<Box>): void => {
  Object.assign(item, size);
  item.w = Math.max(1, Math.min(floor.width, Math.floor(item.w) || 1));
  item.h = Math.max(1, Math.min(floor.height, Math.floor(item.h) || 1));
  keepInside(item, floor);
};

export const turnItem = (item: Box, floor: LayoutFloor): void =>
  resizeItem(item, floor, { w: item.h, h: item.w });
