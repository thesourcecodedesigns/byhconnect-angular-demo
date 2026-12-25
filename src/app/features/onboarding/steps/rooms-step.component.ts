import {
  ChangeDetectionStrategy,
  Component,
  type OnInit,
  computed,
  inject,
  input,
} from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { newId } from '../../../core/ids';
import type { Property, RoomType } from '../../../core/models';
import { BookingsService } from '../../../core/services/bookings.service';
import { ToastService } from '../../../core/services/toast.service';
import { IconComponent } from '../../../ui/icon.component';
import { ListingStep } from '../listing-step';

const whole = (value: number, min: number, max: number) =>
  new FormControl(value, {
    nonNullable: true,
    validators: [
      Validators.required,
      Validators.min(min),
      Validators.max(max),
      Validators.pattern(/^\d+$/),
    ],
  });

@Component({
  selector: 'app-rooms-step',
  imports: [IconComponent, MatFormFieldModule, MatInputModule, ReactiveFormsModule],
  providers: [{ provide: ListingStep, useExisting: RoomsStepComponent }],
  template: `
    <p class="muted">
      @switch (property().listingChoice) {
        @case ('entire') {
          Guests book the whole property, so there is one entry.
        }
        @case ('individual') {
          Add each room by its own name. Every room is booked separately.
        }
        @default {
          Add one entry for each group of similar rooms, with how many you have.
        }
      }
    </p>
    @for (g of rooms.controls; track g.controls.id.value; let i = $index) {
      <div class="panel" [formGroup]="g">
        <div class="form-grid">
          <mat-form-field>
            <mat-label>{{
              property().listingChoice === 'grouped' ? 'Category name' : 'Name'
            }}</mat-label>
            <input matInput formControlName="name" maxlength="50" />
            <mat-error>Give it a name</mat-error>
          </mat-form-field>
          @if (property().listingChoice === 'grouped') {
            <mat-form-field>
              <mat-label>Rooms of this type</mat-label>
              <input matInput type="number" formControlName="units" min="1" />
              <mat-error>
                {{
                  g.controls.units.hasError('sold')
                    ? 'Up to ' +
                      g.controls.units.getError('sold') +
                      ' are already sold on one night'
                    : 'Enter 1 to 500'
                }}
              </mat-error>
            </mat-form-field>
          }
          <mat-form-field>
            <mat-label>Beds</mat-label>
            <input matInput formControlName="beds" maxlength="60" placeholder="1 king bed" />
          </mat-form-field>
          <mat-form-field>
            <mat-label>Size</mat-label>
            <input matInput type="number" formControlName="sizeSqft" min="0" />
            <span matTextSuffix>&nbsp;sq&nbsp;ft</span>
            <mat-error>Enter a whole number</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Most guests</mat-label>
            <input matInput type="number" formControlName="maxGuests" min="1" />
            <mat-error>Enter 1 to 30</mat-error>
          </mat-form-field>
        </div>
        @if (rooms.length > 1) {
          <div>
            <button type="button" class="btn btn--danger btn--sm" (click)="remove(i)">
              Remove {{ g.controls.name.value || 'this entry' }}
            </button>
          </div>
        }
      </div>
    }
    @if (canAdd()) {
      <div>
        <button type="button" class="btn btn--outline" (click)="add()">
          <app-icon name="plus" />{{
            property().listingChoice === 'grouped' ? 'Add a room category' : 'Add a room'
          }}
        </button>
      </div>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 1rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RoomsStepComponent extends ListingStep implements OnInit {
  readonly property = input.required<Property>();
  private readonly bookings = inject(BookingsService);
  private readonly toast = inject(ToastService);

  protected readonly rooms = new FormArray<ReturnType<typeof this.group>>([]);
  protected readonly canAdd = computed(() => this.property().listingChoice !== 'entire');

  ngOnInit(): void {
    for (const r of this.property().roomTypes) this.rooms.push(this.group(r));
    if (!this.rooms.length) this.add();
  }

  protected add(): void {
    const entire = this.property().listingChoice === 'entire';
    this.rooms.push(
      this.group({
        id: newId('room'),
        name: entire ? `Entire ${this.property().type.toLowerCase()}` : '',
        units: 1,
        beds: '',
        sizeSqft: 0,
        maxGuests: 2,
        basePrice: 0,
        extraGuestCharge: 0,
        breakfastIncluded: false,
      }),
    );
  }

  protected remove(index: number): void {
    const room = this.rooms.at(index).getRawValue();
    if (this.bookings.peakSold(room.id)) {
      this.toast.show(`${room.name} has upcoming bookings, so it cannot be removed yet`);
      return;
    }
    this.rooms.removeAt(index);
  }

  collect(): Partial<Property> | null {
    if (this.rooms.invalid) {
      this.rooms.markAllAsTouched();
      return null;
    }
    const before = new Map(this.property().roomTypes.map((r) => [r.id, r]));
    return {
      roomTypes: this.rooms.getRawValue().map((r): RoomType => ({
        basePrice: 0,
        extraGuestCharge: 0,
        breakfastIncluded: false,
        ...before.get(r.id),
        ...r,
        name: r.name.trim(),
      })),
    };
  }

  private group(r: RoomType) {
    const sold = this.bookings.peakSold(r.id);
    const units = whole(r.units, 1, 500);
    units.addValidators((c) => (c.value < sold ? { sold } : null));
    units.updateValueAndValidity();
    return new FormGroup({
      id: new FormControl(r.id, { nonNullable: true }),
      name: new FormControl(r.name, {
        nonNullable: true,
        validators: [Validators.required, Validators.pattern(/\S/)],
      }),
      units,
      beds: new FormControl(r.beds, { nonNullable: true }),
      sizeSqft: whole(r.sizeSqft, 0, 50_000),
      maxGuests: whole(r.maxGuests, 1, 30),
    });
  }
}
