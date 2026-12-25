import {
  SEAT_FLOOR_WIDTH,
  type Aisles,
  type Layout,
  type LayoutFloor,
  type LayoutSection,
  type LayoutTemplate,
  type LayoutUnit,
  type StandRing,
  rowName,
  seatRow,
} from '@byh/layout';

export const defaultTiers = (): LayoutSection[] => [
  { id: 'vip', label: $localize`:@@layout.name.vip:VIP` },
  { id: 'gold', label: $localize`:@@layout.name.gold:Gold` },
  { id: 'silver', label: $localize`:@@layout.name.silver:Silver` },
];

/** Cheapest first, because the front rows of a cinema are the cheap ones. */
export const cinemaTiers = (): LayoutSection[] => [
  { id: 'classic', label: $localize`:@@layout.name.classic:Classic` },
  { id: 'prime', label: $localize`:@@layout.name.prime:Prime` },
  { id: 'recliner', label: $localize`:@@layout.name.recliner:Recliner` },
];

export const seminarTiers = (): LayoutSection[] => [
  { id: 'front', label: $localize`:@@layout.name.front-rows:Front rows` },
  { id: 'standard', label: $localize`:@@layout.name.standard:Standard` },
];

/** The ticket categories of a stadium. Stands at the same price share one. */
export const stadiumTiers = (): LayoutSection[] => [
  { id: 'pavilion', label: $localize`:@@layout.name.pavilion:Pavilion` },
  { id: 'premium', label: $localize`:@@layout.name.premium:Premium` },
  { id: 'general', label: $localize`:@@layout.name.general:General` },
  { id: 'upper', label: $localize`:@@layout.name.upper-tier:Upper tier` },
];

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
  tiers = defaultTiers(),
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
    label: $localize`:@@layout.name.stalls:Stalls`,
    width: SEAT_FLOOR_WIDTH,
    height: y + 2,
    landmarks: [
      { id: 'stage', kind: 'stage', label: stage, x: 4, y: 1, w: 16, h: 3 },
      {
        id: 'entrance',
        kind: 'entrance',
        label: $localize`:@@layout.name.entrance:Entrance`,
        x: 9,
        y,
        w: 6,
        h: 1,
      },
    ],
    sections: structuredClone(tiers),
    units,
  };
};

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
  ...stalls(
    prefix,
    [{ ...s, tier: s.tier }],
    2,
    $localize`:@@layout.name.pitch:Pitch`,
    stadiumTiers(),
  ),
  id: prefix,
  label: s.label,
  stand: { ring: s.ring ?? 'lower', gate: s.gate },
});

const stadium = (prefix: string, stands: StandPlan[]): Layout =>
  seatMap(stands.map((s, i) => stand(`${prefix}-${i + 1}`, s)));

/** Ten stands around the ground, with the pavilion behind one end, and six above them. */
const cricketGround = (): StandPlan[] => [
  {
    label: $localize`:@@layout.name.pavilion:Pavilion`,
    tier: 'pavilion',
    rows: 8,
    seats: 16,
    gate: '1',
  },
  ...['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J'].map((name, i) => ({
    label: $localize`:@@layout.stadiumEditor.newStand:Stand ${name}:letter:`,
    // The stands next to the pavilion and behind the other end have the best view.
    tier: [0, 4, 8].includes(i) ? 'premium' : 'general',
    rows: 9,
    seats: 20,
    gate: String(2 + Math.floor(i / 3)),
  })),
  ...['A', 'B', 'C', 'D', 'E', 'F'].map((name, i) => ({
    label: $localize`:@@layout.name.upper-stand:Upper ${name}:letter:`,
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

export const hallEventTemplates = (): LayoutTemplate[] => [
  {
    id: 'theatre',
    name: $localize`:@@layout.template.theatre:Theatre rows`,
    hint: $localize`:@@layout.template.theatre.hint:124 seats in VIP, Gold and Silver`,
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
          $localize`:@@layout.name.stage:Stage`,
        ),
      ]),
  },
  {
    id: 'screening',
    name: $localize`:@@layout.template.screening:Screening room`,
    hint: $localize`:@@layout.template.screening.hint:80 seats facing a screen`,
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
          $localize`:@@layout.name.screen:Screen`,
        ),
      ]),
  },
  {
    id: 'empty',
    name: $localize`:@@layout.template.empty:Stage only`,
    hint: $localize`:@@layout.template.empty.hint:Add your own rows and tiers`,
    build: (p) => seatMap([stalls(p, [], 0, $localize`:@@layout.name.stage:Stage`)]),
  },
];

