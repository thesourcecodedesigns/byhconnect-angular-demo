import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import type { BookingKind, BookingStatus, PropertyStatus } from '../core/models';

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

const ARRIVED: Record<BookingKind, string> = {
  stay: 'Checked in',
  table: 'Seated',
  space: 'In use',
  ticket: 'Admitted',
};

export const statusLabel = (status: BookingStatus | PropertyStatus): string => LABELS[status][0];

@Component({
  selector: 'app-status-tag',
  template: `<span class="tag" [class]="tone() ? 'tag--' + tone() : ''">{{ label() }}</span>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusTagComponent {
  readonly status = input.required<BookingStatus | PropertyStatus>();
  /** What was booked. It changes the word for guests who have arrived. */
  readonly kind = input<BookingKind>('stay');
  /** Book Your Hour does not answer booking requests itself, so it reads a different label. */
  readonly viewer = input<'partner' | 'platform'>('partner');
  protected readonly label = computed(() => {
    const status = this.status();
    if (status === 'checked-in') return ARRIVED[this.kind()];
    if (status === 'awaiting' && this.viewer() === 'platform') return 'Waiting for the property';
    return LABELS[status][0];
  });
  protected readonly tone = computed(() => LABELS[this.status()][1]);
}
