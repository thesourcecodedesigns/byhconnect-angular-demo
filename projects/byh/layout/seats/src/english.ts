import type { LayoutText } from '@byh/layout';

export const SEATS_ENGLISH: LayoutText['seats'] = {
  seat: (label, tier, state) => `Seat ${label}, ${tier || 'no tier'}, ${state}`,
};
