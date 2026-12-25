import { Injectable, computed, inject } from '@angular/core';

import { inr } from '../../ui/inr.pipe';
import { MockStore } from '../data/mock-store';
import { needsHelp } from '../data/refund-steps';
import { today } from '../dates';
import { newId } from '../ids';
import type { Booking, RefundStage, RefundTrack } from '../models';
import { ActivityService } from './activity.service';
import { NotificationsService } from './notifications.service';

/** Follows each refund until the guest has the money. The bank's answers are simulated. */
@Injectable({ providedIn: 'root' })
export class RefundTracksService {
  private readonly store = inject(MockStore);
  private readonly notices = inject(NotificationsService);
  private readonly activity = inject(ActivityService);

  /** Newest first. */
  readonly all = computed(() =>
    [...this.store.select('refundTracks')()].sort((a, b) => b.startedAt.localeCompare(a.startedAt)),
  );
  readonly toCheck = computed(() => this.all().filter((r) => needsHelp(r, today())));

  ofBooking(bookingId: string): RefundTrack[] {
    return this.all().filter((r) => r.bookingId === bookingId);
  }

  start(b: Booking, amount: number, why: string): void {
    const at = new Date().toISOString();
    this.store.update('refundTracks', (list) => [
      ...list,
      {
        id: newId('rt'),
        bookingId: b.id,
        amount,
        method: b.payMethod ?? 'UPI',
        why,
        stage: 'started',
        startedAt: at,
        sentAt: null,
        steps: [{ at, text: 'Refund started' }],
      },
    ]);
  }

  /** Demo only: the payment company reports the next step once it exists. */
  send(id: string): void {
    const r = this.find(id, 'started');
    if (!r) return;
    this.move(r, 'sent', `Sent to the bank, by ${r.method}`, { sentAt: new Date().toISOString() });
    this.tell('refund-sent', r);
  }

  /** Demo only. */
  arrive(id: string): void {
    const r = this.find(id, 'sent');
    if (!r) return;
    this.move(r, 'reached', 'The bank confirmed that the guest has it');
    this.tell('refund-reached', r);
  }

  /** Demo only. */
  refuse(id: string, reason: string): void {
    const r = this.find(id, 'sent');
    if (r) this.move(r, 'failed', `The bank refused it: ${reason}`);
  }

  /** Sends a refused refund again, the same way or by bank transfer. */
  retry(id: string, method: RefundTrack['method']): void {
    const r = this.find(id, 'failed');
    if (!r) return;
    this.move(r, 'sent', `Sent again, by ${method}`, { method, sentAt: new Date().toISOString() });
    const b = this.booking(r);
    if (b)
      this.activity.logFor(
        b.propertyId,
        'payments',
        `Sent the refund of ${inr(r.amount)} on booking ${b.code} at {name} again, by ${method}`,
      );
  }

  private find(id: string, stage: RefundStage): RefundTrack | undefined {
    return this.all().find((r) => r.id === id && r.stage === stage);
  }

  private booking(r: RefundTrack): Booking | undefined {
    return this.store
      .select('bookings')()
      .find((b) => b.id === r.bookingId);
  }

  private tell(event: 'refund-sent' | 'refund-reached', r: RefundTrack): void {
    const b = this.booking(r);
    if (b) this.notices.sendFor(event, b, { amount: inr(r.amount) });
  }

  private move(
    r: RefundTrack,
    stage: RefundStage,
    text: string,
    more: Partial<RefundTrack> = {},
  ): void {
    const steps = [...r.steps, { at: new Date().toISOString(), text }];
    this.store.update('refundTracks', (list) =>
      list.map((x) => (x.id === r.id ? { ...x, ...more, stage, steps } : x)),
    );
  }
}
