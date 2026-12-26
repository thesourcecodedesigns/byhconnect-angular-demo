import { formatDate } from '@angular/common';
import { Injectable, computed, inject } from '@angular/core';

import { locale } from '../language';
import { bookingWhen } from '../../ui/booking-text';
import { inr } from '../../ui/inr.pipe';
import { clock } from '../../ui/time.pipe';
import { nightState } from '../data/availability';
import { countOf } from '../data/app-settings';
import { stepNow } from '../data/cancellation';
import { guestProblem } from '../data/guests';
import { MockStore } from '../data/mock-store';
import { keptInApp } from '../data/money-state';
import { longerPrice, totalOf } from '../data/price';
import { emptyBooking } from '../data/seed.data';
import { hallRental, partOf, payDeadline, rulesMoment, visitEnd } from '../data/vendor-rules';
import { addDays, daysBetween, eachDate, toMinutes, toTime, today } from '../dates';
import { newId } from '../ids';
import type {
  Booking,
  ExtendRequest,
  LateCheckOut,
  PriceParts,
  Property,
  RoomType,
  VendorRules,
} from '../models';
import { ActivityService } from './activity.service';
import { BookingUpdatesService } from './booking-updates.service';
import { BookingsService } from './bookings.service';
import { NotificationsService } from './notifications.service';
import { PricingService, type Quote } from './pricing.service';
import { RefundTracksService } from './refund-tracks.service';
import { SessionService } from './session.service';
import { SettingsService } from './settings.service';
import { SpacesService } from './spaces.service';

