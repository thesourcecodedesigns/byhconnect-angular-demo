import { TestBed } from '@angular/core/testing';
import { allUnits } from '@byh/layout';
import { seatTemplates } from '@byh/layout/categories';

import { defaultTickets } from '../data/app-settings';
import { availability, hasStarted, pickTogether, ticketRules } from '../data/event-rules';
import { listingQuality } from '../data/listing-quality';
import { MockStore } from '../data/mock-store';
import { datesOfRun, planShowtimes } from '../data/showtimes';
import { addDays, today } from '../dates';
import type { EventShow } from '../models';
import { BookingViewService } from './booking-view.service';
import { EventsService, type MovieRun } from './events.service';
import { SessionService } from './session.service';

const CINEMA = 'marina-cinemas';
const SEMINARS = 'kayal-seminars';
/** Far enough ahead that the sample data leaves it empty. */
const FAR = addDays(today(), 200);

describe('showtimes and seats', () => {
  it('leaves out times that clash or have passed', () => {
    const now = new Date();
    now.setHours(12, 0);
    const plan = planShowtimes(
      [today(), FAR],
      ['10:00', '13:00', '14:30', '18:00'],
      120,
      (date) => (date === FAR ? [{ from: 17 * 60, to: 19 * 60, label: 'Orbit Nine' }] : []),
      now,
    );
    expect(plan.add).toEqual([
      { date: today(), time: '13:00' },
      { date: today(), time: '18:00' },
      { date: FAR, time: '10:00' },
      { date: FAR, time: '13:00' },
    ]);
    expect(plan.skip.map((s) => s.why)).toEqual([
      'this time has passed',
      'the screen is in use for another show in this run',
      'the screen is in use for another show in this run',
      'the screen is in use for Orbit Nine',
    ]);
    expect(datesOfRun(FAR, addDays(FAR, 2))).toHaveLength(3);
  });

  it('chooses seats side by side and stops at an aisle or a taken seat', () => {
    const layout = seatTemplates()
      .find((t) => t.id === 'multiplex')!
      .build('x');
    const row = allUnits(layout)
      .filter((u) => u.row === 'A')
      .sort((a, b) => a.x - b.x);
    const ids = row.map((u) => u.unitId);
    const gap = row.findIndex((u, i) => i > 0 && u.x > row[i - 1].x + row[i - 1].w);
    expect(gap).toBeGreaterThan(2);

    expect(pickTogether(layout, new Set(), [], ids[0], 2)).toEqual(ids.slice(0, 2));
    expect(pickTogether(layout, new Set([ids[1]]), [], ids[0], 3)).toEqual([ids[0]]);
    const first = pickTogether(layout, new Set(), [], ids[gap - 1], 3);
    expect(first).toEqual([ids[gap - 1]]);
    expect(pickTogether(layout, new Set(), first, ids[gap], 3)).toEqual(
      ids.slice(gap - 1, gap + 2),
    );
    expect(pickTogether(layout, new Set(), ids.slice(0, 2), ids[0], 2)).toEqual([ids[1]]);
    expect(pickTogether(layout, new Set(), ids.slice(0, 2), ids[gap], 2)).toEqual(
      ids.slice(gap, gap + 2),
    );
  });

  it('marks how full a showtime is, and closes movie sales at the start', () => {
    expect([0, 59, 60, 100].map((n) => availability(100, n))).toEqual([
      'available',
      'available',
      'filling',
      'sold-out',
    ]);
    const now = new Date();
    now.setHours(19, 0);
    const show = { date: today(), time: '19:00', seatMapId: 'screen-1' } as EventShow;
    expect(hasStarted(show, now)).toBe(true);
    expect(hasStarted({ ...show, time: '19:01' }, now)).toBe(false);
    expect(hasStarted({ ...show, seatMapId: undefined }, now)).toBe(false);
  });
});

