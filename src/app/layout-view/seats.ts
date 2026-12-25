import type { LayoutUnit } from '../core/models';

export interface SeatMark {
  x: number;
  y: number;
}

/** The gap between a unit's edge and its table top, where the chairs sit. */
export const SEAT_GAP = 0.62;
export const SEAT_SIZE = 0.9;

/** Centre points of the chairs around a table, relative to the unit's top left corner. */
export const seatMarks = (u: Pick<LayoutUnit, 'w' | 'h' | 'seats' | 'shape'>): SeatMark[] => {
  const count = Math.min(Math.max(0, Math.floor(u.seats)), 24);
  if (u.shape === 'round') {
    const rx = u.w / 2 - SEAT_SIZE / 2;
    const ry = u.h / 2 - SEAT_SIZE / 2;
    return Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * 2 * Math.PI - Math.PI / 2;
      return { x: u.w / 2 + rx * Math.cos(angle), y: u.h / 2 + ry * Math.sin(angle) };
    });
  }
  // Chairs go on the longer sides first. Square tables with four or more use all sides.
  const near = SEAT_SIZE / 2;
  const ends = u.shape === 'square' && count >= 4 ? 2 : 0;
  const alongCount = count - ends;
  const first = Math.ceil(alongCount / 2);
  const spread = (n: number, length: number): number[] =>
    Array.from({ length: n }, (_, i) => (length * (i + 1)) / (n + 1));
  const horizontal = u.w >= u.h;
  const place = (along: number, far: boolean): SeatMark =>
    horizontal
      ? { x: along, y: far ? u.h - near : near }
      : { x: far ? u.w - near : near, y: along };
  const length = horizontal ? u.w : u.h;
  const marks = [
    ...spread(first, length).map((a) => place(a, false)),
    ...spread(alongCount - first, length).map((a) => place(a, true)),
  ];
  if (ends) {
    marks.push(
      horizontal ? { x: near, y: u.h / 2 } : { x: u.w / 2, y: near },
      horizontal ? { x: u.w - near, y: u.h / 2 } : { x: u.w / 2, y: u.h - near },
    );
  }
  return marks;
};
