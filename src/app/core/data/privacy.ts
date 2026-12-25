import { addDays, today } from '../dates';
import type { Booking } from '../models';
import type { MockStore } from './mock-store';

export const DELETED_NAME = $localize`Deleted guest`;

/** The visit is over for longer than shared IDs are kept. */
export const idIsOld = (b: Booking, days: number, day = today()): boolean =>
  !!b.sharedId && addDays(b.end, days) < day;

/** Removes shared IDs that have been kept long enough. The real server does this every night. */
export const removeOldIds = (store: MockStore): number => {
  const days = store.select('settings')().idDays;
  const old = store
    .select('bookings')()
    .filter((b) => idIsOld(b, days)).length;
  if (old) {
    const at = new Date().toISOString();
    store.update('bookings', (list) =>
      list.map((b) => (idIsOld(b, days) ? { ...b, sharedId: null, idRemovedAt: at } : b)),
    );
  }
  return old;
};
