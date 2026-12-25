import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { allUnits } from '../../core/data/layout-checks';
import { ADVANCE_PARTS, priceOf, spaceAdvance, spacePrice, totalOf } from '../../core/data/price';
import { DURATION_IDS, durationLabel } from '../../core/data/spaces';
import { BookingViewService } from '../../core/services/booking-view.service';
import { SettingsService } from '../../core/services/settings.service';
import { ToastService } from '../../core/services/toast.service';
import { InrPipe } from '../../ui/inr.pipe';

const MAX_RATE = 5_000_000;

/** The day rate of each space, and what guests pay for shorter bookings. Saved as each rate is entered. */
@Component({
  selector: 'app-space-rates',
  imports: [InrPipe, MatFormFieldModule, MatInputModule],
  template: `
    <section class="panel panel--flush">
      <h2>Rate for each space</h2>
      <ul class="list">
        @for (s of spaces(); track s.unitId) {
          <li>
            <div class="grow">
              <strong>{{ s.label }}</strong>
              <p class="small muted">Up to {{ s.seats }} guests</p>
            </div>
            <mat-form-field class="rate" subscriptSizing="dynamic">
              <mat-label>Full day, {{ s.label }}</mat-label>
              <span matTextPrefix>₹&nbsp;</span>
              <input
                matInput
                type="number"
                min="1"
                step="500"
                [value]="s.rate || ''"
                (change)="save(s.unitId, s.label, $any($event.target))"
              />
            </mat-form-field>
            <dl class="prices">
              @for (d of s.prices; track d.label) {
                <div>
                  <dt>{{ d.label }}</dt>
                  <dd class="num">{{ s.rate ? (d.price | inr) : 'Not set' }}</dd>
                </div>
              }
              <div>
                <dt>Full-day advance</dt>
                <dd class="num">{{ s.rate ? (s.advance | inr) : 'Not set' }}</dd>
              </div>
            </dl>
          </li>
        } @empty {
          <li class="muted">Draw your spaces first. Each one gets its own rate.</li>
        }
      </ul>
    </section>
    <p class="muted small">
      Rates are before tax. Guests pay {{ rules().spaceTax }}% tax on top, then
      {{ advancePart() }} of the total in the app to hold the date, and the rest at the venue. New
      rates apply to new bookings.
    </p>
  `,
  styles: `
    :host {
      display: grid;
      gap: 1rem;
    }
    .rate {
      width: 15rem;
    }
    .prices {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem 1.5rem;
      flex-basis: 100%;
      font-size: var(--byh-text-sm);
    }
    dt {
      color: var(--byh-text-secondary);
    }
    dd {
      font-weight: 600;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SpaceRatesComponent {
  readonly propertyId = input.required<string>();
  private readonly service = inject(BookingViewService);
  private readonly toast = inject(ToastService);

  protected readonly rules = inject(SettingsService).prices;
  protected readonly advancePart = computed(() => ADVANCE_PARTS[this.rules().advancePart]);

  protected readonly spaces = computed(() => {
    const view = this.service.forProperty(this.propertyId());
    const rules = this.rules();
    return (view ? allUnits(view.draft) : []).map((u) => {
      const rate = view!.dayRates[u.unitId] ?? 0;
      return {
        ...u,
        rate,
        advance: spaceAdvance(
          totalOf(priceOf({ base: rate, taxRate: rules.spaceTax, promotion: null }).parts),
          rules,
        ),
        prices: DURATION_IDS.map((d) => ({
          label:
            d === '4-hours'
              ? durationLabel(d, rules.durations[d].hours)
              : `${durationLabel(d, 0)} (${rules.durations[d].hours} hours)`,
          price: spacePrice(rate, d, rules),
        })),
      };
    });
  });

  protected save(id: string, label: string, field: HTMLInputElement): void {
    const rate = Number(field.value);
    if (!Number.isInteger(rate) || rate < 1 || rate > MAX_RATE) {
      this.toast.show(`Enter ${label}’s rate in whole rupees, up to ₹50,00,000`);
      field.value = String(this.spaces().find((s) => s.unitId === id)?.rate || '');
      return;
    }
    this.service.setDayRate(this.propertyId(), id, rate);
    this.toast.show(`${label} rate saved`);
  }
}
