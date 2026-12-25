import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import type { BookingKind, BookingStatus, PropertyStatus } from '../core/models';

type Tone = 'good' | 'wait' | 'info' | 'bad' | '';

const LABELS: Record<BookingStatus | PropertyStatus, [string, Tone]> = {
  draft: [$localize`Draft`, ''],
  'in-review': [$localize`In review`, 'info'],
  'changes-requested': [$localize`Changes requested`, 'wait'],
  live: [$localize`Live`, 'good'],
  suspended: [$localize`Suspended`, 'bad'],
  awaiting: [$localize`Awaiting your reply`, 'wait'],
  'awaiting-payment': [$localize`Waiting for payment`, 'wait'],
  confirmed: [$localize`Confirmed`, 'good'],
  'checked-in': [$localize`Checked in`, 'info'],
  completed: [$localize`Completed`, ''],
  'no-show': [$localize`No-show`, 'bad'],
  cancelled: [$localize`Cancelled`, ''],
  declined: [$localize`Declined`, ''],
  expired: [$localize`Expired`, ''],
};

const ARRIVED: Record<BookingKind, string> = {
  stay: $localize`Checked in`,
  table: $localize`Seated`,
  space: $localize`In use`,
  ticket: $localize`Admitted`,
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
    if (status === 'awaiting' && this.viewer() === 'platform')
      return $localize`Waiting for the property`;
    return LABELS[status][0];
  });
  protected readonly tone = computed(() => LABELS[this.status()][1]);
}
