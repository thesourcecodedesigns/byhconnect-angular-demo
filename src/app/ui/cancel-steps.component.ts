import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { type CancelStep, stepNow } from '../core/data/cancellation';
import { InrPipe } from './inr.pipe';

/** What the guest gets back when they cancel, with real dates. */
@Component({
  selector: 'app-cancel-steps',
  imports: [DatePipe, InrPipe],
  template: `
    <ol>
      @for (s of steps(); track s.until) {
        <li [class.now]="s === now()" [attr.aria-current]="s === now() ? 'step' : null">
          <span>{{
            s.until
              ? 'Until ' + (s.until | date: 'EEE, d MMM, h:mm a')
              : steps().length > 1
                ? 'After that'
                : 'From the time of booking'
          }}</span>
          <span class="num">
            @if (!s.charge) {
              {{ paid() ? 'all back, ' + (s.back | inr) : 'free' }}
            } @else if (paid()) {
              {{ s.back ? (s.back | inr) + ' back' : 'nothing back' }}
            } @else {
              {{ s.charge | inr }} charge
            }
          </span>
        </li>
      }
    </ol>
  `,
  styles: `
    ol {
      display: grid;
      gap: 0.25rem;
      margin: 0;
      padding: 0;
      list-style: none;
      font-size: var(--byh-text-sm);
    }
    li {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 0 1rem;
      color: var(--byh-text-secondary);
    }
    .now {
      color: inherit;
      font-weight: 600;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CancelStepsComponent {
  readonly steps = input.required<CancelStep[]>();
  /** What can still go back to the guest. 0 when nothing was paid in the app. */
  readonly paid = input.required<number>();

  protected readonly now = computed(() => stepNow(this.steps()));
}
