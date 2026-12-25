import { type LayoutLimits, type LayoutProblem, allUnits, checkLayout } from '@byh/layout';

import type { Booking, Layout } from '../models';
import { holdsStock } from './availability';

const floorOf = (layout: Layout, unitId: string): string | undefined =>
  layout.floors.find((f) => f.units.some((u) => u.unitId === unitId))?.id;

/**
 * What upcoming bookings do not allow in a table plan or space plan. The layout library checks the drawing.
 * `bookings` are the property's bookings; only upcoming ones that still hold a table matter.
 */
export const bookingProblems = (
  draft: Layout,
  published: Layout | null,
  bookings: Booking[],
  todayIso: string,
): LayoutProblem[] => {
  const problems: LayoutProblem[] = [];
  const spaces = draft.viewType === 'spacePlan';
  const word = spaces ? $localize`space` : $localize`table`;
  const called = (label: string) => (spaces ? label : $localize`Table ${label}:label:`);
  if (published) {
    const current = new Map(allUnits(draft).map((u) => [u.unitId, u]));
    for (const before of allUnits(published)) {
      const upcoming = bookings.filter(
        (b) =>
          b.unitId === before.unitId &&
          holdsStock(b) &&
          b.status !== 'completed' &&
          b.start >= todayIso,
      );
      if (!upcoming.length) continue;
      const now = current.get(before.unitId);
      const codes = upcoming.map((b) => b.code).join(', ');
      if (!now) {
        problems.push({
          floorId: draft.floors[0]?.id ?? '',
          itemId: null,
          message: $localize`${called(before.label)}:label: has upcoming bookings (${codes}:codes:). Cancel them or put the ${word}:word: back.`,
        });
      } else {
        const tooBig = upcoming.filter((b) => b.guests > now.seats);
        if (tooBig.length) {
          problems.push({
            floorId: floorOf(draft, now.unitId) ?? '',
            itemId: now.unitId,
            message: $localize`${called(now.label)}:label: is too small for ${tooBig.map((b) => $localize`${b.code}:code: (${b.guests}:guests: guests)`).join(', ')}:tooBig:.`,
          });
        }
      }
    }
  }
  return problems;
};

/** Every check a table plan or space plan must pass before it goes live. */
export const checkPlan = (
  draft: Layout,
  published: Layout | null,
  bookings: Booking[],
  todayIso: string,
  limits?: LayoutLimits,
): LayoutProblem[] => [
  ...checkLayout(draft, limits),
  ...bookingProblems(draft, published, bookings, todayIso),
];
