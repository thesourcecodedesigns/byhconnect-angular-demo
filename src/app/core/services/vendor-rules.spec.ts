import { TestBed } from '@angular/core/testing';

import { billOf } from '../data/bill';
import { MockStore } from '../data/mock-store';
import { moneyState } from '../data/money-state';
import { emptyBooking } from '../data/seed.data';
import { hallAdvance, hallRental, startingRules } from '../data/vendor-rules';
import { addDays, today } from '../dates';
import type { Booking, RuleId, VendorRules } from '../models';
import { AdminBookingsService } from './admin-bookings.service';
import { BookingsService } from './bookings.service';
import { GuestChangesService } from './guest-changes.service';
import { PropertiesService } from './properties.service';
import { SessionService } from './session.service';
import { SettingsService } from './settings.service';
import { SpacesService } from './spaces.service';
import { TablesService } from './tables.service';
import { VendorRulesService } from './vendor-rules.service';

const setup = (propertyId: string, email = 'anjali@marina.example') => {
  const store = TestBed.inject(MockStore);
  store.reset();
  const session = TestBed.inject(SessionService);
  session.signIn(email);
  session.openProperty(propertyId);
  const service = TestBed.inject(VendorRulesService);
  const property = () => TestBed.inject(PropertiesService).byId(propertyId)!;
  const set = <K extends RuleId>(id: K, part: Partial<VendorRules[K]>) => {
    const now = service.of(property());
    return service.save(property(), { ...now, [id]: { ...now[id], ...part } });
  };
  const settings = TestBed.inject(SettingsService);
  const lengths = settings.hallLengths();
  const bookings = TestBed.inject(BookingsService);
  const add = (b: Partial<Booking> & Pick<Booking, 'kind' | 'start'>) => {
    const booking: Booking = {
      ...emptyBooking('test', propertyId, b.kind, b.start),
      createdAt: new Date().toISOString(),
      status: 'confirmed',
      ...b,
    };
    store.update('bookings', (list) => [...list.filter((x) => x.id !== 'test'), booking]);
    return bookings.byId('test')!;
  };
  return { store, session, service, property, set, settings, lengths, bookings, add };
};

/** A prepaid stay far enough ahead that nothing else is booked. */
const stay = (s: ReturnType<typeof setup>, part: Partial<Booking> = {}) => {
  const room = s.property().roomTypes[0];
  const start = addDays(today(), 200);
  const base = room.basePrice;
  return s.add({
    kind: 'stay',
    start,
    end: addDays(start, 1),
    roomTypeId: room.id,
    units: 1,
    payment: 'prepaid',
    paymentStatus: 'paid',
    price: { ...emptyBooking('x', 'x', 'stay', start).price, base, taxRate: 10, tax: base / 10 },
    amount: base * 1.1,
    ...part,
  });
};

describe('prices of a hall', () => {
  it('match the guest app', () => {
    const { settings, lengths } = setup('amber-hall');
    const rules = startingRules(settings.all());
    const rental = (hours: number, r = rules) => hallRental(100_000, hours, r, lengths);
    expect([4, 5, 6, 8, 10, 12].map((h) => rental(h))).toEqual([
      40_000, 50_000, 60_000, 80_000, 100_000, 100_000,
    ]);
    const short = { ...rules, shortEvents: { ...rules.shortEvents, enabled: false } };
    expect(rental(4, short)).toBe(100_000);
    expect(rental(14)).toBe(120_000);

    expect(hallAdvance(9_000, rules)).toBe(3_000);
    expect(hallAdvance(95_625, rules)).toBe(32_000);
    expect(hallAdvance(600, rules)).toBe(600);
    const none = { ...rules, hallAdvance: { ...rules.hallAdvance, enabled: false } };
    expect(hallAdvance(9_000, none)).toBe(0);
  });
});

