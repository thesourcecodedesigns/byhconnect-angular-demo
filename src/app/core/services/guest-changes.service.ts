import { formatDate } from '@angular/common';
import { Injectable, computed, inject } from '@angular/core';

import { locale } from '../language';
import { bookingWhen } from '../../ui/booking-text';
import { inr } from '../../ui/inr.pipe';
import { clock } from '../../ui/time.pipe';
import { nightState } from '../data/availability';
import { guestProblem } from '../data/guests';
import { MockStore } from '../data/mock-store';
import { keptInApp } from '../data/money-state';
import { longerPrice, totalOf } from '../data/price';
import { emptyBooking } from '../data/seed.data';
import { eachDate, toMinutes, toTime, today } from '../dates';
import { newId } from '../ids';
import type { Booking, ExtendRequest, PriceParts, RoomType } from '../models';
import { ActivityService } from './activity.service';
import { BookingUpdatesService } from './booking-updates.service';
import { BookingsService } from './bookings.service';
import { NotificationsService } from './notifications.service';
import { PricingService, type Quote } from './pricing.service';
import { RefundTracksService } from './refund-tracks.service';
import { SessionService } from './session.service';
import { SpacesService } from './spaces.service';

export type GuestEdit = Pick<Booking, 'start' | 'end' | 'time' | 'guests'>;

const now = (): string => new Date().toISOString();

/** Changes that guests make themselves, and requests to stay longer that the property answers. */
@Injectable({ providedIn: 'root' })
export class GuestChangesService {
  private readonly store = inject(MockStore);
  private readonly session = inject(SessionService);
  private readonly activity = inject(ActivityService);
  private readonly bookings = inject(BookingsService);
  private readonly pricing = inject(PricingService);
  private readonly refunds = inject(RefundTracksService);
  private readonly notices = inject(NotificationsService);
  private readonly spaces = inject(SpacesService);
  private readonly updates = inject(BookingUpdatesService);

  /** Requests of the open property that wait for an answer, the first visit to end at the front. */
  readonly waiting = computed(() =>
    this.bookings
      .mine()
      .filter((b) => this.canExtend(b) && b.extend)
      .sort((a, b) => a.end.localeCompare(b.end)),
  );

  /** The booking before or after a change. */
  linked(id: string | null): Booking | undefined {
    return id ? this.bookings.byId(id) : undefined;
  }

  // Changing the date, time or party ----------------------------------

  canEdit(b: Booking): boolean {
    return b.status === 'confirmed' && b.kind !== 'ticket';
  }

  editProblem(b: Booking, e: GuestEdit): string | null {
    if (!this.canEdit(b)) return $localize`Only a confirmed room, table or hall can be changed.`;
    if (e.start === b.start && e.end === b.end && e.time === b.time && e.guests === b.guests)
      return $localize`Choose another date, time or number of guests.`;
    if (!Number.isInteger(e.guests) || e.guests < 1) return $localize`Enter the number of guests.`;
    const most = this.bookings.capacity(b);
    if (most !== null && e.guests > most) return $localize`This holds up to ${most}:most: guests.`;
    return this.bookings.changeProblem({ ...b, guests: e.guests }, e.start, e.end, e.time);
  }

  /** The price of the new booking, and what the guest pays now or gets back. */
  editQuote(b: Booking, e: GuestEdit): { quote: Quote | null; difference: number } {
    if (b.kind === 'table') return { quote: null, difference: 0 };
    const order = {
      propertyId: b.propertyId,
      guestId: b.guestId,
      kind: b.kind as 'stay' | 'space',
      start: e.start,
      day: today(),
      base: b.kind === 'stay' ? this.nights(b, e.start, e.end) : b.price.base,
      payNow: b.payment === 'prepaid',
      tokens: b.price.tokens,
      ignore: b.id,
    };
    // A coupon moves along when it still works on the new date.
    const withCode = this.pricing.quote({ ...order, code: b.price.coupon?.code });
    const quote = withCode.couponProblem ? this.pricing.quote(order) : withCode;
    return { quote, difference: b.payment === 'at-property' ? 0 : quote.now - keptInApp(b) };
  }

