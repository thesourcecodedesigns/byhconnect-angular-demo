import {
  type Aisles,
  SEAT_FLOOR_WIDTH,
  maxSeatsPerRow,
  rowName,
  seatRow,
} from '../../core/data/seat-map-templates';
import { allUnits } from '../../core/data/layout-checks';
import type { Layout, LayoutFloor, LayoutUnit } from '../../core/models';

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

/** A gap between two seats with consecutive numbers is an aisle. A missing number is a removed seat. */
const aislesIn = (seats: LayoutUnit[]): Aisles => {
  const gaps = seats.filter((s, i) => {
    const next = seats[i + 1];
    return next && seatNumber(next) === seatNumber(s) + 1 && next.x > s.x + s.w;
  });
  return Math.min(2, gaps.length) as Aisles;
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
  names.forEach((row, i) =>
    floor.units.push(...seatRow(idPrefix, row, add.seats, add.aisles, add.tierId, start + i)),
  );
  floor.height = Math.max(
    floor.height,
    start + add.count + 1,
    ...floor.landmarks.map((l) => l.y + l.h + 1),
  );
};

/** Draws a row again with another size or aisle. Seats that stay keep their ID. */
export const redrawRow = (
  floor: LayoutFloor,
  idPrefix: string,
  row: SeatRow,
  change: { size?: number; aisles?: Aisles },
): void => {
  const aisles = change.aisles ?? row.aisles;
  const size = Math.max(
    1,
    Math.min(maxSeatsPerRow(aisles), Math.floor(change.size ?? row.size) || 1),
  );
  const ids = new Map(row.seats.map((s) => [s.label, s.unitId]));
  const seats = seatRow(idPrefix, row.row, size, aisles, row.tierId, row.y).map((s) => ({
    ...s,
    unitId: ids.get(s.label) ?? s.unitId,
  }));
  floor.units = [...floor.units.filter((u) => u.row !== row.row), ...seats];
};

/** A new empty stand on the same tier, with the pitch in front. */
export const newStand = (id: string, label: string, like: LayoutFloor): LayoutFloor => ({
  ...newLevel(id, label, like),
  landmarks: [{ id: 'stage', kind: 'stage', label: 'Pitch', x: 4, y: 1, w: 16, h: 3 }],
  stand: { ring: like.stand?.ring ?? 'lower', gate: '' },
});

/** The same rows under a new name. Every seat gets an ID of its own. */
export const copyStand = (id: string, label: string, from: LayoutFloor): LayoutFloor => {
  const copy = structuredClone(from);
  return {
    ...copy,
    id,
    label,
    units: copy.units.map((u) => ({ ...u, unitId: `${id}-${u.label}` })),
  };
};

/** Swaps a stand with the next one on its tier. 1 is clockwise and -1 is the other way. */
export const moveStand = (layout: Layout, id: string, step: 1 | -1): void => {
  const { floors } = layout;
  const ring = floors.find((f) => f.id === id)?.stand?.ring;
  const places = floors.flatMap((f, i) => (f.stand?.ring === ring ? [i] : []));
  const at = places.findIndex((i) => floors[i].id === id);
  const from = places[at];
  const to = places[(at + step + places.length) % places.length];
  [floors[from], floors[to]] = [floors[to], floors[from]];
};

export const newLevel = (id: string, label: string, like: LayoutFloor): LayoutFloor => ({
  id,
  label,
  width: SEAT_FLOOR_WIDTH,
  height: 14,
  landmarks: [],
  sections: structuredClone(like.sections),
  units: [],
});
