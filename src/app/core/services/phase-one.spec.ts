import { TestBed } from '@angular/core/testing';

import { billOf } from '../data/bill';
import { MockStore } from '../data/mock-store';
import { totalOf, vendorPrice } from '../data/price';
import { addDays, today } from '../dates';
import type { Coupon, Policies } from '../models';
import { AdminBookingsService } from './admin-bookings.service';
import { BookingsService } from './bookings.service';
import { PayoutsService } from './payouts.service';
import { SessionService } from './session.service';
import { SettingsService } from './settings.service';
import { StaysService, type StayRequest } from './stays.service';

const STAY = 'marina';
/** Far enough ahead that the sample data leaves it empty. */
const FAR = addDays(today(), 200);

const setup = () => {
  const store = TestBed.inject(MockStore);
  store.reset();
  const session = TestBed.inject(SessionService);
  session.signIn('anjali@marina.example');
  session.openProperty(STAY);
  const property = store
    .select('properties')()
    .find((p) => p.id === STAY)!;
  const change = (part: { opensOn?: string; policies?: Partial<Policies> }) =>
    store.update('properties', (list) =>
      list.map((p) =>
        p.id === STAY
          ? { ...p, acceptFirst: false, ...part, policies: { ...p.policies, ...part.policies } }
          : p,
      ),
    );
  change({ policies: { payment: 'either' } });
  const request: StayRequest = {
    propertyId: STAY,
    roomTypeId: property.roomTypes[0].id,
    start: FAR,
    end: addDays(FAR, 3),
    units: 1,
    guests: 1,
    payMethod: 'UPI',
    code: '',
  };
  const stays = TestBed.inject(StaysService);
  const book = (r: StayRequest) => {
    const result = stays.book(r);
    if ('problem' in result) throw new Error(result.problem);
    return store
      .select('bookings')()
      .find((b) => b.id === result.bookingId)!;
  };
  return { store, change, request, stays, book };
};

const coupon: Coupon = {
  id: 'c-test',
  code: 'TEST100',
  title: 'Test',
  type: 'amount',
  value: 100,
  maxDiscount: null,
  minSpend: 0,
  kinds: [],
  totalUses: null,
  usesPerGuest: 1,
  onHomepage: false,
  paused: false,
  used: 0,
  given: 0,
  from: today(),
  to: '',
};

describe('booking a room', () => {
  it('takes the vendor offer off and charges the tax the super admin set', () => {
    const { store, request, stays } = setup();
    const before = stays.quote(request);
    expect(before.parts.taxRate).toBe(12);
    store.update('promotions', (list) => [
      ...list,
      { ...list[0], id: 'x', propertyId: STAY, percent: 50, from: FAR, to: FAR, paused: false },
    ]);
    expect(stays.quote(request).parts.promotion).toMatchObject({
      percent: 50,
      off: before.parts.base / 2,
    });
    const settings = TestBed.inject(SettingsService);
    expect(settings.priceProblem({ ...settings.prices(), stayTax: -1 })).toBeTruthy();
    settings.savePrices({ ...settings.prices(), stayTax: 18 });
    expect(stays.quote(request).parts.taxRate).toBe(18);
  });

  it('follows the payment choice and the first booking date of the property', () => {
    const { change, request, stays } = setup();
    expect(stays.problem(request)).toBeNull();
    change({ policies: { payment: 'property' } });
    expect(stays.problem(request)).toContain('pay at the property');
    expect(stays.problem({ ...request, payMethod: null })).toBeNull();
    change({ policies: { payment: 'now' } });
    expect(stays.problem({ ...request, payMethod: null })).toContain('in the app only');
    change({ opensOn: addDays(FAR, 1) });
    expect(stays.problem(request)).toBeTruthy();
    expect(stays.problem({ ...request, start: addDays(FAR, 1) })).toBeNull();
  });

  it('gives the pay-now discount and coupons only to guests who pay in the app', () => {
    const { store, request, stays, book } = setup();
    store.update('coupons', (list) => [...list, coupon]);
    const later = stays.quote({ ...request, payMethod: null, code: coupon.code });
    expect(later.parts.payNow).toBeNull();
    expect(later.couponProblem).toContain('pays now');
    const b = book({ ...request, code: 'test100' });
    expect(b.price.coupon).toMatchObject({ code: coupon.code, off: coupon.value });
    expect(b.price.payNow!.percent).toBe(5);
    expect(
      store
        .select('coupons')()
        .find((c) => c.id === coupon.id),
    ).toMatchObject({
      used: 1,
      given: coupon.value,
    });
    expect(stays.book({ ...request, code: coupon.code })).toHaveProperty('problem');
  });
});

describe('one booking, the same sums for everyone', () => {
  it('keeps every sample booking equal to its price breakdown', () => {
    const { store } = setup();
    for (const b of store.select('bookings')()) {
      expect(totalOf(b.price), b.id).toBe(b.amount);
      const bill = billOf(b);
      if (bill.state === 'paid' && bill.total !== null && b.kind !== 'table')
        expect(bill.inApp + bill.atVenue + bill.refunded, b.id).toBeGreaterThanOrEqual(bill.total);
    }
  });

  it('does not lower the payout when Book Your Hour gives the discount', () => {
    const { store, request, book } = setup();
    const b = book(request);
    const bookings = TestBed.inject(BookingsService);
    store.update('bookings', (list) =>
      list.map((x) => (x.id === b.id ? { ...x, status: 'checked-in' as const } : x)),
    );
    bookings.complete(b.id);
    const row = TestBed.inject(PayoutsService)
      .transactions()
      .find((r) => r.booking.id === b.id)!;
    const price = vendorPrice(b.price);
    expect(row.split.topUp).toBe(b.price.payNow!.off);
    expect(row.split.paid + row.split.topUp).toBe(price + b.price.tax);
    // The commission is taken from the price before tax and before that discount.
    expect(row.split.commission).toBe(Math.round((price * 10) / 100));
  });

  it('shows the super admin the sums and the reason the vendor sees', () => {
    const { request, book } = setup();
    const b = book(request);
    TestBed.inject(BookingsService).cancel(b.id, 'Water leak');
    const row = TestBed.inject(AdminBookingsService)
      .all()
      .find((r) => r.booking.id === b.id)!;
    expect(row.booking.cancelled!.reason).toContain('Water leak');
    expect(billOf(row.booking)).toMatchObject({ refunded: b.amount, pending: 0 });
  });
});
