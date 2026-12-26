import { formatDate } from '@angular/common';
import { Pipe, type PipeTransform } from '@angular/core';

import { term } from '../core/data/terms';
import { countOf, locale } from '../core/language';
import { durationLabel } from '../core/data/spaces';
import type { Booking, BookingKind, SharedId } from '../core/models';
import { clock } from './time.pipe';

/** The words that change with what was booked. */
export const KIND_TEXT: Record<
  BookingKind,
  { unit: string; amount: string; arrive: string; arrived: string; finish: string; left: string }
> = {
  stay: {
    unit: $localize`Room`,
    amount: $localize`Total`,
    arrive: $localize`Check in`,
    arrived: $localize`checked in`,
    finish: $localize`Check out`,
    left: $localize`checked out`,
  },
  table: {
    unit: $localize`Table`,
    amount: $localize`Hold`,
    arrive: $localize`Seat guests`,
    arrived: $localize`seated`,
    finish: $localize`Free table`,
    left: $localize`has left. The table is free`,
  },
  space: {
    unit: $localize`Space`,
    amount: $localize`Total`,
    arrive: $localize`Hand over space`,
    arrived: $localize`has the space now`,
    finish: $localize`Finish`,
    left: $localize`has finished. The space is free`,
  },
  ticket: {
    unit: $localize`Seats`,
    amount: $localize`Total`,
    arrive: $localize`Admit`,
    arrived: $localize`admitted`,
    finish: $localize`Check out`,
    left: $localize`checked out. The ticket cannot be used again`,
  },
};

/** For example "check-out 3 hours later". */
export const lateText = (hours: number): string =>
  $localize`check-out ${countOf(hours, $localize`hour`)}:hours: later`;

/** For example "25 Dec to 27 Dec", or "Fri, 25 Dec, 7:30 PM". */
export const bookingWhen = (
  b: Pick<Booking, 'kind' | 'start' | 'end' | 'time' | 'duration' | 'hours' | 'late'>,
): string => {
  const day = (iso: string, format: string) => formatDate(iso, format, locale());
  if (b.kind === 'stay') {
    const dates = $localize`${day(b.start, 'd MMM')}:date: to ${day(b.end, 'd MMM')}:date2:`;
    return b.late ? `${dates}, ${lateText(b.late.hours)}` : dates;
  }
  const length = b.duration ? `, ${durationLabel(b.duration, b.hours ?? 0).toLowerCase()}` : '';
  return `${day(b.start, 'EEE, d MMM')}, ${clock(b.time)}${length}`;
};

/** The same in English, because the messages to guests are written in English. */
export const bookingWhenInEnglish = (
  b: Pick<Booking, 'kind' | 'start' | 'end' | 'time'>,
): string => {
  const day = (iso: string, format: string) => formatDate(iso, format, 'en-IN');
  return b.kind === 'stay'
    ? `${day(b.start, 'd MMM')} to ${day(b.end, 'd MMM')}`
    : `${day(b.start, 'EEE, d MMM')}, ${clock(b.time)}`;
};

/** For example "Aadhaar card, XXXX 8904, Anjali Nair". */
export const sharedIdText = (id: SharedId | null): string =>
  id ? `${term(id.type)}, XXXX ${id.last4}, ${id.name}` : $localize`No ID shared`;

@Pipe({ name: 'bookingWhen' })
export class BookingWhenPipe implements PipeTransform {
  transform(b: Booking): string {
    return bookingWhen(b);
  }
}
