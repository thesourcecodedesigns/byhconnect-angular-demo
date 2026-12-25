import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import type { PropertyKind, Vendor, VendorDetails } from '../core/models';
import { VendorsService } from '../core/services/vendors.service';

const text = (value = '') =>
  new FormControl(value, {
    nonNullable: true,
    validators: [Validators.required, Validators.pattern(/\S/)],
  });

/** The details of a business. Used to register, to add a vendor and to change one. */
@Component({
  selector: 'app-vendor-form',
  imports: [MatFormFieldModule, MatInputModule, ReactiveFormsModule],
  template: `
    <form class="stack" style="gap: 1rem" [formGroup]="form" (ngSubmit)="submit()">
      <div class="form-grid">
        <mat-form-field>
          <mat-label i18n>Business name</mat-label>
          <input matInput formControlName="businessName" maxlength="80" />
          <mat-error i18n>Enter the business name</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label i18n>City</mat-label>
          <input matInput formControlName="city" maxlength="60" />
          <mat-error i18n>Enter the city</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label i18n>Owner’s name</mat-label>
          <input matInput formControlName="ownerName" maxlength="80" />
          <mat-error i18n>Enter the owner’s name</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label i18n>Mobile</mat-label>
          <input matInput type="tel" formControlName="mobile" maxlength="16" />
          <mat-error i18n>Enter a mobile number of 10 digits or more</mat-error>
        </mat-form-field>
        @if (!vendor()) {
          <mat-form-field>
            <mat-label i18n>Owner’s email</mat-label>
            <input matInput type="email" formControlName="ownerEmail" maxlength="120" />
            <mat-hint i18n>Used to sign in</mat-hint>
            <mat-error>{{
              form.controls.ownerEmail.getError(texts.taken) ?? texts.enterAFullEmail
            }}</mat-error>
          </mat-form-field>
        }
      </div>
      <div class="stack">
        <h3 id="kinds" i18n>What the business lists</h3>
        <div class="row" role="group" aria-labelledby="kinds">
          @for (k of kinds; track k.id) {
            <button
              type="button"
              class="chip"
              [attr.aria-pressed]="chosen().includes(k.id)"
              (click)="toggle(k.id)"
            >
              {{ k.name }}
            </button>
          }
        </div>
        @if (tried() && !chosen().length) {
          <p class="small error" role="alert" i18n>Choose at least one.</p>
        }
      </div>
      <mat-form-field>
        <mat-label i18n>Anything else? (optional)</mat-label>
        <textarea matInput rows="2" maxlength="300" formControlName="note"></textarea>
      </mat-form-field>
      <div class="row">
        <button type="submit" class="btn">{{ action() }}</button>
        <ng-content />
      </div>
    </form>
  `,
  styles: `
    .error {
      color: var(--byh-text-brand);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VendorFormComponent {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    taken: $localize`taken`,
    enterAFullEmail: $localize`Enter a full email address`,
  };

  private readonly vendors = inject(VendorsService);
  readonly action = input.required<string>();
  /** Set to change an existing vendor. Their email stays the same. */
  readonly vendor = input<Vendor | null>(null);
  readonly send = output<VendorDetails>();

  protected readonly kinds: { id: PropertyKind; name: string }[] = [
    { id: 'stay', name: $localize`Hotels and stays` },
    { id: 'restaurant', name: $localize`Restaurants, cafés and bars` },
    { id: 'hall', name: $localize`Halls and venues` },
    { id: 'cinema', name: $localize`Movie theatres` },
    { id: 'seminar', name: $localize`Seminar halls` },
    { id: 'stadium', name: $localize`Stadiums` },
  ];
  protected readonly chosen = signal<PropertyKind[]>([]);
  protected readonly tried = signal(false);

  protected readonly form = new FormGroup({
    businessName: text(),
    city: text(),
    ownerName: text(),
    mobile: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/^\+?(\s?\d){10,14}$/)],
    }),
    ownerEmail: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.email,
        (c) => {
          const taken = this.vendor() ? null : this.vendors.emailProblem(String(c.value));
          return taken ? { taken } : null;
        },
      ],
    }),
    note: new FormControl('', { nonNullable: true }),
  });

  constructor() {
    effect(() => {
      const v = this.vendor();
      if (!v) return;
      this.form.patchValue(v);
      this.chosen.set(v.kinds);
    });
  }

  protected toggle(id: PropertyKind): void {
    this.chosen.update((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  }

  protected submit(): void {
    this.tried.set(true);
    if (this.form.invalid || !this.chosen().length) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.send.emit({
      businessName: v.businessName.trim(),
      city: v.city.trim(),
      ownerName: v.ownerName.trim(),
      ownerEmail: v.ownerEmail.trim().toLowerCase(),
      mobile: v.mobile.trim(),
      note: v.note.trim(),
      kinds: this.chosen(),
    });
  }
}
