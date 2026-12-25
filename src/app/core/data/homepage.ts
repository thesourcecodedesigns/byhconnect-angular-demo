import { inr } from '../../ui/inr.pipe';
import type { Coupon, PropertyKind, Schedule } from '../models';
import { isSeated } from './reference.data';

export type ShowState = 'running' | 'scheduled' | 'paused' | 'ended' | 'used-up';

/** Where something with dates stands on one day. */
export const showState = (s: Schedule & { paused?: boolean }, day: string): ShowState => {
  if (s.to && s.to < day) return 'ended';
  if (s.paused) return 'paused';
  return s.from > day ? 'scheduled' : 'running';
};

export const couponState = (c: Coupon, day: string): ShowState => {
  const state = showState(c, day);
  const usedUp = c.totalUses !== null && c.used >= c.totalUses;
  return usedUp && state !== 'ended' ? 'used-up' : state;
};

const PLACES: Record<PropertyKind, string> = {
  stay: 'stays',
  restaurant: 'restaurants and cafés',
  hall: 'halls',
  cinema: 'movie theatres',
  seminar: 'seminar halls',
  stadium: 'stadiums',
};

const placesOf = (kinds: PropertyKind[]): string =>
  kinds.length
    ? kinds
        .map((k) => PLACES[k])
        .join(', ')
        .replace(/, ([^,]*)$/, ' and $1')
    : 'every room, table and hall booking';

/** For example "15% off, up to ₹750". */
export const discountText = (c: Pick<Coupon, 'type' | 'value' | 'maxDiscount'>): string =>
  c.type === 'amount'
    ? `${inr(c.value)} off`
    : `${c.value}% off${c.maxDiscount === null ? '' : `, up to ${inr(c.maxDiscount)}`}`;

/** The conditions as guests read them. */
export const conditionText = (c: Pick<Coupon, 'kinds' | 'minSpend'>): string =>
  `On ${placesOf(c.kinds)}${c.minSpend ? ` from ${inr(c.minSpend)}` : ''}`;

export interface CouponOrder {
  kind: PropertyKind;
  /** The price before tax, after the vendor's offer and the pay-now discount. */
  amount: number;
  day: string;
  /** Times this guest has already used the code. */
  usedByGuest: number;
}

const NOT_RUNNING: Record<Exclude<ShowState, 'running'>, string> = {
  ended: 'This code has ended.',
  paused: 'This code is paused.',
  scheduled: 'This code has not started yet.',
  'used-up': 'This code has been used up.',
};

/**
 * The discount for one booking, or why the code cannot be used. The real API must run the
 * same checks when the guest pays, because the last use can go to someone else.
 */
export const tryCoupon = (c: Coupon, o: CouponOrder): { off: number } | { problem: string } => {
  const state = couponState(c, o.day);
  if (state !== 'running') return { problem: NOT_RUNNING[state] };
  if (isSeated(o.kind)) return { problem: 'Codes do not work on tickets.' };
  if (c.kinds.length && !c.kinds.includes(o.kind))
    return { problem: `This code works only on ${placesOf(c.kinds)}.` };
  if (o.amount < c.minSpend) return { problem: `Spend at least ${inr(c.minSpend)} to use it.` };
  if (o.usedByGuest >= c.usesPerGuest)
    return { problem: 'This guest has used the code as often as allowed.' };
  const off = c.type === 'amount' ? c.value : Math.round((o.amount * c.value) / 100);
  return { off: Math.min(off, c.maxDiscount ?? off, o.amount) };
};
