import type { Layout, LayoutSection, LayoutUnit } from './format';

export const allUnits = (layout: Layout): LayoutUnit[] => layout.floors.flatMap((f) => f.units);

/** Sections repeat across floors, so closures refer to a floor and a section together. */
export const sectionKey = (floorId: string, sectionId: string): string => `${floorId}/${sectionId}`;

/** Price tiers in use, in the order the partner drew them. Levels share tiers by ID. */
export const tiersOf = (layout: Layout): LayoutSection[] => {
  const used = new Set(allUnits(layout).map((u) => u.sectionId));
  const seen = new Map<string, LayoutSection>();
  for (const s of layout.floors.flatMap((f) => f.sections))
    if (used.has(s.id) && !seen.has(s.id)) seen.set(s.id, s);
  return [...seen.values()];
};
