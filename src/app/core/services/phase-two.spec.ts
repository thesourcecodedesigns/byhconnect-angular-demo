import { TestBed } from '@angular/core/testing';

import { drinksLeft, drinksTotal } from '../data/drinks';
import { MAX_TAGS, tagsFrom, tagsProblem } from '../data/event-rules';
import { splitBooking } from '../data/fees';
import { RESCAN_MINUTES, codeFromQr, gateScan, qrText } from '../data/gate';
import { MockStore } from '../data/mock-store';
import { totalOf } from '../data/price';
import { addDays, today } from '../dates';
import type { Booking } from '../models';
import { BookingsService } from './bookings.service';
import { DrinksService } from './drinks.service';
import { EventsService } from './events.service';
import { SessionService } from './session.service';

const setup = (property: string) => {
  const store = TestBed.inject(MockStore);
  store.reset();
  const session = TestBed.inject(SessionService);
  session.signIn('anjali@marina.example');
  session.openProperty(property);
  const bookings = TestBed.inject(BookingsService);
  const edit = (id: string, part: Partial<Booking>) =>
    store.update('bookings', (list) => list.map((b) => (b.id === id ? { ...b, ...part } : b)));
  return { store, bookings, edit };
};

const minutesAgo = (n: number) => new Date(Date.now() - n * 60_000).toISOString();

/** Buys two free seats for tonight, with the drinks given. */
const buyTonight = (drinks: Record<string, number> = {}) => {
  const all = setup('amber-hall');
  const events = TestBed.inject(EventsService);
  const show = events.show('show-comedy-tonight')!;
  const taken = events.statuses(show);
  const seats = events
    .layoutOf(show)
    .floors.flatMap((f) => f.units)
    .map((u) => u.unitId)
    .filter((id) => !taken[id])
    .slice(0, 2);
  const result = events.buy(show.id, seats, 'Asha', drinks);
  if ('problem' in result) throw new Error(result.problem);
  const ticket = () => all.bookings.byId(result.bookingId)!;
  return { ...all, events, show, seats, ticket };
};

describe('QR codes', () => {
  it('finds the booking code, and refuses codes from elsewhere', () => {
    expect(codeFromQr(qrText({ code: 'EVT8834937' }))).toBe('EVT8834937');
    expect(codeFromQr('HOURLY:{"id":"HTL8834937","n":2}')).toBe('HTL8834937');
    expect(codeFromQr(' din8834937 ')).toBe('DIN8834937');
    expect(codeFromQr('https://example.com/EVT8834937')).toBeNull();
    expect(codeFromQr('HOURLY:hello')).toBeNull();
  });
});

describe('a ticket at the gate', () => {
  it('lets the group in, then out, and is used up after that', () => {
    const { bookings, edit, events, show, ticket } = buyTonight();
    const { id } = ticket();
    const before = events.sales(show);
    expect(bookings.scanTicket(id)).toBe('enter');
    expect(ticket()).toMatchObject({ status: 'checked-in' });
    expect(events.sales(show).admitted).toBe(before.admitted + 2);
    // The same code read twice within a moment changes nothing.
    expect(bookings.scanTicket(id)).toBe('ask');
    expect(ticket().status).toBe('checked-in');
    edit(id, { arrivedAt: minutesAgo(RESCAN_MINUTES + 1) });
    expect(bookings.scanTicket(id)).toBe('leave');
    expect(ticket().leftAt).toBeTruthy();
    expect(events.sales(show).left).toBe(before.left + 2);
    expect(bookings.scanTicket(id)).toMatchObject({ problem: expect.stringContaining('used') });
    expect(ticket().status).toBe('completed');
  });

  it('opens only on the day of the show, and only for a valid ticket', () => {
    const { ticket } = buyTonight();
    const scan = (part: Partial<Booking>) =>
      gateScan({ ...ticket(), ...part }, today(), new Date());
    expect(scan({})).toBe('enter');
    expect(scan({ start: addDays(today(), 1) })).toMatchObject({
      problem: expect.stringContaining('later'),
    });
    expect(scan({ start: addDays(today(), -1) })).toMatchObject({
      problem: expect.stringContaining('earlier'),
    });
    for (const status of ['cancelled', 'no-show', 'expired'] as const)
      expect(scan({ status })).toHaveProperty('problem');
    // A show that ends after midnight still lets people out.
    expect(
      scan({ status: 'checked-in', start: addDays(today(), -1), arrivedAt: minutesAgo(200) }),
    ).toBe('leave');
  });
});

