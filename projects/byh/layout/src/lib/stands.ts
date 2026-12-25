import type { Layout, LayoutFloor, StandRing, UnitStatus } from './format';
import { newLevel } from './rows';
import { ALL_IN_SERVICE, type OutOfService, isOutOfService } from './service';

/** For example "Stand B, Gate 2". Pass `text` for other words. */
export const standName = (
  floor: LayoutFloor,
  text = (label: string, gate: string): string =>
    $localize`:@@layout.stands.gate:${label}:label:, Gate ${gate}:gate:`,
): string => (floor.stand?.gate ? text(floor.label, floor.stand.gate) : floor.label);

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
  /** Not sold, and cannot be used now. */
  out: number;
  free: number;
  /** Nothing in this stand can be used now. */
  closed: boolean;
}

export const isStadium = (layout: Layout): boolean => layout.floors.some((f) => f.stand);

/** The stands of a stadium, with the seats that are still free. Empty for any other seat map. */
export const standsOf = (
  layout: Layout,
  statuses: Record<string, UnitStatus> = {},
  service: OutOfService = ALL_IN_SERVICE,
): StandView[] =>
  layout.floors.flatMap((f) => {
    if (!f.stand) return [];
    const count = new Map<string, number>();
    let sold = 0;
    let held = 0;
    let out = 0;
    for (const u of f.units) {
      count.set(u.sectionId, (count.get(u.sectionId) ?? 0) + 1);
      if (statuses[u.unitId] === 'booked') sold++;
      else if (isOutOfService(service, f.id, u.unitId)) out++;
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
        out,
        free: f.units.length - sold - held - out,
        closed: Object.hasOwn(service.floors, f.id) || (out > 0 && out === f.units.length),
      },
    ];
  });

/** A new empty stand on the same tier, with the pitch in front. */
export const newStand = (
  id: string,
  label: string,
  like: LayoutFloor,
  pitch = $localize`:@@layout.stadiumEditor.pitch:Pitch`,
): LayoutFloor => ({
  ...newLevel(id, label, like),
  landmarks: [{ id: 'stage', kind: 'stage', label: pitch, x: 4, y: 1, w: 16, h: 3 }],
  stand: { ring: like.stand?.ring ?? 'lower', gate: '' },
});

/** The same rows under a new name. Every seat gets an ID of its own. */
export const copyStand = (id: string, label: string, from: LayoutFloor): LayoutFloor => {
  const copy = structuredClone(from);
  return {
    ...copy,
    id,
    label,
    units: copy.units.map((u) => ({ ...u, unitId: `${id}-${u.label}` })),
  };
};

/** Swaps a stand with the next one on its tier. 1 is clockwise and -1 is the other way. */
export const moveStand = (layout: Layout, id: string, step: 1 | -1): void => {
  const { floors } = layout;
  const ring = floors.find((f) => f.id === id)?.stand?.ring;
  const places = floors.flatMap((f, i) => (f.stand?.ring === ring ? [i] : []));
  const at = places.findIndex((i) => floors[i].id === id);
  const from = places[at];
  const to = places[(at + step + places.length) % places.length];
  [floors[from], floors[to]] = [floors[to], floors[from]];
};
