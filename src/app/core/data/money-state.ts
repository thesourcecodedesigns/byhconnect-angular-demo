import type { Booking } from '../models';

export type MoneyState = 'owed' | 'paid-out' | 'held' | 'collect' | 'collected' | 'refunded';

/** What the guest pays through the app. A space's balance is paid at the venue. */
export const paidInApp = (b: Booking): number => (b.payment === 'advance' ? b.advance : b.amount);

/** Where a booking's money is, or null when no money is involved. */
export const moneyState = (b: Booking): MoneyState | null => {
  if (b.paymentStatus === 'refunded') return 'refunded';
  if (b.payment === 'at-property') {
    if (b.paymentStatus === 'paid') return 'collected';
    return b.status === 'confirmed' || b.status === 'checked-in' ? 'collect' : null;
  }
  if (b.paymentStatus !== 'paid') return null;
  // A no-show keeps what was paid, so it is owed like a finished visit.
  if (b.status !== 'completed' && b.status !== 'no-show') return 'held';
  return b.payoutId ? 'paid-out' : 'owed';
};