describe('saving rules', () => {
  it('keeps only what differs, so the rest follows the super admin', () => {
    const { service, property, set, settings } = setup('amber');
    expect(service.of(property()).tableHold).toEqual({ enabled: true, amount: 200 });
    expect(set('dateLock', { enabled: false })).toBeNull();
    expect(property().ruleVersions!.at(-1)!.rules).toEqual({ dateLock: { enabled: false } });

    settings.setLimits({ tableHold: 300, acceptHours: 2, payHours: 2, alertDays: 30 });
    expect(service.of(property()).tableHold.amount).toBe(300);
    set('tableHold', { amount: 500 });
    settings.setLimits({ tableHold: 250, acceptHours: 2, payHours: 2, alertDays: 30 });
    expect(service.of(property()).tableHold.amount).toBe(500);
  });

  it('keeps the values of a rule that is off, and writes the change down', () => {
    const { store, service, property, set } = setup('amber');
    set('tableHold', { amount: 500 });
    set('tableHold', { enabled: false });
    expect(service.of(property()).tableHold).toEqual({ enabled: false, amount: 500 });
    expect(store.select('activity')()[0].text).toContain('Table hold (off)');
  });

  it('refuses wrong numbers and anyone who does not manage the property', () => {
    const s = setup('marina');
    expect(s.set('lateCheckOut', { hourShare: 0 })).toContain('percentage');
    expect(s.set('lateCheckOut', { hourShare: 0.125 })).toContain('percentage');
    expect(s.set('extraNights', { maxNights: 1.5 })).toContain('whole number');
    expect(s.set('payTime', { hours: NaN })).toContain('whole number');
    expect(s.property().ruleVersions).toBeUndefined();
    const desk = setup('marina', 'rahul@marina.example');
    expect(desk.set('dateLock', { enabled: false })).toContain('owner');
    const hall = setup('amber-hall');
    expect(hall.set('shortEvents', { fourHours: 0.7 })).toContain('Half a day');
    expect(hall.set('extraHallHours', { maxHours: 4 })).toContain('from 5');
  });
});

