import { Injectable, computed, inject } from '@angular/core';

import { type MoneyState, moneyState, paidInApp } from '../data/money-state';
import { MockStore } from '../data/mock-store';
import { newId } from '../ids';
import type { Booking, Payout, Property, Vendor } from '../models';
import { ActivityService } from './activity.service';
import { SessionService } from './session.service';

export interface Transaction {
  booking: Booking;
  state: MoneyState;
  property: Property;
}

export interface Balance {
  property: Property;
  vendor: Vendor;
  sums: Record<MoneyState, number>;
  owedBookings: number;
}

const zero = (): Record<MoneyState, number> => ({
  owed: 0,
  'paid-out': 0,
  held: 0,
  collect: 0,
  collected: 0,
  refunded: 0,
});

/** Guest payments and partner payouts across every vendor. */
@Injectable({ providedIn: 'root' })
export class PayoutsService {
  private readonly store = inject(MockStore);
  private readonly session = inject(SessionService);
  private readonly activity = inject(ActivityService);
  private readonly bookings = this.store.select('bookings');
  private readonly properties = this.store.select('properties');
  private readonly vendors = this.store.select('vendors');

  /** Newest first. */
  readonly payouts = computed(() =>
    [...this.store.select('payouts')()].sort((a, b) => b.paidAt.localeCompare(a.paidAt)),
  );

  /** Every booking with money in it, latest visit first. */
  readonly transactions = computed<Transaction[]>(() => {
    const byId = new Map(this.properties().map((p) => [p.id, p]));
    return this.bookings()
      .flatMap((booking) => {
        const state = moneyState(booking);
        const property = byId.get(booking.propertyId);
        return state && property ? [{ booking, state, property }] : [];
      })
      .sort((a, b) => b.booking.start.localeCompare(a.booking.start));
  });

  /** One line for each property that has taken money. The largest amount owed comes first. */
  readonly balances = computed<Balance[]>(() => {
    const vendors = new Map(this.vendors().map((v) => [v.id, v]));
    const out = new Map<string, Balance>();
    for (const { booking, state, property } of this.transactions()) {
      const vendor = vendors.get(property.vendorId);
      if (!vendor) continue;
      const line = out.get(property.id) ?? { property, vendor, sums: zero(), owedBookings: 0 };
      line.sums[state] += paidInApp(booking);
      if (state === 'owed') line.owedBookings++;
      out.set(property.id, line);
    }
    return [...out.values()].sort((a, b) => b.sums.owed - a.sums.owed);
  });

  readonly totals = computed(() => {
    const sums = zero();
    for (const { booking, state } of this.transactions()) sums[state] += paidInApp(booking);
    return sums;
  });

  /** Why a payout cannot be recorded, or null when it can. */
  problem(line: Balance): string | null {
    if (!line.sums.owed) return 'Nothing is owed.';
    return line.property.documents.accountNumber ? null : 'No bank account on file.';
  }

  /** Records a transfer already made at the bank. It covers everything owed right now. */
  record(propertyId: string, reference: string): Payout | null {
    const line = this.balances().find((l) => l.property.id === propertyId);
    if (!line || this.problem(line)) return null;
    const payout: Payout = {
      id: newId('po'),
      propertyId,
      vendorId: line.vendor.id,
      amount: line.sums.owed,
      bookings: line.owedBookings,
      reference,
      paidAt: new Date().toISOString(),
      paidBy: this.session.account()?.name ?? 'Unknown',
    };
    this.store.update('bookings', (list) =>
      list.map((b) =>
        b.propertyId === propertyId && moneyState(b) === 'owed' ? { ...b, payoutId: payout.id } : b,
      ),
    );
    this.store.update('payouts', (list) => [...list, payout]);
    this.activity.logFor(
      propertyId,
      'payments',
      `Recorded a payout to {name}, reference ${reference}`,
    );
    return payout;
  }
}
