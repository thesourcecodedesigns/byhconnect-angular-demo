import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';

import { SEARCH_DAYS } from '../../core/data/reach-seed';
import type { PropertyKind } from '../../core/models';
import { ReportsService } from '../../core/services/reports.service';

/** How many guests go from a search to a confirmed booking, and where the others stop. */
@Component({
  selector: 'app-search-steps',
  imports: [DecimalPipe],
  template: `
    <section class="panel">
      <div class="panel-head">
        <div>
          <h2 i18n>From search to booking</h2>
          <p class="small muted" i18n>
            {{ whole() }} of every 1,000 searches end in a confirmed booking. All cities.
          </p>
        </div>
        <div class="row" role="group" aria-label="Days" i18n-aria-label>
          @for (d of spans; track d) {
            <button
              type="button"
              class="chip"
              [attr.aria-pressed]="days() === d"
              (click)="days.set(d)"
              i18n
            >
              Last {{ d }} days
            </button>
          }
        </div>
      </div>
      <ol>
        @for (s of steps(); track s.label) {
          <li>
            <span class="name">{{ s.label }}</span>
            <span class="track" aria-hidden="true"><i [style.width.%]="s.width"></i></span>
            <strong class="num">{{ s.count | number }}</strong>
            <span class="small muted share">{{ s.share }}</span>
          </li>
        }
      </ol>
      <p class="small muted" i18n>
        Confirmed bookings are counted from the demo, by the day they were made. The steps before
        are sample figures, plus one for each booking you make here.
      </p>
    </section>
  `,
  styles: `
    ol {
      display: grid;
      gap: 0.875rem;
    }
    li {
      display: grid;
      grid-template-columns: 11rem minmax(0, 1fr) 4rem 11rem;
      gap: 0.25rem 1rem;
      align-items: center;
    }
    .num {
      text-align: end;
    }
    .track {
      height: 1.5rem;
      border-radius: 4px;
      background: var(--byh-bg-surface-muted);
    }
    i {
      display: block;
      height: 100%;
      min-width: 2px;
      border-radius: 4px;
      background: var(--byh-text-success);
    }
    @media (max-width: 47.99rem) {
      li {
        grid-template-columns: minmax(0, 1fr) auto;
      }
      .track {
        grid-row: 2;
        grid-column: 1 / -1;
        height: 0.75rem;
      }
      .share {
        grid-column: 1 / -1;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchStepsComponent {
  readonly kind = input<PropertyKind | ''>('');
  private readonly service = inject(ReportsService);

  protected readonly spans = [7, SEARCH_DAYS];
  protected readonly days = signal(SEARCH_DAYS);
  private readonly counts = computed(() => this.service.searchSteps(this.days(), this.kind()));
  protected readonly steps = computed(() =>
    this.counts().map((s, i, all) => {
      const before = all[i - 1]?.count;
      return {
        ...s,
        width: all[0].count ? (s.count / all[0].count) * 100 : 0,
        share:
          before === undefined
            ? ''
            : $localize`${before ? Math.round((s.count / before) * 100) : 0}:before:% of the step before`,
      };
    }),
  );
  protected readonly whole = computed(() => {
    const all = this.counts();
    return all[0].count ? Math.round((all.at(-1)!.count / all[0].count) * 1000) : 0;
  });
}
