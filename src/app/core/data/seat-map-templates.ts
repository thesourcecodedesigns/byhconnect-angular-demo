import type { Layout, LayoutFloor, LayoutSection, LayoutUnit } from '../models';

export const SEAT_FLOOR_WIDTH = 24;

export const DEFAULT_TIERS: LayoutSection[] = [
  { id: 'vip', label: 'VIP' },
  { id: 'gold', label: 'Gold' },
  { id: 'silver', label: 'Silver' },
];

/** Cheapest first, because the front rows of a cinema are the cheap ones. */
export const CINEMA_TIERS: LayoutSection[] = [
  { id: 'classic', label: 'Classic' },
  { id: 'prime', label: 'Prime' },
  { id: 'recliner', label: 'Recliner' },
];

export const SEMINAR_TIERS: LayoutSection[] = [
  { id: 'front', label: 'Front rows' },
  { id: 'standard', label: 'Standard' },
];

/** Row names in order: A to Z, then AA, AB and so on. */
export const rowName = (index: number): string =>
  (index >= 26 ? rowName(Math.floor(index / 26) - 1) : '') + String.fromCharCode(65 + (index % 26));

export type Aisles = 0 | 1 | 2;

/** One aisle is two squares wide in the middle. Two aisles are one square each. */
const aisleSpace = (aisles: Aisles): number => (aisles ? 2 : 0);

export const maxSeatsPerRow = (aisles: Aisles): number => SEAT_FLOOR_WIDTH - aisleSpace(aisles);

/** A centred row of numbered seats. */
export const seatRow = (
  idPrefix: string,
  row: string,
  count: number,
  aisles: Aisles,
  sectionId: string,
  y: number,
): LayoutUnit[] => {
  const start = (SEAT_FLOOR_WIDTH - count - aisleSpace(aisles)) / 2;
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

interface Block {
  tier: string;
  rows: number;
  seats: number;
}

const stalls = (
  prefix: string,
  blocks: Block[],
  aisles: Aisles,
  stage: string,
  tiers = DEFAULT_TIERS,
): LayoutFloor => {
  const units: LayoutUnit[] = [];
  let y = 6;
  let index = 0;
  for (const b of blocks) {
    for (let i = 0; i < b.rows; i++)
      units.push(...seatRow(prefix, rowName(index++), b.seats, aisles, b.tier, y++));
    y += 2;
  }
  return {
    id: 'stalls',
    label: 'Stalls',
    width: SEAT_FLOOR_WIDTH,
    height: y + 2,
    landmarks: [
      { id: 'stage', kind: 'stage', label: stage, x: 4, y: 1, w: 16, h: 3 },
      { id: 'entrance', kind: 'entrance', label: 'Entrance', x: 9, y, w: 6, h: 1 },
    ],
    sections: structuredClone(tiers),
    units,
  };
};

export interface SeatMapTemplate {
  id: string;
  kind: 'hall' | 'cinema' | 'seminar';
  name: string;
  hint: string;
  build: (idPrefix: string) => Layout;
}

const seatMap = (floors: LayoutFloor[]): Layout => ({
  schemaVersion: 1,
  viewType: 'seatMap',
  floors,
});

export const SEAT_MAP_TEMPLATES: SeatMapTemplate[] = [
  {
    id: 'theatre',
    kind: 'hall',
    name: 'Theatre rows',
    hint: '124 seats in VIP, Gold and Silver',
    build: (p) =>
      seatMap([
        stalls(
          p,
          [
            { tier: 'vip', rows: 2, seats: 10 },
            { tier: 'gold', rows: 4, seats: 12 },
            { tier: 'silver', rows: 4, seats: 14 },
          ],
          1,
          'Stage',
        ),
      ]),
  },
  {
    id: 'screening',
    kind: 'hall',
    name: 'Screening room',
    hint: '80 seats facing a screen',
    build: (p) =>
      seatMap([
        stalls(
          p,
          [
            { tier: 'vip', rows: 2, seats: 8 },
            { tier: 'gold', rows: 4, seats: 10 },
            { tier: 'silver', rows: 2, seats: 12 },
          ],
          2,
          'Screen',
        ),
      ]),
  },
  {
    id: 'empty',
    kind: 'hall',
    name: 'Stage only',
    hint: 'Add your own rows and tiers',
    build: (p) => seatMap([stalls(p, [], 0, 'Stage')]),
  },
  {
    id: 'multiplex',
    kind: 'cinema',
    name: 'Large screen',
    hint: '158 seats in Classic, Prime and Recliner',
    build: (p) =>
      seatMap([
        stalls(
          p,
          [
            { tier: 'classic', rows: 3, seats: 14 },
            { tier: 'prime', rows: 6, seats: 16 },
            { tier: 'recliner', rows: 2, seats: 10 },
          ],
          2,
          'Screen',
          CINEMA_TIERS,
        ),
      ]),
  },
  {
    id: 'small-screen',
    kind: 'cinema',
    name: 'Small screen',
    hint: '76 seats in Classic, Prime and Recliner',
    build: (p) =>
      seatMap([
        stalls(
          p,
          [
            { tier: 'classic', rows: 2, seats: 10 },
            { tier: 'prime', rows: 4, seats: 12 },
            { tier: 'recliner', rows: 1, seats: 8 },
          ],
          1,
          'Screen',
          CINEMA_TIERS,
        ),
      ]),
  },
  {
    id: 'empty-cinema',
    kind: 'cinema',
    name: 'Screen only',
    hint: 'Add your own rows and seat types',
    build: (p) => seatMap([stalls(p, [], 0, 'Screen', CINEMA_TIERS)]),
  },
  {
    id: 'lecture',
    kind: 'seminar',
    name: 'Lecture hall',
    hint: '152 seats, with two front rows',
    build: (p) =>
      seatMap([
        stalls(
          p,
          [
            { tier: 'front', rows: 2, seats: 12 },
            { tier: 'standard', rows: 8, seats: 16 },
          ],
          2,
          'Podium',
          SEMINAR_TIERS,
        ),
      ]),
  },
  {
    id: 'training',
    kind: 'seminar',
    name: 'Training room',
    hint: '40 seats at one price',
    build: (p) =>
      seatMap([
        stalls(p, [{ tier: 'standard', rows: 5, seats: 8 }], 1, 'Podium', SEMINAR_TIERS.slice(1)),
      ]),
  },
  {
    id: 'empty-seminar',
    kind: 'seminar',
    name: 'Podium only',
    hint: 'Add your own rows and seat types',
    build: (p) => seatMap([stalls(p, [], 0, 'Podium', SEMINAR_TIERS)]),
  },
];
