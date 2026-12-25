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
    name: $localize`Guest messages`,
    whenOff: $localize`The vendor cannot read or send messages in the app.`,
  },
  {
    id: 'promotions',
    name: $localize`Promotions`,
    whenOff: $localize`The vendor cannot create or change offers.`,
  },
  {
    id: 'calendar-sync',
    name: $localize`Calendar sync`,
    whenOff: $localize`The vendor cannot add or sync iCal links.`,
    kinds: ['stay'],
  },
  {
    id: 'events',
    name: $localize`Events and tickets`,
    whenOff: $localize`Ticket sales stop. Tickets already sold still work at check-in.`,
    kinds: ['hall'],
  },
  {
    id: 'reviews',
    name: $localize`Reviews`,
    whenOff: $localize`The vendor cannot see or reply to reviews. Guests still see them.`,
  },
  {
    id: 'performance',
    name: $localize`Performance`,
    whenOff: $localize`The vendor cannot see the revenue and visit charts.`,
  },
  {
    id: 'ai-descriptions',
    name: $localize`AI descriptions`,
    whenOff: $localize`The vendor writes listing descriptions without suggestions.`,
  },
];

export const featureName = (id: FeatureId): string => FEATURES.find((f) => f.id === id)!.name;
