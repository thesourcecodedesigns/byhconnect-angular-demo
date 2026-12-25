import { TestBed } from '@angular/core/testing';

import { addRows, redrawRow, rowsOf } from '../../features/events/seat-rows';
import { allUnits } from '../data/layout-checks';
import { SEAT_MAP_TEMPLATES } from '../data/seat-map-templates';
import { addDays, today } from '../dates';
import { BookingViewService } from './booking-view.service';
import { BookingsService } from './bookings.service';
import { EventsService } from './events.service';
import { SessionService } from './session.service';
import { type SpaceRequest, SpacesService } from './spaces.service';

const HALL = 'amber-hall';

describe('halls and events', () => {
  let spaces: SpacesService;
  let events: EventsService;
  let bookings: BookingsService;
  /** Far enough ahead that the sample data leaves it empty. */
  const date = addDays(today(), 200);

  beforeEach(() => {
    localStorage.clear();
    const session = TestBed.inject(SessionService);
    session.signIn('anjali@marina.example');
    session.openProperty(HALL);
    spaces = TestBed.inject(SpacesService);
    events = TestBed.inject(EventsService);
    bookings = TestBed.inject(BookingsService);
  });

  const request = (space: string, patch: Partial<SpaceRequest> = {}): SpaceRequest => ({
    propertyId: HALL,
    spaceId: `${HALL}-${space}`,
    date,
    time: '10:00',
    duration: '4-hours',
    guests: 20,
    ...patch,
  });
  const newShow = (time = '19:30', gatesOpen = '18:30') =>
    events.addShow({
      eventId: 'event-comedy',
      date,
      time,
      gatesOpen,
      prices: { vip: 1500, gold: 900, silver: 500 },
    });
  const freeSeats = (showId: string) => {
    const show = events.show(showId)!;
    const taken = events.statuses(show);
    return allUnits(events.layoutOf(show))
      .map((u) => u.unitId)
      .filter((id) => !taken[id]);
  };

  it('lets two guests book different spaces at the same time', () => {
    const a = spaces.book(request('main-hall'), 'Guest A');
    const b = spaces.book(request('terrace'), 'Guest B');
    expect(a).toHaveProperty('bookingId');
    expect(b).toHaveProperty('bookingId');
    expect(spaces.slots(`${HALL}-main-hall`, date).map((s) => s.label)).toEqual(['Guest A']);
    expect(spaces.slots(`${HALL}-terrace`, date).map((s) => s.label)).toEqual(['Guest B']);
  });

  it('refuses the same space twice, but allows it straight after', () => {
    spaces.book(request('main-hall'));
    expect(spaces.problem(request('main-hall', { time: '13:00' }))?.kind).toBe('busy');
    expect(spaces.problem(request('main-hall', { time: '14:00' }))).toBeNull();
    expect(spaces.book(request('main-hall'))).toHaveProperty('problem');
  });

  it('refuses closed spaces and parties that are too big', () => {
    TestBed.inject(BookingViewService).close(HALL, {
      target: 'unit',
      targetId: `${HALL}-terrace`,
      label: 'Terrace',
      from: date,
      to: date,
      hours: null,
      reason: 'Repairs',
    });
    expect(spaces.problem(request('terrace'))?.kind).toBe('closed');
    expect(spaces.problem(request('main-hall'))).toBeNull();
    expect(spaces.problem(request('private-room', { guests: 41 }))?.text).toContain('up to 40');
  });

  it('keeps shows and space bookings apart in both directions', () => {
    const show = newShow();
    expect(spaces.problem(request('main-hall', { time: '16:00' }))).toBeNull();
    expect(events.putOnSale(show)).toBeNull();
    expect(spaces.problem(request('main-hall', { time: '16:00' }))?.kind).toBe('busy');
    expect(spaces.problem(request('terrace', { time: '16:00' }))).toBeNull();

    spaces.book(request('main-hall', { time: '10:00' }));
    expect(events.putOnSale(newShow('12:00', '11:00'))).toContain('already in use');
  });

  it('never sells one seat twice, and sells all the seats of an order or none', () => {
    const show = newShow();
    events.putOnSale(show);
    const [a, b, c] = freeSeats(show);
    expect(events.buy(show, [a, b], 'Guest A')).toHaveProperty('bookingId');
    const before = bookings.mine().length;
    expect(events.buy(show, [b, c], 'Guest B')).toHaveProperty('problem');
    expect(bookings.mine().length).toBe(before);
    expect(events.orderFor(show, c)).toBeUndefined();
    expect(events.buy(show, [c], 'Guest B')).toHaveProperty('bookingId');
    expect(events.sales(events.show(show)!).sold).toBe(3);
  });

  it('refuses held seats, unknown seats and more than six seats', () => {
    const show = newShow();
    events.putOnSale(show);
    const seats = freeSeats(show);
    events.toggleHeld(show, seats[0]);
    expect(events.buy(show, [seats[0]])).toHaveProperty('problem');
    expect(events.buy(show, ['nothing'])).toHaveProperty('problem');
    expect(events.buy(show, seats.slice(1, 8))).toHaveProperty('problem');
    events.toggleHeld(show, seats[0]);
    expect(events.buy(show, [seats[0]])).toHaveProperty('bookingId');
  });

  it('keeps the seat map a show went on sale with', () => {
    const show = newShow();
    events.putOnSale(show);
    const before = allUnits(events.layoutOf(events.show(show)!)).length;
    const map = events.map('map-main')!;
    const draft = structuredClone(map.draft);
    draft.floors[0].units = draft.floors[0].units.filter((u) => u.row !== 'A');
    events.saveMapDraft(map.id, draft);
    events.publishMap(map.id);
    expect(allUnits(events.layoutOf(events.show(show)!)).length).toBe(before);
    const later = newShow('13:00', '12:30');
    expect(allUnits(events.layoutOf(events.show(later)!)).length).toBe(before - 10);
  });

  it('needs every tier priced before tickets go on sale', () => {
    const id = events.addShow({
      eventId: 'event-comedy',
      date,
      time: '19:30',
      gatesOpen: '18:30',
      prices: { vip: 1500, gold: 900 },
    });
    expect(events.putOnSale(id)).toBe('Set a price for Silver.');
    expect(events.show(id)!.status).toBe('draft');
  });

  it('refunds every order and frees the space when a show is cancelled', () => {
    const show = newShow();
    events.putOnSale(show);
    const order = events.buy(show, freeSeats(show).slice(0, 2)) as { bookingId: string };
    events.cancelShow(show, 'Performer cannot attend');
    expect(bookings.byId(order.bookingId)).toMatchObject({
      status: 'cancelled',
      paymentStatus: 'refunded',
    });
    expect(spaces.problem(request('main-hall', { time: '16:00' }))).toBeNull();
    expect(events.buy(show, freeSeats(show).slice(0, 1))).toHaveProperty('problem');
  });
});

