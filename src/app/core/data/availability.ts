import type { Booking, BookingStatus, Property, RateDays, RoomType, UnitClosure } from '../models';
import { parseIsoDate, toMinutes } from '../dates';

/** Bookings in these states hold a room or a table. */
const HOLDING: ReadonlySet<BookingStatus> = new Set([
  'awaiting',
  'awaiting-payment',
  'confirmed',
  'checked-in',
  'completed',
]);

export const holdsStock = (b: Booking): boolean => HOLDING.has(b.status);

/** Why a property cannot be booked for a date because it opens later, or null when it can. */
export const openingProblem = (property: Pick<Property, 'opensOn'>, date: string): string | null =>
  date < property.opensOn
    ? `Bookings start on ${parseIsoDate(property.opensOn).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}.`
    : null;

export const rateKey = (roomTypeId: string, date: string): string => `${roomTypeId}|${date}`;

export interface NightState {
  date: string;
  price: number;
  sold: number;
  blocked: number;
  free: number;
  minStay: number;
  closedToArrival: boolean;
  /** True when the price differs from the room type's base price. */
  priceChanged: boolean;
}

/** One night of one room type. Guest bookings and blocked rooms share the same count. */
export const nightState = (
  room: RoomType,
  date: string,
  rates: RateDays,
  bookings: Booking[],
): NightState => {
  const day = rates[rateKey(room.id, date)] ?? {};
  const sold = bookings
    .filter((b) => b.roomTypeId === room.id && holdsStock(b) && b.start <= date && date < b.end)
    .reduce((sum, b) => sum + b.units, 0);
  const blocked = Math.min(day.blocked ?? 0, Math.max(0, room.units - sold));
  return {
    date,
    price: day.price ?? room.basePrice,
    sold,
    blocked,
    free: Math.max(0, room.units - sold - blocked),
    minStay: day.minStay ?? 1,
    closedToArrival: day.closedToArrival ?? false,
    priceChanged: day.price !== undefined && day.price !== room.basePrice,
  };
};

/** Whether two visits of the same length at one table overlap. */
export const visitsOverlap = (a: string, b: string, visitMinutes: number): boolean =>
  Math.abs(toMinutes(a) - toMinutes(b)) < visitMinutes;

export const isTableTaken = (
  unitId: string,
  date: string,
  time: string,
  visitMinutes: number,
  bookings: Booking[],
): boolean =>
  bookings.some(
    (b) =>
      b.unitId === unitId &&
      holdsStock(b) &&
      b.start === date &&
      !!b.time &&
      visitsOverlap(b.time, time, visitMinutes),
  );

export const isClosed = (
  unitId: string,
  sectionKey: string,
  date: string,
  closures: UnitClosure[],
): boolean =>
  closures.some(
    (c) =>
      c.from <= date &&
      date <= c.to &&
      (c.target === 'unit' ? c.targetId === unitId : c.targetId === sectionKey),
  );
