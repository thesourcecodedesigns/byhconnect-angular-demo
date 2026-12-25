import {
  ALL_IN_SERVICE,
  type LayoutLimits,
  type LayoutProblem,
  type OutOfService,
  allUnits,
  checkLayout,
  outOfServiceIds,
  standName,
  tiersOf,
} from '@byh/layout';

import { toIsoDate, toMinutes } from '../dates';
import { countOf } from '../language';
import type {
  Booking,
  EventShow,
  Layout,
  LayoutUnit,
  PropertyKind,
  SeatMap,
  TicketRules,
  UnitStatus,
  VenueEvent,
} from '../models';
import { holdsStock } from './availability';
import { isSeated } from './reference.data';

/** The refund steps as guests read them. Nobody plans a movie a week ahead, so it has its own rule. */
export const ticketRules = (kind: PropertyKind | undefined, rules: TicketRules): string =>
  kind === 'cinema'
    ? $localize`Full refund until ${countOf(rules.movieHours, $localize`hour`)}:movieHours: before the show, then no refund`
    : $localize`Full refund until ${countOf(rules.fullDays, $localize`day`)}:fullDays: before, half until ${countOf(rules.halfDays, $localize`day`)}:halfDays: before`;

/** Seats one guest can buy in one order. */
export const maxTickets = (kind: PropertyKind | undefined, rules: TicketRules): number =>
  rules.maxSeats[isSeated(kind) ? kind : 'hall'];

/** Tags on one event. */
export const MAX_TAGS = 5;

/** Splits "Indie, Folk" into tags, without repeats. */
export const tagsFrom = (typed: string): string[] => {
  const seen = new Set<string>();
  return typed
    .split(',')
    .map((t) => t.trim().replace(/\s+/g, ' '))
    .filter((t) => t && !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase()));
};

export const tagsProblem = (typed: string): string | null => {
  const tags = tagsFrom(typed);
  if (tags.length > MAX_TAGS) return $localize`Use up to ${MAX_TAGS}:MAX_TAGS: tags.`;
  return tags.some((t) => t.length > 20) ? $localize`Keep each tag to 20 letters.` : null;
};

/** The seat map of a show. A movie names its screen on each show, other events have one map. */
export const mapIdOf = (show: EventShow, event: VenueEvent): string =>
  show.seatMapId ?? event.seatMapId;

/** Online sales for a movie stop when it starts. */
export const hasStarted = (show: EventShow, now = new Date()): boolean => {
  if (!show.seatMapId) return false;
  const day = toIsoDate(now);
  return show.date === day && toMinutes(show.time) <= now.getHours() * 60 + now.getMinutes();
};

/** The drawing a show is sold on. A show with tickets on sale keeps its version for good. */
export const showLayout = (show: EventShow, map: SeatMap): Layout =>
  (show.mapVersion === null
    ? map.versions[0]
    : map.versions.find((v) => v.number === show.mapVersion)
  )?.layout ?? map.draft;

export const soldSeats = (showId: string, bookings: Booking[]): Map<string, Booking> => {
  const out = new Map<string, Booking>();
  for (const b of bookings) {
    // A no-show keeps the seat: it was paid for and the show has started.
    if (b.showId !== showId || !(holdsStock(b) || b.status === 'no-show')) continue;
    for (const id of b.seatIds) out.set(id, b);
  }
  return out;
};

/** Sold seats show as booked, and seats the partner keeps back as closed. */
export const seatStatuses = (show: EventShow, bookings: Booking[]): Record<string, UnitStatus> => ({
  ...Object.fromEntries(show.heldSeats.map((id) => [id, 'closed' as const])),
  ...Object.fromEntries(
    [...soldSeats(show.id, bookings).keys()].map((id) => [id, 'booked' as const]),
  ),
});

export type Availability = 'available' | 'filling' | 'sold-out';

/** How a showtime is coloured for guests. */
export const availability = (seats: number, taken: number): Availability =>
  taken >= seats ? 'sold-out' : taken >= seats * 0.6 ? 'filling' : 'available';

/**
 * What a guest who wants `count` seats has after tapping one. The seats next to it, up to an
 * aisle or a taken seat, come along until there are enough. A tap when all are chosen starts again.
 */
