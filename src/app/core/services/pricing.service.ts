import { Injectable, computed, inject } from '@angular/core';

import { MockStore } from '../data/mock-store';
import { priceOf, promotionOn, totalOf } from '../data/price';
import { addVisit } from '../data/search-days';
import { hallAdvance } from '../data/vendor-rules';
import { today } from '../dates';
import type { Booking, PriceParts, Promotion } from '../models';
import { BookingUpdatesService } from './booking-updates.service';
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
  /** The most tokens to use. They work only on what is paid in the app. */
  tokens?: number;
  /** A booking that this one takes the place of. Its coupon does not count, and its rules stay. */
  replaces?: Booking;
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
  private readonly updates = inject(BookingUpdatesService);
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
    const own = this.settings.rules(
      this.store
        .select('properties')()
        .find((p) => p.id === o.propertyId),
      o.replaces,
    );
    const paysNow =
      o.kind === 'ticket' || (o.kind === 'stay' ? !!o.payNow : own.hallAdvance.enabled);
    const code = o.code?.trim().toUpperCase();
    const coupon = code ? this.coupons().find((c) => c.code === code) : undefined;
    // Book Your Hour pays for a coupon out of the app payment, so there has to be one.
    const early = !code
      ? null
      : o.kind === 'ticket'
        ? $localize`Codes do not work on tickets.`
        : !paysNow
          ? $localize`Codes work only when the guest pays now.`
          : coupon
            ? null
            : $localize`There is no such code.`;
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
              usedByGuest: this.timesUsed(coupon.id, o.guestId, o.replaces?.id),
            }
          : undefined,
      drinks: o.drinks,
      tokens: paysNow ? o.tokens : 0,
      tokenValue: this.store.select('tokenRules')().value,
    });
    const total = totalOf(parts);
    return {
      parts,
      total,
      now: !paysNow ? 0 : o.kind === 'space' ? hallAdvance(total, own) : total,
      couponProblem: early ?? couponProblem,
    };
  }

  /**
   * Saves a new booking, and counts the offer and the coupon it used. `replaced` is the booking
   * whose place it takes, already closed. What that one used is not counted again.
   */
  save(booking: Booking, replaced?: Booking): void {
    const { promotion, coupon } = booking.price;
    const kind = this.kinds().get(booking.propertyId);
    // The guest got here through a search, so the report has to count that too.
    if (!replaced && kind) this.store.update('searchDays', (d) => addVisit(d, today(), kind));
    this.updates.save((list) => [
      ...(replaced ? list.map((b) => (b.id === replaced.id ? replaced : b)) : list),
      booking,
    ]);
    if (promotion && promotion.id !== replaced?.price.promotion?.id)
      this.store.update('promotions', (list) =>
        list.map((p) => (p.id === promotion.id ? { ...p, bookings: p.bookings + 1 } : p)),
      );
    if (coupon && coupon.id !== replaced?.price.coupon?.id)
      this.store.update('coupons', (list) =>
        list.map((c) =>
          c.id === coupon.id ? { ...c, used: c.used + 1, given: c.given + coupon.off } : c,
        ),
      );
  }

  /** A booking that did not go ahead gives the code back to the guest. */
  private timesUsed(couponId: string, guestId: string, ignore?: string): number {
    return this.bookings().filter(
      (b) =>
        b.guestId === guestId &&
        b.id !== ignore &&
        b.price.coupon?.id === couponId &&
        !['cancelled', 'declined', 'expired'].includes(b.status),
    ).length;
  }
}
