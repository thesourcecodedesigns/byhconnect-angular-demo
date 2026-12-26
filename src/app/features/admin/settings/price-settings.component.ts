import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

import {
  ADVANCE_PARTS,
  priceOf,
  spaceAdvance,
  spacePrice,
  totalOf,
} from '../../../core/data/price';
import { DURATION_IDS, durationLabel } from '../../../core/data/spaces';
import type { AdvancePart, PriceRules, SpaceDuration } from '../../../core/models';
import { SessionService } from '../../../core/services/session.service';
import { SettingsService } from '../../../core/services/settings.service';
import { ToastService } from '../../../core/services/toast.service';
import { IconComponent } from '../../../ui/icon.component';
import { InrPipe } from '../../../ui/inr.pipe';
import { PriceBreakdownComponent } from '../../../ui/price-breakdown.component';

type RateKey = 'stayTax' | 'spaceTax' | 'ticketTax' | 'payNowOff';

const RATES: { key: RateKey; label: string }[] = [
  { key: 'stayTax', label: $localize`Tax on rooms` },
  { key: 'spaceTax', label: $localize`Tax on hall rentals` },
  { key: 'ticketTax', label: $localize`GST on tickets` },
  { key: 'payNowOff', label: $localize`Pay-now discount on rooms` },
];

const toNumber = (text: string): number => (text.trim() ? Number(text) : NaN);
const EXAMPLE_ROOM = 5000;
const EXAMPLE_HALL = 85_000;