  /**
   * Demo only: the guest changes a booking in the app. A new booking takes the place of the old
   * one, and the money moves with it. The guest pays or gets back only the difference.
   */
  edit(id: string, e: GuestEdit): { bookingId: string } | { problem: string } {
    const old = this.bookings.byId(id);
    if (!old) return { problem: $localize`This booking no longer exists.` };
    const problem =
      guestProblem(this.store.select('guests')(), old.guestId) ?? this.editProblem(old, e);
    if (problem) return { problem };
    const { quote, difference } = this.editQuote(old, e);
    const fresh = emptyBooking(newId('b'), old.propertyId, old.kind, e.start);
    const next: Booking = {
      ...old,
      ...e,
      id: fresh.id,
      code: fresh.code,
      createdAt: fresh.createdAt,
      ...(quote
        ? {
            price: quote.parts,
            amount: quote.total,
            advance: old.kind === 'space' ? quote.now : 0,
          }
        : { price: this.tablePrice(old, e.start) }),
      refunded: 0,
      change: null,
      extend: null,
      replaces: old.id,
      replacedBy: null,
      events: [
        {
          at: fresh.createdAt,
          text: $localize`Takes the place of booking ${old.code}:code:, changed by the guest`,
        },
        ...(difference > 0
          ? [
              {
                at: fresh.createdAt,
                text: $localize`The guest paid ${inr(difference)}:amount: more in the app`,
              },
            ]
          : []),
      ],
    };
    const gone: Booking = {
      ...old,
      status: 'cancelled',
      paymentStatus: 'none',
      cancelled: { by: $localize`the guest`, reason: $localize`Changed to ${next.code}:code:` },
      change: null,
      extend: null,
      replacedBy: next.id,
      events: [
        ...old.events,
        {
          at: fresh.createdAt,
          text: $localize`The guest changed this to booking ${next.code}:code:`,
        },
      ],
    };
    this.pricing.save(next, gone);
    if (difference < 0)
      this.refunds.start(next, -difference, $localize`The new booking costs less`);
    return { bookingId: next.id };
  }

  // Staying longer ----------------------------------------------------

  canExtend(b: Booking): boolean {
    return (
      (b.kind === 'stay' || b.kind === 'space') && ['confirmed', 'checked-in'].includes(b.status)
    );
  }

  /** Why the property cannot let the guest stay longer, or null when it can. */
  extendProblem(b: Booking, to: Pick<ExtendRequest, 'end' | 'hours'>): string | null {
    if (!this.canExtend(b)) return $localize`This booking can no longer be extended.`;
    if (b.kind === 'space') {
      if (!to.hours || to.hours <= b.hours!) return $localize`Choose more hours than now.`;
      return (
        this.spaces.problem(
          {
            propertyId: b.propertyId,
            spaceId: b.unitId!,
            date: b.start,
            time: b.time!,
            duration: b.duration!,
            hours: to.hours,
            guests: b.guests,
          },
          b.id,
        )?.text ?? null
      );
    }
    if (!to.end || to.end <= b.end) return $localize`Choose a later check-out date.`;
    const room = this.room(b);
    if (!room) return $localize`This room type no longer exists.`;
    const full = eachDate(b.end, to.end).some(
      (d) =>
        nightState(
          room,
          d,
          this.store.select('rates')(),
          this.store.select('bookings')(),
          this.store.select('calendarLinks')(),
        ).free < b.units,
    );
    return full ? $localize`${room.name}:name: is sold out for the extra nights.` : null;
  }

  /** What the longer booking costs. Extra hours cost the same as the hours booked. */
  extendPrice(b: Booking, to: Pick<ExtendRequest, 'end' | 'hours'>) {
    const more =
      b.kind === 'stay'
        ? to.end > b.end
          ? this.nights(b, b.end, to.end)
          : 0
        : Math.round((b.price.base / b.hours!) * Math.max(0, (to.hours ?? 0) - b.hours!));
    const price = longerPrice(b.price, more);
    return { price, extra: totalOf(price) - b.amount };
  }

