import { toIsoDate, toMinutes } from '../dates';
import type {
  Booking,
  EventShow,
  Layout,
  LayoutFloor,
  LayoutUnit,
  PropertyKind,
  SeatMap,
  StandRing,
  TicketRules,
  UnitStatus,
  VenueEvent,
} from '../models';
import { holdsStock } from './availability';
import { type LayoutProblem, MAX_UNITS_PER_FLOOR, allUnits } from './layout-checks';
import { isSeated } from './reference.data';

const count = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

/** The refund steps as guests read them. Nobody plans a movie a week ahead, so it has its own rule. */
export const ticketRules = (kind: PropertyKind | undefined, rules: TicketRules): string =>
  kind === 'cinema'
    ? `Full refund until ${count(rules.movieHours, 'hour')} before the show, then no refund`
    : `Full refund until ${count(rules.fullDays, 'day')} before, half until ${count(rules.halfDays, 'day')} before`;

/** Seats one guest can buy in one order. */
export const maxTickets = (kind: PropertyKind | undefined, rules: TicketRules): number =>
  rules.maxSeats[isSeated(kind) ? kind : 'hall'];

/** Stands that fit around one ground, on both tiers. */
export const MAX_STANDS = 40;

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
  if (tags.length > MAX_TAGS) return `Use up to ${MAX_TAGS} tags.`;
  return tags.some((t) => t.length > 20) ? 'Keep each tag to 20 letters.' : null;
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
}

export const tierSales = (show: EventShow, map: SeatMap, bookings: Booking[]): TierSales[] => {
  const layout = showLayout(show, map);
  const sold = soldSeats(show.id, bookings);
  const held = new Set(show.heldSeats);
  return tiersOf(layout).map((t) => {
    const seats = allUnits(layout).filter((u) => u.sectionId === t.id);
    return {
      ...t,
      price: show.prices[t.id] ?? 0,
      seats: seats.length,
      sold: seats.filter((u) => sold.has(u.unitId)).length,
      held: seats.filter((u) => held.has(u.unitId) && !sold.has(u.unitId)).length,
    };
  });
};

