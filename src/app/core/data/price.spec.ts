import { addDays } from '../dates';
import type { Booking, Coupon, Promotion, Property } from '../models';
import { buildSettings, defaultTickets } from './app-settings';
import { billOf, toCollect } from './bill';
import { cancelSteps, stepNow } from './cancellation';
import {
  defaultPrices,
  offerPrice,
  paidByUs,
  priceOf,
  promotionOn,
  spaceAdvance,
  spacePrice,
  totalOf,
  vendorPrice,
} from './price';
import { emptyBooking } from './seed.data';

const DAY = '2030-05-20';
const offer = { id: 'p', name: 'Summer offer', percent: 10 };
const coupon: Coupon = {
  id: 'c',
  code: 'BYH10',
  title: 'Ten off',
  type: 'percent',
  value: 10,
  maxDiscount: 300,
  minSpend: 1000,
  kinds: [],
  totalUses: null,
  usesPerGuest: 1,
  onHomepage: false,
  paused: false,
  used: 0,
  given: 0,
  from: DAY,
  to: '',
};

const booking = (changes: Partial<Booking>): Booking => ({
  ...emptyBooking('b', 'p', 'stay', DAY),
  createdAt: '2030-01-01T06:00:00.000Z',
  ...changes,
});

describe('price', () => {
  it('takes the offer off first, then tax, then the discounts Book Your Hour pays for', () => {
    const { parts } = priceOf({
      base: 10_000,
      taxRate: 12,
      promotion: offer,
      payNowOff: 5,
      coupon: { coupon, kind: 'stay', day: DAY, usedByGuest: 0 },
      tokens: 100,
    });
    expect(parts).toMatchObject({
      promotion: { off: 1000 },
      tax: 1080,
      payNow: { off: 450 },
      coupon: { off: 300 },
      tokens: 100,
    });
    expect(vendorPrice(parts)).toBe(9000);
    expect(paidByUs(parts)).toBe(850);
    expect(totalOf(parts)).toBe(9000 + 1080 - 850);
  });

  it('says why a coupon cannot be used and takes nothing off', () => {
    const { parts, couponProblem } = priceOf({
      base: 500,
      taxRate: 0,
      promotion: null,
      coupon: { coupon, kind: 'stay', day: DAY, usedByGuest: 0 },
    });
    expect(couponProblem).toBeTruthy();
    expect(totalOf(parts)).toBe(500);
  });

  it('uses only the best offer that runs on the day', () => {
    const all = { propertyId: 'p', kind: 'Discount', paused: false, bookings: 0 } as const;
    const list: Promotion[] = [
      { ...offer, ...all, from: DAY, to: addDays(DAY, 3) },
      { ...offer, ...all, id: 'q', percent: 15, from: DAY, to: DAY },
    ];
    expect(promotionOn(list, 'p', DAY)?.percent).toBe(15);
    expect(promotionOn(list, 'p', addDays(DAY, 1))?.percent).toBe(10);
    expect(promotionOn(list, 'p', addDays(DAY, 4))).toBeNull();
    expect(promotionOn(list, 'other', DAY)).toBeNull();
    expect(offerPrice(2000, list[0])).toBe(1800);
  });

  it('asks for a third of a hall total with tax, rounded up', () => {
    const rules = defaultPrices();
    expect(spacePrice(85_000, '4-hours', rules)).toBe(34_000);
    const { parts } = priceOf({ base: 85_000, taxRate: rules.spaceTax, promotion: null });
    expect(totalOf(parts)).toBe(95_625);
    expect(spaceAdvance(totalOf(parts), rules)).toBe(32_000);
    expect(spaceAdvance(600, rules)).toBe(600);
  });
});

