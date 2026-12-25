import {
  DEFAULT_LIMITS,
  LANDMARKS,
  type LayoutCategory,
  type LayoutDesign,
  type LayoutOverrides,
  type LayoutWords,
  withOverrides,
} from '@byh/layout';

import { SPACE_TEMPLATES, TABLE_TEMPLATES, layoutFromCounts } from './plan-templates';
import {
  CINEMA_TEMPLATES,
  HALL_EVENT_TEMPLATES,
  SEMINAR_TEMPLATES,
  STADIUM_TEMPLATES,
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

const PLAN_STATUS: LayoutWords['status'] = {
  available: 'free',
  selected: 'selected',
  booked: 'booked',
  closed: 'closed',
};
const OUT = 'out of service';
const SEAT_WORDS: LayoutWords = {
  one: 'seat',
  many: 'seats',
  status: { ...PLAN_STATUS, booked: 'sold' },
  outOfService: OUT,
};

const SEATS = {
  viewType: 'seatMap',
  design: SEATS_DESIGN,
  words: SEAT_WORDS,
  limits: DEFAULT_LIMITS.seatMap,
  landmarks: LANDMARKS,
  features: { floors: true, trace: false },
  pitch: 'field',
} as const;

/** Tables in a restaurant, café or bar. */
export const restaurant = (changes: LayoutOverrides = {}): LayoutCategory =>
  withOverrides(
    {
      id: 'restaurant',
      viewType: 'tablePlan',
      design: TABLES_DESIGN,
      words: { one: 'table', many: 'tables', status: PLAN_STATUS, outOfService: OUT },
      limits: DEFAULT_LIMITS.tablePlan,
      landmarks: LANDMARKS,
      features: { floors: true, trace: true },
      templates: TABLE_TEMPLATES,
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
      words: { one: 'space', many: 'spaces', status: PLAN_STATUS, outOfService: OUT },
      limits: DEFAULT_LIMITS.spacePlan,
      landmarks: LANDMARKS,
      features: { floors: true, trace: true },
      templates: SPACE_TEMPLATES,
      pitch: 'field',
    },
    changes,
  );

/** Numbered seats for a show in an event hall. */
export const hallEvents = (changes: LayoutOverrides = {}): LayoutCategory =>
  withOverrides({ id: 'hall-events', ...SEATS, templates: HALL_EVENT_TEMPLATES }, changes);

/** One screen of a movie theatre. */
export const cinema = (changes: LayoutOverrides = {}): LayoutCategory =>
  withOverrides({ id: 'cinema', ...SEATS, templates: CINEMA_TEMPLATES }, changes);

/** One room of a seminar hall. */
export const seminar = (changes: LayoutOverrides = {}): LayoutCategory =>
  withOverrides({ id: 'seminar', ...SEATS, templates: SEMINAR_TEMPLATES }, changes);

/** A sports ground: guests choose a stand on a map, then their seats. */
export const stadium = (changes: LayoutOverrides = {}): LayoutCategory =>
  withOverrides(
    {
      id: 'stadium',
      ...SEATS,
      design: STADIUM_DESIGN,
      templates: STADIUM_TEMPLATES,
      pitch: 'cricket',
    },
    changes,
  );
