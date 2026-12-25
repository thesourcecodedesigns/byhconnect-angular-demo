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

import { policyText } from '../../../core/data/app-settings';
import { ticketRules } from '../../../core/data/event-rules';
import { isSeated } from '../../../core/data/reference.data';
import type { CancellationPolicyId, Property } from '../../../core/models';
import { SettingsService } from '../../../core/services/settings.service';
import { ListingStep } from '../listing-step';

const text = (max: number) =>
  new FormControl('', { nonNullable: true, validators: Validators.maxLength(max) });

@Component({
  selector: 'app-policies-step',
  imports: [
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
              <mat-label>Check-in from</mat-label>
              <input matInput type="time" formControlName="checkIn" />
            </mat-form-field>
            <mat-form-field>
              <mat-label>Check-out by</mat-label>
              <input matInput type="time" formControlName="checkOut" />
            </mat-form-field>
          </div>
          <mat-form-field>
            <mat-label>House rules</mat-label>
            <textarea matInput formControlName="houseRules" rows="3" maxlength="400"></textarea>
          </mat-form-field>
          <mat-form-field>
            <mat-label>ID rules</mat-label>
            <textarea matInput formControlName="idRules" rows="2" maxlength="300"></textarea>
          </mat-form-field>
          <mat-checkbox formControlName="petsAllowed">Pets are allowed</mat-checkbox>
        } @else {
          <div class="form-grid">
            <mat-form-field>
              <mat-label>Opens</mat-label>
              <input matInput type="time" formControlName="opens" />
            </mat-form-field>
            <mat-form-field>
              <mat-label>Closes</mat-label>
              <input matInput type="time" formControlName="closes" />
            </mat-form-field>
          </div>
          @if (property().kind === 'hall' || seated()) {
            <mat-form-field>
              <mat-label>Venue rules</mat-label>
              <textarea matInput formControlName="houseRules" rows="3" maxlength="400"></textarea>
            </mat-form-field>
          } @else {
            <mat-form-field>
              <mat-label>Cuisines</mat-label>
              <input
                matInput
                formControlName="cuisines"
                maxlength="120"
                placeholder="Kerala, Seafood"
              />
            </mat-form-field>
            <mat-form-field>
              <mat-label>Dress or age rules (optional)</mat-label>
              <input matInput formControlName="dressCode" maxlength="120" />
            </mat-form-field>
          }
        }
      </div>
      <div class="panel">
        <h3 id="cancel-label">Cancellation policy</h3>
        @if (seated()) {
          <p>{{ ticketRules() }}.</p>
          <p class="muted small">
            Every {{ property().type.toLowerCase() }} has this rule for tickets.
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
  protected readonly seated = computed(() => isSeated(this.property().kind));
  protected readonly ticketRules = computed(() => ticketRules(this.property().kind));
  /** Those on offer, and the one this listing already uses. */
  protected readonly policies = computed(() => {
    const { kind, policies } = this.property();
    return this.settings
      .policies()
      .filter((p) => p.on || p.id === policies.cancellation)
      .map((p) => ({
        id: p.id,
        name: p.on ? p.name : `${p.name} (no longer offered)`,
        text: policyText(p, kind, this.settings.all().tableHold),
      }));
  });

  protected readonly form = new FormGroup({
    checkIn: text(5),
    checkOut: text(5),
    houseRules: text(400),
    idRules: text(300),
    petsAllowed: new FormControl(false, { nonNullable: true }),
    cancellation: new FormControl<CancellationPolicyId>('flexible', { nonNullable: true }),
    opens: text(5),
    closes: text(5),
    cuisines: text(120),
    dressCode: text(120),
  });

  ngOnInit(): void {
    this.form.setValue(this.property().policies);
  }

  collect(): Partial<Property> | null {
    return this.form.invalid ? null : { policies: this.form.getRawValue() };
  }
}
