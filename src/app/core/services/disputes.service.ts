import { Injectable, computed, inject } from '@angular/core';

import { MockStore } from '../data/mock-store';
import { newId } from '../ids';
import type { Dispute } from '../models';
import { inr } from '../../ui/inr.pipe';
import { ActivityService } from './activity.service';
import { AdminBookingsService } from './admin-bookings.service';
import { SessionService } from './session.service';

export type NewDispute = Pick<Dispute, 'bookingId' | 'from' | 'topic' | 'text' | 'asked'>;

/** Complaints and refund requests from guests and vendors. */
@Injectable({ providedIn: 'root' })
export class DisputesService {
  private readonly store = inject(MockStore);
  private readonly session = inject(SessionService);
  private readonly activity = inject(ActivityService);
  private readonly bookings = inject(AdminBookingsService);

  readonly all = this.store.select('disputes');
  /** The oldest first, because it has waited longest. */
  readonly open = computed(() =>
    this.all()
      .filter((d) => !d.outcome)
      .sort((a, b) => a.openedAt.localeCompare(b.openedAt)),
  );
  readonly settled = computed(() =>
    this.all()
      .filter((d) => d.outcome)
      .sort((a, b) => b.outcome!.at.localeCompare(a.outcome!.at)),
  );

  byId(id: string): Dispute | undefined {
    return this.all().find((d) => d.id === id);
  }

  ofBooking(bookingId: string): Dispute[] {
    return this.all().filter((d) => d.bookingId === bookingId);
  }

  /** Records a complaint that came in by phone or email. Returns its id. */
  create(d: NewDispute): string {
    const { booking, vendor } = this.bookings.byId(d.bookingId)!;
    const highest = Math.max(1000, ...this.all().map((x) => Number(x.code.slice(1))));
    const dispute: Dispute = {
      ...d,
      id: newId('d'),
      code: `C${highest + 1}`,
      propertyId: booking.propertyId,
      vendorId: vendor.id,
      openedAt: new Date().toISOString(),
      notes: [],
      outcome: null,
    };
    this.store.update('disputes', (list) => [...list, dispute]);
    this.log(dispute, $localize`Opened`);
    return dispute.id;
  }

  addNote(id: string, text: string): void {
    this.change(id, (d) => ({
      ...d,
      notes: [...d.notes, { at: new Date().toISOString(), by: this.me(), text }],
    }));
  }

  /** Closes the case, with a refund or without one. Returns the reason when it cannot. */
  settle(id: string, refund: number, text: string): string | null {
    const d = this.byId(id);
    if (!d || d.outcome) return $localize`This case is already settled.`;
    if (refund) {
      const problem = this.bookings.refund(d.bookingId, refund, $localize`case ${d.code}:code:`);
      if (problem) return problem;
    }
    this.change(id, (x) => ({
      ...x,
      outcome: { at: new Date().toISOString(), by: this.me(), refund, text },
    }));
    this.log(
      d,
      refund
        ? $localize`Settled with a refund of ${inr(refund)}:amount:`
        : $localize`Settled without a refund`,
    );
    return null;
  }

  private log(d: Dispute, verb: string): void {
    this.activity.logFor(
      d.propertyId,
      'disputes',
      $localize`${verb}:verb:: case ${d.code}:code: at {name}`,
    );
  }

  private me(): string {
    return this.session.account()?.name ?? $localize`Unknown`;
  }

  private change(id: string, fn: (d: Dispute) => Dispute): void {
    this.store.update('disputes', (list) => list.map((d) => (d.id === id ? fn(d) : d)));
  }
}
