import { locale } from '../language';
import type {
  Booking,
  BookingStatus,
  CalendarLink,
  Property,
  RateDays,
  RoomType,
  UnitClosure,
} from '../models';
import { parseIsoDate, toMinutes } from '../dates';

/** Bookings in these states hold a room or a table. */
const HOLDING: ReadonlySet<BookingStatus> = new Set([
  'awaiting',
  'awaiting-payment',
  'confirmed',
  'checked-in',
  'completed',
]);

/** The last day of a stay, with the nights that an accepted request holds until it is paid. */
export const heldUntil = (b: Booking): string => (b.extend?.payBy ? b.extend.end : b.end);

export const holdsStock = (b: Booking): boolean => HOLDING.has(b.status);

/** Why a property cannot be booked for a date because it opens later, or null when it can. */
export const openingProblem = (property: Pick<Property, 'opensOn'>, date: string): string | null =>
  date < property.opensOn
    ? $localize`Bookings start on ${parseIsoDate(property.opensOn).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' })}:year:.`
    : null;

export const rateKey = (roomTypeId: string, date: string): string => `${roomTypeId}|${date}`;

export interface NightState {
  date: string;
  price: number;
  sold: number;
  blocked: number;
  /** The other booking site that has taken a room, or null. It is part of `blocked`. */
  outside: string | null;
  free: number;
  minStay: number;
  closedToArrival: boolean;
  /** True when the price differs from the room type's base price. */
  priceChanged: boolean;
}

/**
 * One night of one room type. Guest bookings, blocked rooms and nights taken on other booking
 * sites share the same count.
 */
export const nightState = (
  room: RoomType,
  date: string,
  rates: RateDays,
  bookings: Booking[],
  links: CalendarLink[],
): NightState => {
  const day = rates[rateKey(room.id, date)] ?? {};
  const sold = bookings
    .filter(
      (b) => b.roomTypeId === room.id && holdsStock(b) && b.start <= date && date < heldUntil(b),
    )
    .reduce((sum, b) => sum + b.units, 0);
  const outside =
    links.find((l) => l.roomTypeId === room.id && l.busy.some((s) => s.from <= date && date < s.to))
      ?.name ?? null;
  const blocked = Math.min((day.blocked ?? 0) + (outside ? 1 : 0), Math.max(0, room.units - sold));
  return {
    date,
    price: day.price ?? room.basePrice,
    sold,
    blocked,
    outside,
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

/** A stretch of a day in minutes from midnight. */
export interface DaySlot {
  from: number;
  to: number;
}

export const closureCovers = (
  c: Pick<UnitClosure, 'target' | 'targetId'>,
  unitId: string,
  sectionKey: string,
): boolean => c.target === 'all' || c.targetId === (c.target === 'unit' ? unitId : sectionKey);

/** Whether a closure touches this time. Without a time, only whole days count. */
export const closedThen = (
  c: Pick<UnitClosure, 'from' | 'to' | 'hours'>,
  date: string,
  slot?: DaySlot,
): boolean =>
  c.from <= date &&
  date <= c.to &&
  (!c.hours || (!!slot && toMinutes(c.hours.from) < slot.to && slot.from < toMinutes(c.hours.to)));

export const isClosed = (
  unitId: string,
  sectionKey: string,
  date: string,
  closures: UnitClosure[],
  slot?: DaySlot,
): boolean =>
  closures.some((c) => closureCovers(c, unitId, sectionKey) && closedThen(c, date, slot));

/** The time a visit takes a table for. */
export const visitSlot = (time: string, visitMinutes: number): DaySlot => ({
  from: toMinutes(time),
  to: toMinutes(time) + visitMinutes,
});
