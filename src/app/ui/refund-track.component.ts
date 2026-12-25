import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { REFUND_DAYS, REFUND_TEXT, isLate } from '../core/data/refund-steps';
import { today } from '../core/dates';
import type { RefundStage } from '../core/models';
import { RefundTracksService } from '../core/services/refund-tracks.service';
import { InrPipe } from './inr.pipe';

export const REFUND_TONES: Record<RefundStage, string> = {
  started: 'tag--wait',
  sent: 'tag--info',
  reached: 'tag--good',
  failed: 'tag--bad',
};

/** Where each refund of one booking is. Shows nothing when there is none. */
@Component({
  selector: 'app-refund-track',
  imports: [DatePipe, InrPipe],
  template: `
    @for (r of tracks(); track r.id) {
      <div class="refund">
        <p class="row">
          <strong class="num">Refund of {{ r.amount | inr }}</strong>
          <span class="tag" [class]="tones[r.stage]">{{ text[r.stage] }}</span>
        </p>
        <ol class="small">
          @for (s of r.steps; track $index) {
            <li>
              {{ s.text }} <span class="muted num">{{ s.at | date: 'd MMM, h:mm a' }}</span>
            </li>
          }
        </ol>
        @if (r.stage === 'sent') {
          <p class="small muted">
            {{
              late(r)
                ? 'The bank has had it for more than ' + days + ' working days.'
                : 'Banks usually take 5 to ' + days + ' working days.'
            }}
          </p>
        }
      </div>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 1rem;
    }
    :host:empty {
      display: none;
    }
    .refund {
      display: grid;
      gap: 0.375rem;
    }
    ol {
      display: grid;
      gap: 0.25rem;
      margin: 0;
      padding-left: 1.25rem;
      list-style: disc;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RefundTrackComponent {
  readonly bookingId = input.required<string>();
  private readonly service = inject(RefundTracksService);

  protected readonly tones = REFUND_TONES;
  protected readonly text = REFUND_TEXT;
  protected readonly days = REFUND_DAYS;
  protected readonly tracks = computed(() => this.service.ofBooking(this.bookingId()));
  protected readonly late = (r: Parameters<typeof isLate>[0]) => isLate(r, today());
}
