import { toIsoDate } from '../dates';
import type { Booking, PropertyKind, SearchDay } from '../models';

/** The local day a booking was made on. */
export const madeOn = (b: Booking): string => toIsoDate(new Date(b.createdAt));

/**
 * Whether a booking counts as confirmed in the report. One that was cancelled later did reach
 * confirmation. One that takes the place of another did not start with a search.
 */
export const reachedConfirmation = (b: Booking): boolean =>
  !b.replaces && !['awaiting', 'awaiting-payment', 'declined', 'expired'].includes(b.status);

/** Counts one more guest who searched, opened a listing and went on to book. */
export const addVisit = (days: SearchDay[], date: string, kind: PropertyKind): SearchDay[] => {
  const one = { searches: 1, opened: 1, started: 1 };
  return days.some((d) => d.date === date && d.kind === kind)
    ? days.map((d) =>
        d.date === date && d.kind === kind
          ? { ...d, searches: d.searches + 1, opened: d.opened + 1, started: d.started + 1 }
          : d,
      )
    : [...days, { date, kind, ...one }];
};
