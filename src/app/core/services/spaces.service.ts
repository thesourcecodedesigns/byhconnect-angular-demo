import { Injectable, computed, inject } from '@angular/core';

import { guestProblem } from '../data/guests';
import { MockStore } from '../data/mock-store';
import { DEMO_GUEST, DEMO_ID } from '../data/oversight-seed';
import { emptyBooking } from '../data/seed.data';
import { type DaySlot, openingProblem } from '../data/availability';
import { isUnitOut } from '../data/out-of-service';
import { type SpaceSlot, isSpaceClosed, slotsOverlap, spaceSlots, spacesOf } from '../data/spaces';
import { eventShare, partOf } from '../data/vendor-rules';
import { toMinutes, toTime, today } from '../dates';
import { newId } from '../ids';
import type { Booking, EventType, SpaceDuration } from '../models';
import { PricingService, type Quote } from './pricing.service';
import { SettingsService } from './settings.service';

export interface SpaceRequest {
  propertyId: string;
  spaceId: string;
  date: string;
  time: string;
  duration: SpaceDuration;
  /** Set for a booking that is moving. A new one lasts as long as the price rules say. */
  hours?: number;
  guests: number;
  eventType?: EventType;
  code?: string;
  /** The guest shares the ID saved in their app. */
  shareId?: boolean;
  /** How many tokens the guest uses. */
  tokens?: number;
}

/** When each space of a hall is free, and what it costs. */
@Injectable({ providedIn: 'root' })
export class SpacesService {
  private readonly store = inject(MockStore);
  private readonly pricing = inject(PricingService);
  private readonly settings = inject(SettingsService);
  private readonly views = this.store.select('views');
  private readonly bookings = this.store.select('bookings');
  private readonly use = computed(() => ({
    bookings: this.bookings(),
    shows: this.store.select('shows')(),
    events: this.store.select('events')(),
    seatMaps: this.store.select('seatMaps')(),
  }));

  slots(spaceId: string, date: string): SpaceSlot[] {
    return spaceSlots(spaceId, date, this.use());
  }

  /** Broken or under repair, with no date when it opens again. */
  isOut(propertyId: string, spaceId: string): boolean {
    return isUnitOut(
      this.views().find((v) => v.propertyId === propertyId),
      spaceId,
    );
  }

  /** Without a time, only closures of the whole day count. */
  isClosed(propertyId: string, spaceId: string, date: string, slot?: DaySlot): boolean {
    const view = this.views().find((v) => v.propertyId === propertyId);
    return !!view && isSpaceClosed(view, spaceId, date, slot);
  }

  /** The hours a space is closed on a day that is not closed as a whole. */
  closedHours(propertyId: string, spaceId: string, date: string): { from: string; to: string }[] {
    const view = this.views().find((v) => v.propertyId === propertyId);
    return (view?.closures ?? []).flatMap((c) =>
      c.hours && isSpaceClosed({ ...view!, closures: [c] }, spaceId, date, { from: 0, to: 24 * 60 })
        ? [c.hours]
        : [],
    );
  }

  dayRate(propertyId: string, spaceId: string): number {
    return this.views().find((v) => v.propertyId === propertyId)?.dayRates[spaceId] ?? 0;
  }

  private hours(r: SpaceRequest): number {
    return r.hours ?? this.settings.prices().durations[r.duration].hours;
  }

  /** Why this space cannot be booked then, or null when it can. `ignore` is a booking that is moving. */
  problem(
    r: SpaceRequest,
    ignore?: string,
  ): { kind: 'busy' | 'closed' | 'other'; text: string } | null {
    const other = (text: string) => ({ kind: 'other' as const, text });
    if (r.date < today()) return other($localize`Choose a date from today onwards.`);
    if (!r.time) return other($localize`Choose a time.`);
    const property = this.store
      .select('properties')()
      .find((p) => p.id === r.propertyId);
    const from = toMinutes(r.time);
    const to = from + this.hours(r) * 60;
    const early = property && openingProblem(property, r.date);
    if (early) return other(early);
    if (
      property &&
      (r.time < property.policies.opens || to > this.closing(property.policies.closes))
    )
      return other(
        $localize`The venue is open from ${property.policies.opens}:opens: to ${property.policies.closes}:closes:.`,
      );
    const view = this.views().find((v) => v.propertyId === r.propertyId);
    const space = spacesOf(view).find((s) => s.unitId === r.spaceId);
    if (!view || !space) return other($localize`This space is no longer on the plan.`);
    if (r.guests > space.seats)
      return other($localize`${space.label}:label: holds up to ${space.seats}:seats: guests.`);
    if (isUnitOut(view, r.spaceId))
      return { kind: 'closed', text: $localize`${space.label}:label: is out of service.` };
    if (this.isClosed(r.propertyId, r.spaceId, r.date, { from, to }))
      return { kind: 'closed', text: $localize`${space.label}:label: is closed at that time.` };
    const clash = this.slots(r.spaceId, r.date).find(
      (s) => s.bookingId !== ignore && slotsOverlap(s, { from, to }),
    );
    return clash
      ? {
          kind: 'busy',
          text: $localize`${space.label}:label: is in use from ${toTime(clash.from)}:from: to ${clash.to === 1440 ? $localize`midnight` : toTime(clash.to)}:word:.`,
        }
      : null;
  }

  quote(r: SpaceRequest): Quote {
    const rate = this.dayRate(r.propertyId, r.spaceId);
    return this.pricing.quote({
      propertyId: r.propertyId,
      guestId: DEMO_GUEST.id,
      kind: 'space',
      start: r.date,
      day: today(),
      base: partOf(
        rate,
        eventShare(
          r.duration,
          this.settings.rules(
            this.store
              .select('properties')()
              .find((p) => p.id === r.propertyId),
          ),
        ),
      ),
      code: r.code,
      tokens: r.tokens,
    });
  }

  /** Demo only: a guest books one space in the Book Your Hour app. */
  book(
    r: SpaceRequest,
    guestName = $localize`Demo guest`,
  ): { bookingId: string } | { problem: string } {
    const blocked = guestProblem(this.store.select('guests')(), DEMO_GUEST.id);
    if (blocked) return { problem: blocked };
    const problem = this.problem(r);
    if (problem) return { problem: problem.text };
    const accepted = this.store
      .select('properties')()
      .find((p) => p.id === r.propertyId)?.eventTypes;
    if (r.eventType && !accepted?.includes(r.eventType))
      return {
        problem: $localize`This hall does not take this kind of event: ${r.eventType}:eventType:.`,
      };
    const rate = this.dayRate(r.propertyId, r.spaceId);
    if (!rate) return { problem: $localize`This space has no day rate yet.` };
    const quote = this.quote(r);
    if (quote.couponProblem) return { problem: quote.couponProblem };
    const id = newId('b');
    const booking: Booking = {
      ...emptyBooking(id, r.propertyId, 'space', r.date),
      guestName,
      group: 'Group',
      guests: r.guests,
      time: r.time,
      unitId: r.spaceId,
      duration: r.duration,
      hours: this.hours(r),
      eventType: r.eventType ?? null,
      sharedId: r.shareId ? { ...DEMO_ID } : null,
      amount: quote.total,
      price: quote.parts,
      advance: quote.now,
      ...(quote.now
        ? { payment: 'advance', payMethod: 'UPI', paymentStatus: 'paid' }
        : { payment: 'at-property', payMethod: null, paymentStatus: 'due' }),
    };
    this.pricing.save(booking);
    return { bookingId: id };
  }

  private closing(time: string): number {
    return time === '00:00' ? 1440 : toMinutes(time);
  }
}
