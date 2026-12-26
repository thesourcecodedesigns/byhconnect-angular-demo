import { Injectable, computed, inject } from '@angular/core';

import { paidInApp, refundable } from '../data/money-state';
import { MockStore } from '../data/mock-store';
import { newId } from '../ids';
import type { Booking, Property, Refund, Vendor } from '../models';
import { bookingWhen } from '../../ui/booking-text';
import { inr } from '../../ui/inr.pipe';
import { ActivityService } from './activity.service';
import { BookingUpdatesService } from './booking-updates.service';
import { BookingsService } from './bookings.service';
import { FeesService } from './fees.service';
import { SessionService } from './session.service';

export interface BookingRow {
  booking: Booking;
  property: Property;
  vendor: Vendor;
}

export type Correction = Pick<
  Booking,
  'guestName' | 'guestPhone' | 'guests' | 'start' | 'end' | 'time'
>;

const CANCELLABLE: Booking['status'][] = ['awaiting', 'awaiting-payment', 'confirmed'];

/** Every booking of every vendor, for Book Your Hour. */
@Injectable({ providedIn: 'root' })
export class AdminBookingsService {
  private readonly store = inject(MockStore);
  private readonly session = inject(SessionService);
  private readonly activity = inject(ActivityService);
  private readonly bookings = inject(BookingsService);
  private readonly fees = inject(FeesService);
  private readonly updates = inject(BookingUpdatesService);

  /** The newest booking first, because that is what people call about. */
  readonly all = computed<BookingRow[]>(() => {
    const properties = new Map(
      this.store
        .select('properties')()
        .map((p) => [p.id, p]),
    );
    const vendors = new Map(
      this.store
        .select('vendors')()
        .map((v) => [v.id, v]),
    );
    return this.store
      .select('bookings')()
      .flatMap((booking) => {
        const property = properties.get(booking.propertyId);
        const vendor = vendors.get(property?.vendorId ?? '');
        return property && vendor ? [{ booking, property, vendor }] : [];
      })
      .sort((a, b) => b.booking.createdAt.localeCompare(a.booking.createdAt));
  });

  /** Newest first. */
  readonly refunds = computed(() =>
    [...this.store.select('refunds')()].sort((a, b) => b.at.localeCompare(a.at)),
  );

  byId(id: string): BookingRow | undefined {
    return this.all().find((r) => r.booking.id === id);
  }

  canCancel(b: Booking): boolean {
    return CANCELLABLE.includes(b.status);
  }

  /** The visit has not started, so its date can still move. Tickets stay with their show. */
  canMove(b: Booking): boolean {
    return this.canCancel(b) && b.kind !== 'ticket';
  }

  /** Why this correction cannot be saved, or null when it can. */
  correctionProblem(b: Booking, c: Correction): string | null {
    if (!c.guestName.trim()) return $localize`Enter the guest’s name.`;
    if (!/^\+?(\s?\d){10,14}$/.test(c.guestPhone.trim()))
      return $localize`Enter a mobile number of 10 digits or more.`;
    if (!Number.isInteger(c.guests) || c.guests < 1) return $localize`Enter the number of guests.`;
    if (c.guests !== b.guests) {
      if (b.kind === 'ticket')
        return $localize`Each ticket is for one guest, so the number cannot change.`;
      const most = this.bookings.capacity(b);
      if (most !== null && c.guests > most)
        return $localize`${this.bookings.unitName(b)}:b: holds up to ${most}:most: guests.`;
    }
    if (!this.moved(b, c)) return null;
    if (!this.canMove(b)) return $localize`The date of this booking can no longer change.`;
    return this.bookings.changeProblem({ ...b, guests: c.guests }, c.start, c.end, c.time);
  }

  /** Saves at once, without asking the guest or the vendor. Returns the reason when it cannot. */
  correct(id: string, c: Correction): string | null {
    const b = this.byId(id)?.booking;
    if (!b) return $localize`This booking no longer exists.`;
    const problem = this.correctionProblem(b, c);
    if (problem) return problem;
    const next: Booking = {
      ...b,
      ...c,
      guestName: c.guestName.trim(),
      guestPhone: c.guestPhone.trim(),
    };
    const changes = [
      next.guestName !== b.guestName && $localize`name to ${next.guestName}:guestName:`,
      next.guestPhone !== b.guestPhone && $localize`mobile number`,
      next.guests !== b.guests && $localize`guests to ${next.guests}:guests:`,
      this.moved(b, c) && $localize`date to ${bookingWhen(next)}:next:`,
    ].filter(Boolean);
    if (!changes.length) return null;
    const change = this.moved(b, c) ? null : b.change;
    const extend = this.moved(b, c) ? null : b.extend;
    this.save(
      { ...next, change, extend },
      $localize`${this.me()}:me: corrected the ${changes.join(', ')}:changes:`,
    );
    this.log(b, $localize`Corrected`);
    return null;
  }

