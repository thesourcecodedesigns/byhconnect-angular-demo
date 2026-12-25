import { formatDate } from '@angular/common';

import type { ShowState } from '../../../core/data/homepage';
import type { Schedule } from '../../../core/models';

export const SHOW_LABELS: Record<ShowState, { label: string; tone: string }> = {
  running: { label: 'Showing now', tone: 'tag--good' },
  scheduled: { label: 'Scheduled', tone: 'tag--info' },
  paused: { label: 'Paused', tone: 'tag--wait' },
  ended: { label: 'Ended', tone: '' },
  'used-up': { label: 'Used up', tone: '' },
};

const short = (day: string): string => formatDate(day, 'd MMM y', 'en-IN');

/** For example "From 3 Jan 2027, no end date". */
export const datesText = (s: Schedule): string =>
  s.to ? `${short(s.from)} to ${short(s.to)}` : `From ${short(s.from)}, no end date`;
