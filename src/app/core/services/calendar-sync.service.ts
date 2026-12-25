import { Injectable, inject } from '@angular/core';

import { MockStore } from '../data/mock-store';
import { newId } from '../ids';

@Injectable({ providedIn: 'root' })
export class CalendarSyncService {
  private readonly store = inject(MockStore);
  readonly links = this.store.select('calendarLinks');

  add(roomTypeId: string, name: string, url: string): void {
    this.store.update('calendarLinks', (list) => [
      ...list,
      { id: newId('cal'), roomTypeId, name, url, lastSyncedAt: null },
    ]);
  }

  /** Demo only: records a sync without reading the address. */
  sync(id: string): void {
    this.store.update('calendarLinks', (list) =>
      list.map((l) => (l.id === id ? { ...l, lastSyncedAt: new Date().toISOString() } : l)),
    );
  }

  remove(id: string): void {
    this.store.update('calendarLinks', (list) => list.filter((l) => l.id !== id));
  }
}
