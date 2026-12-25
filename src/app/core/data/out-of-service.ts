import { ALL_IN_SERVICE, type OutOfService, outOfServiceIds, takeOut } from '@byh/layout';

import type { Booking, BookingView, SeatMap } from '../models';
import { holdsStock } from './availability';

/** The plan guests book on, or the draft before the first publish. */
export const bookedLayout = (of: Pick<BookingView | SeatMap, 'draft' | 'versions'>) =>
  of.versions[0]?.layout ?? of.draft;

/** Whether a table or space is broken or under repair now. */
export const isUnitOut = (view: BookingView | null | undefined, unitId: string): boolean =>
  !!view?.outOfService && outOfServiceIds(bookedLayout(view), view.outOfService).has(unitId);

/** The seats of a map that cannot be used. All of them, while the space they are in is out of service. */
export const mapOutOfService = (map: SeatMap, view: BookingView | undefined): OutOfService => {
  const out = map.outOfService ?? ALL_IN_SERVICE;
  if (!isUnitOut(view, map.spaceId)) return out;
  const floors = new Set(
    [map.draft, ...map.versions.map((v) => v.layout)].flatMap((l) => l.floors),
  );
  return takeOut(out, { floors: [...floors].map((f) => f.id) });
};

/** Bookings that still need their place: from today on, and the guest has not arrived. */
export const isUpcoming = (b: Booking, day: string): boolean =>
  b.start >= day && holdsStock(b) && b.status !== 'checked-in' && b.status !== 'completed';
