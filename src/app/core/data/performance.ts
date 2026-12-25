import { addDays, daysBetween, eachDate } from '../dates';
import type { Booking, Property } from '../models';
import { billOf } from './bill';

export interface DayFigures {
  date: string;
  revenue: number;
  /** Visits that start on this day. */
  bookings: number;
  /** Room nights, guests at tables, space bookings or tickets. */
  volume: number;
  /** Rooms on sale. Zero for everything except stays. */
  capacity: number;
}

const COUNTED: Booking['status'][] = ['confirmed', 'checked-in', 'completed', 'no-show'];

/** What a booking is worth to the property. A guest who did not come leaves only what was kept. */
export const worthOf = (b: Booking): number => {
  const bill = billOf(b);
  if (b.status === 'no-show') return bill.inApp;
  return Math.max(0, (bill.total ?? bill.inApp) - (b.kind === 'table' ? 0 : b.refunded));
};

/** Adds up the bookings of a property day by day. A stay is spread over its nights. */
export const dailyFigures = (
  property: Property,
  bookings: Booking[],
  from: string,
  days: number,
): DayFigures[] => {
  const end = addDays(from, days);
  const capacity =
    property.kind === 'stay' ? property.roomTypes.reduce((sum, r) => sum + r.units, 0) : 0;
  const out = new Map(
    eachDate(from, end).map((date): [string, DayFigures] => [
      date,
      { date, revenue: 0, bookings: 0, volume: 0, capacity },
    ]),
  );
  for (const b of bookings) {
    if (b.propertyId !== property.id || !COUNTED.includes(b.status)) continue;
    const first = out.get(b.start);
    if (first) first.bookings++;
    const came = b.status !== 'no-show';
    if (b.kind === 'stay') {
      const nights = Math.max(1, daysBetween(b.start, b.end));
      for (const date of eachDate(b.start, b.end)) {
        const day = out.get(date);
        if (!day) continue;
        day.revenue += worthOf(b) / nights;
        if (came) day.volume += b.units;
      }
    } else if (first) {
      first.revenue += worthOf(b);
      if (came) first.volume += b.kind === 'space' ? 1 : b.guests;
    }
  }
  return [...out.values()].map((d) => ({ ...d, revenue: Math.round(d.revenue) }));
};
