import type { Booking, Box, Layout, LayoutFloor, LayoutUnit, ViewType } from '../models';
import { holdsStock } from './availability';

export interface LayoutProblem {
  floorId: string;
  /** The table or landmark to select when the partner opens this problem. */
  itemId: string | null;
  message: string;
}

/** Longest table number or space name. */
export const MAX_LABEL: Record<Exclude<ViewType, 'seatMap'>, number> = {
  tablePlan: 6,
  spacePlan: 24,
};
export const MAX_UNITS_PER_FLOOR = 1000;

export const boxesOverlap = (a: Box, b: Box): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

const isInside = (box: Box, floor: LayoutFloor): boolean =>
  box.x >= 0 && box.y >= 0 && box.x + box.w <= floor.width && box.y + box.h <= floor.height;

export const allUnits = (layout: Layout): LayoutUnit[] => layout.floors.flatMap((f) => f.units);

/** Sections repeat across floors, so closures refer to a floor and a section together. */
export const sectionKey = (floorId: string, sectionId: string): string => `${floorId}/${sectionId}`;

const floorOf = (layout: Layout, unitId: string): string | undefined =>
  layout.floors.find((f) => f.units.some((u) => u.unitId === unitId))?.id;

/**
 * The checks a layout must pass before it goes live. `bookings` are the property's
 * bookings; only upcoming ones that still hold a table matter.
 */
export const checkLayout = (
  draft: Layout,
  published: Layout | null,
  bookings: Booking[],
  todayIso: string,
): LayoutProblem[] => {
  const problems: LayoutProblem[] = [];
  const spaces = draft.viewType === 'spacePlan';
  const word = spaces ? 'space' : 'table';
  const called = (label: string) => (spaces ? label : `Table ${label}`);
  const maxLabel = MAX_LABEL[spaces ? 'spacePlan' : 'tablePlan'];
  const labels = new Map<string, number>();
  for (const u of allUnits(draft)) {
    const key = u.label.trim().toLowerCase();
    labels.set(key, (labels.get(key) ?? 0) + 1);
  }

  if (!allUnits(draft).length) {
    problems.push({
      floorId: draft.floors[0]?.id ?? '',
      itemId: null,
      message: `Add at least one ${word}.`,
    });
  }

  for (const floor of draft.floors) {
    const add = (itemId: string | null, message: string) =>
      problems.push({ floorId: floor.id, itemId, message });

    if (floor.units.length > MAX_UNITS_PER_FLOOR) {
      add(null, `Floor ${floor.label} has more than ${MAX_UNITS_PER_FLOOR} ${word}s.`);
    }

    floor.units.forEach((u, i) => {
      const label = u.label.trim();
      const name = label ? called(label) : `A ${word} without a ${spaces ? 'name' : 'number'}`;
      if (!label) add(u.unitId, `A ${word} has no ${spaces ? 'name' : 'number'}.`);
      else if (label.length > maxLabel)
        add(u.unitId, `${name}: use ${maxLabel} characters or fewer.`);
      else if (labels.get(label.toLowerCase())! > 1)
        add(u.unitId, `${name}: this ${spaces ? 'name' : 'number'} is used more than once.`);
      if (!(u.seats >= 1))
        add(u.unitId, spaces ? `${name} needs a capacity.` : `${name} needs at least one seat.`);
      if (!floor.sections.some((s) => s.id === u.sectionId))
        add(u.unitId, `${name} needs a section.`);
      if (!isInside(u, floor)) add(u.unitId, `${name} is outside the floor.`);

      const other = floor.units.slice(i + 1).find((o) => boxesOverlap(u, o));
      if (other)
        add(u.unitId, `${name} overlaps ${spaces ? other.label : `table ${other.label}`}.`);
      const landmark = floor.landmarks.find((l) => boxesOverlap(u, l));
      if (landmark) add(u.unitId, `${name} overlaps ${landmark.label || 'a landmark'}.`);
    });

    for (const l of floor.landmarks) {
      if (!isInside(l, floor)) add(l.id, `${l.label || 'A landmark'} is outside the floor.`);
    }
  }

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
          message: `${called(before.label)} has upcoming bookings (${codes}). Cancel them or put the ${word} back.`,
        });
      } else {
        const tooBig = upcoming.filter((b) => b.guests > now.seats);
        if (tooBig.length) {
          problems.push({
            floorId: floorOf(draft, now.unitId) ?? '',
            itemId: now.unitId,
            message: `${called(now.label)} is too small for ${tooBig.map((b) => `${b.code} (${b.guests} guests)`).join(', ')}.`,
          });
        }
      }
    }
  }
  return problems;
};