describe('bookings under the rules', () => {
  it('takes the hold the restaurant set, or none', () => {
    const s = setup('amber');
    const tables = TestBed.inject(TablesService);
    const view = s.store
      .select('views')()
      .find((v) => v.propertyId === 'amber')!;
    const [a, b] = view.versions[0].layout.floors[0].units.filter((u) => u.seats >= 2);
    const book = (unitId: string) => {
      const date = addDays(today(), 50);
      const made = tables.book({
        ...{ propertyId: 'amber', unitId, date, time: view.options.firstSlot },
        ...{ guests: Math.max(2, view.options.minParty), payMethod: 'UPI' as const },
      });
      if ('problem' in made) throw new Error(made.problem);
      return s.bookings.byId(made.bookingId)!;
    };
    s.set('tableHold', { amount: 500 });
    expect(book(a.unitId)).toMatchObject({ payment: 'hold', amount: 500, paymentStatus: 'paid' });

    s.set('tableHold', { enabled: false });
    const free = book(b.unitId);
    expect(free).toMatchObject({ payment: 'at-property', amount: 0, payMethod: null });
    expect(s.settings.policyOf(s.property(), free).text).toContain('nothing is paid');
    expect(s.settings.cancelSteps(s.property(), free).map((x) => x.charge)).toEqual([0]);

    s.bookings.checkIn(free.id);
    s.bookings.complete(free.id, { method: 'Cash', bill: 1200 });
    const done = s.bookings.byId(free.id)!;
    expect(billOf(done)).toMatchObject({ total: 1200, atVenue: 1200, pending: 0, state: 'paid' });
    expect(moneyState(done)).toBe('collected');
    // Staff correct a visit twice, and the restaurant can enter the bill again.
    const admin = TestBed.inject(AdminBookingsService);
    admin.setVisit(free.id, 'no-show');
    admin.setVisit(free.id, 'completed');
    expect(billOf(s.bookings.byId(free.id)!).pending).toBeNull();
  });

  it('takes the hall’s own advance and share, or everything at the venue', () => {
    const s = setup('amber-hall');
    const spaces = TestBed.inject(SpacesService);
    const view = s.store
      .select('views')()
      .find((v) => v.propertyId === 'amber-hall')!;
    const [spaceId, rate] = Object.entries(view.dayRates)[0];
    const request = {
      ...{ propertyId: 'amber-hall', spaceId, date: addDays(today(), 200), time: '10:00' },
      ...{ duration: '4-hours' as const, guests: 10 },
    };
    s.set('shortEvents', { fourHours: 0.5 });
    s.set('hallAdvance', { share: 1 / 2, roundTo: 1 });
    const half = spaces.quote(request);
    expect(half.parts.base).toBe(rate / 2);
    expect(half.now).toBe(Math.ceil(half.total / 2));

    s.set('hallAdvance', { enabled: false });
    expect(spaces.quote({ ...request, code: 'ANY' }).couponProblem).toContain('pays now');
    const made = spaces.book(request);
    if ('problem' in made) throw new Error(made.problem);
    const b = s.bookings.byId(made.bookingId)!;
    expect(b).toMatchObject({ payment: 'at-property', advance: 0, paymentStatus: 'due' });
    expect(billOf(b)).toMatchObject({ inApp: 0, pending: b.amount });

    // Moving it later does not bring back an advance that was not there when it was made.
    s.set('hallAdvance', { enabled: true });
    const changes = TestBed.inject(GuestChangesService);
    const to = { start: addDays(b.start, 1), end: addDays(b.start, 1), time: b.time, guests: 12 };
    const moved = changes.edit(b.id, to);
    if ('problem' in moved) throw new Error(moved.problem);
    expect(s.bookings.byId(moved.bookingId)).toMatchObject({ payment: 'at-property', advance: 0 });
  });

  it('adds hall hours at the hall’s price, up to its longest booking', () => {
    const s = setup('amber-hall');
    const view = s.store
      .select('views')()
      .find((v) => v.propertyId === 'amber-hall')!;
    const [unitId, rate] = Object.entries(view.dayRates)[0];
    s.set('extraHallHours', { hourShare: 0.05, maxHours: 6 });
    const b = s.add({
      ...{ kind: 'space', start: addDays(today(), 200), time: '10:00', unitId, guests: 10 },
      ...{ duration: '4-hours', hours: 4, payment: 'advance' },
    });
    const changes = TestBed.inject(GuestChangesService);
    expect(changes.extendProblem(b, { end: b.end, hours: 5 })).toBeNull();
    expect(changes.extendPrice(b, { end: b.end, hours: 5 }).extra).toBe(Math.round(rate * 0.05));
    expect(changes.extendProblem(b, { end: b.end, hours: 7 })).toContain('6 hours');

    // A booking keeps the rules it was made under.
    s.set('extraHallHours', { enabled: false });
    expect(changes.canExtend(b)).toBe(true);
    const later = { ...b, createdAt: new Date(Date.now() + 1000).toISOString() };
    expect(changes.canExtend(later)).toBe(false);
  });
});

