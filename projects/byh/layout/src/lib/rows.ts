import { DEFAULT_LIMITS } from './checks';
import type { Layout, LayoutFloor, LayoutUnit } from './format';
import { allUnits } from './units';

export const SEAT_FLOOR_WIDTH = 24;

/** Row names in order: A to Z, then AA, AB and so on. */
export const rowName = (index: number): string =>
  (index >= 26 ? rowName(Math.floor(index / 26) - 1) : '') + String.fromCharCode(65 + (index % 26));

export type Aisles = 0 | 1 | 2;

/** One aisle is two squares wide in the middle. Two aisles are one square each. */
const aisleSpace = (aisles: Aisles): number => (aisles ? 2 : 0);

/** The longest row that fits on a plan of this width. A longer one makes the plan wider. */
export const maxSeatsPerRow = (aisles: Aisles, width = SEAT_FLOOR_WIDTH): number =>
  width - aisleSpace(aisles);

/** Makes the plan wide enough for a row, and keeps everything on it in the middle. */
const widenFor = (floor: LayoutFloor, seats: number, aisles: Aisles): void => {
  if (seats <= maxSeatsPerRow(aisles, floor.width)) return;
  // One square at each side for the row letters. An even step keeps everything on whole squares.
  const missing = seats + aisleSpace(aisles) + 2 - floor.width;
  const side = Math.ceil(missing / 2);
  floor.width += side * 2;
  for (const item of [...floor.units, ...floor.landmarks]) item.x += side;
};

/** A centred row of numbered seats. */
export const seatRow = (
  idPrefix: string,
  row: string,
  count: number,
  aisles: Aisles,
  sectionId: string,
  y: number,
  width = SEAT_FLOOR_WIDTH,
): LayoutUnit[] => {
  const start = (width - count - aisleSpace(aisles)) / 2;
  const breaks =
    aisles === 1
      ? [{ after: Math.ceil(count / 2), by: 2 }]
      : aisles === 2
        ? [
            { after: Math.round(count / 4), by: 1 },
            { after: count - Math.round(count / 4), by: 1 },
          ]
        : [];
  return Array.from({ length: count }, (_, i) => ({
    unitId: `${idPrefix}-${row}${i + 1}`,
    label: `${row}${i + 1}`,
    row,
    sectionId,
    shape: 'seat' as const,
    seats: 1,
    x: start + i + breaks.filter((b) => i >= b.after).reduce((sum, b) => sum + b.by, 0),
    y,
    w: 1,
    h: 1,
    rotation: 0 as const,
  }));
};

/** One row of seats, as the seat map editor shows it. */
export interface SeatRow {
  row: string;
  tierId: string;
  seats: LayoutUnit[];
  /** Seats the row was drawn with, counting any that were taken out since. */
  size: number;
  aisles: Aisles;
  y: number;
}

const seatNumber = (seat: LayoutUnit): number => Number(seat.label.slice(seat.row!.length));

/** A gap is an aisle when it is wider than the seats that were removed from it. */
const aislesIn = (seats: LayoutUnit[]): Aisles => {
  const gaps = seats.filter((s, i) => {
    const next = seats[i + 1];
    return next && next.x - s.x > seatNumber(next) - seatNumber(s);
  });
  return Math.min(2, gaps.length) as Aisles;
};

/** The numbers of the seats that were removed from a row. */
export const removedSeats = (row: SeatRow): number[] => {
  const left = new Set(row.seats.map(seatNumber));
  return Array.from({ length: row.size }, (_, i) => i + 1).filter((n) => !left.has(n));
};

export const rowsOf = (floor: LayoutFloor): SeatRow[] => {
  const rows = new Map<string, LayoutUnit[]>();
  for (const u of floor.units) rows.set(u.row!, [...(rows.get(u.row!) ?? []), u]);
  return [...rows]
    .map(([row, list]) => {
      const seats = list.sort((a, b) => seatNumber(a) - seatNumber(b));
      return {
        row,
        tierId: seats[0].sectionId,
        seats,
        size: seatNumber(seats.at(-1)!),
        aisles: aislesIn(seats),
        y: seats[0].y,
      };
    })
    .sort((a, b) => a.y - b.y);
};

/** The next row names nobody uses on any level. A stand of a stadium has its own row names. */
export const freeRowNames = (layout: Layout, count: number): string[] => {
  const used = new Set(allUnits(layout).map((u) => u.row));
  const out: string[] = [];
  for (let i = 0; out.length < count; i++) if (!used.has(rowName(i))) out.push(rowName(i));
  return out;
};

export interface NewRows {
  count: number;
  seats: number;
  aisles: Aisles;
  tierId: string;
}

