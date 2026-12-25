import { addDays } from '../dates';
import type { Booking, EventShow, Layout, LayoutUnit, SeatMap, UnitStatus } from '../models';
import { holdsStock } from './availability';
import { type LayoutProblem, MAX_UNITS_PER_FLOOR, allUnits } from './layout-checks';

/** The refund steps guests already see in the Book Your Hour app. */
export const TICKET_REFUNDS = 'Full refund until 7 days before, half until 2 days before';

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

/** For example "VIP A3, A4. Gold C7". */
export const seatsLabel = (layout: Layout, seatIds: string[]): string => {
  const wanted = new Set(seatIds);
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

/** What a guest who cancels today would get back. */
export const ticketRefundShare = (showDate: string, day: string): 1 | 0.5 | 0 =>
  day <= addDays(showDate, -7) ? 1 : day <= addDays(showDate, -2) ? 0.5 : 0;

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

  const labels = new Map<string, number>();
  for (const u of all) labels.set(u.label, (labels.get(u.label) ?? 0) + 1);

  for (const floor of draft.floors) {
    const reported = new Set<string>();
    const add = (seat: LayoutUnit, message: string) => {
      if (reported.has(message)) return;
      reported.add(message);
      problems.push({ floorId: floor.id, itemId: seat.unitId, message });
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
