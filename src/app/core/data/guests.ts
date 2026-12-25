import type { Guest } from '../models';

/** Why this guest cannot book, or null when they can. The real API must check this for every booking. */
export const guestProblem = (guests: Guest[], id: string): string | null =>
  guests.find((g) => g.id === id)?.blocked
    ? $localize`This guest account is blocked, so it cannot make new bookings.`
    : guests.find((g) => g.id === id)?.deletedAt
      ? $localize`This guest account was deleted.`
      : null;
