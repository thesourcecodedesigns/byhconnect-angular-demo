import { Injectable, inject } from '@angular/core';

import { MockStore } from '../data/mock-store';
import { DEMO_GUEST } from '../data/oversight-seed';
import { addDays, today, toIsoDate } from '../dates';
import { newId } from '../ids';

/** Dates that several guests asked about, for one room or for the whole property. */
export interface AskedDates {
  roomTypeId: string | null;
  from: string;
  to: string;
  guests: number;
}

/** What guests like and could not book. Properties see numbers, never names. */
@Injectable({ providedIn: 'root' })
export class InterestService {
  private readonly store = inject(MockStore);
  private readonly saves = this.store.select('saves');
  private readonly asks = this.store.select('dateAsks');

  saved(propertyId: string): { all: number; lately: number } {
    const since = addDays(today(), -29);
    const list = this.saves().filter((s) => s.propertyId === propertyId);
    return {
      all: list.length,
      lately: list.filter((s) => toIsoDate(new Date(s.at)) >= since).length,
    };
  }

  /** Dates still to come, the most wanted first. */
  asked(propertyId: string): AskedDates[] {
    const groups = new Map<string, AskedDates & { who: Set<string> }>();
    for (const a of this.asks()) {
      if (a.propertyId !== propertyId || (a.to > a.from ? a.to <= today() : a.from < today()))
        continue;
      const key = `${a.roomTypeId}|${a.from}|${a.to}`;
      const { roomTypeId, from, to } = a;
      const group = groups.get(key) ?? { roomTypeId, from, to, guests: 0, who: new Set<string>() };
      group.who.add(a.guestId);
      groups.set(key, group);
    }
    return [...groups.values()]
      .map(({ who, ...g }) => ({ ...g, guests: who.size }))
      .sort((a, b) => b.guests - a.guests || a.from.localeCompare(b.from));
  }

  // The demo guest ----------------------------------------------------

  isSaved(propertyId: string): boolean {
    return this.saves().some((s) => s.propertyId === propertyId && s.guestId === DEMO_GUEST.id);
  }

  toggleSaved(propertyId: string): void {
    const saved = this.isSaved(propertyId);
    this.store.update('saves', (list) =>
      saved
        ? list.filter((s) => !(s.propertyId === propertyId && s.guestId === DEMO_GUEST.id))
        : [...list, { propertyId, guestId: DEMO_GUEST.id, at: new Date().toISOString() }],
    );
  }

  /** Asking twice for the same dates counts once. */
  notifyMe(propertyId: string, roomTypeId: string | null, from: string, to: string): void {
    const ask = { propertyId, guestId: DEMO_GUEST.id, roomTypeId, from, to };
    if (this.hasAsked(propertyId, roomTypeId, from, to)) return;
    this.store.update('dateAsks', (list) => [
      ...list,
      { ...ask, id: newId('ask'), at: new Date().toISOString() },
    ]);
  }

  hasAsked(propertyId: string, roomTypeId: string | null, from: string, to: string): boolean {
    return this.asks().some(
      (a) =>
        a.guestId === DEMO_GUEST.id &&
        a.propertyId === propertyId &&
        a.roomTypeId === roomTypeId &&
        a.from === from &&
        a.to === to,
    );
  }
}
