import { Injectable, inject } from '@angular/core';
import { sectionKey } from '@byh/layout';

import { isClosed, isTableTaken, openingProblem, visitSlot } from '../data/availability';
import { guestProblem } from '../data/guests';
import { MockStore } from '../data/mock-store';
import { DEMO_GUEST } from '../data/oversight-seed';
import { isUnitOut } from '../data/out-of-service';
import { plainPrice } from '../data/price';
import { tableHold } from '../data/vendor-rules';
import { emptyBooking } from '../data/seed.data';
import { addDays, toMinutes, today } from '../dates';
import { newId } from '../ids';
import type { AppPayMethod, Booking } from '../models';
import { PricingService } from './pricing.service';
import { SettingsService } from './settings.service';

export interface TableRequest {
  propertyId: string;
  unitId: string;
  date: string;
  time: string;
  guests: number;
  payMethod: AppPayMethod;
  note?: string;
}

/** How far ahead guests can book a table. */
export const TABLE_DAYS_AHEAD = 60;

/** Whether a visit on this day would start in the past. */
export const hasPassed = (date: string, time: string, now = new Date()): boolean =>
  date < today() || (date === today() && toMinutes(time) <= now.getHours() * 60 + now.getMinutes());

/** Table bookings as the guest app makes them. */
@Injectable({ providedIn: 'root' })
export class TablesService {
  private readonly store = inject(MockStore);
  private readonly settings = inject(SettingsService);
  private readonly pricing = inject(PricingService);
  private readonly views = this.store.select('views');
  private readonly bookings = this.store.select('bookings');
  private readonly properties = this.store.select('properties');

  /** Why this table cannot be booked, or null when it can. Guests book the published plan. */
  problem(r: TableRequest): string | null {
    const property = this.properties().find((p) => p.id === r.propertyId);
    const view = this.views().find((v) => v.propertyId === r.propertyId);
    const floor = view?.versions[0]?.layout.floors.find((f) =>
      f.units.some((u) => u.unitId === r.unitId),
    );
    const table = floor?.units.find((u) => u.unitId === r.unitId);
    if (!property || property.status !== 'live')
      return $localize`This restaurant takes no bookings now.`;
    if (!view || !floor || !table) return $localize`This table is not on the published plan.`;
    const { firstSlot, lastSlot, visitMinutes, minParty, maxParty } = view.options;
    if (hasPassed(r.date, r.time)) return $localize`Pick a time later than now.`;
    if (r.date > addDays(today(), TABLE_DAYS_AHEAD))
      return $localize`Tables open ${TABLE_DAYS_AHEAD}:TABLE_DAYS_AHEAD: days ahead.`;
    const early = openingProblem(property, r.date);
    if (early) return early;
    if (r.time < firstSlot || r.time > lastSlot)
      return $localize`Choose a time between ${firstSlot}:firstSlot: and ${lastSlot}:lastSlot:.`;
    if (r.guests < minParty || r.guests > maxParty)
      return $localize`Book for ${minParty}:minParty: to ${maxParty}:maxParty: people.`;
    if (r.guests > table.seats)
      return $localize`Table ${table.label}:label: seats ${table.seats}:seats:.`;
    if (isUnitOut(view, r.unitId)) return $localize`Table ${table.label}:label: is out of service.`;
    const slot = visitSlot(r.time, visitMinutes);
    const section = sectionKey(floor.id, table.sectionId);
    if (isClosed(r.unitId, section, r.date, view.closures, slot))
      return $localize`Table ${table.label}:label: is closed at that time.`;
    return isTableTaken(r.unitId, r.date, r.time, visitMinutes, this.bookings())
      ? $localize`Table ${table.label}:label: has just been booked.`
      : null;
  }

  /** Demo only: a guest pays the hold and books a table in the Book Your Hour app. */
  book(r: TableRequest): { bookingId: string } | { problem: string } {
    const problem = guestProblem(this.store.select('guests')(), DEMO_GUEST.id) ?? this.problem(r);
    if (problem) return { problem };
    const id = newId('b');
    const hold = tableHold(
      this.settings.rules(this.properties().find((p) => p.id === r.propertyId)),
    );
    // The offer comes off the food bill, so it is written down but takes nothing off the hold.
    const offer = this.pricing.promotion(r.propertyId, r.date);
    const booking: Booking = {
      ...emptyBooking(id, r.propertyId, 'table', r.date),
      time: r.time,
      unitId: r.unitId,
      guests: r.guests,
      amount: hold,
      price: {
        ...plainPrice(hold),
        promotion: offer && { id: offer.id, name: offer.name, percent: offer.percent, off: 0 },
      },
      ...(hold
        ? { payment: 'hold', payMethod: r.payMethod, paymentStatus: 'paid' }
        : { payment: 'at-property', payMethod: null, paymentStatus: 'due' }),
      note: r.note?.trim() ?? '',
    };
    this.pricing.save(booking);
    return { bookingId: id };
  }
}