describe('cancellation steps', () => {
  const standard = buildSettings(DAY).policyVersions[0].policies.find((p) => p.id === 'standard')!;
  const stay = { kind: 'stay', policies: { checkIn: '14:00' } } as unknown as Property;
  const steps = (changes: Partial<Booking>, kind: Property['kind'] = 'stay') =>
    cancelSteps(booking(changes), { ...stay, kind }, standard, defaultTickets());

  it('gives rooms a 50% step between 2 days and 1 day', () => {
    expect(
      steps({ end: addDays(DAY, 2), amount: 4000, payment: 'prepaid', paymentStatus: 'paid' }),
    ).toEqual([
      { until: '2030-05-18T14:00', charge: 0, back: 4000 },
      { until: '2030-05-19T14:00', charge: 2000, back: 2000 },
      { until: null, charge: 4000, back: 0 },
    ]);
  });

  it('gives a table booked late 4 hours in place of 2 days', () => {
    const table: Partial<Booking> = {
      kind: 'table',
      time: '20:00',
      amount: 200,
      payment: 'hold',
      paymentStatus: 'paid',
    };
    expect(steps(table).map((s) => s.until)).toEqual([
      '2030-05-18T20:00',
      '2030-05-20T18:00',
      null,
    ]);
    const late = new Date(2030, 4, 20, 10).toISOString();
    expect(steps({ ...table, createdAt: late }).map((s) => s.until)).toEqual([
      '2030-05-20T16:00',
      '2030-05-20T18:00',
      null,
    ]);
  });

  it('charges halls a part of the advance and steps tickets down', () => {
    expect(
      steps({
        kind: 'space',
        amount: 95_625,
        advance: 32_000,
        payment: 'advance',
        paymentStatus: 'paid',
      }),
    ).toEqual([
      { until: '2030-04-20T23:59', charge: 0, back: 32_000 },
      { until: '2030-05-05T23:59', charge: 16_000, back: 16_000 },
      { until: null, charge: 32_000, back: 0 },
    ]);
    const ticket: Partial<Booking> = {
      kind: 'ticket',
      time: '18:00',
      amount: 1000,
      payment: 'prepaid',
      paymentStatus: 'paid',
    };
    expect(steps(ticket, 'hall').map((s) => s.back)).toEqual([1000, 500, 0]);
    expect(steps(ticket, 'cinema').map((s) => s.until)).toEqual(['2030-05-20T14:00', null]);
  });

  it('finds the step for a moment', () => {
    const list = steps({ amount: 4000, payment: 'prepaid', paymentStatus: 'paid' });
    expect(stepNow(list, new Date(2030, 4, 18, 13)).back).toBe(4000);
    expect(stepNow(list, new Date(2030, 4, 18, 15)).back).toBe(2000);
    expect(stepNow(list, new Date(2030, 4, 20)).back).toBe(0);
  });
});

describe('bills', () => {
  it('leaves the hall balance pending until it is collected', () => {
    const hall = booking({
      kind: 'space',
      amount: 95_625,
      advance: 32_000,
      payment: 'advance',
      paymentStatus: 'paid',
      status: 'completed',
    });
    expect(billOf(hall)).toMatchObject({ inApp: 32_000, pending: 63_625, state: 'pending' });
    expect(toCollect(hall)).toBe(true);
    const paid = { ...hall, collected: { amount: 63_625, method: 'Card' as const, at: DAY } };
    expect(billOf(paid)).toMatchObject({ atVenue: 63_625, pending: 0, state: 'paid' });
  });

  it('sets the table hold against the food bill', () => {
    const table = booking({
      kind: 'table',
      amount: 200,
      payment: 'hold',
      paymentStatus: 'paid',
      status: 'completed',
    });
    expect(billOf(table)).toMatchObject({ total: null, pending: null, state: 'pending' });
    expect(billOf({ ...table, bill: 1800 })).toMatchObject({ inApp: 200, pending: 1600 });
    expect(billOf({ ...table, bill: 150 }).pending).toBe(0);
    expect(billOf({ ...table, status: 'no-show' })).toMatchObject({ total: 200, state: 'paid' });
  });
});
