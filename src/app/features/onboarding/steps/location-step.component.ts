import {
  ChangeDetectionStrategy,
  Component,
  type OnInit,
  computed,
  inject,
  input,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

import { START_PIN } from '../../../core/data/cities';
import type { Property } from '../../../core/models';
import { SettingsService } from '../../../core/services/settings.service';
import { ToastService } from '../../../core/services/toast.service';
import { IconComponent } from '../../../ui/icon.component';
import { MapPinComponent } from '../../../ui/map-pin.component';
import { ListingStep } from '../listing-step';
import { TermPipe } from '../../../ui/term.pipe';

const text = (max: number) =>
  new FormControl('', { nonNullable: true, validators: Validators.maxLength(max) });
const coordinate = (limit: number) =>
  new FormControl(0, {
    nonNullable: true,
    validators: [Validators.required, Validators.min(-limit), Validators.max(limit)],
  });

@Component({
  selector: 'app-location-step',
  imports: [
    TermPipe,
    IconComponent,
    MapPinComponent,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    ReactiveFormsModule,
  ],
  providers: [{ provide: ListingStep, useExisting: LocationStepComponent }],
  template: `
    <div class="stack" style="gap: 1.25rem" [formGroup]="form">
      <div class="panel">
        <mat-form-field>
          <mat-label i18n>Street address</mat-label>
          <input matInput formControlName="address" autocomplete="street-address" />
        </mat-form-field>
        <div class="form-grid">
          <mat-form-field>
            <mat-label i18n>Area</mat-label>
            <input matInput formControlName="locality" />
          </mat-form-field>
          <mat-form-field>
            <mat-label i18n>City</mat-label>
            <mat-select formControlName="city" (selectionChange)="moveTo($event.value)">
              @for (c of cities(); track c) {
                <mat-option [value]="c">{{ c | term }}</mat-option>
              }
            </mat-select>
            <mat-hint i18n>Not listed? Ask our team to add it</mat-hint>
          </mat-form-field>
          <mat-form-field>
            <mat-label i18n>PIN code</mat-label>
            <input matInput formControlName="pincode" inputmode="numeric" maxlength="6" />
            <mat-error i18n>A PIN code has 6 digits</mat-error>
          </mat-form-field>
        </div>
        <mat-form-field>
          <mat-label i18n>Directions for guests</mat-label>
          <textarea matInput formControlName="directions" rows="3" maxlength="300"></textarea>
        </mat-form-field>
      </div>
      <div class="panel">
        <h3 i18n>Map position</h3>
        <p class="muted small" i18n>
          Drag the pin to your entrance, or click the map to move it. You can also stand at the
          entrance and use your location.
        </p>
        <app-map-pin
          label="Map with your pin"
          i18n-label
          [lat]="pin().lat"
          [lng]="pin().lng"
          (moved)="form.patchValue($event)"
        />
        <div class="form-grid">
          <mat-form-field>
            <mat-label i18n>Latitude</mat-label>
            <input matInput type="number" step="any" formControlName="lat" />
            <mat-error i18n>Enter -90 to 90</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label i18n>Longitude</mat-label>
            <input matInput type="number" step="any" formControlName="lng" />
            <mat-error i18n>Enter -180 to 180</mat-error>
          </mat-form-field>
        </div>
        <div>
          <button type="button" class="btn btn--outline" (click)="locate()" i18n>
            <app-icon name="map-pin" />Use my location
          </button>
        </div>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LocationStepComponent extends ListingStep implements OnInit {
  readonly property = input.required<Property>();
  private readonly toast = inject(ToastService);
  private readonly settings = inject(SettingsService);

  /** Cities that are on, and the one this listing already has. */
  protected readonly cities = computed(() => {
    const own = this.property().location.city;
    const on = this.settings.cities().map((c) => c.name);
    return own && !on.includes(own) ? [own, ...on] : on;
  });

  protected readonly form = new FormGroup({
    address: text(120),
    locality: text(60),
    city: text(60),
    pincode: new FormControl('', { nonNullable: true, validators: Validators.pattern(/^\d{6}$/) }),
    directions: text(300),
    lat: coordinate(90),
    lng: coordinate(180),
  });

  private readonly typed = toSignal(this.form.valueChanges);
  protected readonly pin = computed(() => {
    const { lat, lng } = { ...this.property().location, ...this.typed() };
    return { lat, lng };
  });

  ngOnInit(): void {
    this.form.setValue(this.property().location);
  }

  /** Brings the pin to the chosen city, unless somebody has already placed it. */
  protected moveTo(name: string): void {
    const { lat, lng } = this.form.getRawValue();
    const all = this.settings.all().cities;
    const untouched = [START_PIN, ...all].some((c) => c.lat === lat && c.lng === lng);
    const city = all.find((c) => c.name === name);
    if (city && untouched) this.form.patchValue({ lat: city.lat, lng: city.lng });
  }

  protected locate(): void {
    const failed = () =>
      this.toast.show($localize`Your location is not available. Type the coordinates instead.`);
    if (!navigator.geolocation) {
      failed();
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        this.form.patchValue({
          lat: Number(coords.latitude.toFixed(5)),
          lng: Number(coords.longitude.toFixed(5)),
        }),
      failed,
      { timeout: 10_000 },
    );
  }

  collect(): Partial<Property> | null {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return null;
    }
    return { location: this.form.getRawValue() };
  }
}
