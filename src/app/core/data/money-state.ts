import type { Booking } from '../models';

export type MoneyState = 'owed' | 'paid-out' | 'held' | 'collect' | 'collected' | 'refunded';

/** What the guest pays through the app. A space's balance is paid at the venue. */
export const paidInApp = (b: Booking): number => (b.payment === 'advance' ? b.advance : b.amount);

/** What is left of the app payment after refunds. */
export const keptInApp = (b: Booking): number =>
  b.paymentStatus === 'refunded' ? 0 : paidInApp(b) - b.refunded;

/** What has gone back to the guest. */
export const refundedInApp = (b: Booking): number =>
  b.paymentStatus === 'refunded' ? paidInApp(b) : b.refunded;

/** The most that can still be returned. Money paid at the property never reached the app. */
export const refundable = (b: Booking): number =>
  b.payment !== 'at-property' && b.paymentStatus === 'paid' ? keptInApp(b) : 0;

const FINISHED: Booking['status'][] = ['completed', 'no-show', 'cancelled'];

/** Where a booking's money is, or null when no money is involved. */
export const moneyState = (b: Booking): MoneyState | null => {
  if (b.paymentStatus === 'refunded') return 'refunded';
  if (b.payment === 'at-property') {
    if (b.paymentStatus === 'paid') return 'collected';
    return b.paymentStatus === 'due' && ['confirmed', 'checked-in', 'completed'].includes(b.status)
      ? 'collect'
      : null;
  }
  if (b.paymentStatus !== 'paid') return null;
  // Whatever was not refunded after a no-show or a cancellation is owed like a finished visit.
  if (!FINISHED.includes(b.status)) return 'held';
  return b.payoutId ? 'paid-out' : 'owed';
};
