import { Injectable, computed, inject } from '@angular/core';

import { countOf } from '../data/app-settings';
import { MockStore } from '../data/mock-store';
import { keptInApp } from '../data/money-state';
import type { Booking, Dispute, Guest, Review } from '../models';
import { ActivityService } from './activity.service';
import { SessionService } from './session.service';

export interface GuestRow {
  guest: Guest;
  bookings: Booking[];
  reviews: Review[];
  /** Complaints that vendors made about this guest. */
  complaints: Dispute[];
  noShows: number;
  /** What the guest paid in the app, less refunds. */
  spent: number;
  /** Reasons to take a closer look, in words. */
  signs: string[];
}

export const BLOCK_REASONS = [
  $localize`Keeps missing bookings`,
  $localize`Abusive to staff or other guests`,
  $localize`Fake or abusive reviews`,
  $localize`Damage or unpaid charges`,
  $localize`Suspected fraud`,
];

/** Not Map.groupBy: some phones still in use do not have it. */
function groupBy<T, K>(list: T[], key: (item: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const item of list) {
    const k = key(item);
    groups.set(k, [...(groups.get(k) ?? []), item]);
  }
  return groups;
}

/** People who book in the guest app. */
@Injectable({ providedIn: 'root' })
export class GuestsService {
  private readonly store = inject(MockStore);
  private readonly activity = inject(ActivityService);
  private readonly session = inject(SessionService);

  readonly all = this.store.select('guests');

  readonly rows = computed<GuestRow[]>(() => {
    const bookings = groupBy(this.store.select('bookings')(), (b) => b.guestId);
    const reviews = groupBy(this.store.select('reviews')(), (r) => r.guestId);
    const guestOf = new Map(
      this.store
        .select('bookings')()
        .map((b) => [b.id, b.guestId]),
    );
    const complaints = groupBy(
      this.store
        .select('disputes')()
        .filter((d) => d.from === 'vendor'),
      (d) => guestOf.get(d.bookingId),
    );
    return this.all().map((guest) => {
      const mine = bookings.get(guest.id) ?? [];
      const written = reviews.get(guest.id) ?? [];
      const against = complaints.get(guest.id) ?? [];
      const noShows = mine.filter((b) => b.status === 'no-show').length;
      const bad = written.filter((r) => r.hidden || (r.report && !r.report.keptAt)).length;
      const signs = [
        noShows > 1 && countOf(noShows, $localize`no-show`),
        against.length > 0 && countOf(against.length, $localize`vendor complaint`),
        bad > 0 && $localize`${countOf(bad, $localize`review`)}:bad: reported or hidden`,
      ].filter((s) => s !== false);
      return {
        guest,
        bookings: [...mine].sort((a, b) => b.start.localeCompare(a.start)),
        reviews: [...written].sort((a, b) => b.date.localeCompare(a.date)),
        complaints: against,
        noShows,
        spent: mine
          .filter((b) => b.payment !== 'at-property' && b.paymentStatus === 'paid')
          .reduce((sum, b) => sum + keptInApp(b), 0),
        signs,
      };
    });
  });

  /** Guests with a warning sign who can still book. */
  readonly toCheck = computed(() => this.rows().filter((r) => r.signs.length && !r.guest.blocked));

  byId(id: string): GuestRow | undefined {
    return this.rows().find((r) => r.guest.id === id);
  }

  /** Stops new bookings and reviews. Bookings already made still stand. */
  block(id: string, reason: string): void {
    const by = this.session.account()?.name ?? $localize`Unknown`;
    this.change(id, (g) => ({ ...g, blocked: { at: new Date().toISOString(), by, reason } }));
    this.activity.log('guests', $localize`Blocked guest ${this.name(id)}:id:: ${reason}:reason:`);
  }

  unblock(id: string): void {
    this.change(id, (g) => ({ ...g, blocked: null }));
    this.activity.log('guests', $localize`Unblocked guest ${this.name(id)}:id:`);
  }

  private name(id: string): string {
    return this.all().find((g) => g.id === id)?.name ?? '';
  }

  private change(id: string, fn: (g: Guest) => Guest): void {
    this.store.update('guests', (list) => list.map((g) => (g.id === id ? fn(g) : g)));
  }
}
