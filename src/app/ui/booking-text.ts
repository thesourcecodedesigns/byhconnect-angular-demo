import { formatDate } from '@angular/common';
import { Pipe, type PipeTransform } from '@angular/core';

import { SPACE_DURATIONS } from '../core/data/spaces';
import type { Booking, BookingKind } from '../core/models';
import { clock } from './time.pipe';

/** The words that change with what was booked. */
export const KIND_TEXT: Record<
  BookingKind,
  { unit: string; amount: string; arrive: string; arrived: string; left: string }
> = {
  stay: {
    unit: 'Room',
    amount: 'Total',
    arrive: 'Check in',
    arrived: 'checked in',
    left: 'checked out',
  },
  table: {
    unit: 'Table',
    amount: 'Hold',
    arrive: 'Seat guests',
    arrived: 'seated',
    left: 'has left. The table is free',
  },
  space: {
    unit: 'Space',
    amount: 'Rental',
    arrive: 'Hand over space',
    arrived: 'has the space now',
    left: 'has finished. The space is free',
  },
  ticket: {
    unit: 'Seats',
    amount: 'Tickets',
    arrive: 'Admit',
    arrived: 'admitted',
    left: 'has left',
  },
};

/** For example "25 Dec to 27 Dec", or "Fri, 25 Dec, 7:30 PM". */
export const bookingWhen = (
  b: Pick<Booking, 'kind' | 'start' | 'end' | 'time' | 'duration'>,
): string => {
  const day = (iso: string, format: string) => formatDate(iso, format, 'en-IN');
  if (b.kind === 'stay') return `${day(b.start, 'd MMM')} to ${day(b.end, 'd MMM')}`;
  const length = b.duration ? `, ${SPACE_DURATIONS[b.duration].label.toLowerCase()}` : '';
  return `${day(b.start, 'EEE, d MMM')}, ${clock(b.time)}${length}`;
};

@Pipe({ name: 'bookingWhen' })
export class BookingWhenPipe implements PipeTransform {
  transform(b: Booking): string {
    return bookingWhen(b);
  }
}