describe('drinks with tickets', () => {
  it('adds them to the total without tax or offers, for the guest and the vendor', () => {
    const { events, show, seats, ticket, store } = buyTonight({ 'dr-soda': 2, 'dr-beer': 1 });
    const b = ticket();
    const plain = events.quote(show, seats);
    expect(b.price.drinks).toBe(2 * 120 + 350);
    expect(b.price.tax).toBe(plain.parts.tax);
    expect(b.amount).toBe(plain.total + b.price.drinks);
    expect(totalOf(b.price)).toBe(b.amount);
    const { paid, commission, gst, net } = splitBooking(store.select('fees')(), 'v-marina', b);
    expect(net).toBe(paid - commission - gst);
    expect(commission).toBe(Math.round((b.amount - b.price.tax) / 10));
  });

  it('refuses more than ten of a drink, and drinks that are off', () => {
    const { events, show, seats, store } = buyTonight();
    const buy = (drinks: Record<string, number>) => {
      store.reset();
      return events.buy(show.id, seats, 'Asha', drinks);
    };
    expect(buy({ 'dr-soda': 11 })).toHaveProperty('problem');
    expect(buy({ 'dr-soda': -1 })).toHaveProperty('problem');
    expect(buy({ 'dr-toddy': 1 })).toHaveProperty('problem');
    expect(buy({ 'dr-soda': 10 })).toHaveProperty('bookingId');
  });

  it('hands them over only while the group is inside', () => {
    const { bookings, ticket } = buyTonight({ 'dr-soda': 3, 'dr-water': 1 });
    const { id } = ticket();
    expect(bookings.handOver(id, 'dr-soda', 1)).toContain('Check the group in');
    bookings.checkIn(id);
    expect(bookings.handOver(id, 'dr-soda', 2)).toBeNull();
    expect(drinksLeft(ticket().drinks)).toBe(2);
    // Never more than were ordered, and a mistake can be taken back.
    bookings.handOver(id, 'dr-soda', 5);
    expect(ticket().drinks[0].collected).toBe(3);
    bookings.handOver(id, 'dr-soda', -1);
    expect(ticket().drinks[0].collected).toBe(2);
    expect(bookings.handOverAll(id)).toBeNull();
    expect(drinksLeft(ticket().drinks)).toBe(0);
    bookings.complete(id);
    expect(bookings.handOver(id, 'dr-soda', -1)).toContain('checked out');
  });

  it('keeps an order as it was when the menu changes', () => {
    const { ticket } = buyTonight({ 'dr-soda': 1 });
    const menu = TestBed.inject(DrinksService);
    const soda = menu.menu().find((d) => d.id === 'dr-soda')!;
    const details = { name: 'Lime soda', description: '', price: 150, alcoholic: false };
    expect(menu.problem({ ...details, name: ' mineral WATER ' }, soda.id)).toContain('already');
    expect(menu.problem({ ...details, price: 0 }, soda.id)).toBeTruthy();
    expect(menu.problem(details, soda.id)).toBeNull();
    menu.save(soda.id, details);
    menu.remove(menu.menu().find((d) => d.id === 'dr-soda')!);
    expect(ticket().drinks[0]).toMatchObject({ name: 'Fresh lime soda', price: 120 });
    expect(TestBed.inject(EventsService).menu()).not.toContainEqual(
      expect.objectContaining({ id: 'dr-soda' }),
    );
  });

  it('has sample orders whose drinks match their price', () => {
    const { store } = setup('amber-hall');
    const withDrinks = store
      .select('bookings')()
      .filter((b) => b.drinks.length);
    expect(withDrinks.length).toBeGreaterThan(10);
    for (const b of withDrinks) expect(b.price.drinks, b.id).toBe(drinksTotal(b.drinks));
  });
});

describe('moving a table booking', () => {
  it('offers only open, free tables that are big enough, and moves at once', () => {
    const { bookings, store } = setup('amber');
    const b = bookings
      .mine()
      .find(
        (x) => x.start === today() && x.status === 'confirmed' && bookings.freeTables(x).length,
      )!;
    const free = bookings.freeTables(b);
    // Table 112 is closed for a chair repair.
    expect(free.map((t) => t.unitId)).not.toContain('amber-u112');
    expect(free.every((t) => t.seats >= b.guests && t.unitId !== b.unitId)).toBe(true);
    const taken = store
      .select('bookings')()
      .filter((x) => x.start === b.start && x.time === b.time && x.status === 'confirmed')
      .map((x) => x.unitId);
    expect(free.some((t) => taken.includes(t.unitId))).toBe(false);
    expect(bookings.moveTable(b.id, 'amber-u112')).toBeTruthy();
    expect(bookings.moveTable(b.id, free[0].unitId)).toBeNull();
    const moved = bookings.byId(b.id)!;
    expect(moved).toMatchObject({ unitId: free[0].unitId, time: b.time, amount: b.amount });
    expect(moved.events.at(-1)!.text).toContain(`to Table ${free[0].label}`);
    // The old table is free again for others.
    expect(bookings.freeTables(moved).map((t) => t.unitId)).toContain(b.unitId);
  });

  it('is for open table bookings only', () => {
    const { bookings } = setup('amber');
    const done = bookings.mine().find((b) => b.status === 'completed')!;
    expect(bookings.moveProblem(done)).toBeTruthy();
    expect(bookings.moveTable(done.id, 'amber-u101')).toBeTruthy();
  });
});

describe('the ID a guest shared', () => {
  it('is on rooms and halls only, and never holds more than four digits', () => {
    const { store } = setup('marina');
    const all = store.select('bookings')();
    for (const b of all) {
      if (b.kind === 'table' || b.kind === 'ticket') expect(b.sharedId).toBeNull();
      if (b.sharedId) expect(b.sharedId.last4).toMatch(/^\d{4}$/);
    }
    const stays = all.filter((b) => b.kind === 'stay');
    expect(stays.some((b) => b.sharedId) && stays.some((b) => !b.sharedId)).toBe(true);
  });
});

describe('event tags', () => {
  it('splits, tidies and limits what the partner types', () => {
    expect(tagsFrom(' Indie, folk ,, INDIE,Live  music')).toEqual(['Indie', 'folk', 'Live music']);
    expect(tagsProblem('a, b, c')).toBeNull();
    expect(
      tagsProblem(Array.from({ length: MAX_TAGS + 1 }, (_, i) => `t${i}`).join()),
    ).toBeTruthy();
    expect(tagsProblem('x'.repeat(21))).toBeTruthy();
  });
});
