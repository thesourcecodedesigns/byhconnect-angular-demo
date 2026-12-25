import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import type { BookingStatus, PropertyStatus } from '../core/models';

type Tone = 'good' | 'wait' | 'info' | 'bad' | '';

const LABELS: Record<BookingStatus | PropertyStatus, [string, Tone]> = {
  draft: ['Draft', ''],
  'in-review': ['In review', 'info'],
  'changes-requested': ['Changes requested', 'wait'],
  live: ['Live', 'good'],
  suspended: ['Suspended', 'bad'],
  awaiting: ['Awaiting your reply', 'wait'],
  'awaiting-payment': ['Waiting for payment', 'wait'],
  confirmed: ['Confirmed', 'good'],
  'checked-in': ['Checked in', 'info'],
  completed: ['Completed', ''],
  'no-show': ['No-show', 'bad'],
  cancelled: ['Cancelled', ''],
  declined: ['Declined', ''],
  expired: ['Expired', ''],
};

export const statusLabel = (status: BookingStatus | PropertyStatus): string => LABELS[status][0];

@Component({
  selector: 'app-status-tag',
  template: `<span class="tag" [class]="tone() ? 'tag--' + tone() : ''">{{ label() }}</span>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusTagComponent {
  readonly status = input.required<BookingStatus | PropertyStatus>();
  /** Set for restaurants, where a checked-in party is seated. */
  readonly table = input(false);
  protected readonly label = computed(() =>
    this.table() && this.status() === 'checked-in' ? 'Seated' : LABELS[this.status()][0],
  );
  protected readonly tone = computed(() => LABELS[this.status()][1]);
}
