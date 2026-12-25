import type { Box, Layout, LayoutFloor, LayoutUnit, ViewType } from './format';
import { boxesOverlap } from './geometry';
import { allUnits } from './units';

export interface LayoutProblem {
  floorId: string;
  /** The table or landmark to select when the partner opens this problem. */
  itemId: string | null;
  message: string;
}

/** How large a drawing can get. A category can set its own. */
export interface LayoutLimits {
  /** Longest table number or space name. Seats are named after their row. */
  label: number;
  /** Most seats at one table, or guests in one space. */
  capacity: number;
  /** Most tables, spaces or seats on one floor, level or stand. */
  unitsPerFloor: number;
  /** Most seats in one row. */
  seatsPerRow: number;
  /** Most price tiers. */
  tiers: number;
  /** Most stands around one ground. */
  stands: number;
}

const LIMITS: LayoutLimits = {
  label: 6,
  capacity: 24,
  unitsPerFloor: 1000,
  seatsPerRow: 60,
  tiers: 6,
  stands: 40,
};

export const DEFAULT_LIMITS: Record<ViewType, LayoutLimits> = {
  tablePlan: LIMITS,
  spacePlan: { ...LIMITS, label: 24, capacity: 5000 },
  seatMap: LIMITS,
};

/** What is wrong with a drawing by itself. An app adds its own checks, such as upcoming bookings. */
export const checkLayout = (
  draft: Layout,
  limits: LayoutLimits = DEFAULT_LIMITS[draft.viewType],
): LayoutProblem[] =>
  draft.viewType === 'seatMap' ? checkSeats(draft, limits) : checkPlan(draft, limits);

const isInside = (box: Box, floor: LayoutFloor): boolean =>
  box.x >= 0 && box.y >= 0 && box.x + box.w <= floor.width && box.y + box.h <= floor.height;

const checkPlan = (draft: Layout, limits: LayoutLimits): LayoutProblem[] => {
  const problems: LayoutProblem[] = [];
  const spaces = draft.viewType === 'spacePlan';
  const word = spaces ? 'space' : 'table';
  const called = (label: string) => (spaces ? label : `Table ${label}`);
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

    if (floor.units.length > limits.unitsPerFloor) {
      add(null, `Floor ${floor.label} has more than ${limits.unitsPerFloor} ${word}s.`);
    }

    floor.units.forEach((u, i) => {
      const label = u.label.trim();
      const name = label ? called(label) : `A ${word} without a ${spaces ? 'name' : 'number'}`;
      if (!label) add(u.unitId, `A ${word} has no ${spaces ? 'name' : 'number'}.`);
      else if (label.length > limits.label)
        add(u.unitId, `${name}: use ${limits.label} characters or fewer.`);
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

  return problems;
};

/** Seats sit on one line per row, so rows are compared line by line. */
const checkSeats = (draft: Layout, limits: LayoutLimits): LayoutProblem[] => {
  const problems: LayoutProblem[] = [];
  const all = allUnits(draft);
  const first = draft.floors[0]?.id ?? '';
  if (!all.length)
    problems.push({ floorId: first, itemId: null, message: 'Add at least one row.' });

  const countLabels = (units: LayoutUnit[]) => {
    const labels = new Map<string, number>();
    for (const u of units) labels.set(u.label, (labels.get(u.label) ?? 0) + 1);
    return labels;
  };
  const everywhere = countLabels(all);

  const stands = draft.floors.filter((f) => f.stand);
  if (stands.length > limits.stands)
    problems.push({
      floorId: first,
      itemId: null,
      message: `Use up to ${limits.stands} stands. There are ${stands.length}.`,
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
    if (floor.units.length > limits.unitsPerFloor)
      problems.push({
        floorId: floor.id,
        itemId: null,
        message: `${floor.label} has more than ${limits.unitsPerFloor} seats.`,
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
