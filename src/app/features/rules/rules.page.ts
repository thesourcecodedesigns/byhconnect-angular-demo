import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';

import { ADVANCE_PARTS } from '../../core/data/price';
import {
  KIND_RULES,
  RULE_NAMES,
  hallAdvance,
  partOf,
  toPercent,
} from '../../core/data/vendor-rules';
import { countOf } from '../../core/language';
import type { Property, RuleId, VendorRules } from '../../core/models';
import { BookingViewService } from '../../core/services/booking-view.service';
import { SessionService } from '../../core/services/session.service';
import { SettingsService } from '../../core/services/settings.service';
import { ToastService } from '../../core/services/toast.service';
import { VendorRulesService } from '../../core/services/vendor-rules.service';
import { IconComponent } from '../../ui/icon.component';
import { inr } from '../../ui/inr.pipe';

/** What is typed in the boxes, by field. */
interface Draft {
  on: Record<RuleId, boolean>;
  text: Record<string, string>;
}

interface Field {
  key: string;
  label: string;
  before?: string;
  after?: string;
  /** How a saved value is shown, when it is not the number itself. */
  percent?: boolean;
  parts?: boolean;
}

const HOURS = $localize`hours`;
const PERCENT = { after: '%', percent: true };

const FIELDS: Partial<Record<RuleId, Field[]>> = {
  lateCheckOut: [
    { key: 'hourShare', label: $localize`Each hour, of the nightly rate`, ...PERCENT },
    { key: 'maxHours', label: $localize`At most`, after: HOURS },
  ],
  extraNights: [{ key: 'maxNights', label: $localize`At most, at once`, after: $localize`nights` }],
  payTime: [{ key: 'hours', label: $localize`The guest pays within`, after: HOURS }],
  shortEvents: [
    { key: 'fourHours', label: $localize`Shortest booking, of the day rate`, ...PERCENT },
    { key: 'halfDay', label: $localize`Half a day, of the day rate`, ...PERCENT },
  ],
  extraHallHours: [
    { key: 'hourShare', label: $localize`Each extra hour, of the day rate`, ...PERCENT },
    { key: 'maxHours', label: $localize`Longest booking in all`, after: HOURS },
  ],
  hallAdvance: [
    { key: 'share', label: $localize`Advance paid in the app`, parts: true },
    { key: 'roundTo', label: $localize`Round up to the next`, before: '₹' },
  ],
  tableHold: [{ key: 'amount', label: $localize`Hold for each table booking`, before: '₹' }],
};

const ABOUT: Record<RuleId, { on: string; off: string }> = {
  lateCheckOut: {
    on: $localize`Guests can ask to leave later on their last day. You accept or decline each request.`,
    off: $localize`Not offered. Guests leave at your usual check-out time.`,
  },
  extraNights: {
    on: $localize`Guests can ask to add nights at your nightly rate. You accept or decline each request.`,
    off: $localize`Not offered. A guest who wants to stay longer makes a new booking.`,
  },
  payTime: {
    on: $localize`Starts when you accept a booking or a longer stay that is paid in the app. You keep the room for the guest until then.`,
    off: $localize`Guests can pay until the booking ends, and you keep the room for them all that time.`,
  },
  shortEvents: {
    on: $localize`Events shorter than a full day cost a part of the day rate.`,
    off: $localize`Every event costs the full day rate, however short it is.`,
  },
  extraHallHours: {
    on: $localize`Guests can ask to make a booking longer. Up to a full day, it never costs more than your day rate.`,
    off: $localize`Not offered. A booking ends at the time it was made for.`,
  },
  hallAdvance: {
    on: $localize`Guests pay a part of the total in the app to hold the date, and the rest at your venue.`,
    off: $localize`Guests pay nothing in the app and everything at your venue. They can cancel for free, and coupons and tokens do not work.`,
  },
  tableHold: {
    on: $localize`Guests pay this in the app when they book a table. It comes off the bill.`,
    off: $localize`Guests book a table without paying, and can cancel for free.`,
  },
  dateLock: {
    on: $localize`Guests can move the date or time only while cancelling is free.`,
    off: $localize`Guests can move the date or time until the day before, even when cancelling is no longer free.`,
  },
};

const fieldId = (rule: RuleId, key: string): string => `${rule}-${key}`;
const toNumber = (text: string): number => (text.trim() ? Number(text) : NaN);