export const cinemaTemplates = (): LayoutTemplate[] => [
  {
    id: 'multiplex',
    name: $localize`:@@layout.template.multiplex:Large screen`,
    hint: $localize`:@@layout.template.multiplex.hint:158 seats in Classic, Prime and Recliner`,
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
          $localize`:@@layout.name.screen:Screen`,
          cinemaTiers(),
        ),
      ]),
  },
  {
    id: 'small-screen',
    name: $localize`:@@layout.template.small-screen:Small screen`,
    hint: $localize`:@@layout.template.small-screen.hint:76 seats in Classic, Prime and Recliner`,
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
          $localize`:@@layout.name.screen:Screen`,
          cinemaTiers(),
        ),
      ]),
  },
  {
    id: 'empty-cinema',
    name: $localize`:@@layout.template.empty-cinema:Screen only`,
    hint: $localize`:@@layout.template.empty-cinema.hint:Add your own rows and seat types`,
    build: (p) =>
      seatMap([stalls(p, [], 0, $localize`:@@layout.name.screen:Screen`, cinemaTiers())]),
  },
];

export const seminarTemplates = (): LayoutTemplate[] => [
  {
    id: 'lecture',
    name: $localize`:@@layout.template.lecture:Lecture hall`,
    hint: $localize`:@@layout.template.lecture.hint:152 seats, with two front rows`,
    build: (p) =>
      seatMap([
        stalls(
          p,
          [
            { tier: 'front', rows: 2, seats: 12 },
            { tier: 'standard', rows: 8, seats: 16 },
          ],
          2,
          $localize`:@@layout.name.podium:Podium`,
          seminarTiers(),
        ),
      ]),
  },
  {
    id: 'training',
    name: $localize`:@@layout.template.training:Training room`,
    hint: $localize`:@@layout.template.training.hint:40 seats at one price`,
    build: (p) =>
      seatMap([
        stalls(
          p,
          [{ tier: 'standard', rows: 5, seats: 8 }],
          1,
          $localize`:@@layout.name.podium:Podium`,
          seminarTiers().slice(1),
        ),
      ]),
  },
  {
    id: 'empty-seminar',
    name: $localize`:@@layout.template.empty-seminar:Podium only`,
    hint: $localize`:@@layout.template.empty-seminar.hint:Add your own rows and seat types`,
    build: (p) =>
      seatMap([stalls(p, [], 0, $localize`:@@layout.name.podium:Podium`, seminarTiers())]),
  },
];

export const stadiumTemplates = (): LayoutTemplate[] => [
  {
    id: 'cricket-ground',
    name: $localize`:@@layout.template.cricket-ground:Cricket stadium`,
    hint: $localize`:@@layout.template.cricket-ground.hint:2,588 seats in 16 stands on two tiers`,
    build: (p) => stadium(p, cricketGround()),
  },
  {
    id: 'club-ground',
    name: $localize`:@@layout.template.club-ground:Club ground`,
    hint: $localize`:@@layout.template.club-ground.hint:640 seats in 4 stands`,
    build: (p) =>
      stadium(
        p,
        [
          $localize`:@@layout.name.north-stand:North Stand`,
          $localize`:@@layout.name.east-stand:East Stand`,
          $localize`:@@layout.name.south-stand:South Stand`,
          $localize`:@@layout.name.west-stand:West Stand`,
        ].map((label, i) => ({
          label,
          tier: i ? 'general' : 'pavilion',
          rows: 8,
          seats: 20,
          gate: String(i + 1),
        })),
      ),
  },
  {
    id: 'empty-stadium',
    name: $localize`:@@layout.template.empty-stadium:One empty stand`,
    hint: $localize`:@@layout.template.empty-stadium.hint:Add your own stands and rows`,
    build: (p) =>
      stadium(p, [
        {
          label: $localize`:@@layout.stadiumEditor.newStand:Stand ${'A'}:letter:`,
          tier: 'general',
          rows: 0,
          seats: 0,
          gate: '1',
        },
      ]),
  },
];
/** The templates of every category with numbered seats. */
export const seatTemplates = (): LayoutTemplate[] => [
  ...hallEventTemplates(),
  ...cinemaTemplates(),
  ...seminarTemplates(),
  ...stadiumTemplates(),
];
