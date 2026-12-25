import { addDays } from '../dates';
import type {
  Booking,
  DateAsk,
  Guest,
  Property,
  PropertyKind,
  SavedListing,
  SearchDay,
} from '../models';
import { madeOn } from './search-days';

/** How many days of searches the sample data holds, with today. */
export const SEARCH_DAYS = 30;

const at = (day: string, daysAgo: number): string => `${addDays(day, -daysAgo)}T09:20:00.000Z`;

/** How many sample guests saved each listing. */
const SAVED: Record<string, number> = {
  marina: 64,
  courtyard: 17,
  amber: 48,
  'amber-hall': 22,
  'marina-cinemas': 9,
  'kayal-seminars': 6,
  'periyar-stadium': 14,
  kovalam: 31,
  highrange: 38,
  beypore: 12,
  lakeside: 27,
};

export const buildSaves = (day: string, guests: Guest[]): SavedListing[] => {
  const regulars = guests.filter((g) => g.id.startsWith('g-r'));
  return Object.entries(SAVED).flatMap(([propertyId, count], p) =>
    Array.from({ length: count }, (_, i) => ({
      propertyId,
      guestId: regulars[(i + p * 11) % regulars.length].id,
      at: at(day, (i * 7) % 75),
    })),
  );
};

export const buildAsks = (day: string, guests: Guest[]): DateAsk[] => {
  const regulars = guests.filter((g) => g.id.startsWith('g-r'));
  const rows: [string, string | null, number, number, number][] = [
    // Listing, room, first day from today, nights, and how many guests asked.
    ['marina', 'marina-grand', 1, 2, 4],
    ['marina', 'marina-grand', 8, 1, 3],
    ['marina', 'marina-junior', 2, 1, 2],
    ['courtyard', 'court-family', 9, 2, 3],
    ['amber', null, 0, 0, 5],
    ['amber', null, 1, 0, 2],
    ['amber-hall', null, 14, 0, 2],
  ];
  return rows.flatMap(([propertyId, roomTypeId, from, nights, count], r) =>
    Array.from({ length: count }, (_, i) => ({
      id: `ask-${r}-${i}`,
      propertyId,
      guestId: regulars[(r * 13 + i * 5) % regulars.length].id,
      roomTypeId,
      from: addDays(day, from),
      to: addDays(day, from + nights),
      at: at(day, i % 3),
    })),
  );
};

/** Made up, but always more than the bookings made that day, so the steps can only shrink. */
export const buildSearchDays = (
  day: string,
  properties: Property[],
  bookings: Booking[],
): SearchDay[] => {
  const kindOf = new Map(properties.map((p) => [p.id, p.kind]));
  const made = new Map<string, number>();
  for (const b of bookings) {
    const key = `${madeOn(b)}|${kindOf.get(b.propertyId)}`;
    made.set(key, (made.get(key) ?? 0) + 1);
  }
  const shape: Record<PropertyKind, [number, number, number]> = {
    // Guests who start for each booking, open for each start, and search for each open.
    stay: [1.9, 4.6, 2.4],
    restaurant: [1.5, 3.1, 1.9],
    hall: [2.6, 5.2, 1.7],
    cinema: [1.3, 2.2, 1.5],
    seminar: [1.6, 2.9, 1.6],
    stadium: [1.4, 2.6, 1.8],
  };
  return Array.from({ length: SEARCH_DAYS }, (_, i) => i).flatMap((i) => {
    const date = addDays(day, i - SEARCH_DAYS + 1);
    return (Object.keys(shape) as PropertyKind[]).map((kind, k) => {
      const [start, open, search] = shape[kind];
      const wobble = 1 + ((i * 7 + k * 3) % 9) / 20;
      const started = Math.ceil((made.get(`${date}|${kind}`) ?? 0) * start * wobble) + 2;
      const opened = Math.ceil(started * open * wobble);
      return { date, kind, started, opened, searches: Math.ceil(opened * search) };
    });
  });
};
