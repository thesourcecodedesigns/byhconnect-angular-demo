import { Injectable, computed, inject } from '@angular/core';

import { calendarClashes } from '../data/calendar-clash';
import { MockStore } from '../data/mock-store';
import { addDays, today } from '../dates';
import { newId } from '../ids';
import { SessionService } from './session.service';

@Injectable({ providedIn: 'root' })
export class CalendarSyncService {
  private readonly store = inject(MockStore);
  private readonly session = inject(SessionService);
  readonly links = this.store.select('calendarLinks');

  /** Nights sold twice at the property that is open now. */
  readonly clashes = computed(() => {
    const rooms = new Set(this.session.property()?.roomTypes.map((r) => r.id));
    return calendarClashes(
      this.links().filter((l) => rooms.has(l.roomTypeId)),
      this.store.select('bookings')(),
      today(),
    );
  });

  add(roomTypeId: string, name: string, url: string): void {
    this.store.update('calendarLinks', (list) => [
      ...list,
      { id: newId('cal'), roomTypeId, name, url, lastSyncedAt: null, busy: [] },
    ]);
  }

  /**
   * Demo only: nothing is read from the address. The first reading brings in a made-up stay.
   * Later ones act as if the vendor had cleared the clashing nights on the other site.
   */
  sync(id: string): 'new' | 'cleared' | 'same' {
    const link = this.links().find((l) => l.id === id)!;
    const clashing = new Set(
      this.clashes().flatMap((c) => [
        ...(c.link.id === id ? [c.stay.id] : []),
        ...(c.other?.link.id === id ? [c.other.stay.id] : []),
      ]),
    );
    const first = !link.lastSyncedAt;
    const busy = first
      ? [{ id: newId('out'), from: addDays(today(), 11), to: addDays(today(), 12) }]
      : link.busy.filter((s) => !clashing.has(s.id));
    this.store.update('calendarLinks', (list) =>
      list.map((l) => (l.id === id ? { ...l, busy, lastSyncedAt: new Date().toISOString() } : l)),
    );
    return first ? 'new' : clashing.size ? 'cleared' : 'same';
  }

  remove(id: string): void {
    this.store.update('calendarLinks', (list) => list.filter((l) => l.id !== id));
  }
}
