import { Injectable, inject } from '@angular/core';

import { type NightState, nightState, rateKey } from '../data/availability';
import { MockStore } from '../data/mock-store';
import { addDays, eachDate, parseIsoDate } from '../dates';
import type { RateDay, RoomType } from '../models';
import { ActivityService } from './activity.service';

export interface RateChange {
  from: string;
  /** Last night included in the change. */
  to: string;
  /** 0 is Sunday. An empty list means every day. */
  weekdays: number[];
  price?: number;
  blocked?: number;
  minStay?: number;
  closedToArrival?: boolean;
}

@Injectable({ providedIn: 'root' })
export class RatesService {
  private readonly store = inject(MockStore);
  private readonly activity = inject(ActivityService);
  private readonly rates = this.store.select('rates');
  private readonly bookings = this.store.select('bookings');
  private readonly links = this.store.select('calendarLinks');

  night(room: RoomType, date: string): NightState {
    return nightState(room, date, this.rates(), this.bookings(), this.links());
  }

  /** Applies a change to a range. Rooms already sold are never blocked. Returns nights changed and nights capped. */
  apply(room: RoomType, change: RateChange): { nights: number; capped: number } {
    const dates = eachDate(change.from, addDays(change.to, 1)).filter(
      (d) => !change.weekdays.length || change.weekdays.includes(parseIsoDate(d).getDay()),
    );
    let capped = 0;
    this.store.update('rates', (rates) => {
      const next = { ...rates };
      for (const date of dates) {
        const day: RateDay = { ...next[rateKey(room.id, date)] };
        if (change.price !== undefined) day.price = change.price;
        if (change.minStay !== undefined) day.minStay = change.minStay;
        if (change.closedToArrival !== undefined) day.closedToArrival = change.closedToArrival;
        if (change.blocked !== undefined) {
          const unsold = room.units - this.night(room, date).sold;
          day.blocked = Math.max(0, Math.min(change.blocked, unsold));
          if (day.blocked < change.blocked) capped++;
        }
        next[rateKey(room.id, date)] = day;
      }
      return next;
    });
    const property = this.store
      .select('properties')()
      .find((p) => p.roomTypes.some((r) => r.id === room.id));
    if (property)
      this.activity.logFor(
        property.id,
        'selling',
        $localize`Changed rates for ${room.name}:name: at {name}`,
      );
    return { nights: dates.length, capped };
  }
}
