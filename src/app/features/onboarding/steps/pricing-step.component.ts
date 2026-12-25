import { ChangeDetectionStrategy, Component, type OnInit, input } from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import type { Property, RoomType } from '../../../core/models';
import { ListingStep } from '../listing-step';

const rupees = (value: number) =>
  new FormControl(value, {
    nonNullable: true,
    validators: [
      Validators.required,
      Validators.min(0),
      Validators.max(500_000),
      Validators.pattern(/^\d+$/),
    ],
  });

@Component({
  selector: 'app-pricing-step',
  imports: [MatCheckboxModule, MatFormFieldModule, MatInputModule, ReactiveFormsModule],
  providers: [{ provide: ListingStep, useExisting: PricingStepComponent }],
  template: `
    <p class="muted" i18n>
      Set the usual price here. Change single nights later in Rates and availability.
    </p>
    @for (g of prices.controls; track g.controls.id.value; let i = $index) {
      <div class="panel" [formGroup]="g">
        <h3>{{ property().roomTypes[i].name }}</h3>
        <div class="form-grid">
          <mat-form-field>
            <mat-label i18n>Base price per night</mat-label>
            <span matTextPrefix>₹&nbsp;</span>
            <input matInput type="number" formControlName="basePrice" min="0" />
            <mat-error i18n>Enter whole rupees</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label i18n>Extra guest, per night</mat-label>
            <span matTextPrefix>₹&nbsp;</span>
            <input matInput type="number" formControlName="extraGuestCharge" min="0" />
            <mat-error i18n>Enter whole rupees</mat-error>
          </mat-form-field>
        </div>
        <mat-checkbox formControlName="breakfastIncluded" i18n>Breakfast is included</mat-checkbox>
      </div>
    } @empty {
      <p class="panel" i18n>Add your rooms in step 3 first.</p>
    }
    <div class="panel">
      <mat-form-field style="max-width: 16rem">
        <mat-label i18n>Take bookings from</mat-label>
        <input matInput type="date" [formControl]="opensOn" />
      </mat-form-field>
      <p class="small muted" i18n>Guests cannot check in before this date.</p>
    </div>
  `,
  styles: `
    :host {
      display: grid;
      gap: 1rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PricingStepComponent extends ListingStep implements OnInit {
  readonly property = input.required<Property>();
  protected readonly prices = new FormArray<ReturnType<typeof this.group>>([]);
  protected readonly opensOn = new FormControl('', {
    nonNullable: true,
    validators: Validators.required,
  });

  ngOnInit(): void {
    for (const r of this.property().roomTypes) this.prices.push(this.group(r));
    this.opensOn.setValue(this.property().opensOn);
  }

  collect(): Partial<Property> | null {
    if (this.prices.invalid || this.opensOn.invalid) {
      this.prices.markAllAsTouched();
      this.opensOn.markAsTouched();
      return null;
    }
    const values = this.prices.getRawValue();
    return {
      roomTypes: this.property().roomTypes.map((r) => ({
        ...r,
        ...values.find((v) => v.id === r.id),
      })),
      opensOn: this.opensOn.value,
    };
  }

  private group(r: RoomType) {
    return new FormGroup({
      id: new FormControl(r.id, { nonNullable: true }),
      basePrice: rupees(r.basePrice),
      extraGuestCharge: rupees(r.extraGuestCharge),
      breakfastIncluded: new FormControl(r.breakfastIncluded, { nonNullable: true }),
    });
  }
}