  /** When the visit ends, for example "29 Dec" or "6:00 pm". */
  endText(b: Pick<Booking, 'kind' | 'end' | 'time' | 'hours'>): string {
    return b.kind === 'stay'
      ? formatDate(b.end, 'd MMM', locale())
      : clock(toTime(toMinutes(b.time!) + b.hours! * 60));
  }

  /** Demo only: the guest asks in the app. Nothing changes until the property answers. */
  askLonger(id: string, to: Pick<ExtendRequest, 'end' | 'hours'>): string | null {
    const b = this.bookings.byId(id);
    if (!b) return $localize`This booking no longer exists.`;
    const problem = this.extendProblem(b, to);
    if (problem) return problem;
    const at = now();
    this.change(id, (x) => ({
      ...x,
      extend: { ...to, ...this.extendPrice(b, to), at },
      events: [...x.events, { at, text: $localize`The guest asked to stay longer` }],
    }));
    return null;
  }

  /** Makes the booking longer, at the price the guest saw when asking. */
  acceptLonger(id: string): string | null {
    const b = this.bookings.byId(id);
    if (!b?.extend) return $localize`There is no request to answer.`;
    const problem = this.extendProblem(b, b.extend);
    if (problem) return problem;
    const { end, hours, price, extra } = b.extend;
    const inApp = b.payment === 'prepaid';
    this.change(id, (x) => {
      const next = { ...x, end, hours, price, amount: totalOf(price), extend: null };
      const paid = inApp
        ? $localize`The guest paid ${inr(extra)}:amount: more in the app.`
        : $localize`${inr(extra)}:amount: more to pay at the property.`;
      return {
        ...next,
        events: [
          ...x.events,
          {
            at: now(),
            text: $localize`Extended to ${bookingWhen(next)}:next: by ${this.me()}:me:. ${paid}:paid:`,
          },
        ],
      };
    });
    this.answered(b, 'accepted');
    return null;
  }

  declineLonger(id: string, reason: string): void {
    const b = this.bookings.byId(id);
    if (!b?.extend) return;
    this.change(id, (x) => ({
      ...x,
      extend: null,
      events: [
        ...x.events,
        {
          at: now(),
          text: $localize`${this.me()}:me: said no to a longer visit: ${reason}:reason:`,
        },
      ],
    }));
    this.answered(b, 'declined');
  }

  /** How the extra is paid, in words for the vendor. */
  extendPays(b: Booking): string {
    const { extra } = b.extend!;
    return b.payment === 'prepaid'
      ? $localize`The guest pays ${inr(extra)}:amount: more in the app when you accept.`
      : $localize`${inr(extra)}:amount: more to collect at the property.`;
  }

  private answered(b: Booking, answer: 'accepted' | 'declined'): void {
    this.notices.sendFor('extension-answered', this.bookings.byId(b.id)!, { answer });
    this.activity.logFor(
      b.propertyId,
      'bookings',
      $localize`${answer === 'accepted' ? $localize`Extended` : $localize`Did not extend`}:word:: booking ${b.code}:code: at {name}`,
    );
  }

  /** A table's offer comes off the food bill, so only the offer itself changes with the date. */
  private tablePrice(b: Booking, start: string): PriceParts {
    const offer = this.pricing.promotion(b.propertyId, start);
    return {
      ...b.price,
      promotion: offer && { id: offer.id, name: offer.name, percent: offer.percent, off: 0 },
    };
  }

  private nights(b: Booking, from: string, to: string): number {
    const room = this.room(b);
    if (!room || to <= from) return 0;
    const rates = this.store.select('rates')();
    return (
      eachDate(from, to).reduce((sum, d) => sum + nightState(room, d, rates, [], []).price, 0) *
      b.units
    );
  }

  private room(b: Booking): RoomType | undefined {
    return this.store
      .select('properties')()
      .find((p) => p.id === b.propertyId)
      ?.roomTypes.find((r) => r.id === b.roomTypeId);
  }

  private me(): string {
    return this.session.account()?.name ?? $localize`Unknown`;
  }

  private change(id: string, fn: (b: Booking) => Booking): void {
    this.updates.save((list) => list.map((b) => (b.id === id ? fn(b) : b)));
  }
}
