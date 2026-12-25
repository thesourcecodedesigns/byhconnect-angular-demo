import type { LayoutText } from '@byh/layout';

export const TABLES_ENGLISH: LayoutText['tables'] = {
  floor: (label) => `Floor ${label}`,
  table: (label, seats, state) =>
    `Table ${label || 'without a number'}, ${seats} ${seats === 1 ? 'seat' : 'seats'}, ${state}`,
  space: (label, guests, state) =>
    `${label || 'Space without a name'}, up to ${guests} guests, ${state}`,
  upTo: (guests) => `up to ${guests}`,
  out: 'out',
};
