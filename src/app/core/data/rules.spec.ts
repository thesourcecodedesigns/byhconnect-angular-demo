import { allUnits } from '@byh/layout';
import { TABLE_TEMPLATES, layoutFromCounts } from '@byh/layout/categories';

import { addDays } from '../dates';
import type { Booking, Layout } from '../models';
import { isTableTaken, nightState, rateKey } from './availability';
import { checkPlan } from './layout-checks';
import { listingQuality } from './listing-quality';
import { buildSeed, emptyProperty, rollForward } from './seed.data';

const DAY = '2026-12-25';
const seed = buildSeed(DAY);
const amber = () => seed.views.find((v) => v.propertyId === 'amber')!;
const tableBookings = () => seed.bookings.filter((b) => b.propertyId === 'amber');

describe('sample data', () => {
  it('never sells more rooms than a room type has', () => {
    for (const p of seed.properties) {
      for (const room of p.roomTypes) {
        for (let i = -60; i < 60; i++) {
          const night = nightState(
            room,
            addDays(DAY, i),
            seed.rates,
            seed.bookings,
            seed.calendarLinks,
          );
          expect(night.sold, `${room.name} on ${night.date}`).toBeLessThanOrEqual(room.units);
        }
      }
    }
  });

  it('never books one table twice at the same time', () => {
    const visit = amber().options.visitMinutes;
    for (const b of tableBookings().filter((x) =>
      ['confirmed', 'awaiting', 'checked-in'].includes(x.status),
    )) {
      const others = seed.bookings.filter((o) => o.id !== b.id);
      expect(isTableTaken(b.unitId!, b.start, b.time!, visit, others), b.code).toBe(false);
    }
  });

  it('gives every booking its own code and a real property', () => {
    expect(new Set(seed.bookings.map((b) => b.code)).size).toBe(seed.bookings.length);
    const ids = new Set(seed.properties.map((p) => p.id));
    expect(seed.bookings.every((b) => ids.has(b.propertyId))).toBe(true);
  });

  it('moves every date forward when opened on a later day', () => {
    const later = rollForward(seed, addDays(DAY, 10));
    expect(later.seededOn).toBe(addDays(DAY, 10));
    expect(later.bookings[0].start).toBe(addDays(seed.bookings[0].start, 10));
    const [key] = Object.keys(seed.rates);
    const [room, date] = key.split('|');
    expect(later.rates[rateKey(room, addDays(date, 10))]).toEqual(seed.rates[key]);
    expect(later.bookings.map((b) => b.code)).toEqual(seed.bookings.map((b) => b.code));
  });
});

describe('night availability', () => {
  const room = { ...seed.properties[0].roomTypes[0], id: 'r', units: 4, basePrice: 1000 };
  const stay = (over: Partial<Booking>): Booking => ({
    ...seed.bookings[0],
    roomTypeId: 'r',
    start: DAY,
    end: addDays(DAY, 2),
    units: 1,
    status: 'confirmed',
    ...over,
  });

  it('counts bookings and blocked rooms together, and frees the check-out night', () => {
    const rates = { [rateKey('r', DAY)]: { blocked: 1 } };
    expect(nightState(room, DAY, rates, [stay({ units: 2 })], []).free).toBe(1);
    expect(nightState(room, addDays(DAY, 2), rates, [stay({ units: 2 })], []).free).toBe(4);
  });

  it('ignores cancelled bookings and never blocks a sold room', () => {
    const rates = { [rateKey('r', DAY)]: { blocked: 4 } };
    const night = nightState(
      room,
      DAY,
      rates,
      [stay({ units: 3 }), stay({ status: 'cancelled' })],
      [],
    );
    expect(night).toMatchObject({ sold: 3, blocked: 1, free: 0 });
  });
});

describe('table plan checks', () => {
  const copy = (): Layout => structuredClone(amber().versions[0].layout);
  const check = (l: Layout) =>
    checkPlan(l, amber().versions[0].layout, tableBookings(), DAY).map((p) => p.message);

  it('passes the live plan and every template', () => {
    expect(check(copy())).toEqual([]);
    for (const t of TABLE_TEMPLATES)
      expect(checkPlan(t.build('x'), null, [], DAY), t.name).toEqual([]);
  });

  it('builds a valid plan from table counts', () => {
    const plan = layoutFromCounts('x', [
      { seats: 2, count: 14 },
      { seats: 8, count: 5 },
    ]);
    expect(allUnits(plan).length).toBe(19);
    expect(checkPlan(plan, null, [], DAY)).toEqual([]);
  });

  it('finds repeated numbers and overlapping tables', () => {
    const l = copy();
    const [a, b] = l.floors[0].units;
    b.label = a.label;
    b.x = a.x;
    b.y = a.y;
    const found = check(l).join(' ');
    expect(found).toContain('used more than once');
    expect(found).toContain('overlaps');
  });

  it('stops a table with upcoming bookings from being removed or shrunk', () => {
    const next = tableBookings().find(
      (b) => b.status === 'confirmed' && b.start >= DAY && b.guests > 1,
    )!;
    const removed = copy();
    for (const f of removed.floors) f.units = f.units.filter((u) => u.unitId !== next.unitId);
    expect(check(removed).join(' ')).toContain(next.code);
    const smaller = copy();
    allUnits(smaller).find((u) => u.unitId === next.unitId)!.seats = 1;
    expect(check(smaller).join(' ')).toContain('too small');
  });
});

describe('listing quality', () => {
  it('starts low and cannot be sent when empty', () => {
    const q = listingQuality(emptyProperty('x'), 0);
    expect(q.canSubmit).toBe(false);
    expect(q.score).toBeLessThan(30);
  });

  it('lets complete listings through and needs tables for a restaurant', () => {
    const spice = seed.properties.find((p) => p.id === 'spice')!;
    expect(listingQuality(spice, 12).canSubmit).toBe(true);
    expect(listingQuality(spice, 0).canSubmit).toBe(false);
  });
});
