import { today } from '../../core/dates';
import type { EventShow } from '../../core/models';

/** How a show is labelled in lists. */
export const showState = (show: EventShow): { label: string; tone: string } => {
  if (show.status === 'cancelled') return { label: 'Cancelled', tone: 'tag--bad' };
  if (show.date < today()) return { label: 'Ended', tone: '' };
  return show.status === 'draft'
    ? { label: 'Not on sale', tone: 'tag--wait' }
    : { label: 'On sale', tone: 'tag--good' };
};
