import { Injectable, computed, inject } from '@angular/core';

import { inr } from '../../ui/inr.pipe';
import { MockStore } from '../data/mock-store';
import { paidInApp } from '../data/money-state';
import { newId } from '../ids';
import type { AttemptStatus, Booking, PaymentAttempt } from '../models';
import { BookingUpdatesService } from './booking-updates.service';
import { NotificationsService } from './notifications.service';
import { RefundTracksService } from './refund-tracks.service';

export const FAIL_REASONS = [
  $localize`The bank declined the card`,
  $localize`Not enough money in the account`,
  $localize`The guest closed the UPI app`,
  $localize`The bank did not answer in time`,
];

/** Each try to pay in the app, with the ones that failed or still wait for the bank. */
@Injectable({ providedIn: 'root' })
export class PaymentAttemptsService {
  private readonly store = inject(MockStore);
  private readonly updates = inject(BookingUpdatesService);
  private readonly refunds = inject(RefundTracksService);
  private readonly notices = inject(NotificationsService);
  private readonly bookings = this.store.select('bookings');

  /** Newest first. */
  readonly all = computed(() =>
    [...this.store.select('attempts')()].sort((a, b) => b.at.localeCompare(a.at)),
  );
  readonly pending = computed(() => this.all().filter((a) => a.status === 'pending'));

  ofBooking(bookingId: string): PaymentAttempt[] {
    return this.all().filter((a) => a.bookingId === bookingId);
  }

  /** Demo only: the guest pays an accepted request. */
  pay(bookingId: string): void {
    const b = this.waiting(bookingId);
    if (!b) return;
    const open = this.ofBooking(b.id).find((a) => a.status === 'pending');
    if (open) this.settle(open.id, 'paid', '');
    else this.add(b, 'paid', '');
    this.confirm(b);
  }

  /** Demo only: the guest tries to pay, and the bank refuses. */
  fail(bookingId: string, reason: string): void {
    const b = this.waiting(bookingId);
    if (!b) return;
    this.add(b, 'failed', reason);
    this.notices.sendFor('payment-failed', b, { amount: inr(paidInApp(b)) });
  }

  /**
   * Demo only: what the payment company says about a payment that was waiting for the bank.
   * Money that arrives after the booking has ended goes straight back to the guest.
   */
  answer(id: string, paid: boolean): void {
    const a = this.pending().find((x) => x.id === id);
    const b = this.bookings().find((x) => x.id === a?.bookingId);
    if (!a || !b) return;
    const waits = !!this.waiting(b.id);
    if (!paid) {
      this.settle(id, 'failed', $localize`The bank refused it`);
      if (waits) this.notices.sendFor('payment-failed', b, { amount: inr(a.amount) });
    } else if (waits) {
      this.settle(id, 'paid', '');
      this.confirm(b);
    } else {
      this.settle(id, 'sent-back', $localize`It arrived after the booking had ended`);
      this.refunds.start(
        { ...b, payMethod: a.method },
        a.amount,
        $localize`Paid after the booking had ended`,
      );
    }
  }

  private waiting(bookingId: string): Booking | undefined {
    return this.bookings().find((b) => b.id === bookingId && b.status === 'awaiting-payment');
  }

  private confirm({ id }: Booking): void {
    const method = this.ofBooking(id).find((a) => a.status === 'paid')?.method ?? 'UPI';
    const at = new Date().toISOString();
    this.updates.save((list) =>
      list.map((b) =>
        b.id === id
          ? {
              ...b,
              status: 'confirmed',
              paymentStatus: 'paid',
              payMethod: method,
              expiresAt: null,
              events: [...b.events, { at, text: $localize`Paid by the guest` }],
            }
          : b,
      ),
    );
  }

  private add(b: Booking, status: AttemptStatus, reason: string): void {
    this.store.update('attempts', (list) => [
      ...list,
      {
        id: newId('pa'),
        bookingId: b.id,
        amount: paidInApp(b),
        method: b.payMethod ?? 'UPI',
        at: new Date().toISOString(),
        status,
        reason,
      },
    ]);
  }

  private settle(id: string, status: AttemptStatus, reason: string): void {
    this.store.update('attempts', (list) =>
      list.map((a) => (a.id === id ? { ...a, status, reason } : a)),
    );
  }
}
