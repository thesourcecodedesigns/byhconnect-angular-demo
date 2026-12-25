import type { Booking, CalendarLink, OutsideStay } from '../models';
import { holdsStock } from './availability';

/** A night that two calendars have both sold. One of the two guests has to be moved. */
export interface CalendarClash {
  id: string;
  roomTypeId: string;
  link: CalendarLink;
  stay: OutsideStay;
  /** The booking in our app, or the other calendar that has the same nights. */
  booking: Booking | null;
  other: { link: CalendarLink; stay: OutsideStay } | null;
  /** The nights both of them have. */
  from: string;
  to: string;
}

const overlap = (
  a: { from: string; to: string },
  b: { from: string; to: string },
): { from: string; to: string } | null => {
  const from = a.from > b.from ? a.from : b.from;
  const to = a.to < b.to ? a.to : b.to;
  return from < to ? { from, to } : null;
};

/** Every double booking from today onwards, the nearest first. */
export const calendarClashes = (
  links: CalendarLink[],
  bookings: Booking[],
  day: string,
): CalendarClash[] => {
  const out: CalendarClash[] = [];
  links.forEach((link, i) => {
    for (const stay of link.busy) {
      if (stay.to <= day) continue;
      const base = { roomTypeId: link.roomTypeId, link, stay };
      for (const booking of bookings) {
        if (booking.roomTypeId !== link.roomTypeId || !holdsStock(booking)) continue;
        const nights = overlap(stay, { from: booking.start, to: booking.end });
        if (nights && nights.to > day)
          out.push({ ...base, ...nights, booking, other: null, id: `${stay.id}|${booking.id}` });
      }
      for (const next of links.slice(i + 1)) {
        if (next.roomTypeId !== link.roomTypeId) continue;
        for (const other of next.busy) {
          const nights = overlap(stay, other);
          if (nights && nights.to > day)
            out.push({
              ...base,
              ...nights,
              booking: null,
              other: { link: next, stay: other },
              id: `${stay.id}|${other.id}`,
            });
        }
      }
    }
  });
  return out.sort((a, b) => a.from.localeCompare(b.from));
};
