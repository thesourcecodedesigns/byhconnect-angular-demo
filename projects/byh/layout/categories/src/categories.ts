import {
  DEFAULT_LIMITS,
  type LayoutCategory,
  type LayoutDesign,
  type LayoutOverrides,
  type LayoutWords,
  landmarks,
  withOverrides,
} from '@byh/layout';

import { layoutFromCounts, spaceTemplates, tableTemplates } from './plan-templates';
import {
  cinemaTemplates,
  hallEventTemplates,
  seminarTemplates,
  stadiumTemplates,
} from './seat-templates';

export const TABLES_DESIGN: LayoutDesign = {
  id: 'tables',
  view: () => import('@byh/layout/tables').then((m) => m.TablesDrawing),
  edit: () => import('@byh/layout/tables/edit').then((m) => m.TablesEditor),
};
export const SEATS_DESIGN: LayoutDesign = {
  id: 'seats',
  view: () => import('@byh/layout/seats').then((m) => m.SeatsDrawing),
  edit: () => import('@byh/layout/seats/edit').then((m) => m.SeatsEditor),
};
export const STADIUM_DESIGN: LayoutDesign = {
  id: 'stadium',
  view: () => import('@byh/layout/stadium').then((m) => m.StadiumDrawing),
  edit: () => import('@byh/layout/stadium/edit').then((m) => m.StadiumEditor),
};

const planStatus = (): LayoutWords['status'] => ({
  available: $localize`:@@layout.words.free:free`,
  selected: $localize`:@@layout.words.selected:selected`,
  booked: $localize`:@@layout.words.booked:booked`,
  closed: $localize`:@@layout.words.closed:closed`,
});
const out = () => $localize`:@@layout.words.outOfService:out of service`;
const seatWords = (): LayoutWords => ({
  one: $localize`:@@layout.words.seat:seat`,
  many: $localize`:@@layout.words.seats:seats`,
  status: { ...planStatus(), booked: $localize`:@@layout.words.sold:sold` },
  outOfService: out(),
});

const seatCategory = () =>
  ({
    viewType: 'seatMap',
    design: SEATS_DESIGN,
    words: seatWords(),
    limits: DEFAULT_LIMITS.seatMap,
    landmarks: landmarks(),
    features: { floors: true, trace: false },
    pitch: 'field',
  }) as const;

/** Tables in a restaurant, café or bar. */
export const restaurant = (changes: LayoutOverrides = {}): LayoutCategory =>
  withOverrides(
    {
      id: 'restaurant',
      viewType: 'tablePlan',
      design: TABLES_DESIGN,
      words: {
        one: $localize`:@@layout.words.table:table`,
        many: $localize`:@@layout.words.tables:tables`,
        status: planStatus(),
        outOfService: out(),
      },
      limits: DEFAULT_LIMITS.tablePlan,
      landmarks: landmarks(),
      features: { floors: true, trace: true },
      templates: tableTemplates(),
      fromCounts: layoutFromCounts,
      pitch: 'field',
    },
    changes,
  );

/** The rooms and lawns of an event hall that guests rent. */
export const hallSpaces = (changes: LayoutOverrides = {}): LayoutCategory =>
  withOverrides(
    {
      id: 'hall-spaces',
      viewType: 'spacePlan',
      design: TABLES_DESIGN,
      words: {
        one: $localize`:@@layout.words.space:space`,
        many: $localize`:@@layout.words.spaces:spaces`,
        status: planStatus(),
        outOfService: out(),
      },
      limits: DEFAULT_LIMITS.spacePlan,
      landmarks: landmarks(),
      features: { floors: true, trace: true },
      templates: spaceTemplates(),
      pitch: 'field',
    },
    changes,
  );

/** Numbered seats for a show in an event hall. */
export const hallEvents = (changes: LayoutOverrides = {}): LayoutCategory =>
  withOverrides({ id: 'hall-events', ...seatCategory(), templates: hallEventTemplates() }, changes);

/** One screen of a movie theatre. */
export const cinema = (changes: LayoutOverrides = {}): LayoutCategory =>
  withOverrides({ id: 'cinema', ...seatCategory(), templates: cinemaTemplates() }, changes);

/** One room of a seminar hall. */
export const seminar = (changes: LayoutOverrides = {}): LayoutCategory =>
  withOverrides({ id: 'seminar', ...seatCategory(), templates: seminarTemplates() }, changes);

/** A sports ground: guests choose a stand on a map, then their seats. */
export const stadium = (changes: LayoutOverrides = {}): LayoutCategory =>
  withOverrides(
    {
      id: 'stadium',
      ...seatCategory(),
      design: STADIUM_DESIGN,
      templates: stadiumTemplates(),
      pitch: 'cricket',
    },
    changes,
  );
