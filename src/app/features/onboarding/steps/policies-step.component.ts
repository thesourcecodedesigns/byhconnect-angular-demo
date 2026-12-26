import {
  ChangeDetectionStrategy,
  Component,
  type OnInit,
  computed,
  inject,
  input,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatRadioModule } from '@angular/material/radio';

import { term } from '../../../core/data/terms';
import { policyText } from '../../../core/data/app-settings';
import { ticketRules } from '../../../core/data/event-rules';
import { isSeated } from '../../../core/data/reference.data';
import { tableHold } from '../../../core/data/vendor-rules';
import type { CancellationPolicyId, PaymentChoice, Property } from '../../../core/models';
import { SettingsService } from '../../../core/services/settings.service';
import { ListingStep } from '../listing-step';
import { TermPipe } from '../../../ui/term.pipe';

const text = (max: number) =>
  new FormControl('', { nonNullable: true, validators: Validators.maxLength(max) });

@Component({
  selector: 'app-policies-step',
  imports: [
    TermPipe,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    MatRadioModule,
    ReactiveFormsModule,
  ],
  providers: [{ provide: ListingStep, useExisting: PoliciesStepComponent }],
  template: `
    <div class="stack" style="gap: 1.25rem" [formGroup]="form">
      <div class="panel">
        @if (property().kind === 'stay') {
          <div class="form-grid">
            <mat-form-field>
              <mat-label i18n>Check-in from</mat-label>
              <input matInput type="time" formControlName="checkIn" />
            </mat-form-field>
            <mat-form-field>
              <mat-label i18n>Check-out by</mat-label>
              <input matInput type="time" formControlName="checkOut" />
            </mat-form-field>
          </div>
          <mat-form-field>
            <mat-label i18n>House rules</mat-label>
            <textarea matInput formControlName="houseRules" rows="3" maxlength="400"></textarea>
          </mat-form-field>
          <mat-form-field>
            <mat-label i18n>ID rules</mat-label>
            <textarea matInput formControlName="idRules" rows="2" maxlength="300"></textarea>
          </mat-form-field>
          <div>
            <mat-checkbox formControlName="petsAllowed" i18n>Pets are allowed</mat-checkbox>
            <mat-checkbox formControlName="coupleFriendly" i18n>Couple friendly</mat-checkbox>
          </div>
        } @else {
          <div class="form-grid">
            <mat-form-field>
              <mat-label i18n>Opens</mat-label>
              <input matInput type="time" formControlName="opens" />
            </mat-form-field>
            <mat-form-field>
              <mat-label i18n>Closes</mat-label>
              <input matInput type="time" formControlName="closes" />
            </mat-form-field>
          </div>
          @if (property().kind === 'hall' || seated()) {
            <mat-form-field>
              <mat-label i18n>Venue rules</mat-label>
              <textarea matInput formControlName="houseRules" rows="3" maxlength="400"></textarea>
            </mat-form-field>
          } @else {
            <mat-form-field>
              <mat-label i18n>Cuisines</mat-label>
              <input
                matInput
                formControlName="cuisines"
                maxlength="120"
                placeholder="Kerala, Seafood"
                i18n-placeholder
              />
            </mat-form-field>
            <mat-form-field>
              <mat-label i18n>Dress or age rules (optional)</mat-label>
              <input matInput formControlName="dressCode" maxlength="120" />
            </mat-form-field>
            <mat-checkbox formControlName="coupleFriendly" i18n>Couple friendly</mat-checkbox>
          }
        }
      </div>
      @if (property().kind === 'stay') {
        <div class="panel">
          <h3 id="payment-label" i18n>How guests pay for a room</h3>
          <mat-radio-group formControlName="payment" aria-labelledby="payment-label" class="stack">
            @for (c of payments(); track c.id) {
              <mat-radio-button [value]="c.id">
                <strong>{{ c.name }}</strong><br />
                <span class="muted small">{{ c.text }}</span>
              </mat-radio-button>
            }
          </mat-radio-group>
        </div>
      } @else {
        <div class="panel">
          <mat-form-field style="max-width: 16rem">
            <mat-label i18n>Take bookings from</mat-label>
            <input matInput type="date" [formControl]="opensOn" />
          </mat-form-field>
          <p class="small muted" i18n>Guests cannot book a date before this one.</p>
        </div>
      }
      <div class="panel">
        <h3 id="cancel-label" i18n>Cancellation policy</h3>
        @if (seated()) {
          <p>{{ ticketRules() }}.</p>
          <p class="muted small" i18n>
            Every {{ (property().type | term).toLowerCase() }} has this rule for tickets.
          </p>
        } @else {
          <mat-radio-group
            formControlName="cancellation"
            aria-labelledby="cancel-label"
            class="stack"
          >
            @for (c of policies(); track c.id) {
              <mat-radio-button [value]="c.id">
                <strong>{{ c.name }}</strong><br />
                <span class="muted small">{{ c.text }}</span>
              </mat-radio-button>
            }
          </mat-radio-group>
        }
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PoliciesStepComponent extends ListingStep implements OnInit {
  readonly property = input.required<Property>();
  private readonly settings = inject(SettingsService);
  protected readonly payments = computed(() => {
    const off = this.settings.prices().payNowOff;
    const saving = off
      ? $localize` Guests who pay now get ${off}:off:% off, and Book Your Hour pays for it.`
      : '';
    return [
      {
        id: 'either',
        name: $localize`Guests choose`,
        text: $localize`They pay in the app when booking, or at the property.${saving}:saving:`,
      },
      {
        id: 'now',
        name: $localize`Pay now`,
        text: $localize`Every guest pays in the app when booking.${saving}:saving:`,
      },
      {
        id: 'property',
        name: $localize`No prepayment`,
        text: $localize`Every guest pays at the property. The listing shows “No prepayment needed”.`,
      },
    ] satisfies { id: PaymentChoice; name: string; text: string }[];
  });
  protected readonly seated = computed(() => isSeated(this.property().kind));
  protected readonly ticketRules = computed(() =>
    ticketRules(this.property().kind, this.settings.tickets()),
  );
  /** Those on offer, and the one this listing already uses. */
  protected readonly policies = computed(() => {
    const { kind, policies } = this.property();
    const rules = this.settings.rules(this.property());
    return this.settings
      .policies()
      .filter((p) => p.on || p.id === policies.cancellation)
      .map((p) => ({
        id: p.id,
        name: p.on ? term(p.name) : $localize`${term(p.name)}:name: (no longer offered)`,
        text: policyText(
          p,
          kind,
          tableHold(rules),
          this.settings.tickets(),
          rules.hallAdvance.enabled,
        ),
      }));
  });

  protected readonly form = new FormGroup({
    checkIn: text(5),
    checkOut: text(5),
    houseRules: text(400),
    idRules: text(300),
    petsAllowed: new FormControl(false, { nonNullable: true }),
    coupleFriendly: new FormControl(false, { nonNullable: true }),
    payment: new FormControl<PaymentChoice>('either', { nonNullable: true }),
    cancellation: new FormControl<CancellationPolicyId>('flexible', { nonNullable: true }),
    opens: text(5),
    closes: text(5),
    cuisines: text(120),
    dressCode: text(120),
  });

  protected readonly opensOn = new FormControl('', {
    nonNullable: true,
    validators: Validators.required,
  });

  ngOnInit(): void {
    this.form.setValue(this.property().policies);
    this.opensOn.setValue(this.property().opensOn);
  }

  collect(): Partial<Property> | null {
    if (this.form.invalid || this.opensOn.invalid) {
      this.opensOn.markAsTouched();
      return null;
    }
    const policies = this.form.getRawValue();
    // Stays set the first day in the pricing step.
    return this.property().kind === 'stay'
      ? { policies }
      : { policies, opensOn: this.opensOn.value };
  }
}
