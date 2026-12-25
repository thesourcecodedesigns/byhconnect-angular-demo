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
              ? texts.until(s.until | date: 'EEE, d MMM, h:mm a')
              : steps().length > 1
                ? texts.afterThat
                : texts.fromTheTimeOf
          }}</span>
          <span class="num">
            @if (!s.charge) {
              {{ paid() ? texts.allBack(s.back | inr) : texts.free }}
            } @else if (paid()) {
              {{ s.back ? texts.back(s.back | inr) : texts.nothingBack }}
            } @else {
              <ng-container i18n>{{ s.charge | inr }} charge</ng-container>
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
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    until: (date: unknown) => $localize`Until ${date}:date:`,
    afterThat: $localize`After that`,
    fromTheTimeOf: $localize`From the time of booking`,
    allBack: (amount: unknown) => $localize`all back, ${amount}:amount:`,
    free: $localize`free`,
    back: (amount: unknown) => $localize`${amount}:amount: back`,
    nothingBack: $localize`nothing back`,
  };

  readonly steps = input.required<CancelStep[]>();
  /** What can still go back to the guest. 0 when nothing was paid in the app. */
  readonly paid = input.required<number>();

  protected readonly now = computed(() => stepNow(this.steps()));
}
