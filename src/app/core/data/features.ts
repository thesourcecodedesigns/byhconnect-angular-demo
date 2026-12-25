import type { FeatureId, PropertyKind } from '../models';

export interface Feature {
  id: FeatureId;
  name: string;
  /** What the vendor loses while it is off. */
  whenOff: string;
  /** Only these kinds of property have it. Every kind when missing. */
  kinds?: PropertyKind[];
}

export const FEATURES: Feature[] = [
  {
    id: 'messages',
    name: 'Guest messages',
    whenOff: 'The vendor cannot read or send messages in the app.',
  },
  {
    id: 'promotions',
    name: 'Promotions',
    whenOff: 'The vendor cannot create or change offers.',
  },
  {
    id: 'calendar-sync',
    name: 'Calendar sync',
    whenOff: 'The vendor cannot add or sync iCal links.',
    kinds: ['stay'],
  },
  {
    id: 'events',
    name: 'Events and tickets',
    whenOff: 'Ticket sales stop. Tickets already sold still work at check-in.',
    kinds: ['hall'],
  },
  {
    id: 'reviews',
    name: 'Reviews',
    whenOff: 'The vendor cannot see or reply to reviews. Guests still see them.',
  },
  {
    id: 'performance',
    name: 'Performance',
    whenOff: 'The vendor cannot see the revenue and visit charts.',
  },
  {
    id: 'ai-descriptions',
    name: 'AI descriptions',
    whenOff: 'The vendor writes listing descriptions without suggestions.',
  },
];

export const featureName = (id: FeatureId): string => FEATURES.find((f) => f.id === id)!.name;
