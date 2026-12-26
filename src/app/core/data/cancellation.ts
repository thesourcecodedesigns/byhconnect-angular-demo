import { addDays, daysBetween, toMinutes, toTime } from '../dates';
import type { Booking, CancellationPolicy, Property, TicketRules } from '../models';
import { refundable } from './money-state';

/** One stretch of time before a booking, and what cancelling in it costs. */
export interface CancelStep {
  /** Local date and time, `yyyy-mm-ddTHH:mm`. Null for the last step, which has no end. */
  until: string | null;
  /** The part of the price the guest loses, in rupees. */
  charge: number;
  /** What goes back to the guest, from what was paid in the app. */
  back: number;
}

/** A local date and time some hours before another. */
export const hoursBefore = (date: string, time: string, hours: number): string => {
  const minutes = toMinutes(time) - hours * 60;
  const days = Math.floor(minutes / 1440);
  return `${addDays(date, days)}T${toTime(minutes - days * 1440)}`;
};

const localTime = (at: Date): string => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}T${pad(at.getHours())}:${pad(at.getMinutes())}`;
};

/** The steps for one booking with real dates. Steps that had passed when it was made are left out. */
export const cancelSteps = (
  b: Booking,
  property: Pick<Property, 'kind' | 'policies'>,
  policy: CancellationPolicy,
  tickets: TicketRules,
): CancelStep[] => {
  // Halls charge a part of the advance. Everything else is a part of the total.
  const price = b.payment === 'advance' ? b.advance : b.amount;
  const half = Math.round(price / 2);
  const steps: [string | null, number][] = [];
  const endOfDay = (days: number) => `${addDays(b.start, -days)}T23:59`;
  const booked = localTime(new Date(b.createdAt));

  // Nothing was paid to hold a table or hall like this, so there is nothing to lose.
  if ((b.kind === 'table' || b.kind === 'space') && b.payment === 'at-property')
    return [{ until: endOfDay(0), charge: 0, back: 0 }];
  if (b.kind === 'stay') {
    const before = (hours: number) => hoursBefore(b.start, property.policies.checkIn, hours);
    const nights = Math.max(1, daysBetween(b.start, b.end));
    steps.push([before(policy.stayHours), 0]);
    if (policy.stayHalfHours) steps.push([before(policy.stayHalfHours), half]);
    const last = { 'one-night': Math.round(price / nights), half, full: price };
    steps.push([null, last[policy.stayCharge]]);
  } else if (b.kind === 'table') {
    const before = (hours: number) => hoursBefore(b.start, b.time ?? '00:00', hours);
    const late = booked > before(policy.tableHours);
    steps.push([before(late ? policy.tableLateHours : policy.tableHours), 0]);
    if (policy.tableHalfHours) steps.push([before(policy.tableHalfHours), half]);
    steps.push([null, price]);
  } else if (b.kind === 'space') {
    steps.push([endOfDay(policy.hallDays), 0], [endOfDay(policy.hallHalfDays), half]);
    steps.push([null, price]);
  } else if (property.kind === 'cinema') {
    steps.push([hoursBefore(b.start, b.time ?? '00:00', tickets.movieHours), 0], [null, price]);
  } else {
    steps.push([endOfDay(tickets.fullDays), 0], [endOfDay(tickets.halfDays), half]);
    steps.push([null, price]);
  }
  const paid = refundable(b);
  return steps
    .filter(([until]) => !until || until >= booked)
    .map(([until, charge]) => ({ until, charge, back: Math.max(0, paid - charge) }));
};

/** The step that applies at a moment. */
export const stepNow = (steps: CancelStep[], at = new Date()): CancelStep => {
  const now = localTime(at);
  return steps.find((s) => !s.until || s.until >= now) ?? steps.at(-1)!;
};
