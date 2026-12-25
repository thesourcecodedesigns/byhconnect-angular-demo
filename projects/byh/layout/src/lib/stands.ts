import type { Layout, LayoutFloor, StandRing, UnitStatus } from './format';
import { newLevel } from './rows';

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

/** A new empty stand on the same tier, with the pitch in front. */
export const newStand = (id: string, label: string, like: LayoutFloor): LayoutFloor => ({
  ...newLevel(id, label, like),
  landmarks: [{ id: 'stage', kind: 'stage', label: 'Pitch', x: 4, y: 1, w: 16, h: 3 }],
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
