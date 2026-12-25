import type { Booking } from '../../core/models';

export type MoneyState = 'owed' | 'held' | 'collect' | 'collected' | 'refunded';

/** Where a booking's money is, or null when no money is involved. */
export const moneyState = (b: Booking): MoneyState | null => {
  if (b.paymentStatus === 'refunded') return 'refunded';
  if (b.payment === 'at-property') {
    if (b.paymentStatus === 'paid') return 'collected';
    return b.status === 'confirmed' || b.status === 'checked-in' ? 'collect' : null;
  }
  if (b.paymentStatus !== 'paid') return null;
  // A no-show keeps what was paid, so it is owed like a finished visit.
  return b.status === 'completed' || b.status === 'no-show' ? 'owed' : 'held';
};
