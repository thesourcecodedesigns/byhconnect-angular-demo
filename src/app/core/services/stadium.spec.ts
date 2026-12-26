import { TestBed } from '@angular/core/testing';
import {
  DEFAULT_LIMITS,
  allUnits,
  copyStand,
  freeRowNames,
  moveStand,
  newStand,
  standsOf,
} from '@byh/layout';
import { seatTemplates, stadiumTemplates } from '@byh/layout/categories';

import { checkSeatMap, pickTogether, seatsLabel } from '../data/event-rules';
import { fromCompactJson, toCompactJson } from '../data/compact-json';
import { packSeats, readDrawings, unpackSeats } from '../data/seat-storage';
import { buildSeed } from '../data/seed.data';
import { today } from '../dates';
import type { Layout, LayoutUnit } from '../models';
import { EventsService } from './events.service';
import { SessionService } from './session.service';

const ground = (id = 'club-ground'): Layout =>
  seatTemplates()
    .find((t) => t.id === id)!
    .build('g');
const anywhere = { label: 'Ground', seats: Infinity } as LayoutUnit;
const messages = (layout: Layout) => checkSeatMap(layout, anywhere).map((p) => p.message);

describe('stands of a stadium', () => {
  it('describes each template with its real number of seats', () => {
    for (const t of stadiumTemplates().filter((t) => /\d seats/.test(t.hint)))
      expect(t.hint).toContain(`${allUnits(t.build('g')).length.toLocaleString('en-IN')} seats`);
  });

  it('names rows from A in every stand, and never repeats a seat ID', () => {
    const layout = ground();
    expect(messages(layout)).toEqual([]);
    const seats = allUnits(layout);
    expect(new Set(seats.map((u) => u.unitId)).size).toBe(seats.length);
    expect(layout.floors.every((f) => f.units[0].label === 'A1')).toBe(true);
    const [north] = layout.floors;
    layout.floors.push(copyStand('copy', 'Stand A', north));
    expect(messages(layout)).toEqual([]);
    expect(new Set(allUnits(layout).map((u) => u.unitId)).size).toBe(seats.length + 160);
    expect(freeRowNames({ ...layout, floors: [north] }, 1)).toEqual(['I']);
  });

  it('reports a repeated name, an empty stand and too many stands', () => {
    const layout = ground();
    layout.floors.push(newStand('x', 'north stand', layout.floors[0]));
    expect(messages(layout)).toEqual([
      'Two stands are called north stand.',
      'north stand has no seats.',
    ]);
    const [first] = ground().floors;
    const many = Array.from({ length: DEFAULT_LIMITS.seatMap.stands + 1 }, (_, i) =>
      copyStand(`s${i}`, `S${i}`, first),
    );
    expect(messages({ ...layout, floors: many })).toHaveLength(1);
  });

  it('moves a stand around its own tier only', () => {
    const layout = ground('cricket-ground');
    const names = (ring: string) =>
      layout.floors.filter((f) => f.stand!.ring === ring).map((f) => f.label);
    const upper = names('upper');
    moveStand(layout, layout.floors[0].id, -1);
    expect(names('lower').at(-1)).toBe('Pavilion');
    expect(names('upper')).toEqual(upper);
  });

  it('picks seats together inside one stand and names its gate', () => {
    const layout = ground();
    const east = layout.floors[1];
    const row = east.units.filter((u) => u.row === 'A');
    const picked = pickTogether(layout, new Set(), [], row[0].unitId, 3);
    expect(picked).toEqual(row.slice(0, 3).map((u) => u.unitId));
    expect(seatsLabel(layout, picked)).toBe('East Stand, Gate 2: General A1, A2, A3');
    expect(seatsLabel(layout, [layout.floors[0].units[0].unitId, picked[0]])).toBe(
      'North Stand, Gate 1: Pavilion A1. East Stand, Gate 2: General A1',
    );
  });

  it('gets every seat back from the browser storage, in less than half the space', () => {
    const seed = buildSeed(today());
    const saved = toCompactJson(packSeats(seed));
    const read = fromCompactJson(saved) as ReturnType<typeof packSeats>;
    expect(unpackSeats(read)).toEqual(JSON.parse(JSON.stringify(seed)));
    expect(JSON.stringify(packSeats(seed).seatMaps).length).toBeLessThan(
      JSON.stringify(seed.seatMaps).length / 2,
    );
    // Safari keeps 5 MB and counts two bytes a character. This leaves room for changes.
    expect(saved.length).toBeLessThan(2_000_000);
  });

  it('still reads what earlier versions saved', () => {
    const old = { bookings: [{ id: 'a', notes: [], guest: null }] };
    expect(fromCompactJson(JSON.stringify(old))).toEqual(old);
    expect(fromCompactJson(toCompactJson(old))).toEqual(old);
  });

  it('checks every drawing that comes back', () => {
    const saved = JSON.parse(JSON.stringify(buildSeed(today())));
    expect(readDrawings(saved)).toEqual(saved);
    saved.views[0].versions[0].layout.floors[0].units[0].x = null;
    expect(() => readDrawings(saved)).toThrow('damaged at floors[0].units[0].x');
  });
});

describe('matches', () => {
  let events: EventsService;

  beforeEach(() => {
    localStorage.clear();
    const session = TestBed.inject(SessionService);
    session.signIn('anjali@marina.example');
    session.openProperty('periyar-stadium');
    events = TestBed.inject(EventsService);
  });

  const match = () => events.show('show-match-women')!;
  const stand = (label: string) =>
    standsOf(events.layoutOf(match()), events.statuses(match())).find((s) => s.label === label)!;

  it('sells seats in a stand, six at most, at the price of its category', () => {
    const floor = events.layoutOf(match()).floors.find((f) => f.label === 'Upper B')!;
    const taken = events.statuses(match());
    const free = floor.units.map((u) => u.unitId).filter((id) => !taken[id]);
    const before = stand('Upper B').free;
    expect(events.buy(match().id, free.slice(0, 7))).toEqual({ problem: 'Choose 1 to 6 seats.' });
    expect(events.quote(match(), free.slice(0, 2)).parts.base).toBe(300);
    expect(events.buy(match().id, free.slice(0, 2))).toHaveProperty('bookingId');
    expect(stand('Upper B').free).toBe(before - 2);
  });

  it('holds back the free seats of a stand, but never the sold ones', () => {
    const floor = events.layoutOf(match()).floors.find((f) => f.label === 'Stand B')!;
    const free = floor.units.find((u) => !events.statuses(match())[u.unitId])!;
    events.buy(match().id, [free.unitId]);
    const { sold } = stand('Stand B');
    events.holdStand(match().id, floor.id, true);
    expect(stand('Stand B')).toMatchObject({ sold, held: 180 - sold, free: 0 });
    expect(match().heldSeats).not.toContain(free.unitId);
    events.holdStand(match().id, floor.id, false);
    expect(stand('Stand B')).toMatchObject({ sold, held: 0 });
  });

  it('puts the drafted match on sale', () => {
    expect(events.putOnSale('show-match-one-day')).toBeNull();
  });
});
