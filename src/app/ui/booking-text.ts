import { formatDate } from '@angular/common';
import { Pipe, type PipeTransform } from '@angular/core';

import { durationLabel } from '../core/data/spaces';
import type { Booking, BookingKind, SharedId } from '../core/models';
import { clock } from './time.pipe';

/** The words that change with what was booked. */
export const KIND_TEXT: Record<
  BookingKind,
  { unit: string; amount: string; arrive: string; arrived: string; finish: string; left: string }
> = {
  stay: {
    unit: 'Room',
    amount: 'Total',
    arrive: 'Check in',
    arrived: 'checked in',
    finish: 'Check out',
    left: 'checked out',
  },
  table: {
    unit: 'Table',
    amount: 'Hold',
    arrive: 'Seat guests',
    arrived: 'seated',
    finish: 'Free table',
    left: 'has left. The table is free',
  },
  space: {
    unit: 'Space',
    amount: 'Total',
    arrive: 'Hand over space',
    arrived: 'has the space now',
    finish: 'Finish',
    left: 'has finished. The space is free',
  },
  ticket: {
    unit: 'Seats',
    amount: 'Total',
    arrive: 'Admit',
    arrived: 'admitted',
    finish: 'Check out',
    left: 'checked out. The ticket cannot be used again',
  },
};

/** For example "25 Dec to 27 Dec", or "Fri, 25 Dec, 7:30 PM". */
export const bookingWhen = (
  b: Pick<Booking, 'kind' | 'start' | 'end' | 'time' | 'duration' | 'hours'>,
): string => {
  const day = (iso: string, format: string) => formatDate(iso, format, 'en-IN');
  if (b.kind === 'stay') return `${day(b.start, 'd MMM')} to ${day(b.end, 'd MMM')}`;
  const length = b.duration ? `, ${durationLabel(b.duration, b.hours ?? 0).toLowerCase()}` : '';
  return `${day(b.start, 'EEE, d MMM')}, ${clock(b.time)}${length}`;
};

/** For example "Aadhaar card, XXXX 8904, Anjali Nair". */
export const sharedIdText = (id: SharedId | null): string =>
  id ? `${id.type}, XXXX ${id.last4}, ${id.name}` : 'No ID shared';

@Pipe({ name: 'bookingWhen' })
export class BookingWhenPipe implements PipeTransform {
  transform(b: Booking): string {
    return bookingWhen(b);
  }
}