/** The vendor's own prices and rules for one property, each with a switch. */
@Component({
  selector: 'app-rules-page',
  imports: [
    IconComponent,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
  ],
  template: `
    @if (property(); as p) {
      <form class="page page--narrow" novalidate (submit)="$event.preventDefault(); save(p)">
        <div class="page-head">
          <div>
            <h1 i18n>Prices and rules</h1>
            <p i18n>What guests pay for extras at {{ p.name }}, and what they can change.</p>
          </div>
        </div>
        @for (id of ids(); track id) {
          <section class="panel" [attr.aria-labelledby]="'name-' + id">
            <div class="row row--between">
              <h2 [id]="'name-' + id">{{ names[id] }}</h2>
              <mat-slide-toggle
                [checked]="draft().on[id]"
                [aria-labelledby]="'name-' + id"
                (change)="turn(id, $event.checked)"
                >{{ draft().on[id] ? texts.on : texts.off }}</mat-slide-toggle
              >
            </div>
            <p class="muted">{{ draft().on[id] ? about[id].on : about[id].off }}</p>
            @if (draft().on[id]) {
              @if (fields[id]; as list) {
                <div class="form-grid">
                  @for (f of list; track f.key) {
                    <mat-form-field subscriptSizing="dynamic">
                      <mat-label>{{ f.label }}</mat-label>
                      <!-- One element in each block, or the form field cannot put it in place. -->
                      @if (f.before) {
                        <span matTextPrefix>{{ f.before }}&nbsp;</span>
                      }
                      @if (f.parts) {
                        <mat-select
                          [value]="draft().text[fieldId(id, f.key)]"
                          (valueChange)="type(id, f.key, $event)"
                        >
                          @for (part of parts; track part.value) {
                            <mat-option [value]="part.value">{{ part.name }}</mat-option>
                          }
                        </mat-select>
                      } @else {
                        <input
                          matInput
                          inputmode="numeric"
                          maxlength="5"
                          autocomplete="off"
                          [value]="draft().text[fieldId(id, f.key)]"
                          [attr.aria-invalid]="!!problems()[id]"
                          [attr.aria-describedby]="'about-' + id"
                          (input)="type(id, f.key, $any($event.target).value)"
                        />
                      }
                      @if (f.after) {
                        <span matTextSuffix>&nbsp;{{ f.after }}</span>
                      }
                    </mat-form-field>
                  }
                </div>
              }
              <p
                class="small"
                aria-live="polite"
                [id]="'about-' + id"
                [class.bad]="problems()[id]"
                [hidden]="!problems()[id] && !examples()[id]"
              >
                {{ problems()[id] ?? examples()[id] }}
              </p>
            }
          </section>
        }
        <p class="notice">
          <app-icon name="info" />
          <span i18n
            >Changes apply to bookings made from now on. Bookings already made keep their price and
            rules. Book Your Hour sets taxes, coupons, tokens and the pay-now discount.</span
          >
        </p>
        <div class="row">
          <button type="submit" class="btn" [disabled]="!changed() || hasProblem()" i18n>
            Save changes
          </button>
          @if (!isStarting()) {
            <button type="button" class="btn btn--text" (click)="useStarting()" i18n>
              Fill in the starting rules
            </button>
          }
        </div>
      </form>
    }
  `,
  styles: `
    .bad {
      color: var(--byh-text-brand);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RulesPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    on: $localize`On`,
    off: $localize`Off`,
  };

  private readonly service = inject(VendorRulesService);
  private readonly settings = inject(SettingsService);
  private readonly views = inject(BookingViewService);
  private readonly toast = inject(ToastService);

  protected readonly property = inject(SessionService).property;
  protected readonly ids = computed(() => KIND_RULES[this.property()?.kind ?? 'stay'] ?? []);
  protected readonly names = RULE_NAMES;
  protected readonly about = ABOUT;
  protected readonly fields = FIELDS;
  protected readonly fieldId = fieldId;
  protected readonly parts = Object.entries(ADVANCE_PARTS).map(([value, name]) => ({
    value,
    name: name[0].toUpperCase() + name.slice(1),
  }));

  private readonly saved = computed(() => {
    const p = this.property();
    return p ? this.service.of(p) : this.service.starting();
  });
  /** Starts again when another property is opened. */
  protected readonly draft = linkedSignal<Draft>(() => this.toDraft(this.saved()));

  private readonly rules = computed(() => this.toRules(this.draft()));
  protected readonly problems = computed(
    () =>
      Object.fromEntries(
        this.ids().map((id) => [id, this.service.problem(id, this.rules())]),
      ) as Partial<Record<RuleId, string | null>>,
  );
  protected readonly hasProblem = computed(() => Object.values(this.problems()).some((p) => p));
  protected readonly changed = computed(() => !this.matches(this.saved()));
  protected readonly isStarting = computed(() => this.matches(this.service.starting()));

  /** What the numbers mean for this property. */
  protected readonly examples = computed<Partial<Record<RuleId, string>>>(() => {
    const p = this.property();
    const r = this.rules();
    if (p?.kind === 'stay') {
      const room = p.roomTypes.find((t) => t.basePrice > 0);
      if (!room) return {};
      const hour = inr(partOf(room.basePrice, r.lateCheckOut.hourShare));
      return {
        lateCheckOut: $localize`For ${room.name}:room: at ${inr(room.basePrice)}:rate: a night, each hour costs ${hour}:price: before tax.`,
      };
    }
    if (p?.kind !== 'hall') return {};
    const rate = Math.max(0, ...Object.values(this.views.current()?.dayRates ?? {}));
    if (!rate) return {};
    const { fourHours, halfDay } = r.shortEvents;
    const lengths = this.settings.hallLengths();
    const short = countOf(lengths['4-hours'].hours, $localize`hour`);
    const total = rate + Math.round((rate * this.settings.prices().spaceTax) / 100);
    const now = hallAdvance(total, r);
    return {
      shortEvents: $localize`At ${inr(rate)}:rate: a day, ${short}:hours: cost ${inr(partOf(rate, fourHours))}:price: and half a day costs ${inr(partOf(rate, halfDay))}:price2: before tax.`,
      extraHallHours: $localize`At ${inr(rate)}:rate: a day, each extra hour costs up to ${inr(partOf(rate, r.extraHallHours.hourShare))}:price: before tax.`,
      hallAdvance: $localize`For a full day at ${inr(rate)}:rate:, guests pay ${inr(now)}:now: in the app and ${inr(total - now)}:later: at the venue, tax included.`,
    };
  });

  protected turn(id: RuleId, on: boolean): void {
    this.draft.update((d) => ({ ...d, on: { ...d.on, [id]: on } }));
  }

  protected type(id: RuleId, key: string, value: string): void {
    this.draft.update((d) => ({ ...d, text: { ...d.text, [fieldId(id, key)]: value } }));
  }

  protected useStarting(): void {
    this.draft.set(this.toDraft(this.service.starting()));
  }

  protected save(property: Property): void {
    if (!this.changed() || this.hasProblem()) return;
    this.toast.show(
      this.service.save(property, this.rules()) ??
        $localize`Saved. The new rules apply to bookings made from now on.`,
    );
  }

  private matches(rules: VendorRules): boolean {
    const [now, other] = [this.toDraft(this.rules()), this.toDraft(rules)];
    return this.ids().every(
      (id) =>
        now.on[id] === other.on[id] &&
        (FIELDS[id] ?? []).every(
          (f) => now.text[fieldId(id, f.key)] === other.text[fieldId(id, f.key)],
        ),
    );
  }

  private toDraft(rules: VendorRules): Draft {
    const ids = Object.keys(RULE_NAMES) as RuleId[];
    return {
      on: Object.fromEntries(ids.map((id) => [id, rules[id].enabled])) as Draft['on'],
      text: Object.fromEntries(
        ids.flatMap((id) =>
          (FIELDS[id] ?? []).map((f) => {
            const value = (rules[id] as unknown as Record<string, number>)[f.key];
            const shown = f.percent ? toPercent(value) : f.parts ? Math.round(1 / value) : value;
            return [fieldId(id, f.key), String(shown)];
          }),
        ),
      ),
    };
  }

  /** A rule that is off keeps its last good values, so a half-typed number cannot block saving. */
  private toRules(draft: Draft): VendorRules {
    const saved = this.saved();
    const rules = Object.fromEntries(
      (Object.keys(RULE_NAMES) as RuleId[]).map((id) => [
        id,
        {
          enabled: draft.on[id],
          ...Object.fromEntries(
            (FIELDS[id] ?? []).map((f) => {
              const n = toNumber(draft.text[fieldId(id, f.key)]);
              return [f.key, f.percent ? n / 100 : f.parts ? 1 / n : n];
            }),
          ),
        },
      ]),
    ) as unknown as VendorRules;
    const kept = this.ids()
      .filter((id) => !draft.on[id] && this.service.problem(id, rules))
      .map((id) => [id, { ...saved[id], enabled: false }]);
    return { ...rules, ...Object.fromEntries(kept) };
  }
}
