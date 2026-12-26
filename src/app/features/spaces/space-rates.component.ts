import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { allUnits } from '@byh/layout';

import { RouterLink } from '@angular/router';

import { priceOf, totalOf } from '../../core/data/price';
import { DURATION_IDS, durationLabel } from '../../core/data/spaces';
import { eventShare, hallAdvance, partOf } from '../../core/data/vendor-rules';
import { BookingViewService } from '../../core/services/booking-view.service';
import { PropertiesService } from '../../core/services/properties.service';
import { SettingsService } from '../../core/services/settings.service';
import { ToastService } from '../../core/services/toast.service';
import { InrPipe } from '../../ui/inr.pipe';

const MAX_RATE = 5_000_000;

/** The day rate of each space, and what guests pay for shorter bookings. Saved as each rate is entered. */
@Component({
  selector: 'app-space-rates',
  imports: [InrPipe, MatFormFieldModule, MatInputModule, RouterLink],
  template: `
    <section class="panel panel--flush">
      <h2 i18n>Rate for each space</h2>
      <ul class="list">
        @for (s of spaces(); track s.unitId) {
          <li>
            <div class="grow">
              <strong>{{ s.label }}</strong>
              <p class="small muted" i18n>Up to {{ s.seats }} guests</p>
            </div>
            <mat-form-field class="rate" subscriptSizing="dynamic">
              <mat-label i18n>Full day, {{ s.label }}</mat-label>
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
                  <dd class="num">{{ s.rate ? (d.price | inr) : texts.notSet }}</dd>
                </div>
              }
              <div>
                <dt i18n>Full-day advance</dt>
                <dd class="num">{{ s.rate ? (s.advance | inr) : texts.notSet }}</dd>
              </div>
            </dl>
          </li>
        } @empty {
          <li class="muted" i18n>Draw your spaces first. Each one gets its own rate.</li>
        }
      </ul>
    </section>
    <p class="muted small" i18n>
      Rates are before tax, and guests pay {{ rules().spaceTax }}% on top. The advance is paid in
      the app, and the rest at the venue. New rates apply to new bookings. Set the advance and the
      price of shorter events in <a class="link" routerLink="/rules">Prices and rules</a>.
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
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    notSet: $localize`Not set`,
  };

  readonly propertyId = input.required<string>();
  private readonly service = inject(BookingViewService);
  private readonly toast = inject(ToastService);

  private readonly settings = inject(SettingsService);
  private readonly properties = inject(PropertiesService);
  protected readonly rules = this.settings.prices;

  protected readonly spaces = computed(() => {
    const view = this.service.forProperty(this.propertyId());
    const rules = this.rules();
    const own = this.settings.rules(this.properties.byId(this.propertyId()));
    return (view ? allUnits(view.draft) : []).map((u) => {
      const rate = view!.dayRates[u.unitId] ?? 0;
      return {
        ...u,
        rate,
        advance: hallAdvance(
          totalOf(priceOf({ base: rate, taxRate: rules.spaceTax, promotion: null }).parts),
          own,
        ),
        prices: DURATION_IDS.map((d) => ({
          label:
            d === '4-hours'
              ? durationLabel(d, rules.durations[d].hours)
              : $localize`${durationLabel(d, 0)}:d: (${rules.durations[d].hours}:hours: hours)`,
          price: partOf(rate, eventShare(d, own)),
        })),
      };
    });
  });

  protected save(id: string, label: string, field: HTMLInputElement): void {
    const rate = Number(field.value);
    if (!Number.isInteger(rate) || rate < 1 || rate > MAX_RATE) {
      this.toast.show($localize`Enter ${label}:label:’s rate in whole rupees, up to ₹50,00,000`);
      field.value = String(this.spaces().find((s) => s.unitId === id)?.rate || '');
      return;
    }
    this.service.setDayRate(this.propertyId(), id, rate);
    this.toast.show($localize`${label}:label: rate saved`);
  }
}
