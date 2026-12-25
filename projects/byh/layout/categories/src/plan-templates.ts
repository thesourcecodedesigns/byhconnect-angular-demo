import type {
  Landmark,
  Layout,
  LayoutFloor,
  LayoutTemplate,
  LayoutUnit,
  UnitShape,
  ViewType,
} from '@byh/layout';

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

const entrance = () => $localize`:@@layout.name.entrance:Entrance`;
const ground = () => $localize`:@@layout.name.ground:Ground`;
const sections = () => [
  { id: 'premium', label: $localize`:@@layout.name.premium-section:Premium section` },
  { id: 'standard', label: $localize`:@@layout.name.standard-section:Standard section` },
];

/** A dining room: a landmark at the back, four premium tables and eight standard ones. */
export const diningFloor = (prefix: string, floor: number, back: Landmark): LayoutFloor => {
  const id = `${floor}F`;
  const no = (n: number): string => String(floor * 100 + n);
  const columns = [1, 7, 13, 19];
  return {
    id,
    label: id,
    width: 24,
    height: 34,
    landmarks: [back, mark(`${id}-entrance`, 'entrance', entrance(), 9, 32, 6, 1)],
    sections: sections(),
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

export const tableTemplates = (): LayoutTemplate[] => [
  {
    id: 'cafe',
    name: $localize`:@@layout.template.cafe:Small café`,
    hint: $localize`:@@layout.template.cafe.hint:8 tables on one floor`,
    build: (p) =>
      layout([
        {
          id: '1F',
          label: '1F',
          width: 24,
          height: 26,
          landmarks: [
            mark('counter', 'bar', $localize`:@@layout.name.counter:Counter`, 1, 1, 14, 3),
            mark('entrance', 'entrance', entrance(), 9, 24, 6, 1),
          ],
          sections: [{ id: 'standard', label: $localize`:@@layout.name.main-room:Main room` }],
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
    name: $localize`:@@layout.template.two-sections:Dining room`,
    hint: $localize`:@@layout.template.two-sections.hint:Premium and standard sections, 12 tables`,
    build: (p) =>
      layout([
        diningFloor(
          p,
          1,
          mark('1F-window', 'window', $localize`:@@layout.name.windows:Windows`, 1, 1, 22, 2),
        ),
      ]),
  },
  {
    id: 'stage',
    name: $localize`:@@layout.template.stage:Hall with stage`,
    hint: $localize`:@@layout.template.stage.hint:6 long tables facing a stage`,
    build: (p) =>
      layout([
        {
          id: '1F',
          label: '1F',
          width: 24,
          height: 32,
          landmarks: [
            mark('stage', 'stage', $localize`:@@layout.name.stage:Stage`, 4, 1, 16, 5),
            mark('entrance', 'entrance', entrance(), 9, 30, 6, 1),
          ],
          sections: [
            { id: 'standard', label: $localize`:@@layout.name.main-hall-section:Main hall` },
          ],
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
      landmarks: [mark('entrance', 'entrance', entrance(), 9, 5 + rows * 6 + 2, 6, 1)],
      sections: [{ id: 'standard', label: $localize`:@@layout.name.main-room:Main room` }],
      units,
    },
  ]);
};

const space = (
  prefix: string,
  id: string,
  label: string,
  sectionId: string,
  guests: number,
  x: number,
  y: number,
  w: number,
  h: number,
): LayoutUnit => ({
  ...unit(prefix, label, sectionId, guests, x, y, 'space', w, h),
  unitId: `${prefix}-${id}`,
});

const hallSections = () => [
  { id: 'indoor', label: $localize`:@@layout.name.indoor:Indoor` },
  { id: 'outdoor', label: $localize`:@@layout.name.outdoor:Outdoor` },
];

/** Four spaces around a lobby on one floor. */
export const banquetVenue = (prefix: string): Layout =>
  layout(
    [
      {
        id: 'ground',
        label: ground(),
        width: 24,
        height: 28,
        landmarks: [
          mark('lobby', 'lobby', $localize`:@@layout.name.lobby:Lobby`, 1, 19, 14, 4),
          mark('kitchen', 'kitchen', $localize`:@@layout.name.kitchen:Kitchen`, 16, 11, 7, 3),
          mark('entrance', 'entrance', entrance(), 5, 26, 6, 1),
        ],
        sections: structuredClone(hallSections()),
        units: [
          space(
            prefix,
            'main-hall',
            $localize`:@@layout.name.main-hall:Main Hall`,
            'indoor',
            200,
            1,
            2,
            14,
            12,
          ),
          space(
            prefix,
            'screening-room',
            $localize`:@@layout.name.screening-room:Screening Room`,
            'indoor',
            80,
            16,
            2,
            7,
            8,
          ),
          space(
            prefix,
            'private-room',
            $localize`:@@layout.name.private-room:Private Room`,
            'indoor',
            40,
            1,
            15,
            14,
            3,
          ),
          space(
            prefix,
            'terrace',
            $localize`:@@layout.name.terrace:Terrace`,
            'outdoor',
            60,
            16,
            16,
            7,
            10,
          ),
        ],
      },
    ],
    'spacePlan',
  );

export const spaceTemplates = (): LayoutTemplate[] => [
  {
    id: 'banquet',
    name: $localize`:@@layout.template.banquet:Banquet venue`,
    hint: $localize`:@@layout.template.banquet.hint:Main hall, screening room, private room and terrace`,
    build: banquetVenue,
  },
  {
    id: 'conference',
    name: $localize`:@@layout.template.conference:Meeting centre`,
    hint: $localize`:@@layout.template.conference.hint:A conference room and three meeting rooms`,
    build: (p) =>
      layout(
        [
          {
            id: 'ground',
            label: ground(),
            width: 24,
            height: 24,
            landmarks: [
              mark('lobby', 'lobby', $localize`:@@layout.name.reception:Reception`, 1, 17, 22, 3),
              mark('entrance', 'entrance', entrance(), 9, 22, 6, 1),
            ],
            sections: [{ id: 'indoor', label: $localize`:@@layout.name.rooms:Rooms` }],
            units: [
              space(
                p,
                'conference-room',
                $localize`:@@layout.name.conference-room:Conference Room`,
                'indoor',
                80,
                1,
                2,
                22,
                8,
              ),
              space(
                p,
                'meeting-room-1',
                $localize`:@@layout.name.meeting-room-1:Meeting Room 1`,
                'indoor',
                12,
                1,
                11,
                7,
                5,
              ),
              space(
                p,
                'meeting-room-2',
                $localize`:@@layout.name.meeting-room-2:Meeting Room 2`,
                'indoor',
                12,
                9,
                11,
                6,
                5,
              ),
              space(
                p,
                'meeting-room-3',
                $localize`:@@layout.name.meeting-room-3:Meeting Room 3`,
                'indoor',
                20,
                16,
                11,
                7,
                5,
              ),
            ],
          },
        ],
        'spacePlan',
      ),
  },
  {
    id: 'lawn',
    name: $localize`:@@layout.template.lawn:Hall and lawn`,
    hint: $localize`:@@layout.template.lawn.hint:One hall that opens onto a lawn`,
    build: (p) =>
      layout(
        [
          {
            id: 'ground',
            label: ground(),
            width: 24,
            height: 26,
            landmarks: [mark('entrance', 'entrance', entrance(), 9, 24, 6, 1)],
            sections: structuredClone(hallSections()),
            units: [
              space(p, 'lawn', $localize`:@@layout.name.lawn:Lawn`, 'outdoor', 300, 1, 2, 22, 10),
              space(p, 'hall', $localize`:@@layout.name.hall:Hall`, 'indoor', 150, 1, 13, 22, 10),
            ],
          },
        ],
        'spacePlan',
      ),
  },
];