  /** Cancels for the guest or the vendor. What is not refunded stays with the vendor. */
  cancel(id: string, refund: number, reason: string): string | null {
    const b = this.byId(id)?.booking;
    if (!b || !this.canCancel(b)) return $localize`This booking can no longer be cancelled.`;
    const problem = refund ? this.refundProblem(b, refund) : null;
    if (problem) return problem;
    this.save(
      {
        ...b,
        status: 'cancelled',
        cancelled: { by: this.me(), reason },
        paymentStatus: b.paymentStatus === 'paid' ? 'paid' : 'none',
        expiresAt: null,
        change: null,
        extend: null,
      },
      $localize`Cancelled by ${this.me()}:me:: ${reason}:reason:`,
    );
    this.log(b, $localize`Cancelled`);
    if (refund) this.refund(id, refund, reason);
    return null;
  }

  /** Fixes a visit that the property recorded wrongly. */
  setVisit(id: string, status: 'completed' | 'no-show'): void {
    const b = this.byId(id)?.booking;
    if (!b || !['completed', 'no-show'].includes(b.status) || b.status === status) return;
    const atProperty = b.payment === 'at-property';
    // The restaurant still has to enter the food bill.
    const paidThere = b.kind === 'table' ? 'due' : 'paid';
    this.save(
      {
        ...b,
        status,
        // Nobody recorded how the guest paid, or the payment was entered by mistake.
        collected:
          status === 'completed' && atProperty && b.kind !== 'table'
            ? { amount: b.amount, method: null, at: new Date().toISOString() }
            : null,
        bill: null,
        paymentStatus: atProperty ? (status === 'completed' ? paidThere : 'none') : b.paymentStatus,
      },
      $localize`${this.me()}:me: changed this to ${status === 'completed' ? $localize`a finished visit` : $localize`a no-show`}:word:`,
    );
    this.log(
      b,
      status === 'completed'
        ? $localize`Changed to a finished visit`
        : $localize`Changed to a no-show`,
    );
  }

  refundProblem(b: Booking, amount: number): string | null {
    const most = refundable(b);
    if (!most) return $localize`There is no app payment left to refund.`;
    return Number.isInteger(amount) && amount >= 1 && amount <= most
      ? null
      : $localize`Enter a whole amount from ₹1 to ${inr(most)}:amount:.`;
  }

  /** Returns money to the guest. If the vendor already has it, it comes off their next payout. */
  refund(id: string, amount: number, reason: string): string | null {
    const row = this.byId(id);
    if (!row) return $localize`This booking no longer exists.`;
    const b = row.booking;
    const problem = this.refundProblem(b, amount);
    if (problem) return problem;
    const refunded = b.refunded + amount;
    const next: Booking = {
      ...b,
      refunded,
      paymentStatus: refunded === paidInApp(b) ? 'refunded' : 'paid',
    };
    const net = (x: Booking) => this.fees.split(row.vendor.id, x).net;
    const refund: Refund = {
      id: newId('rf'),
      bookingId: id,
      propertyId: b.propertyId,
      vendorId: row.vendor.id,
      amount,
      reason,
      at: new Date().toISOString(),
      by: this.me(),
      takeBack: b.payoutId ? net(b) - net(next) : 0,
      takenBackIn: null,
    };
    this.save(
      next,
      $localize`${inr(amount)}:amount: refunded by ${this.me()}:me:: ${reason}:reason:`,
    );
    this.store.update('refunds', (list) => [...list, refund]);
    this.activity.logFor(
      b.propertyId,
      'disputes',
      $localize`Refunded ${inr(amount)}:amount: on booking ${b.code}:code: at {name}`,
    );
    return null;
  }

  private moved(b: Booking, c: Correction): boolean {
    return c.start !== b.start || c.end !== b.end || c.time !== b.time;
  }

  private log(b: Booking, verb: string): void {
    this.activity.logFor(
      b.propertyId,
      'bookings',
      $localize`${verb}:verb:: booking ${b.code}:code: at {name}`,
    );
  }

  private me(): string {
    return this.session.account()?.name ?? $localize`Unknown`;
  }

  private save(b: Booking, text: string): void {
    const events = [...b.events, { at: new Date().toISOString(), text }];
    this.updates.save((list) => list.map((x) => (x.id === b.id ? { ...b, events } : x)));
  }
}
