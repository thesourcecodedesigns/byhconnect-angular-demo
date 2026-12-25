import { Injectable, computed, inject } from '@angular/core';

import { type Split, commissionAt, gstAt, ownRateAt, splitBooking } from '../data/fees';
import { MockStore } from '../data/mock-store';
import { newId } from '../ids';
import type { Booking, FeeRule } from '../models';
import { ActivityService } from './activity.service';
import { SessionService } from './session.service';

const now = (): string => new Date().toISOString();

/** Commission rates, and the GST charged on them. */
@Injectable({ providedIn: 'root' })
export class FeesService {
  private readonly store = inject(MockStore);
  private readonly session = inject(SessionService);
  private readonly activity = inject(ActivityService);

  readonly rules = this.store.select('fees');
  readonly defaultRate = computed(() => commissionAt(this.rules(), 'default', now()));
  readonly gst = computed(() => gstAt(this.rules(), now()));

  /** The vendor's own rate for new bookings, or null when it is on the default. */
  ownRate(vendorId: string): number | null {
    return ownRateAt(this.rules(), vendorId, now());
  }

  rate(vendorId: string): number {
    return this.ownRate(vendorId) ?? this.defaultRate();
  }

  split(vendorId: string, booking: Booking): Split {
    return splitBooking(this.rules(), vendorId, booking);
  }

  /** Why this percentage cannot be used, or null when it can. */
  problem(rate: number, most = 50): string | null {
    return Number.isFinite(rate) && rate >= 0 && rate <= most
      ? null
      : $localize`Enter a percentage from 0 to ${most}:most:.`;
  }

  setDefault(rate: number): void {
    if (this.problem(rate) || rate === this.defaultRate()) return;
    this.add('default', rate);
    this.activity.log('commission', $localize`Set the default commission to ${rate}:rate:%`);
  }

  setGst(rate: number): void {
    if (this.problem(rate) || rate === this.gst()) return;
    this.add('gst', rate);
    this.activity.log('commission', $localize`Set the GST on commission to ${rate}:rate:%`);
  }

  /** Null puts the vendor back on the default rate. */
  setVendor(vendorId: string, rate: number | null): void {
    if ((rate !== null && this.problem(rate)) || rate === this.ownRate(vendorId)) return;
    const name = this.store
      .select('vendors')()
      .find((v) => v.id === vendorId)?.businessName;
    this.add(vendorId, rate);
    this.activity.log(
      'commission',
      rate === null
        ? $localize`Put ${name}:name: back on the default commission`
        : $localize`Set the commission of ${name}:name: to ${rate}:rate:%`,
      vendorId,
    );
  }

  private add(scope: string, rate: number | null): void {
    const rule: FeeRule = {
      id: newId('fee'),
      scope,
      rate,
      from: now(),
      by: this.session.account()?.name ?? $localize`Unknown`,
    };
    this.store.update('fees', (list) => [...list, rule]);
  }
}
