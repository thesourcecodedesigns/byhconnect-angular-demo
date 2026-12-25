import type { Landmark, Layout, LayoutFloor, LayoutUnit, UnitShape, ViewType } from '../models';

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

const layout = (floors: LayoutFloor[], viewType: ViewType = 'tablePlan'): Layout => ({
  schemaVersion: 1,
  viewType,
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

const space = (
  prefix: string,
  label: string,
  sectionId: string,
  guests: number,
  x: number,
  y: number,
  w: number,
  h: number,
): LayoutUnit => ({
  ...unit(prefix, label, sectionId, guests, x, y, 'space', w, h),
  unitId: `${prefix}-${label.toLowerCase().replace(/\W+/g, '-')}`,
});

const HALL_SECTIONS = [
  { id: 'indoor', label: 'Indoor' },
  { id: 'outdoor', label: 'Outdoor' },
];

/** The Amber Hall: four spaces around a lobby on one floor. */
export const amberHallLayout = (prefix: string): Layout =>
  layout(
    [
      {
        id: 'ground',
        label: 'Ground',
        width: 24,
        height: 28,
        landmarks: [
          mark('lobby', 'lobby', 'Lobby', 1, 19, 14, 4),
          mark('kitchen', 'kitchen', 'Kitchen', 16, 11, 7, 3),
          mark('entrance', 'entrance', 'Entrance', 5, 26, 6, 1),
        ],
        sections: structuredClone(HALL_SECTIONS),
        units: [
          space(prefix, 'Main Hall', 'indoor', 200, 1, 2, 14, 12),
          space(prefix, 'Screening Room', 'indoor', 80, 16, 2, 7, 8),
          space(prefix, 'Private Room', 'indoor', 40, 1, 15, 14, 3),
          space(prefix, 'Terrace', 'outdoor', 60, 16, 16, 7, 10),
        ],
      },
    ],
    'spacePlan',
  );

export const SPACE_TEMPLATES: LayoutTemplate[] = [
  {
    id: 'banquet',
    name: 'Banquet venue',
    hint: 'Main hall, screening room, private room and terrace',
    build: amberHallLayout,
  },
  {
    id: 'conference',
    name: 'Meeting centre',
    hint: 'A conference room and three meeting rooms',
    build: (p) =>
      layout(
        [
          {
            id: 'ground',
            label: 'Ground',
            width: 24,
            height: 24,
            landmarks: [
              mark('lobby', 'lobby', 'Reception', 1, 17, 22, 3),
              mark('entrance', 'entrance', 'Entrance', 9, 22, 6, 1),
            ],
            sections: [{ id: 'indoor', label: 'Rooms' }],
            units: [
              space(p, 'Conference Room', 'indoor', 80, 1, 2, 22, 8),
              space(p, 'Meeting Room 1', 'indoor', 12, 1, 11, 7, 5),
              space(p, 'Meeting Room 2', 'indoor', 12, 9, 11, 6, 5),
              space(p, 'Meeting Room 3', 'indoor', 20, 16, 11, 7, 5),
            ],
          },
        ],
        'spacePlan',
      ),
  },
  {
    id: 'lawn',
    name: 'Hall and lawn',
    hint: 'One hall that opens onto a lawn',
    build: (p) =>
      layout(
        [
          {
            id: 'ground',
            label: 'Ground',
            width: 24,
            height: 26,
            landmarks: [mark('entrance', 'entrance', 'Entrance', 9, 24, 6, 1)],
            sections: structuredClone(HALL_SECTIONS),
            units: [
              space(p, 'Lawn', 'outdoor', 300, 1, 2, 22, 10),
              space(p, 'Hall', 'indoor', 150, 1, 13, 22, 10),
            ],
          },
        ],
        'spacePlan',
      ),
  },
];