describe('cinemas and seminar halls', () => {
  let events: EventsService;
  let session: SessionService;

  beforeEach(() => {
    localStorage.clear();
    session = TestBed.inject(SessionService);
    session.signIn('anjali@marina.example');
    session.openProperty(CINEMA);
    events = TestBed.inject(EventsService);
  });

  const run = (patch: Partial<MovieRun> = {}): MovieRun => ({
    eventId: 'movie-orbit',
    seatMapId: 'screen-1',
    format: '3D',
    language: 'English',
    from: FAR,
    to: addDays(FAR, 1),
    times: ['10:00', '14:00'],
    prices: { classic: 160, prime: 230, recliner: 450 },
    ...patch,
  });
  const showsOn = (date: string) => events.shows().filter((s) => s.date === date);
  const seatsOf = (show: EventShow) => allUnits(events.layoutOf(show)).map((u) => u.unitId);

  it('adds a run of showtimes on sale, each on its own screen', () => {
    expect(events.addRun(run())).toEqual({ added: 4, onSale: true });
    expect(events.addRun(run())).toEqual({ added: 0, onSale: true });
    expect(events.addRun(run({ seatMapId: 'screen-2' })).added).toBe(4);
    const [show] = showsOn(FAR);
    expect(show).toMatchObject({ gatesOpen: '09:45', status: 'on-sale', mapVersion: 1 });
    expect(events.mapOf(show).name).toBe('Screen 1');
  });

  it('keeps a run as drafts while a seat type has no price', () => {
    expect(events.addRun(run({ prices: { classic: 160 } }))).toEqual({ added: 4, onSale: false });
    expect(events.putOnSale(showsOn(FAR)[0].id)).toContain('Set a price for');
  });

  it('sells up to ten seats of a movie, and each seat once', () => {
    events.addRun(run());
    const [show, other] = showsOn(FAR);
    const seats = seatsOf(show);
    expect(events.buy(show.id, seats.slice(0, 11))).toEqual({ problem: 'Choose 1 to 10 seats.' });
    expect(events.buy(show.id, seats.slice(0, 10))).toHaveProperty('bookingId');
    expect(events.buy(show.id, [seats[9], seats[10]])).toHaveProperty('problem');
    expect(events.sales(show).sold).toBe(10);
    // The same seat of the next showtime is a different ticket.
    expect(events.buy(other.id, [seats[9]])).toHaveProperty('bookingId');
  });

  it('sells numbered seats of a seminar, six at most', () => {
    session.openProperty(SEMINARS);
    const show = events.shows().find((s) => s.id === 'show-business')!;
    const free = seatsOf(show).filter((id) => !events.statuses(show)[id]);
    expect(events.buy(show.id, free.slice(0, 7))).toEqual({ problem: 'Choose 1 to 6 seats.' });
    expect(events.buy(show.id, free.slice(0, 6))).toHaveProperty('bookingId');
  });

  it('refuses two seminars in one room at the same time', () => {
    session.openProperty(SEMINARS);
    const add = (eventId: string, time: string) =>
      events.addShow({
        eventId,
        date: FAR,
        time,
        gatesOpen: time,
        prices: { front: 500, standard: 300 },
      });
    expect(events.putOnSale(add('event-business', '10:00'))).toBeNull();
    expect(events.putOnSale(add('event-exam', '11:00'))).toContain('already in use');
    expect(events.putOnSale(add('event-exam', '12:30'))).toBeNull();
  });

  it('keeps tickets on, whatever the plan of the vendor says', () => {
    const store = TestBed.inject(MockStore);
    store.update('vendors', (list) =>
      list.map((v) => ({ ...v, featureOverrides: { events: false } })),
    );
    expect(session.hasFeature('events')).toBe(true);
    session.openProperty('amber-hall');
    expect(session.hasFeature('events')).toBe(false);
  });

  it('asks a new cinema for a screen and its prices before the review', () => {
    const views = TestBed.inject(BookingViewService);
    const property = session.property()!;
    const required = () =>
      listingQuality(property, views.unitCount(CINEMA), views.unpriced(CINEMA)).missing.filter(
        (m) => m.required && (m.step === 'units' || m.step === 'pricing'),
      );
    expect(required()).toEqual([]);
    const layout = seatTemplates()
      .find((t) => t.id === 'small-screen')!
      .build('new');
    const id = events.createMap('Screen 4', null, layout);
    expect(events.map(id)!.spaceId).toBe(id);
    expect(events.mapProblems(events.map(id)!)).toEqual([]);
    expect(required().map((m) => m.step)).toEqual(['pricing']);
    events.publishNew(CINEMA);
    expect(events.map(id)!.versions).toHaveLength(1);
  });

  it('gives cinemas their own refund rule', () => {
    expect(ticketRules('cinema', defaultTickets())).toContain('4 hours');
    expect(ticketRules('seminar', defaultTickets())).toContain('7 days');
  });
});
