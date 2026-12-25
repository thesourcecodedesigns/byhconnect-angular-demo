import type { Landmark, Layout, LayoutFloor, LayoutUnit, UnitShape } from '../models';

export interface LayoutTemplate {
  id: string;
  name: string;
  hint: string;
  build: (idPrefix: string) => Layout;
}

const unit = (
  prefix: string,
  label: string,
  sectionId: string,
  seats: number,
  x: number,
  y: number,
  shape: UnitShape = 'square',
  w = 4,
  h = 4,
): LayoutUnit => ({
  unitId: `${prefix}-u${label}`,
  label,
  sectionId,
  shape,
  seats,
  x,
  y,
  w,
  h,
  rotation: 0,
});

const mark = (
  id: string,
  kind: Landmark['kind'],
  label: string,
  x: number,
  y: number,
  w: number,
  h: number,
): Landmark => ({
  id,
  kind,
  label,
  x,
  y,
  w,
  h,
});

const layout = (floors: LayoutFloor[]): Layout => ({
  schemaVersion: 1,
  viewType: 'tablePlan',
  floors,
});

const SECTIONS = [
  { id: 'premium', label: 'Premium section' },
  { id: 'standard', label: 'Standard section' },
];

/** One Amber Table floor: a landmark at the back, four premium tables, eight standard ones. */
const amberFloor = (prefix: string, floor: number, back: Landmark): LayoutFloor => {
  const id = `${floor}F`;
  const no = (n: number): string => String(floor * 100 + n);
  const columns = [1, 7, 13, 19];
  return {
    id,
    label: id,
    width: 24,
    height: 34,
    landmarks: [back, mark(`${id}-entrance`, 'entrance', 'Entrance', 9, 32, 6, 1)],
    sections: SECTIONS,
    units: [
      ...columns.map((x, i) => unit(prefix, no(i + 1), 'premium', i % 3 === 0 ? 4 : 2, x, 9)),
      ...columns.map((x, i) =>
        unit(prefix, no(i + 5), 'standard', i === 2 ? 4 : 2, x, 18, i % 2 ? 'round' : 'square'),
      ),
      ...columns.map((x, i) =>
        unit(prefix, no(i + 9), 'standard', i === 1 ? 4 : 2, x, 25, i % 2 ? 'square' : 'round'),
      ),
    ],
  };
};

export const amberLayout = (prefix: string): Layout =>
  layout([
    amberFloor(prefix, 1, mark('1F-pool', 'pool', 'Pool', 4, 1, 16, 5)),
    amberFloor(prefix, 2, mark('2F-bar', 'bar', 'Wine bar', 4, 1, 16, 4)),
    amberFloor(prefix, 3, mark('3F-window', 'window', 'Harbour view', 1, 1, 22, 2)),
  ]);

export const LAYOUT_TEMPLATES: LayoutTemplate[] = [
  {
    id: 'cafe',
    name: 'Small café',
    hint: '8 tables on one floor',
    build: (p) =>
      layout([
        {
          id: '1F',
          label: '1F',
          width: 24,
          height: 26,
          landmarks: [
            mark('counter', 'bar', 'Counter', 1, 1, 14, 3),
            mark('entrance', 'entrance', 'Entrance', 9, 24, 6, 1),
          ],
          sections: [{ id: 'standard', label: 'Main room' }],
          units: [0, 1, 2, 3, 4, 5, 6, 7].map((i) =>
            unit(
              p,
              String(i + 1),
              'standard',
              i < 4 ? 2 : 4,
              1 + (i % 4) * 6,
              i < 4 ? 8 : 16,
              i < 4 ? 'round' : 'square',
            ),
          ),
        },
      ]),
  },
  {
    id: 'two-sections',
    name: 'Dining room',
    hint: 'Premium and standard sections, 12 tables',
    build: (p) => layout([amberFloor(p, 1, mark('1F-window', 'window', 'Windows', 1, 1, 22, 2))]),
  },
  {
    id: 'stage',
    name: 'Hall with stage',
    hint: '6 long tables facing a stage',
    build: (p) =>
      layout([
        {
          id: '1F',
          label: '1F',
          width: 24,
          height: 32,
          landmarks: [
            mark('stage', 'stage', 'Stage', 4, 1, 16, 5),
            mark('entrance', 'entrance', 'Entrance', 9, 30, 6, 1),
          ],
          sections: [{ id: 'standard', label: 'Main hall' }],
          units: [0, 1, 2, 3, 4, 5].map((i) =>
            unit(
              p,
              String(i + 1),
              'standard',
              8,
              i % 2 ? 14 : 2,
              9 + Math.floor(i / 2) * 7,
              'long',
              8,
              4,
            ),
          ),
        },
      ]),
  },
];

/** Lays out tables in rows from answers such as "6 tables for 2, 4 tables for 4". */
export const layoutFromCounts = (
  prefix: string,
  counts: { seats: number; count: number }[],
): Layout => {
  const seats = counts.flatMap((c) => Array.from({ length: c.count }, () => c.seats));
  const units = seats.map((s, i) =>
    unit(
      prefix,
      String(i + 1),
      'standard',
      s,
      1 + (i % 4) * 6,
      5 + Math.floor(i / 4) * 6,
      s > 2 ? 'square' : 'round',
    ),
  );
  const rows = Math.max(1, Math.ceil(seats.length / 4));
  return layout([
    {
      id: '1F',
      label: '1F',
      width: 24,
      height: 5 + rows * 6 + 4,
      landmarks: [mark('entrance', 'entrance', 'Entrance', 9, 5 + rows * 6 + 2, 6, 1)],
      sections: [{ id: 'standard', label: 'Main room' }],
      units,
    },
  ]);
};
