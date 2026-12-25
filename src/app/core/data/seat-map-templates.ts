import type {
  Layout,
  LayoutFloor,
  LayoutSection,
  LayoutUnit,
  SeatedKind,
  StandRing,
} from '../models';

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

/** The ticket categories of a stadium. Stands at the same price share one. */
export const STADIUM_TIERS: LayoutSection[] = [
  { id: 'pavilion', label: 'Pavilion' },
  { id: 'premium', label: 'Premium' },
  { id: 'general', label: 'General' },
  { id: 'upper', label: 'Upper tier' },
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
  kind: 'hall' | SeatedKind;
  name: string;
  hint: string;
  build: (idPrefix: string) => Layout;
}

interface StandPlan {
  label: string;
  tier: string;
  rows: number;
  seats: number;
  gate: string;
  ring?: StandRing;
}

/** One stand, with the pitch in front of row A and its gate behind the last row. */
const stand = (prefix: string, s: StandPlan): LayoutFloor => ({
  ...stalls(prefix, [{ ...s, tier: s.tier }], 2, 'Pitch', STADIUM_TIERS),
  id: prefix,
  label: s.label,
  stand: { ring: s.ring ?? 'lower', gate: s.gate },
});

const stadium = (prefix: string, stands: StandPlan[]): Layout =>
  seatMap(stands.map((s, i) => stand(`${prefix}-${i + 1}`, s)));

/** Ten stands around the ground, with the pavilion behind one end, and six above them. */
const CRICKET_GROUND: StandPlan[] = [
  { label: 'Pavilion', tier: 'pavilion', rows: 8, seats: 16, gate: '1' },
  ...['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J'].map((name, i) => ({
    label: `Stand ${name}`,
    // The stands next to the pavilion and behind the other end have the best view.
    tier: [0, 4, 8].includes(i) ? 'premium' : 'general',
    rows: 9,
    seats: 20,
    gate: String(2 + Math.floor(i / 3)),
  })),
  ...['A', 'B', 'C', 'D', 'E', 'F'].map((name, i) => ({
    label: `Upper ${name}`,
    tier: 'upper',
    rows: 7,
    seats: 20,
    gate: String(5 + Math.floor(i / 3)),
    ring: 'upper' as const,
  })),
];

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
  {
    id: 'cricket-ground',
    kind: 'stadium',
    name: 'Cricket stadium',
    hint: '2,588 seats in 16 stands on two tiers',
    build: (p) => stadium(p, CRICKET_GROUND),
  },
  {
    id: 'club-ground',
    kind: 'stadium',
    name: 'Club ground',
    hint: '640 seats in 4 stands',
    build: (p) =>
      stadium(
        p,
        ['North', 'East', 'South', 'West'].map((side, i) => ({
          label: `${side} Stand`,
          tier: i ? 'general' : 'pavilion',
          rows: 8,
          seats: 20,
          gate: String(i + 1),
        })),
      ),
  },
  {
    id: 'empty-stadium',
    kind: 'stadium',
    name: 'One empty stand',
    hint: 'Add your own stands and rows',
    build: (p) => stadium(p, [{ label: 'Stand A', tier: 'general', rows: 0, seats: 0, gate: '1' }]),
  },
];
