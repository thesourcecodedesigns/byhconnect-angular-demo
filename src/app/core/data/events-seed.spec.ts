import { missingForDescription, writeDescription } from './description-writer';
import { checkSeatMap, mapIdOf, showLayout, ticketRefundShare } from './event-rules';
import { allUnits, checkLayout } from './layout-checks';
import { SPACE_TEMPLATES } from './layout-templates';
import { SEAT_MAP_TEMPLATES, maxSeatsPerRow, rowName, seatRow } from './seat-map-templates';
import { buildSeed } from './seed.data';
import { slotsOverlap, spaceAdvance, spacePrice, spaceSlots, spacesOf } from './spaces';
import { addDays } from '../dates';
import type { Layout, LayoutUnit } from '../models';

const DAY = '2026-12-25';
const seed = buildSeed(DAY);
const view = seed.views.find((v) => v.propertyId === 'amber-hall')!;
const bigSpace = { label: 'Hall', seats: 500 } as LayoutUnit;

describe('hall and event sample data', () => {
  it('publishes only plans that pass every check', () => {
    expect(checkLayout(view.draft, null, [], DAY)).toEqual([]);
    for (const t of SPACE_TEMPLATES)
      expect(checkLayout(t.build('x'), null, [], DAY), t.id).toEqual([]);
    for (const m of seed.seatMaps)
      expect(
        checkSeatMap(
          m.draft,
          m.spaceId === m.id ? bigSpace : spacesOf(view).find((s) => s.unitId === m.spaceId),
        ),
      ).toEqual([]);
    for (const t of SEAT_MAP_TEMPLATES.filter((t) => !t.id.startsWith('empty')))
      expect(checkSeatMap(t.build('x'), bigSpace), t.id).toEqual([]);
  });

  it('never double-books a space on any day', () => {
    let shared = 0;
    for (let i = -30; i < 45; i++) {
      const date = addDays(DAY, i);
      let used = 0;
      const rooms = seed.seatMaps
        .filter((m) => m.spaceId === m.id)
        .map((m) => ({ unitId: m.id, label: m.name }));
      for (const s of [...spacesOf(view), ...rooms]) {
        const slots = spaceSlots(s.unitId, date, seed);
        if (slots.length) used++;
        slots.forEach((a, n) =>
          slots
            .slice(n + 1)
            .forEach((b) => expect(slotsOverlap(a, b), `${date} ${s.label}`).toBe(false)),
        );
      }
      if (used > 1) shared++;
    }
    expect(shared).toBeGreaterThan(0);
  });

  it('sells each seat of a show once, and only seats on its map', () => {
    for (const show of seed.shows) {
      const event = seed.events.find((e) => e.id === show.eventId)!;
      const map = seed.seatMaps.find((m) => m.id === mapIdOf(show, event))!;
      const seats = new Set(allUnits(showLayout(show, map)).map((u) => u.unitId));
      const sold = seed.bookings
        .filter((b) => b.showId === show.id && b.status !== 'cancelled')
        .flatMap((b) => b.seatIds);
      expect(new Set(sold).size).toBe(sold.length);
      expect([...sold, ...show.heldSeats].every((id) => seats.has(id))).toBe(true);
      expect(show.heldSeats.some((id) => sold.includes(id))).toBe(false);
    }
  });

  it('writes a hall description about events, not meals or rooms', () => {
    const hall = seed.properties.find((p) => p.id === 'amber-hall')!;
    expect(writeDescription(hall, 'friendly', 1)).toContain('Hold your event at');
    expect(writeDescription(hall, 'polished', 0)).not.toMatch(/menu|rooms|eat/);
    expect(missingForDescription(hall)).toEqual([]);
  });
});

describe('seat map checks', () => {
  const layout = (units: LayoutUnit[]): Layout => {
    const base = SEAT_MAP_TEMPLATES.find((t) => t.id === 'empty')!.build('x');
    base.floors[0].height = 30;
    base.floors[0].landmarks = base.floors[0].landmarks.filter((l) => l.kind === 'stage');
    base.floors[0].units = units;
    return base;
  };
  const messages = (units: LayoutUnit[], space: LayoutUnit | undefined = bigSpace) =>
    checkSeatMap(layout(units), space).map((p) => p.message);

  it('reports empty maps, crowded spaces, overlaps and repeated rows', () => {
    const a = seatRow('p', 'A', 10, 1, 'vip', 8);
    expect(messages(a)).toEqual([]);
    expect(messages([])).toEqual(['Add at least one row.']);
    expect(messages(a, { label: 'Room', seats: 9 } as LayoutUnit)).toEqual([
      '10 seats are more than Room holds (9).',
    ]);
    expect(messages([...a, ...seatRow('q', 'B', 4, 0, 'vip', 8)]).join()).toContain('overlaps row');
    expect(messages([...a, ...seatRow('q', 'A', 4, 0, 'vip', 9)])).toContain(
      'Row A is used more than once.',
    );
    expect(messages(seatRow('p', 'A', 4, 0, 'vip', 2))).toEqual(['Row A overlaps Stage.']);
  });

  it('keeps the longest row inside the plan', () => {
    for (const aisles of [0, 1, 2] as const) {
      const row = seatRow('p', 'A', maxSeatsPerRow(aisles), aisles, 'vip', 8);
      expect(messages(row)).toEqual([]);
    }
    expect([0, 25, 26, 51, 52].map(rowName)).toEqual(['A', 'Z', 'AA', 'AZ', 'BA']);
  });
});

describe('hall and ticket money rules', () => {
  it('charges a share of the day rate and rounds the advance up', () => {
    expect(spacePrice(85000, '4-hours')).toBe(34000);
    expect(spacePrice(85000, 'full-day')).toBe(85000);
    expect(spaceAdvance(34000)).toBe(12000);
    expect(spaceAdvance(600)).toBe(600);
  });

  it('steps ticket refunds down as the show gets close', () => {
    expect(ticketRefundShare(DAY, addDays(DAY, -7))).toBe(1);
    expect(ticketRefundShare(DAY, addDays(DAY, -6))).toBe(0.5);
    expect(ticketRefundShare(DAY, addDays(DAY, -2))).toBe(0.5);
    expect(ticketRefundShare(DAY, addDays(DAY, -1))).toBe(0);
  });
});
