import { hasStarted } from '../../core/data/event-rules';
import { today } from '../../core/dates';
import type { EventShow } from '../../core/models';

/** How a show is labelled in lists. */
export const showState = (show: EventShow): { label: string; tone: string } => {
  if (show.status === 'cancelled') return { label: $localize`Cancelled`, tone: 'tag--bad' };
  if (show.date < today()) return { label: $localize`Ended`, tone: '' };
  if (hasStarted(show)) return { label: $localize`Started`, tone: '' };
  return show.status === 'draft'
    ? { label: $localize`Not on sale`, tone: 'tag--wait' }
    : { label: $localize`On sale`, tone: 'tag--good' };
};