/** Price tiers in use, in the order the partner drew them. Levels share tiers by ID. */
export const tiersOf = (layout: Layout): { id: string; label: string }[] => {
  const used = new Set(allUnits(layout).map((u) => u.sectionId));
  const seen = new Map<string, { id: string; label: string }>();
  for (const s of layout.floors.flatMap((f) => f.sections))
    if (used.has(s.id) && !seen.has(s.id)) seen.set(s.id, s);
  return [...seen.values()];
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

/** For example "Stand B, Gate 2". */
export const standName = (floor: LayoutFloor): string =>
  floor.stand?.gate ? `${floor.label}, Gate ${floor.stand.gate}` : floor.label;

/** One stand as the stadium map draws it. */
export interface StandView {
  id: string;
  label: string;
  ring: StandRing;
  /** The colour of the ticket category that most of its seats have. */
  tier: number;
  tierLabel: string;
  seats: number;
  sold: number;
  held: number;
  free: number;
}

export const isStadium = (layout: Layout): boolean => layout.floors.some((f) => f.stand);

/** The stands of a stadium, with the seats that are still free. Empty for any other seat map. */
export const standsOf = (layout: Layout, statuses: Record<string, UnitStatus> = {}): StandView[] =>
  layout.floors.flatMap((f) => {
    if (!f.stand) return [];
    const count = new Map<string, number>();
    let sold = 0;
    let held = 0;
    for (const u of f.units) {
      count.set(u.sectionId, (count.get(u.sectionId) ?? 0) + 1);
      if (statuses[u.unitId] === 'booked') sold++;
      else if (statuses[u.unitId] === 'closed') held++;
    }
    const main = [...count].sort((a, b) => b[1] - a[1])[0]?.[0];
    const tier = f.sections.findIndex((s) => s.id === main);
    return [
      {
        id: f.id,
        label: f.label,
        ring: f.stand.ring,
        tier,
        tierLabel: f.sections[tier]?.label ?? '',
        seats: f.units.length,
        sold,
        held,
        free: f.units.length - sold - held,
      },
    ];
  });

/** Checks a seat map before it is published. Seats sit on one line per row, so rows are compared line by line. */
export const checkSeatMap = (draft: Layout, space: LayoutUnit | undefined): LayoutProblem[] => {
  const problems: LayoutProblem[] = [];
  const all = allUnits(draft);
  const first = draft.floors[0]?.id ?? '';
  if (!all.length)
    problems.push({ floorId: first, itemId: null, message: 'Add at least one row.' });
  if (!space)
    problems.push({
      floorId: first,
      itemId: null,
      message: 'Choose the space these seats are in.',
    });
  else if (all.length > space.seats)
    problems.push({
      floorId: first,
      itemId: null,
      message: `${all.length} seats are more than ${space.label} holds (${space.seats}).`,
    });

  const countLabels = (units: LayoutUnit[]) => {
    const labels = new Map<string, number>();
    for (const u of units) labels.set(u.label, (labels.get(u.label) ?? 0) + 1);
    return labels;
  };
  const everywhere = countLabels(all);

  const stands = draft.floors.filter((f) => f.stand);
  if (stands.length > MAX_STANDS)
    problems.push({
      floorId: first,
      itemId: null,
      message: `Use up to ${MAX_STANDS} stands. There are ${stands.length}.`,
    });
  const names = new Set<string>();
  for (const f of stands) {
    const name = f.label.trim().toLowerCase();
    if (names.has(name))
      problems.push({
        floorId: f.id,
        itemId: null,
        message: `Two stands are called ${f.label}.`,
      });
    names.add(name);
    if (all.length && !f.units.length)
      problems.push({ floorId: f.id, itemId: null, message: `${f.label} has no seats.` });
  }

  for (const floor of draft.floors) {
    // Rows are named from A again in every stand.
    const labels = floor.stand ? countLabels(floor.units) : everywhere;
    const where = floor.stand ? `${floor.label}: ` : '';
    const reported = new Set<string>();
    const add = (seat: LayoutUnit, message: string) => {
      if (reported.has(message)) return;
      reported.add(message);
      problems.push({ floorId: floor.id, itemId: seat.unitId, message: where + message });
    };
    if (floor.units.length > MAX_UNITS_PER_FLOOR)
      problems.push({
        floorId: floor.id,
        itemId: null,
        message: `${floor.label} has more than ${MAX_UNITS_PER_FLOOR} seats.`,
      });
    const lines = new Map<number, LayoutUnit[]>();
    for (const u of floor.units) {
      if (labels.get(u.label)! > 1) add(u, `Row ${u.row} is used more than once.`);
      if (!floor.sections.some((s) => s.id === u.sectionId)) add(u, `Row ${u.row} needs a tier.`);
      if (u.x < 0 || u.y < 0 || u.x + u.w > floor.width || u.y + u.h > floor.height)
        add(u, `Row ${u.row} is outside the plan.`);
      const mark = floor.landmarks.find(
        (l) => u.x < l.x + l.w && l.x < u.x + u.w && u.y < l.y + l.h && l.y < u.y + u.h,
      );
      if (mark) add(u, `Row ${u.row} overlaps ${mark.label || 'a landmark'}.`);
      lines.set(u.y, [...(lines.get(u.y) ?? []), u]);
    }
    for (const line of lines.values()) {
      line.sort((a, b) => a.x - b.x);
      line.forEach((u, i) => {
        const next = line[i + 1];
        if (next && next.x < u.x + u.w)
          add(
            u,
            u.row === next.row
              ? `Seats overlap in row ${u.row}.`
              : `Row ${u.row} overlaps row ${next.row}.`,
          );
      });
    }
  }
  return problems;
};