describe('seat rows', () => {
  const start = () => SEAT_MAP_TEMPLATES.find((t) => t.id === 'theatre')!.build('m');

  it('adds rows behind the last one with new names', () => {
    const layout = start();
    const floor = layout.floors[0];
    addRows(floor, layout, 'n', { count: 2, seats: 8, aisles: 0, tierId: 'silver' });
    const rows = rowsOf(floor);
    expect(rows.slice(-2).map((r) => r.row)).toEqual(['K', 'L']);
    expect(rows.at(-1)!.y + 1).toBeLessThanOrEqual(
      floor.landmarks.find((l) => l.kind === 'entrance')!.y,
    );
  });

  it('redraws a row without changing the seats that stay', () => {
    const floor = start().floors[0];
    const row = rowsOf(floor)[0];
    expect(row).toMatchObject({ row: 'A', size: 10, aisles: 1 });
    redrawRow(floor, 'n', row, { size: 12, aisles: 2 });
    const after = rowsOf(floor)[0];
    expect(after).toMatchObject({ size: 12, aisles: 2 });
    expect(after.seats.slice(0, 10).map((s) => s.unitId)).toEqual(row.seats.map((s) => s.unitId));
  });

  it('does not take a removed seat for an aisle', () => {
    const floor = start().floors[0];
    floor.units = floor.units.filter((u) => u.label !== 'A3');
    expect(rowsOf(floor)[0]).toMatchObject({ aisles: 1, size: 10 });
    expect(rowsOf(floor)[0].seats).toHaveLength(9);
  });
});
