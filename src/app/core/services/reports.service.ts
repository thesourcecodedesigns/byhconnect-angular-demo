import { Injectable, computed, inject } from '@angular/core';

import { addSplits, commissionAt, gstAt, split } from '../data/fees';
import { MockStore } from '../data/mock-store';
import { moneyState } from '../data/money-state';
import { monthlyFigures } from '../data/seed.data';
import { addDays, today } from '../dates';
import { madeOn, reachedConfirmation } from '../data/search-days';
import type { Property, PropertyKind, Vendor } from '../models';
import { FeesService } from './fees.service';

/** One property in one month. */
export interface ReportRow {
  /** First day of the month, `yyyy-mm-01`. */
  month: string;
  property: Property;
  vendor: Vendor;
  city: string;
  bookings: number;
  /** Paid in the app, after refunds. */
  paid: number;
  commission: number;
  gst: number;
}

@Injectable({ providedIn: 'root' })
export class ReportsService {
  private readonly store = inject(MockStore);
  private readonly fees = inject(FeesService);

  /** How many guests get from a search to a confirmed booking, over the last days with today. */
  searchSteps(days: number, kind: PropertyKind | ''): { label: string; count: number }[] {
    const from = addDays(today(), 1 - days);
    const kinds = new Map(
      this.store
        .select('properties')()
        .map((p) => [p.id, p.kind]),
    );
    const rows = this.store
      .select('searchDays')()
      .filter((d) => d.date >= from && (!kind || d.kind === kind));
    const sum = (pick: (d: (typeof rows)[number]) => number) =>
      rows.reduce((total, d) => total + pick(d), 0);
    const confirmed = this.store
      .select('bookings')()
      .filter(
        (b) =>
          reachedConfirmation(b) &&
          madeOn(b) >= from &&
          (!kind || kinds.get(b.propertyId) === kind),
      ).length;
    return [
      { label: $localize`Searched`, count: sum((d) => d.searches) },
      { label: $localize`Opened a listing`, count: sum((d) => d.opened) },
      { label: $localize`Started to book`, count: sum((d) => d.started) },
      { label: $localize`Got a confirmed booking`, count: confirmed },
    ];
  }

  readonly thisMonth = `${today().slice(0, 7)}-01`;

  /** Six complete months of sample totals, then this month so far from the bookings in the demo. */
  readonly rows = computed<ReportRow[]>(() => {
    const vendors = new Map(
      this.store
        .select('vendors')()
        .map((v) => [v.id, v]),
    );
    const bookings = this.store.select('bookings')();
    const rules = this.fees.rules();
    const day = today();
    return this.store
      .select('properties')()
      .flatMap((property) => {
        const vendor = vendors.get(property.vendorId);
        if (!vendor) return [];
        const base = { property, vendor, city: property.location.city };
        const past = monthlyFigures(property.id, 0, day).map((f) => {
          const at = `${f.month}T00:00:00.000Z`;
          const {
            net: _net,
            topUp: _topUp,
            ...sums
          } = split(f.paidInApp, commissionAt(rules, vendor.id, at), gstAt(rules, at));
          return { ...base, month: f.month, bookings: f.bookings, ...sums };
        });
        const visits = bookings.filter(
          (b) =>
            b.propertyId === property.id &&
            b.start >= this.thisMonth &&
            b.start <= day &&
            ['confirmed', 'checked-in', 'completed', 'no-show'].includes(b.status),
        );
        if (!visits.length) return past;
        const {
          net: _net,
          topUp: _topUp,
          ...sums
        } = visits
          .filter((b) => b.payment !== 'at-property' && moneyState(b))
          .map((b) => this.fees.split(vendor.id, b))
          .reduce(addSplits, split(0, 0, 0));
        return [...past, { ...base, month: this.thisMonth, bookings: visits.length, ...sums }];
      });
  });
}
