import { type Layout, readLayout } from '@byh/layout';
import {
  cinema,
  hallEvents,
  hallSpaces,
  restaurant,
  seminar,
  stadium,
} from '@byh/layout/categories';

import { type UpgradeStep, readLayoutWith } from './read-layout';

const drawings = () =>
  [restaurant(), hallSpaces(), hallEvents(), cinema(), seminar(), stadium()].flatMap((c) =>
    c.templates.map((t) => t.build('x')),
  );
const plan = (): Layout => restaurant().templates.at(-1)!.build('x');

/** Damages a copy of a plan, as a hand-made edit or an unfinished save would. */
const damaged = (change: (layout: any) => void): unknown => {
  const copy = structuredClone(plan());
  change(copy);
  return copy;
};

describe('readLayout', () => {
  it('reads every template as it was saved', () => {
    for (const layout of drawings()) {
      const saved = JSON.parse(JSON.stringify(layout));
      expect(readLayout(saved)).toEqual({ ok: true, layout, upgraded: false });
    }
  });

  it('keeps the fields an app added', () => {
    const saved = damaged((l) => (l.floors[0].units[0].minimumSpend = 500));
    const read = readLayout(saved);
    expect(read.ok && read.layout).toEqual(saved);
  });

  it('leaves what a partner can correct to the checks', () => {
    const saved = damaged((l) =>
      Object.assign(l.floors[0].units[0], { label: '', seats: 0, x: -3 }),
    );
    expect(readLayout(saved).ok).toBe(true);
  });

  it.each<[string, (layout: any) => void]>([
    ['schemaVersion', (l) => delete l.schemaVersion],
    ['schemaVersion', (l) => (l.schemaVersion = '1')],
    ['viewType', (l) => (l.viewType = 'toString')],
    ['floors', (l) => (l.floors = null)],
    ['floors[0]', (l) => (l.floors[0] = null)],
    ['floors[0].width', (l) => (l.floors[0].width = 0)],
    ['floors[0].rowShape', (l) => (l.floors[0].rowShape = 'spiral')],
    ['floors[0].stand', (l) => (l.floors[0].stand = null)],
    ['floors[0].sections', (l) => delete l.floors[0].sections],
    ['floors[0].units[1].x', (l) => (l.floors[0].units[1].x = null)],
    ['floors[0].units[1].h', (l) => (l.floors[0].units[1].h = '2')],
    ['floors[0].units[1].rotation', (l) => (l.floors[0].units[1].rotation = 45)],
    [
      'floors[0].units[1].unitId',
      (l) => (l.floors[0].units[1].unitId = l.floors[0].units[0].unitId),
    ],
  ])('says that %s is damaged', (at, change) => {
    expect(readLayout(damaged(change))).toEqual({ ok: false, reason: 'damaged', at });
  });

  it.each([null, undefined, 'layout', 7, []])('does not take %s for a layout', (saved) => {
    expect(readLayout(saved)).toEqual({ ok: false, reason: 'damaged', at: 'layout' });
  });

  it('tells a newer version from a damaged one, whatever else is in it', () => {
    const saved = { schemaVersion: 2, places: [] };
    expect(readLayout(saved)).toEqual({ ok: false, reason: 'newer', at: 'schemaVersion' });
  });

  describe('when the format has moved on', () => {
    // Version 2 called the floors "levels" for a while, and version 3 went back.
    const steps: UpgradeStep[] = [
      ({ floors, ...rest }) => ({ ...rest, levels: floors }),
      ({ levels, ...rest }) => {
        (levels as { label: string }[])[0].label += ', upgraded';
        return { ...rest, floors: levels };
      },
    ];

    it('takes every step from the version it was saved in', () => {
      const saved = plan();
      const before = structuredClone(saved);
      const read = readLayoutWith(saved, steps);
      expect(read).toMatchObject({ ok: true, upgraded: true, layout: { schemaVersion: 3 } });
      expect(read.ok && read.layout.floors[0].label).toBe(`${before.floors[0].label}, upgraded`);
      expect(saved).toEqual(before);

      const { floors, ...rest } = plan();
      expect(readLayoutWith({ ...rest, schemaVersion: 2, levels: floors }, steps).ok).toBe(true);
    });

    it('checks the result, and survives a step that cannot read it', () => {
      expect(readLayoutWith({ ...plan(), floors: undefined }, steps)).toMatchObject({
        reason: 'damaged',
      });
      expect(
        readLayoutWith(
          damaged((l) => (l.floors[0].units[0].w = -1)),
          steps,
        ),
      ).toMatchObject({ at: 'floors[0].units[0].w' });
    });
  });
});
