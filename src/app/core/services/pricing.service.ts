import { Injectable, computed, inject } from '@angular/core';

import { MockStore } from '../data/mock-store';
import { priceOf, promotionOn, spaceAdvance, totalOf } from '../data/price';
import type { Booking, PriceParts, Promotion } from '../models';
import { SettingsService } from './settings.service';

export interface QuoteOrder {
  propertyId: string;
  guestId: string;
  kind: 'stay' | 'space' | 'ticket';
  /** The first day of the visit. An offer applies when it runs on this day. */
  start: string;
  base: number;
  /** The day of booking, which decides whether a coupon is running. */
  day: string;
  /** Rooms only: the guest pays in the app and not at the property. */
  payNow?: boolean;
  code?: string;
  /** Tickets only: what the drinks cost. */
  drinks?: number;
}

export interface Quote {
  parts: PriceParts;
  total: number;
  /** What is paid in the app when booking. */
  now: number;
  couponProblem: string | null;
}

/** Works out what a guest pays. Every screen and every demo booking asks here. */
@Injectable({ providedIn: 'root' })
export class PricingService {
  private readonly store = inject(MockStore);
  private readonly settings = inject(SettingsService);
  private readonly promotions = this.store.select('promotions');
  private readonly coupons = this.store.select('coupons');
  private readonly bookings = this.store.select('bookings');
  private readonly kinds = computed(
    () =>
      new Map(
        this.store
          .select('properties')()
          .map((p) => [p.id, p.kind]),
      ),
  );

  /** The vendor's best offer for visits that start on a day. */
  promotion(propertyId: string, day: string): Promotion | null {
    return promotionOn(this.promotions(), propertyId, day);
  }

  quote(o: QuoteOrder): Quote {
    const rules = this.settings.prices();
    const code = o.code?.trim().toUpperCase();
    const coupon = code ? this.coupons().find((c) => c.code === code) : undefined;
    // Book Your Hour pays for a coupon out of the app payment, so there has to be one.
    const early = !code
      ? null
      : o.kind === 'ticket'
        ? 'Codes do not work on tickets.'
        : o.kind === 'stay' && !o.payNow
          ? 'Codes work only when the guest pays now.'
          : coupon
            ? null
            : 'There is no such code.';
    const { parts, couponProblem } = priceOf({
      base: o.base,
      taxRate: { stay: rules.stayTax, space: rules.spaceTax, ticket: rules.ticketTax }[o.kind],
      promotion: this.promotion(o.propertyId, o.start),
      payNowOff: o.kind === 'stay' && o.payNow ? rules.payNowOff : 0,
      coupon:
        coupon && !early
          ? {
              coupon,
              kind: this.kinds().get(o.propertyId)!,
              day: o.day,
              usedByGuest: this.timesUsed(coupon.id, o.guestId),
            }
          : undefined,
      drinks: o.drinks,
    });
    const total = totalOf(parts);
    return {
      parts,
      total,
      now:
        o.kind === 'space'
          ? spaceAdvance(total, rules)
          : o.kind === 'stay' && !o.payNow
            ? 0
            : total,
      couponProblem: early ?? couponProblem,
    };
  }

  /** Saves a new booking, and counts the offer and the coupon it used. */
  save(booking: Booking): void {
    const { promotion, coupon } = booking.price;
    this.store.update('bookings', (list) => [...list, booking]);
    if (promotion)
      this.store.update('promotions', (list) =>
        list.map((p) => (p.id === promotion.id ? { ...p, bookings: p.bookings + 1 } : p)),
      );
    if (coupon)
      this.store.update('coupons', (list) =>
        list.map((c) =>
          c.id === coupon.id ? { ...c, used: c.used + 1, given: c.given + coupon.off } : c,
        ),
      );
  }

  /** A booking that did not go ahead gives the code back to the guest. */
  private timesUsed(couponId: string, guestId: string): number {
    return this.bookings().filter(
      (b) =>
        b.guestId === guestId &&
        b.price.coupon?.id === couponId &&
        !['cancelled', 'declined', 'expired'].includes(b.status),
    ).length;
  }
}