/** Adds rows behind the last one. Landmarks further back move to make room. */
export const addRows = (
  floor: LayoutFloor,
  layout: Layout,
  idPrefix: string,
  add: NewRows,
): void => {
  const last = rowsOf(floor).at(-1);
  const front = floor.landmarks.filter((l) => l.kind === 'stage').map((l) => l.y + l.h);
  // A new tier leaves room for its name above the first row.
  const start = last
    ? last.y + 1 + (last.tierId === add.tierId ? 0 : 2)
    : Math.max(0, ...front) + 2;
  const names = freeRowNames(floor.stand ? { ...layout, floors: [floor] } : layout, add.count);
  for (const l of floor.landmarks) {
    const inFront = last ? l.y <= last.y : l.kind === 'stage';
    if (!inFront && l.y < start + add.count + 2) l.y = start + add.count + 2;
  }
  widenFor(floor, add.seats, add.aisles);
  names.forEach((row, i) =>
    floor.units.push(
      ...seatRow(idPrefix, row, add.seats, add.aisles, add.tierId, start + i, floor.width),
    ),
  );
  floor.height = Math.max(
    floor.height,
    start + add.count + 1,
    ...floor.landmarks.map((l) => l.y + l.h + 1),
  );
};

/** A row as it was drawn at first: in the middle, with every seat. */
const plainRow = (
  floor: LayoutFloor,
  idPrefix: string,
  { row, tierId, y }: SeatRow,
  size: number,
  aisles: Aisles,
): LayoutUnit[] => seatRow(idPrefix, row, size, aisles, tierId, y, floor.width);

/** How far a row was moved to the side. */
const movedBy = (floor: LayoutFloor, row: SeatRow): number => {
  const [first] = row.seats;
  return first.x - plainRow(floor, '', row, row.size, row.aisles)[seatNumber(first) - 1].x;
};

/** Moves the seats of a row to the side, but not off the plan. */
const shifted = (floor: LayoutFloor, seats: LayoutUnit[], by: number): LayoutUnit[] => {
  const last = seats.at(-1)!;
  const step = Math.max(-seats[0].x, Math.min(by, floor.width - last.x - last.w));
  return seats.map((s) => ({ ...s, x: s.x + step }));
};

/**
 * Draws a row again with another size or aisle. Seats that stay keep their ID, removed seats stay removed, and
 * a row that was moved stays where it is. `restore` puts the removed seats back.
 */
export const redrawRow = (
  floor: LayoutFloor,
  idPrefix: string,
  row: SeatRow,
  change: { size?: number; aisles?: Aisles; restore?: boolean },
  most = DEFAULT_LIMITS.seatMap.seatsPerRow,
): void => {
  const aisles = change.aisles ?? row.aisles;
  const size = Math.max(1, Math.min(most, Math.floor(change.size ?? row.size) || 1));
  widenFor(floor, size, aisles);
  const ids = new Map(row.seats.map((s) => [s.label, s.unitId]));
  const removed = new Set(change.restore ? [] : removedSeats(row));
  const all = shifted(floor, plainRow(floor, idPrefix, row, size, aisles), movedBy(floor, row));
  const kept = all.filter((s) => !removed.has(seatNumber(s)));
  // A row that would have no seats left gets all of them back.
  const seats = (kept.length ? kept : all).map((s) => ({
    ...s,
    unitId: ids.get(s.label) ?? s.unitId,
  }));
  floor.units = [...floor.units.filter((u) => u.row !== row.row), ...seats];
};

/** Copies rows behind the last one, under the next free names. Gives the IDs of the new seats. */
export const copyRows = (
  floor: LayoutFloor,
  layout: Layout,
  idPrefix: string,
  names: readonly string[],
): string[] =>
  rowsOf(floor)
    .filter((r) => names.includes(r.row))
    .flatMap((from) => {
      const { size: seats, aisles, tierId } = from;
      const by = movedBy(floor, from);
      addRows(floor, layout, idPrefix, { count: 1, seats, aisles, tierId });
      const { row, seats: drawn } = rowsOf(floor).at(-1)!;
      const removed = new Set(removedSeats(from));
      const copy = shifted(floor, drawn, by).filter((s) => !removed.has(seatNumber(s)));
      floor.units = [...floor.units.filter((u) => u.row !== row), ...copy];
      return copy.map((s) => s.unitId);
    });

export const newLevel = (id: string, label: string, like: LayoutFloor): LayoutFloor => ({
  id,
  label,
  width: SEAT_FLOOR_WIDTH,
  height: 14,
  landmarks: [],
  sections: structuredClone(like.sections),
  units: [],
});
