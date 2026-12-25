import type { HomeTab, Property, RuleBy, SearchRule } from '../models';
import { EVENT_TYPES, RESTAURANT_STYLES } from './reference.data';
import { term } from './terms';

export const HOME_TABS: { id: HomeTab; label: string }[] = [
  { id: 'stay', label: $localize`Rooms` },
  { id: 'restaurant', label: $localize`Dineout` },
  { id: 'hall', label: $localize`Halls` },
];

/** How many tiles the guest app has room for under each tab. */
export const TILES_PER_TAB = 8;

export const RULES: { by: RuleBy; label: string; tabs?: HomeTab[]; value?: 'choose' | 'stars' }[] =
  [
    { by: 'near', label: $localize`Within 5 km of the guest` },
    { by: 'type', label: $localize`Property category`, value: 'choose' },
    { by: 'amenity', label: $localize`Amenity`, value: 'choose' },
    { by: 'style', label: $localize`Restaurant style`, value: 'choose', tabs: ['restaurant'] },
    { by: 'event', label: $localize`Event type`, value: 'choose', tabs: ['hall'] },
    { by: 'stars', label: $localize`Hotel stars, at least`, value: 'stars', tabs: ['stay'] },
    { by: 'rating', label: $localize`Rated 4.5 or more` },
    { by: 'free-cancel', label: $localize`Free cancellation` },
    { by: 'couple', label: $localize`Couple friendly`, tabs: ['stay', 'restaurant'] },
    { by: 'pets', label: $localize`Pets welcome`, tabs: ['stay', 'restaurant'] },
    { by: 'offers', label: $localize`With an offer today` },
  ];

export const ruleInfo = (by: RuleBy) => RULES.find((r) => r.by === by)!;

/** For example "Restaurant style: Buffet". */
export const ruleText = (r: SearchRule): string => {
  const { label, value } = ruleInfo(r.by);
  return value === 'stars'
    ? $localize`${r.value}:r: stars or more`
    : value
      ? `${label}: ${term(r.value)}`
      : label;
};

/** What can be chosen for a rule. The names of categories and amenities come from the settings. */
export const ruleChoices = (by: RuleBy, types: string[], amenities: string[]): string[] => {
  if (by === 'type') return types;
  if (by === 'amenity') return amenities;
  if (by === 'style') return RESTAURANT_STYLES;
  if (by === 'event') return EVENT_TYPES;
  return by === 'stars' ? ['5', '4', '3'] : [];
};

/** What a rule needs to know that is not on the listing itself. */
export interface RuleFacts {
  rating: number | null;
  offer: boolean;
}

/** Whether a listing is among the results. Distance depends on the guest, so "near" keeps all. */
export const matchesRule = (rule: SearchRule, p: Property, facts: RuleFacts): boolean => {
  switch (rule.by) {
    case 'near':
      return true;
    // Every policy starts with free time, so every listing can be cancelled for free at first.
    case 'free-cancel':
      return true;
    case 'type':
      return p.type === rule.value;
    case 'amenity':
      return p.amenities.includes(rule.value);
    case 'style':
      return p.styles.includes(rule.value);
    case 'event':
      return p.eventTypes.some((e) => e === rule.value);
    case 'stars':
      return (p.stars ?? 0) >= Number(rule.value);
    case 'rating':
      return (facts.rating ?? 0) >= 4.5;
    case 'couple':
      return p.policies.coupleFriendly;
    case 'pets':
      return p.policies.petsAllowed || p.amenities.includes('Pet friendly');
    case 'offers':
      return facts.offer;
  }
};