/** What a guest asks for: a later check-out day, hours in all for a hall, or a late check-out. */
export interface LongerVisit {
  end: string;
  hours: number | null;
  late?: Pick<LateCheckOut, 'hours'>;
}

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
  private readonly settings = inject(SettingsService);
  private readonly updates = inject(BookingUpdatesService);

  /** Requests of the open property that wait for an answer, the first visit to end at the front. */
  readonly waiting = computed(() =>
    this.bookings
      .mine()
      .filter((b) => this.isOpen(b) && b.extend && !b.extend.payBy)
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
    if (e.start !== b.start || e.end !== b.end || e.time !== b.time) {
      const locked = this.dateProblem(b);
      if (locked) return locked;
    }
    if (!Number.isInteger(e.guests) || e.guests < 1) return $localize`Enter the number of guests.`;
    const most = this.bookings.capacity(b);
    if (most !== null && e.guests > most) return $localize`This holds up to ${most}:most: guests.`;
    return this.bookings.changeProblem({ ...b, guests: e.guests }, e.start, e.end, e.time);
  }

  /** Why the guest can no longer move this booking, or null while they can. */
  dateProblem(b: Booking): string | null {
    if (b.start <= today()) return $localize`The date can be changed until the day before.`;
    const property = this.property(b);
    if (!property || !this.rules(b).dateLock.enabled) return null;
    return stepNow(this.settings.cancelSteps(property, b)).charge
      ? $localize`The date can be changed only while cancelling is free.`
      : null;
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
      base:
        b.kind === 'stay'
          ? this.nights(b, e.start, e.end) + (this.lateAfter(b, e)?.price ?? 0)
          : b.price.base,
      payNow: b.payment === 'prepaid',
      tokens: b.price.tokens,
      replaces: b,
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
      rulesAt: rulesMoment(old),
      late: this.lateAfter(old, e),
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

  /** Whether the vendor lets a booking like this one run longer. */
  canExtend(b: Booking): boolean {
    const { lateCheckOut, extraNights, extraHallHours } = this.rules(b);
    return (
      this.isOpen(b) &&
      (b.kind === 'stay' ? lateCheckOut.enabled || extraNights.enabled : extraHallHours.enabled)
    );
  }

  /** The rules a booking was made under. */
  rules(b: Booking): VendorRules {
    return this.settings.rules(this.property(b), b);
  }

  /** Why the property cannot let the guest stay longer, or null when it can. */
  extendProblem(b: Booking, to: LongerVisit): string | null {
    if (!this.isOpen(b)) return $localize`This booking can no longer be extended.`;
    if (b.kind === 'space') return this.hoursProblem(b, to.hours);
    if (!to.end || to.end < b.end) return $localize`Choose a later check-out date.`;
    return to.end > b.end ? this.nightsProblem(b, to.end) : this.lateProblem(b, to.late?.hours);
  }

  private hoursProblem(b: Booking, hours: number | null): string | null {
    const { extraHallHours } = this.rules(b);
    if (!extraHallHours.enabled) return $localize`This hall does not offer extra hours.`;
    if (!Number.isInteger(hours) || hours! <= b.hours!)
      return $localize`Choose more hours than now.`;
    if (hours! > extraHallHours.maxHours)
      return $localize`A booking here can last up to ${countOf(extraHallHours.maxHours, $localize`hour`)}:hours: in all.`;
    return (
      this.spaces.problem(
        {
          propertyId: b.propertyId,
          spaceId: b.unitId!,
          date: b.start,
          time: b.time!,
          duration: b.duration!,
          hours: hours!,
          guests: b.guests,
        },
        b.id,
      )?.text ?? null
    );
  }

  private nightsProblem(b: Booking, end: string): string | null {
    const { extraNights } = this.rules(b);
    if (!extraNights.enabled) return $localize`This property does not offer extra nights.`;
    if (daysBetween(b.end, end) > extraNights.maxNights)
      return $localize`Up to ${countOf(extraNights.maxNights, $localize`night`)}:nights: can be added at once.`;
    const room = this.room(b);
    if (!room) return $localize`This room type no longer exists.`;
    return eachDate(b.end, end).some((d) => this.freeRooms(room, d) < b.units)
      ? $localize`${room.name}:name: is sold out for the extra nights.`
      : null;
  }

  private lateProblem(b: Booking, hours = 0): string | null {
    const { lateCheckOut } = this.rules(b);
    if (!lateCheckOut.enabled) return $localize`This property does not offer late check-out.`;
    if (!Number.isInteger(hours) || hours <= (b.late?.hours ?? 0))
      return $localize`Choose a later check-out.`;
    if (hours > lateCheckOut.maxHours)
      return $localize`Check-out can be up to ${countOf(lateCheckOut.maxHours, $localize`hour`)}:hours: late.`;
    const room = this.room(b);
    const { checkIn, checkOut } = this.property(b)!.policies;
    if (!room) return $localize`This room type no longer exists.`;
    const leaves = toMinutes(checkOut) + hours * 60;
    if (leaves >= 1440) return $localize`The guest has to check out before midnight.`;
    return leaves > toMinutes(checkIn) && this.freeRooms(room, b.end) < b.units
      ? $localize`The next guests need the room from ${clock(checkIn)}:time:.`
      : null;
  }

  /** What the longer booking costs. Extra nights replace a late check-out. */
  extendPrice(
    b: Booking,
    to: LongerVisit,
  ): { price: PriceParts; extra: number; late?: LateCheckOut } {
    const rules = this.rules(b);
    if (b.kind === 'space') {
      const rate = this.spaces.dayRate(b.propertyId, b.unitId!);
      const rental = (hours: number) =>
        hallRental(rate, hours, rules, this.settings.hallLengths(b));
      return this.priced(b, rental(Math.max(b.hours!, to.hours ?? 0)) - rental(b.hours!));
    }
    const paid = b.late?.price ?? 0;
    if (to.end > b.end) return this.priced(b, this.nights(b, b.end, to.end) - paid);
    const hours = to.late?.hours ?? 0;
    // Each hour is a part of the last night's rate.
    const night = this.nights(b, addDays(b.end, -1), b.end);
    const late = { hours, price: partOf(night, rules.lateCheckOut.hourShare) * hours };
    return { ...this.priced(b, late.price - paid), late };
  }

  private priced(b: Booking, more: number): { price: PriceParts; extra: number } {
    const price = longerPrice(b.price, Math.max(0, more));
    return { price, extra: totalOf(price) - b.amount };
  }

  /** When the visit ends, for example "29 Dec", "29 Dec, 2:00 PM" or "6:00 PM". */
  endText(b: Pick<Booking, 'propertyId' | 'kind' | 'end' | 'time' | 'hours' | 'late'>): string {
    if (b.kind !== 'stay') return clock(toTime(toMinutes(b.time!) + b.hours! * 60));
    const day = formatDate(b.end, 'd MMM', locale());
    const checkOut = this.property(b)?.policies.checkOut;
    return b.late && checkOut
      ? `${day}, ${clock(toTime(toMinutes(checkOut) + b.late.hours * 60))}`
      : day;
  }

  /** Demo only: the guest asks in the app. Nothing changes until the property answers. */
  askLonger(id: string, to: LongerVisit): string | null {
    const b = this.bookings.byId(id);
    if (!b) return $localize`This booking no longer exists.`;
    const problem = this.extendProblem(b, to);
    if (problem) return problem;
    const at = now();
    this.change(id, (x) => ({
      ...x,
      extend: {
        end: to.end,
        hours: to.hours,
        ...this.extendPrice(b, to),
        at,
      } satisfies ExtendRequest,
      events: [...x.events, { at, text: $localize`The guest asked to stay longer` }],
    }));
    return null;
  }

  /**
   * Says yes, at the price the guest saw when asking. A guest who paid in the app pays the extra
   * there first, and the property keeps the time for them until then.
   */
  acceptLonger(id: string): string | null {
    const b = this.bookings.byId(id);
    if (!b?.extend || b.extend.payBy) return $localize`There is no request to answer.`;
    const problem = this.extendProblem(b, b.extend);
    if (problem) return problem;
    const { extra } = b.extend;
    if (b.payment === 'prepaid' && extra > 0) {
      const checkOut = this.property(b)!.policies.checkOut;
      const byRule = payDeadline(b, checkOut, this.rules(b));
      const byEnd = visitEnd(b, checkOut).toISOString();
      const payBy = byRule < byEnd ? byRule : byEnd;
      this.change(id, (x) => ({
        ...x,
        extend: { ...x.extend!, payBy },
        events: [
          ...x.events,
          {
            at: now(),
            text: $localize`Longer visit accepted by ${this.me()}:me:. The guest has until ${this.moment(payBy)}:time: to pay ${inr(extra)}:amount:.`,
          },
        ],
      }));
    } else
      this.extendNow(
        b,
        (to) =>
          $localize`Extended to ${to}:next: by ${this.me()}:me:. ${inr(extra)}:amount: more to pay at the property.`,
      );
    this.answered(b, 'accepted');
    return null;
  }

  /** Demo only: the guest pays for the longer visit in the app. */
  payLonger(id: string): string | null {
    const b = this.bookings.byId(id);
    if (!b?.extend?.payBy || b.extend.payBy <= now())
      return $localize`There is nothing left to pay for this visit.`;
    const paid = inr(b.extend.extra);
    this.extendNow(
      b,
      (to) => $localize`The guest paid ${paid}:amount: more in the app. Extended to ${to}:next:.`,
    );
    return null;
  }

  private extendNow(b: Booking, text: (to: string) => string): void {
    const { end, hours, late, price } = b.extend!;
    this.change(b.id, (x) => {
      const next = { ...x, end, hours, late, price, amount: totalOf(price), extend: null };
      return {
        ...next,
        events: [...x.events, { at: now(), text: text(bookingWhen(next)) }],
      };
    });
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
    const { payTime } = this.rules(b);
    if (b.payment === 'prepaid')
      return payTime.enabled
        ? $localize`When you accept, the guest has ${countOf(payTime.hours, $localize`hour`)}:hours: to pay ${inr(extra)}:amount: more in the app.`
        : $localize`When you accept, the guest can pay ${inr(extra)}:amount: more in the app until the booking ends.`;
    return $localize`${inr(extra)}:amount: more to collect at the property.`;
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

  private isOpen(b: Booking): boolean {
    return (
      (b.kind === 'stay' || b.kind === 'space') && ['confirmed', 'checked-in'].includes(b.status)
    );
  }

  /** A late check-out belongs to its day. */
  private lateAfter(b: Booking, e: Pick<GuestEdit, 'end'>): LateCheckOut | undefined {
    return e.end === b.end ? b.late : undefined;
  }

  private freeRooms(room: RoomType, date: string): number {
    return nightState(
      room,
      date,
      this.store.select('rates')(),
      this.store.select('bookings')(),
      this.store.select('calendarLinks')(),
    ).free;
  }

  private moment(at: string): string {
    return formatDate(at, 'd MMM, h:mm a', locale());
  }

  private property(b: Pick<Booking, 'propertyId'>): Property | undefined {
    return this.store
      .select('properties')()
      .find((p) => p.id === b.propertyId);
  }

  private room(b: Booking): RoomType | undefined {
    return this.property(b)?.roomTypes.find((r) => r.id === b.roomTypeId);
  }

  private me(): string {
    return this.session.account()?.name ?? $localize`Unknown`;
  }

  private change(id: string, fn: (b: Booking) => Booking): void {
    this.updates.save((list) => list.map((b) => (b.id === id ? fn(b) : b)));
  }
}
