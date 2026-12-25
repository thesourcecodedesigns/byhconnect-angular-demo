import type { LayoutText } from '@byh/layout';

export const STADIUM_ENGLISH: LayoutText['stadium'] = {
  map: 'Stands around the ground',
  keys: 'Arrow keys go from one stand to the next.',
  closed: 'Closed',
  full: 'Full',
  left: (free) => `${free} left`,
  // The map says it is a stand.
  short: (label) => label.replace(/^(stand|upper) /i, ''),
  stand: (label, category, state) => `${label}, ${category || 'no category'}, ${state}`,
  seats: (seats) => `${seats} seats`,
  seatsFree: (free, seats) => `${free} of ${seats} seats free`,
};