/** Taxes, the pay-now discount, and what halls charge for each length and as an advance. */
@Component({
  selector: 'app-price-settings',
  imports: [
    IconComponent,
    InrPipe,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    PriceBreakdownComponent,
  ],
  template: `
    <div class="cols-main">
      <form class="panel" (submit)="$event.preventDefault(); save()">
        <h2 i18n>Prices and taxes</h2>
        <p class="notice notice--wait">
          <app-icon name="info" /><span i18n
            >These are starting rates. Ask your accountant to confirm them before real
            bookings.</span
          >
        </p>
        <div class="form-grid">
          @for (r of rates; track r.key) {
            <mat-form-field>
              <mat-label>{{ r.label }}</mat-label>
              <input
                matInput
                inputmode="decimal"
                maxlength="5"
                autocomplete="off"
                [readonly]="!canChange()"
                [value]="start[r.key]"
                (input)="editRate(r.key, number($any($event.target).value))"
              />
              <span matTextSuffix>%</span>
            </mat-form-field>
          }
        </div>
        <h3 i18n>Hall bookings</h3>
        <p class="small muted" i18n>
          Every hall uses these hours. The shares and the advance apply until a hall sets its own.
        </p>
        @for (d of durations; track d) {
          <div class="form-grid" role="group" [attr.aria-label]="names[d]">
            <mat-form-field>
              <mat-label>{{ names[d] }}</mat-label>
              <input
                matInput
                inputmode="numeric"
                maxlength="2"
                autocomplete="off"
                [readonly]="!canChange()"
                [value]="start.durations[d].hours"
                (input)="editDuration(d, { hours: number($any($event.target).value) })"
              />
              <span matTextSuffix i18n>&nbsp;hours</span>
            </mat-form-field>
            <mat-form-field>
              <mat-label i18n>Share of the day rate</mat-label>
              <input
                matInput
                inputmode="numeric"
                maxlength="3"
                autocomplete="off"
                [readonly]="!canChange()"
                [value]="start.durations[d].percent"
                (input)="editDuration(d, { percent: number($any($event.target).value) })"
              />
              <span matTextSuffix>%</span>
            </mat-form-field>
          </div>
        }
        <div class="form-grid">
          <mat-form-field>
            <mat-label i18n>Advance paid in the app</mat-label>
            <mat-select
              [disabled]="!canChange()"
              [value]="draft().advancePart"
              (valueChange)="edit({ advancePart: $event })"
            >
              @for (p of parts; track p) {
                <mat-option [value]="p">{{ partNames[p] }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <mat-form-field>
            <mat-label i18n>Round the advance up to the next</mat-label>
            <span matTextPrefix>₹&nbsp;</span>
            <input
              matInput
              inputmode="numeric"
              maxlength="5"
              autocomplete="off"
              [readonly]="!canChange()"
              [value]="start.advanceStep"
              (input)="edit({ advanceStep: number($any($event.target).value) })"
            />
          </mat-form-field>
        </div>
        @if (problem()) {
          <p class="notice notice--bad" role="alert">
            <app-icon name="circle-alert" /><span>{{ problem() }}</span>
          </p>
        }
        @if (canChange()) {
          <div>
            <button type="submit" class="btn" [disabled]="!changed() || !!problem()" i18n>
              Save price rules
            </button>
          </div>
        }
        <p class="small muted" i18n>
          New rules apply to bookings made from now on. A booking already made keeps its price.
        </p>
      </form>

      @if (example(); as e) {
        <section class="panel">
          <h2 i18n>What guests pay</h2>
          <h3 i18n>A room at {{ room | inr }}, paid in the app</h3>
          <app-price-breakdown kind="stay" [parts]="e.room" viewer="platform" />
          <h3 i18n>A hall for a full day at {{ hall | inr }}</h3>
          <app-price-breakdown kind="space" [parts]="e.hall" viewer="platform" />
          <p class="small" i18n>
            Pays {{ e.advance | inr }} in the app and {{ e.balance | inr }} at the venue.
          </p>
          <p class="small muted" i18n>
            Book Your Hour pays for the pay-now discount and for coupons. Vendors pay for their own
            promotions. Tax is charged after a promotion and before the other discounts.
          </p>
        </section>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PriceSettingsComponent {
  private readonly service = inject(SettingsService);
  private readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);

  protected readonly rates = RATES;
  protected readonly durations = DURATION_IDS;
  protected readonly names: Record<SpaceDuration, string> = {
    '4-hours': $localize`Shortest booking`,
    'half-day': durationLabel('half-day', 0),
    'full-day': durationLabel('full-day', 0),
  };
  protected readonly parts = Object.keys(ADVANCE_PARTS).map(Number) as AdvancePart[];
  protected readonly partNames = Object.fromEntries(
    Object.entries(ADVANCE_PARTS).map(([k, v]) => [k, v[0].toUpperCase() + v.slice(1)]),
  ) as Record<AdvancePart, string>;
  protected readonly room = EXAMPLE_ROOM;
  protected readonly hall = EXAMPLE_HALL;
  protected readonly number = toNumber;

  protected readonly canChange = computed(() => this.session.can('settings'));
  /** What the boxes show at first. They keep what is typed after that. */
  protected readonly start = this.service.prices();
  protected readonly draft = signal<PriceRules>(this.start);
  protected readonly changed = computed(
    () => JSON.stringify(this.draft()) !== JSON.stringify(this.service.prices()),
  );
  protected readonly problem = computed(() => this.service.priceProblem(this.draft()));

  protected readonly example = computed(() => {
    if (this.problem()) return null;
    const r = this.draft();
    const room = priceOf({
      base: EXAMPLE_ROOM,
      taxRate: r.stayTax,
      promotion: null,
      payNowOff: r.payNowOff,
    }).parts;
    const hall = priceOf({
      base: spacePrice(EXAMPLE_HALL, 'full-day', r),
      taxRate: r.spaceTax,
      promotion: null,
    }).parts;
    const advance = spaceAdvance(totalOf(hall), r);
    return { room, hall, advance, balance: totalOf(hall) - advance };
  });

  protected edit(patch: Partial<PriceRules>): void {
    this.draft.update((d) => ({ ...d, ...patch }));
  }

  protected editRate(key: (typeof RATES)[number]['key'], value: number): void {
    this.edit({ [key]: value });
  }

  protected editDuration(
    id: SpaceDuration,
    patch: Partial<PriceRules['durations'][SpaceDuration]>,
  ): void {
    this.draft.update((d) => ({
      ...d,
      durations: { ...d.durations, [id]: { ...d.durations[id], ...patch } },
    }));
  }

  protected save(): void {
    if (!this.changed() || this.service.savePrices(this.draft())) return;
    this.toast.show($localize`Saved. The new rules apply to bookings made from now on.`);
  }
}
