import { Injectable, computed, inject } from '@angular/core';

import { type Split, addSplits, split } from '../data/fees';
import { type MoneyState, moneyState, refundedInApp } from '../data/money-state';
import { MockStore } from '../data/mock-store';
import { newId } from '../ids';
import type { Booking, Payout, Property, Vendor } from '../models';
import { ActivityService } from './activity.service';
import { FeesService } from './fees.service';
import { SessionService } from './session.service';

export interface Transaction {
  booking: Booking;
  state: MoneyState;
  property: Property;
  /** What is left after refunds, and how it is shared. */
  split: Split;
}

type Sums = Record<MoneyState, Split>;

export interface Balance {
  property: Property;
  vendor: Vendor;
  sums: Sums;
  owedBookings: number;
  /** Returned to guests. */
  refunded: number;
  /** Refunds on bookings already paid out, still to come off a payout. */
  takeBack: number;
  /** The next payout. Below zero when refunds are larger than what is owed. */
  toPay: number;
  /** Sent to the bank so far. */
  paidOut: number;
}

const zero = (): Sums => {
  const none = split(0, 0, 0);
  return {
    owed: none,
    'paid-out': none,
    held: none,
    collect: none,
    collected: none,
    refunded: none,
  };
};

/** Guest payments, commission and partner payouts across every vendor. */
@Injectable({ providedIn: 'root' })
export class PayoutsService {
  private readonly store = inject(MockStore);
  private readonly session = inject(SessionService);
  private readonly activity = inject(ActivityService);
  private readonly fees = inject(FeesService);
  private readonly bookings = this.store.select('bookings');
  private readonly properties = this.store.select('properties');
  private readonly vendors = this.store.select('vendors');
  private readonly refunds = this.store.select('refunds');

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
        return state && property
          ? [{ booking, state, property, split: this.fees.split(property.vendorId, booking) }]
          : [];
      })
      .sort((a, b) => b.booking.start.localeCompare(a.booking.start));
  });

  /** One line for each property that has taken money. The largest payout due comes first. */
  readonly balances = computed<Balance[]>(() => {
    const vendors = new Map(this.vendors().map((v) => [v.id, v]));
    const out = new Map<string, Balance>();
    for (const t of this.transactions()) {
      const vendor = vendors.get(t.property.vendorId);
      if (!vendor) continue;
      const line = out.get(t.property.id) ?? {
        property: t.property,
        vendor,
        sums: zero(),
        owedBookings: 0,
        refunded: 0,
        takeBack: 0,
        toPay: 0,
        paidOut: 0,
      };
      line.sums[t.state] = addSplits(line.sums[t.state], t.split);
      line.refunded += refundedInApp(t.booking);
      if (t.state === 'owed') line.owedBookings++;
      out.set(t.property.id, line);
    }
    for (const r of this.refunds()) {
      const line = out.get(r.propertyId);
      if (line && !r.takenBackIn) line.takeBack += r.takeBack;
    }
    for (const p of this.payouts()) {
      const line = out.get(p.propertyId);
      if (line) line.paidOut += p.amount;
    }
    for (const line of out.values()) line.toPay = line.sums.owed.net - line.takeBack;
    return [...out.values()].sort((a, b) => b.toPay - a.toPay);
  });

  readonly totals = computed(() => {
    const lines = this.balances();
    const sum = (pick: (b: Balance) => number) => lines.reduce((n, b) => n + pick(b), 0);
    return {
      toPay: sum((b) => Math.max(0, b.toPay)),
      paidOut: sum((b) => b.paidOut),
      refunded: sum((b) => b.refunded),
      held: sum((b) => b.sums.held.paid),
      /** Commission on finished visits. */
      earned: sum((b) => b.sums.owed.commission + b.sums['paid-out'].commission),
      /** Commission still to come, if every booked visit goes ahead. */
      expected: sum((b) => b.sums.held.commission),
      gst: sum((b) => b.sums.owed.gst + b.sums['paid-out'].gst),
      takenInApp: sum((b) => b.sums.owed.paid + b.sums['paid-out'].paid + b.sums.held.paid),
    };
  });

  balanceOf(propertyId: string): Balance | undefined {
    return this.balances().find((l) => l.property.id === propertyId);
  }

  /** Why a payout cannot be recorded, or null when it can. */
  problem(line: Balance): string | null {
    if (line.toPay <= 0)
      return line.takeBack
        ? $localize`Refunds are larger than what is owed. The rest comes off a later payout.`
        : $localize`Nothing is owed.`;
    return line.property.documents.accountNumber ? null : $localize`No bank account on file.`;
  }

  /** Records a transfer already made at the bank. It covers everything owed right now. */
  record(propertyId: string, reference: string): Payout | null {
    const line = this.balanceOf(propertyId);
    if (!line || this.problem(line)) return null;
    const { paid, topUp, commission, gst } = line.sums.owed;
    const payout: Payout = {
      id: newId('po'),
      propertyId,
      vendorId: line.vendor.id,
      amount: line.toPay,
      paid,
      topUp,
      commission,
      gst,
      takenBack: line.takeBack,
      bookings: line.owedBookings,
      reference,
      paidAt: new Date().toISOString(),
      paidBy: this.session.account()?.name ?? $localize`Unknown`,
    };
    this.store.update('bookings', (list) =>
      list.map((b) =>
        b.propertyId === propertyId && moneyState(b) === 'owed' ? { ...b, payoutId: payout.id } : b,
      ),
    );
    this.store.update('refunds', (list) =>
      list.map((r) =>
        r.propertyId === propertyId && r.takeBack && !r.takenBackIn
          ? { ...r, takenBackIn: payout.id }
          : r,
      ),
    );
    this.store.update('payouts', (list) => [...list, payout]);
    this.activity.logFor(
      propertyId,
      'payments',
      $localize`Recorded a payout to {name}, reference ${reference}:reference:`,
    );
    return payout;
  }
}