describe('longer stays', () => {
  it('sells late check-out by the hour, and drops it when a night is added', () => {
    const s = setup('marina');
    s.set('lateCheckOut', { hourShare: 0.2, maxHours: 4 });
    const b = stay(s);
    const changes = TestBed.inject(GuestChangesService);
    const late = (hours: number) => ({ end: b.end, hours: null, late: { hours } });
    expect(changes.extendProblem(b, late(0))).toContain('later');
    expect(changes.extendProblem(b, late(5))).toContain('4 hours');
    expect(changes.askLonger(b.id, late(2))).toBeNull();
    const price = Math.round(b.price.base * 0.2) * 2;
    expect(s.bookings.byId(b.id)!.extend!.late).toEqual({ hours: 2, price });
    expect(changes.acceptLonger(b.id)).toBeNull();
    expect(changes.payLonger(b.id)).toBeNull();
    const longer = s.bookings.byId(b.id)!;
    expect(longer).toMatchObject({ end: b.end, late: { hours: 2, price } });
    expect(longer.price.base).toBe(b.price.base + price);

    const night = changes.extendPrice(longer, { end: addDays(b.end, 1), hours: null });
    expect(night.late).toBeUndefined();
    const rate = s.property().roomTypes[0].basePrice;
    expect(night.price.base).toBe(b.price.base + rate);
  });

  it('refuses a late check-out when the next guests need the room', () => {
    const s = setup('marina');
    const b = stay(s);
    const room = s.property().roomTypes[0];
    s.store.update('rates', (r) => ({ ...r, [`${room.id}|${b.end}`]: { blocked: room.units } }));
    const changes = TestBed.inject(GuestChangesService);
    const late = (hours: number) =>
      changes.extendProblem(b, { end: b.end, hours: null, late: { hours } });
    expect(late(1)).toBeNull();
    expect(late(6)).toContain('next guests');
  });

  it('limits and switches off extra nights', () => {
    const s = setup('marina');
    s.set('extraNights', { maxNights: 2 });
    const b = stay(s);
    const changes = TestBed.inject(GuestChangesService);
    const add = (nights: number, x = b) =>
      changes.extendProblem(x, { end: addDays(b.end, nights), hours: null });
    expect(add(2)).toBeNull();
    expect(add(3)).toContain('2 nights');
    s.set('extraNights', { enabled: false });
    expect(add(1, { ...b, createdAt: new Date(Date.now() + 1000).toISOString() })).toContain(
      'does not offer',
    );
  });

  it('holds the nights until the guest pays, and lets them go after that', () => {
    vi.useFakeTimers();
    try {
      const s = setup('marina');
      s.set('payTime', { hours: 5 });
      vi.advanceTimersByTime(1000);
      const b = stay(s);
      const room = s.property().roomTypes[0];
      const changes = TestBed.inject(GuestChangesService);
      changes.askLonger(b.id, { end: addDays(b.end, 1), hours: null });
      const other = { ...b, id: 'other', units: room.units };
      expect(s.bookings.changeProblem(other, b.end, addDays(b.end, 1), null)).toBeNull();
      changes.acceptLonger(b.id);
      const { payBy } = s.bookings.byId(b.id)!.extend!;
      expect(Date.parse(payBy!) - Date.now()).toBe(5 * 3_600_000);
      expect(s.bookings.changeProblem(other, b.end, addDays(b.end, 1), null)).toBeTruthy();

      vi.advanceTimersByTime(5 * 3_600_000 + 30_000);
      expect(s.bookings.byId(b.id)).toMatchObject({ extend: null, end: b.end, amount: b.amount });
      expect(changes.payLonger(b.id)).toContain('nothing left');
    } finally {
      vi.useRealTimers();
    }
  });

  it('gives a guest until the end of the stay when there is no time to pay', () => {
    const s = setup('marina');
    s.set('payTime', { enabled: false });
    const b = stay(s, {
      createdAt: new Date(Date.now() + 1000).toISOString(),
      status: 'awaiting',
      paymentStatus: 'due',
    });
    s.bookings.accept(b.id);
    const { expiresAt, status } = s.bookings.byId(b.id)!;
    expect(status).toBe('awaiting-payment');
    const end = new Date(`${b.end}T${s.property().policies.checkOut}`);
    expect(expiresAt).toBe(end.toISOString());
  });
});

describe('moving the date', () => {
  it('is possible while cancelling is free, or until the day before', () => {
    const s = setup('marina');
    s.store.update('properties', (list) =>
      list.map((p) => ({ ...p, policies: { ...p.policies, cancellation: 'strict' } })),
    );
    const changes = TestBed.inject(GuestChangesService);
    const old = new Date(Date.now() - 20 * 86_400_000).toISOString();
    const at = (days: number, createdAt = old) =>
      stay(s, { start: addDays(today(), days), end: addDays(today(), days + 1), createdAt });
    expect(changes.dateProblem(at(60))).toBeNull();
    expect(changes.dateProblem({ ...at(1) })).toContain('free');
    s.set('dateLock', { enabled: false });
    const later = new Date(Date.now() + 1000).toISOString();
    expect(changes.dateProblem({ ...at(1, later) })).toBeNull();
    expect(changes.dateProblem({ ...at(0, later) })).toContain('day before');
  });
});
