import {
  ChangeDetectionStrategy,
  Component,
  type OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { EVENT_TYPES, RESTAURANT_STYLES } from '../../../core/data/reference.data';
import { newId } from '../../../core/ids';
import type { DiningSpace, EventType, Property } from '../../../core/models';
import { SettingsService } from '../../../core/services/settings.service';
import { ChipPickerComponent } from '../../../ui/chip-picker.component';
import { IconComponent } from '../../../ui/icon.component';
import { ListingStep } from '../listing-step';
import { TermPipe } from '../../../ui/term.pipe';

@Component({
  selector: 'app-amenities-step',
  imports: [
    TermPipe,
    ChipPickerComponent,
    IconComponent,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
  ],
  providers: [{ provide: ListingStep, useExisting: AmenitiesStepComponent }],
  template: `
    @if (property().kind === 'restaurant') {
      <div class="panel">
        <h3 i18n>Style</h3>
        <p class="small muted" i18n>Guests look for places by these words. Choose all that fit.</p>
        <app-chip-picker label="Style" i18n-label [options]="styles" [(chosen)]="style" />
      </div>
      <div class="panel">
        <h3 i18n>Dining spaces</h3>
        <p class="small muted" i18n>
          Areas guests can read about, such as a terrace or a private room. The tables they book are
          in your table plan.
        </p>
        @for (g of spaces.controls; track g.controls.id.value; let i = $index) {
          <div class="space" [formGroup]="g">
            <mat-form-field>
              <mat-label i18n>Name</mat-label>
              <input matInput formControlName="name" maxlength="40" />
              <mat-error i18n>Name the space</mat-error>
            </mat-form-field>
            <mat-form-field>
              <mat-label i18n>Seats</mat-label>
              <input matInput type="number" formControlName="seats" min="1" />
              <mat-error i18n>Enter 1 to 1000</mat-error>
            </mat-form-field>
            <button
              type="button"
              class="btn btn--danger btn--icon"
              [attr.aria-label]="texts.remove(g.controls.name.value || texts.diningSpace)"
              (click)="spaces.removeAt(i)"
            >
              <app-icon name="trash-2" />
            </button>
          </div>
        }
        <div>
          <button type="button" class="btn btn--outline" (click)="add()" i18n>
            <app-icon name="plus" />Add a dining space
          </button>
        </div>
      </div>
    } @else if (property().kind === 'hall') {
      <div class="panel">
        <h3 i18n>Events you accept</h3>
        <p class="small muted" i18n>Guests can book a space only for these.</p>
        <app-chip-picker
          label="Events you accept"
          i18n-label
          [options]="events"
          [(chosen)]="accepted"
        />
      </div>
    }
    @for (g of groups(); track g.group) {
      <div class="panel">
        <h3>{{ g.group | term }}</h3>
        <app-chip-picker [label]="g.group | term" [options]="g.items" [(chosen)]="chosen" />
      </div>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 1rem;
    }
    .space {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 5.5rem auto;
      gap: 0.75rem;
      align-items: start;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AmenitiesStepComponent extends ListingStep implements OnInit {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    remove: (controls: unknown) => $localize`Remove ${controls}:controls:`,
    diningSpace: $localize`dining space`,
  };

  readonly property = input.required<Property>();
  private readonly settings = inject(SettingsService);
  protected readonly groups = computed(() => {
    const groups = this.settings
      .all()
      .amenities[this.property().kind].filter((g) => g.items.length);
    const offered = groups.flatMap((g) => g.items);
    const old = this.property().amenities.filter((a) => !offered.includes(a));
    return old.length ? [...groups, { group: $localize`No longer offered`, items: old }] : groups;
  });
  protected readonly styles = RESTAURANT_STYLES;
  protected readonly events: string[] = EVENT_TYPES;

  protected readonly chosen = signal<string[]>([]);
  protected readonly style = signal<string[]>([]);
  protected readonly accepted = signal<string[]>([]);
  protected readonly spaces = new FormArray<ReturnType<typeof this.group>>([]);

  ngOnInit(): void {
    const p = this.property();
    this.chosen.set(p.amenities);
    this.style.set(p.styles);
    this.accepted.set(p.eventTypes);
    for (const s of p.diningSpaces) this.spaces.push(this.group(s));
  }

  protected add(): void {
    this.spaces.push(this.group({ id: newId('space'), name: '', seats: 20 }));
  }

  collect(): Partial<Property> | null {
    if (this.spaces.invalid) {
      this.spaces.markAllAsTouched();
      return null;
    }
    const amenities = this.chosen();
    switch (this.property().kind) {
      case 'restaurant':
        return {
          amenities,
          styles: this.style(),
          diningSpaces: this.spaces.getRawValue().map((s) => ({ ...s, name: s.name.trim() })),
        };
      case 'hall':
        return { amenities, eventTypes: this.accepted() as EventType[] };
      default:
        return { amenities };
    }
  }

  private group(s: DiningSpace) {
    return new FormGroup({
      id: new FormControl(s.id, { nonNullable: true }),
      name: new FormControl(s.name, {
        nonNullable: true,
        validators: [Validators.required, Validators.pattern(/\S/)],
      }),
      seats: new FormControl(s.seats, {
        nonNullable: true,
        validators: [
          Validators.required,
          Validators.min(1),
          Validators.max(1000),
          Validators.pattern(/^\d+$/),
        ],
      }),
    });
  }
}
