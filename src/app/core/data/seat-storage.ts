import { readLayout } from '@byh/layout';

import type { Layout, LayoutUnit, SeatMap } from '../models';
import type { DbState } from './seed.data';

/** ID, label, row, tier, x and y. Every other field of a seat is always the same. */
type PackedSeat = [string, string, string, string, number, number];

const isPlainSeat = (u: LayoutUnit): boolean =>
  u.shape === 'seat' && !!u.row && u.seats === 1 && u.w === 1 && u.h === 1 && u.rotation === 0;

const pack = (layout: Layout) => ({
  ...layout,
  floors: layout.floors.map(({ units, ...floor }) =>
    units.every(isPlainSeat)
      ? {
          ...floor,
          packed: units.map((u): PackedSeat => [u.unitId, u.label, u.row!, u.sectionId, u.x, u.y]),
        }
      : { ...floor, units },
  ),
});

const unpack = (layout: ReturnType<typeof pack>): Layout => ({
  ...layout,
  floors: layout.floors.map((floor) => {
    if (!('packed' in floor)) return floor;
    const { packed, ...rest } = floor;
    return {
      ...rest,
      units: packed.map(([unitId, label, row, sectionId, x, y]): LayoutUnit => ({
        unitId,
        label,
        row,
        sectionId,
        shape: 'seat',
        seats: 1,
        x,
        y,
        w: 1,
        h: 1,
        rotation: 0,
      })),
    };
  }),
});

const packMap = (m: SeatMap) => ({
  ...m,
  draft: pack(m.draft),
  versions: m.versions.map((v) => ({ ...v, layout: pack(v.layout) })),
});

/** A stadium has thousands of seats, and the browser keeps only about 5 MB. This saves two thirds. */
export const packSeats = (state: DbState) => ({
  ...state,
  seatMaps: state.seatMaps.map(packMap),
});

export const unpackSeats = (state: ReturnType<typeof packSeats>): DbState => ({
  ...state,
  seatMaps: state.seatMaps.map((m) => ({
    ...m,
    draft: unpack(m.draft),
    versions: m.versions.map((v) => ({ ...v, layout: unpack(v.layout) })),
  })),
});

/** Checks every saved drawing and upgrades old ones. Throws when one cannot be read. */
export const readDrawings = (state: DbState): DbState => {
  const read = (saved: Layout): Layout => {
    const result = readLayout(saved);
    if (!result.ok) throw new Error(`A saved layout is ${result.reason} at ${result.at}.`);
    return result.layout;
  };
  const all = <T extends { draft: Layout; versions: { layout: Layout }[] }>(list: T[]): T[] =>
    list.map((x) => ({
      ...x,
      draft: read(x.draft),
      versions: x.versions.map((v) => ({ ...v, layout: read(v.layout) })),
    }));
  return { ...state, seatMaps: all(state.seatMaps), views: all(state.views) };
};
