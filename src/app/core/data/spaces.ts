import { toMinutes, toTime } from '../dates';
import type {
  Booking,
  BookingView,
  EventShow,
  LayoutUnit,
  SeatMap,
  SpaceDuration,
  VenueEvent,
} from '../models';
import { holdsStock, isClosed } from './availability';
import { mapIdOf } from './event-rules';
import { allUnits, sectionKey } from './layout-checks';

/** Length and share of the day rate, as the guest app charges them. */
export const SPACE_DURATIONS: Record<
  SpaceDuration,
  { label: string; hours: number; share: number }
> = {
  '4-hours': { label: '4 hours', hours: 4, share: 0.4 },
  'half-day': { label: 'Half day', hours: 6, share: 0.6 },
  'full-day': { label: 'Full day', hours: 12, share: 1 },
};
export const DURATION_IDS = Object.keys(SPACE_DURATIONS) as SpaceDuration[];

const DAY_MINUTES = 24 * 60;

export const spacePrice = (dayRate: number, duration: SpaceDuration): number =>
  Math.round(dayRate * SPACE_DURATIONS[duration].share);

/** The part paid in the app: a third, rounded up to the next ₹1,000. */
export const spaceAdvance = (rental: number): number =>
  Math.min(rental, Math.ceil(rental / 3 / 1000) * 1000);

export const spaceEnd = (time: string, duration: SpaceDuration): string =>
  toTime(toMinutes(time) + SPACE_DURATIONS[duration].hours * 60);

/** One stretch of a day when a space is in use. */
export interface SpaceSlot {
  from: number;
  /** Minutes from midnight. A show that runs late is cut off at midnight. */
  to: number;
  label: string;
  bookingId: string | null;
  showId: string | null;
}

export interface SpaceUse {
  bookings: Booking[];
  shows: EventShow[];
  events: VenueEvent[];
  seatMaps: SeatMap[];
}

/** Minutes a show takes its space for, from the gates opening to the end. */
export const showSlot = (show: EventShow, event: VenueEvent): { from: number; to: number } => ({
  from: Math.min(toMinutes(show.gatesOpen), toMinutes(show.time)),
  to: Math.min(DAY_MINUTES, toMinutes(show.time) + event.durationMinutes),
});

/** Everything using one space on one date: guest bookings and shows with tickets on sale. */
export const spaceSlots = (spaceId: string, date: string, use: SpaceUse): SpaceSlot[] => {
  const out: SpaceSlot[] = use.bookings
    .filter(
      (b) =>
        b.kind === 'space' && b.unitId === spaceId && b.start === date && holdsStock(b) && !!b.time,
    )
    .map((b) => {
      const from = toMinutes(b.time!);
      return {
        from,
        to: from + SPACE_DURATIONS[b.duration!].hours * 60,
        label: b.guestName,
        bookingId: b.id,
        showId: null,
      };
    });
  const maps = new Set(use.seatMaps.filter((m) => m.spaceId === spaceId).map((m) => m.id));
  for (const show of use.shows) {
    if (show.date !== date || show.status !== 'on-sale') continue;
    const event = use.events.find((e) => e.id === show.eventId);
    if (event && maps.has(mapIdOf(show, event)))
      out.push({
        ...showSlot(show, event),
        label: event.title,
        bookingId: null,
        showId: show.id,
      });
  }
  return out.sort((a, b) => a.from - b.from);
};

export const slotsOverlap = (
  a: { from: number; to: number },
  b: { from: number; to: number },
): boolean => a.from < b.to && b.from < a.to;

/** The spaces guests can book now, or the draft ones before the first publish. */
export const spacesOf = (view: BookingView | null | undefined): LayoutUnit[] => {
  const layout = view?.versions[0]?.layout ?? view?.draft;
  return layout ? allUnits(layout) : [];
};

export const isSpaceClosed = (view: BookingView, spaceId: string, date: string): boolean => {
  const layout = view.versions[0]?.layout ?? view.draft;
  const floor = layout.floors.find((f) => f.units.some((u) => u.unitId === spaceId));
  const unit = floor?.units.find((u) => u.unitId === spaceId);
  return (
    !!floor &&
    !!unit &&
    isClosed(spaceId, sectionKey(floor.id, unit.sectionId), date, view.closures)
  );
};
