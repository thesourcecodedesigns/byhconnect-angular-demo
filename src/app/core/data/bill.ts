import type { Booking } from '../models';
import { keptInApp, refundedInApp } from './money-state';

export type BillState = 'pending' | 'paid' | 'refunded' | 'none';

/** One booking's bill: what it comes to, what has been paid, and what is still to come. */
export interface Bill {
  /** Null while a restaurant has not entered the food bill. */
  total: number | null;
  /** Paid in the app and not refunded. */
  inApp: number;
  atVenue: number;
  refunded: number;
  /** Null when it cannot be known yet. */
  pending: number | null;
  state: BillState;
}

/** Bookings that ended without a visit. Nothing more is collected for them. */
const OVER: Booking['status'][] = ['cancelled', 'declined', 'expired', 'no-show'];

export const billOf = (b: Booking): Bill => {
  const app =
    b.payment !== 'at-property' && (b.paymentStatus === 'paid' || b.paymentStatus === 'refunded');
  const inApp = app ? keptInApp(b) : 0;
  const refunded = app ? refundedInApp(b) : 0;
  const atVenue = b.collected?.amount ?? 0;
  const bill = (total: number | null, pending: number | null, state?: BillState): Bill => ({
    total,
    inApp,
    atVenue,
    refunded,
    pending,
    state: state ?? (pending === 0 ? 'paid' : 'pending'),
  });

  if (OVER.includes(b.status))
    return bill(inApp, 0, inApp ? 'paid' : refunded ? 'refunded' : 'none');
  if (b.kind === 'table')
    // A bill smaller than the hold still leaves nothing to collect.
    return b.bill === null
      ? bill(null, null)
      : bill(b.bill, Math.max(0, b.bill - inApp - refunded - atVenue));
  // A refund after the visit is money returned, not money the guest owes again.
  if (b.paymentStatus === 'refunded' && b.payment === 'prepaid')
    return bill(b.amount, 0, 'refunded');
  return bill(b.amount, Math.max(0, b.amount - inApp - refunded - atVenue));
};

/** Whether the property still has money to collect or a food bill to enter. */
export const toCollect = (b: Booking): boolean =>
  b.payment !== 'prepaid' &&
  ['confirmed', 'checked-in', 'completed'].includes(b.status) &&
  billOf(b).state === 'pending';
