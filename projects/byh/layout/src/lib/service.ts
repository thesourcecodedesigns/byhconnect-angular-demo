import type { Layout } from './format';

/**
 * What cannot be used now, such as a broken seat, with the reason for each. It is kept apart from the
 * drawing, so it counts at once and for every version. The reasons are for the partner, and the viewer
 * never shows them.
 */
export interface OutOfService {
  /** Seats, tables or spaces, by unit ID. */
  units: Readonly<Record<string, string>>;
  /** Whole floors, levels or stands, by floor ID. */
  floors: Readonly<Record<string, string>>;
}

export type ServiceTarget = Partial<Record<keyof OutOfService, readonly string[]>>;

export const ALL_IN_SERVICE: OutOfService = { units: {}, floors: {} };

export const isOutOfService = (out: OutOfService, floorId: string, unitId: string): boolean =>
  Object.hasOwn(out.floors, floorId) || Object.hasOwn(out.units, unitId);

/** Every unit that cannot be used, counting the ones on a floor or stand that is out as a whole. */
export const outOfServiceIds = (layout: Layout, out: OutOfService): Set<string> =>
  new Set(
    layout.floors.flatMap((f) =>
      f.units.filter((u) => isOutOfService(out, f.id, u.unitId)).map((u) => u.unitId),
    ),
  );

export const takeOut = (
  out: OutOfService,
  { units = [], floors = [] }: ServiceTarget,
  reason = '',
): OutOfService => ({
  units: { ...out.units, ...Object.fromEntries(units.map((id) => [id, reason])) },
  floors: { ...out.floors, ...Object.fromEntries(floors.map((id) => [id, reason])) },
});

const without = (from: OutOfService['units'], ids: readonly string[]) =>
  Object.fromEntries(Object.entries(from).filter(([id]) => !ids.includes(id)));

/** Makes these items the way they were before, with their own reasons. Anything else stays as it is now. */
export const restoreService = (
  now: OutOfService,
  before: OutOfService,
  { units = [], floors = [] }: ServiceTarget,
): OutOfService => {
  const restore = (kind: keyof OutOfService, ids: readonly string[]) => ({
    ...without(now[kind], ids),
    ...Object.fromEntries(Object.entries(before[kind]).filter(([id]) => ids.includes(id))),
  });
  return { units: restore('units', units), floors: restore('floors', floors) };
};

export const putBack = (
  out: OutOfService,
  { units = [], floors = [] }: ServiceTarget,
): OutOfService => ({ units: without(out.units, units), floors: without(out.floors, floors) });
