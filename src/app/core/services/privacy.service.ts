import { Injectable, computed, inject } from '@angular/core';

import { countOf } from '../data/app-settings';
import { MockStore } from '../data/mock-store';
import { DELETED_NAME, idIsOld, removeOldIds } from '../data/privacy';
import type { Guest } from '../models';
import { ActivityService } from './activity.service';
import { TokensService } from './tokens.service';

export const ID_DAYS: [number, number] = [1, 730];

const OPEN = ['awaiting', 'awaiting-payment', 'confirmed', 'checked-in'];

/** Requests to delete an account, and how long shared IDs are kept. */
@Injectable({ providedIn: 'root' })
export class PrivacyService {
  private readonly store = inject(MockStore);
  private readonly activity = inject(ActivityService);
  private readonly tokens = inject(TokensService);
  private readonly guests = this.store.select('guests');
  private readonly bookings = this.store.select('bookings');

  readonly idDays = computed(() => this.store.select('settings')().idDays);
  readonly idsKept = computed(() => this.bookings().filter((b) => b.sharedId).length);

  /** The one that has waited longest is first. */
  readonly requests = computed(() =>
    this.guests()
      .filter((g) => g.deletion && !g.deletedAt)
      .sort((a, b) => a.deletion!.askedAt.localeCompare(b.deletion!.askedAt)),
  );
  readonly deleted = computed(() =>
    this.guests()
      .filter((g) => g.deletedAt)
      .sort((a, b) => b.deletedAt!.localeCompare(a.deletedAt!)),
  );

  /** What has to be finished before the account can go. */
  blockers(guestId: string): string[] {
    const mine = this.bookings().filter((b) => b.guestId === guestId);
    const ids = new Set(mine.map((b) => b.id));
    const bookings = mine.filter((b) => OPEN.includes(b.status)).length;
    const refunds = this.store
      .select('refundTracks')()
      .filter((r) => ids.has(r.bookingId) && r.stage !== 'reached').length;
    const cases = this.store
      .select('disputes')()
      .filter((d) => ids.has(d.bookingId) && !d.outcome).length;
    const tickets = this.store
      .select('tickets')()
      .filter((t) => t.guestId === guestId && t.status !== 'resolved').length;
    return [
      bookings && countOf(bookings, $localize`open booking`),
      refunds && $localize`${countOf(refunds, $localize`refund`)}:refunds: on the way`,
      cases && countOf(cases, $localize`open case`),
      tickets && countOf(tickets, $localize`support ticket`),
    ].filter((x) => !!x) as string[];
  }

  /** Records a request that came in by phone or email. */
  ask(guestId: string): void {
    this.changeGuest(guestId, (g) => ({
      ...g,
      deletion: { askedAt: new Date().toISOString(), via: $localize`Recorded by Book Your Hour` },
    }));
    this.activity.log(
      'guests',
      $localize`Recorded that ${this.name(guestId)}:guestId: asked to delete their account`,
    );
  }

  /** The guest changed their mind. */
  keep(guestId: string): void {
    this.changeGuest(guestId, (g) => ({ ...g, deletion: null }));
    this.activity.log(
      'guests',
      $localize`Kept the account of ${this.name(guestId)}:guestId:, as they asked`,
    );
  }

  /**
   * Removes everything that names the guest. Bookings and amounts stay for the accounts, and
   * reviews stay without the name. This cannot be undone.
   */
  remove(guestId: string): string | null {
    const guest = this.guests().find((g) => g.id === guestId);
    if (!guest || guest.deletedAt) return $localize`This account is already deleted.`;
    if (!guest.deletion) return $localize`The guest has not asked for this.`;
    const open = this.blockers(guestId);
    if (open.length) return $localize`Finish this first: ${open.join(', ')}:open:.`;
    const mine = this.bookings().filter((b) => b.guestId === guestId);
    const ids = new Set(mine.map((b) => b.id));
    const names = new Set([guest.name, ...mine.map((b) => b.guestName)]);
    const at = new Date().toISOString();

    // Nothing follows from this change, so it does not go through BookingUpdatesService.
    this.store.update('bookings', (list) =>
      list.map((b) =>
        ids.has(b.id)
          ? {
              ...b,
              guestName: DELETED_NAME,
              guestPhone: '',
              note: '',
              sharedId: null,
              idRemovedAt: b.sharedId ? at : b.idRemovedAt,
              events: b.events.map((e) => ({ ...e, text: this.without(e.text, names) })),
            }
          : b,
      ),
    );
    this.store.update('reviews', (list) =>
      list.map((r) => (r.guestId === guestId ? { ...r, guestName: DELETED_NAME } : r)),
    );
    this.store.update('conversations', (list) =>
      list.filter((c) => !c.bookingId || !ids.has(c.bookingId)),
    );
    this.store.update('tickets', (list) => list.filter((t) => t.guestId !== guestId));
    this.store.update('sentNotices', (list) => list.filter((n) => n.guestId !== guestId));
    this.tokens.clear(guestId);
    // The log names guests who were blocked or who asked to leave.
    this.store.update('activity', (list) =>
      list.map((a) => ({ ...a, text: this.without(a.text, new Set([guest.name])) })),
    );
    this.changeGuest(guestId, (g) => ({
      ...g,
      name: DELETED_NAME,
      phone: '',
      email: '',
      city: '',
      blocked: null,
      deletedAt: at,
    }));
    this.activity.log('guests', $localize`Deleted a guest account, as the guest asked`);
    return null;
  }

  /** How many IDs would go at once with this many days. */
  wouldRemove(days: number): number {
    return this.bookings().filter((b) => idIsOld(b, days)).length;
  }

  idDaysProblem(days: number): string | null {
    const [min, max] = ID_DAYS;
    return Number.isInteger(days) && days >= min && days <= max
      ? null
      : $localize`Enter a whole number of days from ${min}:min: to ${max}:max:.`;
  }

  /** Applies at once, to past visits too. Returns how many IDs were removed. */
  setIdDays(days: number): number {
    if (this.idDaysProblem(days) || days === this.idDays()) return 0;
    this.store.update('settings', (s) => ({ ...s, idDays: days }));
    const removed = removeOldIds(this.store);
    this.activity.log(
      'guests',
      $localize`Set shared IDs to be kept for ${countOf(days, $localize`day`)}:days: after a visit`,
    );
    return removed;
  }

  private without(text: string, names: Set<string>): string {
    return [...names].reduce((t, n) => (n ? t.replaceAll(n, DELETED_NAME) : t), text);
  }

  private name(id: string): string {
    return this.guests().find((g) => g.id === id)?.name ?? '';
  }

  private changeGuest(id: string, fn: (g: Guest) => Guest): void {
    this.store.update('guests', (list) => list.map((g) => (g.id === id ? fn(g) : g)));
  }
}
