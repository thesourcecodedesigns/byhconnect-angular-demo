import { Injectable, inject } from '@angular/core';

import { openingProblem } from '../data/availability';
import { countOf } from '../data/app-settings';
import { guestProblem } from '../data/guests';
import { MockStore } from '../data/mock-store';
import { DEMO_GUEST, DEMO_ID } from '../data/oversight-seed';
import { emptyBooking } from '../data/seed.data';
import { eachDate, today } from '../dates';
import { newId } from '../ids';
import type { AppPayMethod, Booking, Property, RoomType } from '../models';
import { PricingService, type Quote } from './pricing.service';
import { RatesService } from './rates.service';
import { SettingsService } from './settings.service';

export interface StayRequest {
  propertyId: string;
  roomTypeId: string;
  start: string;
  end: string;
  units: number;
  guests: number;
  /** Null when the guest pays at the property. */
  payMethod: AppPayMethod | null;
  code: string;
  /** The guest shares the ID saved in their app. */
  shareId?: boolean;
  /** How many tokens the guest uses. */
  tokens?: number;
}

/** Room bookings as the guest app makes them. */
@Injectable({ providedIn: 'root' })
export class StaysService {
  private readonly store = inject(MockStore);
  private readonly rates = inject(RatesService);
  private readonly pricing = inject(PricingService);
  private readonly settings = inject(SettingsService);

  /** Why this stay cannot be booked, or null when it can. */
  problem(r: StayRequest): string | null {
    const property = this.property(r);
    const room = this.room(r);
    if (!property || !room) return $localize`This room is no longer on the listing.`;
    if (!r.start || r.start < today()) return $localize`Choose a check-in date from today onwards.`;
    const early = openingProblem(property, r.start);
    if (early) return early;
    if (!r.end || r.end <= r.start) return $localize`Check-out must be after check-in.`;
    if (
      r.payMethod ? property.policies.payment === 'property' : property.policies.payment === 'now'
    )
      return r.payMethod
        ? $localize`Guests pay at the property here.`
        : $localize`This property takes payment in the app only.`;
    if (r.guests > room.maxGuests * r.units)
      return $localize`${room.name}:name: sleeps ${countOf(room.maxGuests * r.units, $localize`guest`)}:units:.`;
    const nights = eachDate(r.start, r.end).map((d) => this.rates.night(room, d));
    const [first] = nights;
    if (nights.some((n) => n.free < r.units))
      return $localize`${room.name}:name: is sold out on these dates.`;
    if (first.closedToArrival) return $localize`Nobody can check in on this date.`;
    return nights.length < first.minStay
      ? $localize`Stay at least ${countOf(first.minStay, $localize`night`)}:minStay: from this date.`
      : null;
  }

  quote(r: StayRequest): Quote {
    const room = this.room(r);
    const nights = room && r.end > r.start ? eachDate(r.start, r.end) : [];
    return this.pricing.quote({
      propertyId: r.propertyId,
      guestId: DEMO_GUEST.id,
      kind: 'stay',
      start: r.start,
      day: today(),
      base: nights.reduce((sum, d) => sum + this.rates.night(room!, d).price, 0) * r.units,
      payNow: !!r.payMethod,
      code: r.code,
      tokens: r.tokens,
    });
  }

  /** Demo only: a guest books a room in the Book Your Hour app. */
  book(r: StayRequest): { bookingId: string } | { problem: string } {
    const blocked = guestProblem(this.store.select('guests')(), DEMO_GUEST.id);
    const quote = this.quote(r);
    const problem = blocked ?? this.problem(r) ?? quote.couponProblem;
    if (problem) return { problem };
    const id = newId('b');
    const base = emptyBooking(id, r.propertyId, 'stay', r.start);
    const waits = this.property(r)!.acceptFirst;
    const booking: Booking = {
      ...base,
      end: r.end,
      roomTypeId: r.roomTypeId,
      units: r.units,
      guests: r.guests,
      amount: quote.total,
      sharedId: r.shareId ? { ...DEMO_ID } : null,
      price: quote.parts,
      payment: r.payMethod ? 'prepaid' : 'at-property',
      payMethod: r.payMethod,
      paymentStatus: r.payMethod && !waits ? 'paid' : 'due',
      ...(waits
        ? {
            status: 'awaiting' as const,
            expiresAt: new Date(
              Date.now() + this.settings.all().acceptHours * 3_600_000,
            ).toISOString(),
            events: [{ at: base.createdAt, text: $localize`Requested in the Book Your Hour app` }],
          }
        : {}),
    };
    this.pricing.save(booking);
    return { bookingId: id };
  }

  private property(r: StayRequest): Property | undefined {
    return this.store
      .select('properties')()
      .find((p) => p.id === r.propertyId);
  }

  private room(r: StayRequest): RoomType | undefined {
    return this.property(r)?.roomTypes.find((x) => x.id === r.roomTypeId);
  }
}