export const pickTogether = (
  layout: Layout,
  taken: ReadonlySet<string>,
  picked: string[],
  seatId: string,
  count: number,
): string[] => {
  if (picked.includes(seatId)) return picked.filter((id) => id !== seatId);
  const kept = picked.length >= count ? [] : picked;
  // Rows are named from A again in every stand of a stadium.
  const all = layout.floors.find((f) => f.units.some((u) => u.unitId === seatId))?.units ?? [];
  const first = all.find((u) => u.unitId === seatId);
  if (!first || taken.has(seatId)) return picked;
  const row = all.filter((u) => u.row === first.row).sort((a, b) => a.x - b.x);
  const out = [...kept];
  let last: LayoutUnit | null = null;
  for (const u of row.slice(row.indexOf(first))) {
    if (out.length >= count || taken.has(u.unitId) || out.includes(u.unitId)) break;
    if (last && u.x > last.x + last.w) break;
    out.push(u.unitId);
    last = u;
  }
  return out;
};

export interface TierSales {
  id: string;
  label: string;
  price: number;
  seats: number;
  sold: number;
  held: number;
  /** Not sold, and broken or under repair. */
  out: number;
}

export const tierSales = (
  show: EventShow,
  map: SeatMap,
  bookings: Booking[],
  service: OutOfService = ALL_IN_SERVICE,
): TierSales[] => {
  const layout = showLayout(show, map);
  const out = outOfServiceIds(layout, service);
  const sold = soldSeats(show.id, bookings);
  const held = new Set(show.heldSeats);
  return tiersOf(layout).map((t) => {
    const seats = allUnits(layout).filter((u) => u.sectionId === t.id);
    return {
      ...t,
      price: show.prices[t.id] ?? 0,
      seats: seats.length,
      sold: seats.filter((u) => sold.has(u.unitId)).length,
      held: seats.filter((u) => held.has(u.unitId) && !sold.has(u.unitId) && !out.has(u.unitId))
        .length,
      out: seats.filter((u) => out.has(u.unitId) && !sold.has(u.unitId)).length,
    };
  });
};

/** For example "VIP A3, A4. Gold C7", or "Stand B, Gate 2: General C4, C5" at a stadium. */
export const seatsLabel = (layout: Layout, seatIds: string[]): string => {
  const wanted = new Set(seatIds);
  const standSeats = layout.floors.filter(
    (f) => f.stand && f.units.some((u) => wanted.has(u.unitId)),
  );
  if (standSeats.length)
    return standSeats
      .map((f) => {
        const plain = { ...f, stand: undefined };
        return `${standName(f)}: ${seatsLabel({ ...layout, floors: [plain] }, seatIds)}`;
      })
      .join('. ');
  const seats = allUnits(layout).filter((u) => wanted.has(u.unitId));
  return tiersOf(layout)
    .map((t) => ({ t, list: seats.filter((u) => u.sectionId === t.id).map((u) => u.label) }))
    .filter((g) => g.list.length)
    .map((g) => `${g.t.label} ${g.list.join(', ')}`)
    .join('. ');
};

export const ticketTotal = (layout: Layout, show: EventShow, seatIds: string[]): number => {
  const wanted = new Set(seatIds);
  return allUnits(layout)
    .filter((u) => wanted.has(u.unitId))
    .reduce((sum, u) => sum + (show.prices[u.sectionId] ?? 0), 0);
};

/** Whether the seats fit the space they are set up in. */
export const spaceProblems = (draft: Layout, space: LayoutUnit | undefined): LayoutProblem[] => {
  const seats = allUnits(draft).length;
  const message = !space
    ? $localize`Choose the space these seats are in.`
    : seats > space.seats
      ? $localize`${seats}:seats: seats are more than ${space.label}:label: holds (${space.seats}:seats2:).`
      : null;
  return message ? [{ floorId: draft.floors[0]?.id ?? '', itemId: null, message }] : [];
};

/** Checks a seat map before it is published, also against the space it is set up in. */
export const checkSeatMap = (
  draft: Layout,
  space: LayoutUnit | undefined,
  limits?: LayoutLimits,
): LayoutProblem[] => [...checkLayout(draft, limits), ...spaceProblems(draft, space)];
