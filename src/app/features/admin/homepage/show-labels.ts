import { formatDate } from '@angular/common';

import { locale } from '../../../core/language';
import type { ShowState } from '../../../core/data/homepage';
import type { Schedule } from '../../../core/models';

export const SHOW_LABELS: Record<ShowState, { label: string; tone: string }> = {
  running: { label: $localize`Showing now`, tone: 'tag--good' },
  scheduled: { label: $localize`Scheduled`, tone: 'tag--info' },
  paused: { label: $localize`Paused`, tone: 'tag--wait' },
  ended: { label: $localize`Ended`, tone: '' },
  'used-up': { label: $localize`Used up`, tone: '' },
};

const short = (day: string): string => formatDate(day, 'd MMM y', locale());

/** For example "From 3 Jan 2027, no end date". */
export const datesText = (s: Schedule): string =>
  s.to
    ? $localize`${short(s.from)}:from: to ${short(s.to)}:to:`
    : $localize`From ${short(s.from)}:from:, no end date`;
