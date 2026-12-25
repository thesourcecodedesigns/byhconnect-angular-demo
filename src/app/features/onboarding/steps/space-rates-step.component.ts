import { ChangeDetectionStrategy, Component, type OnInit, input } from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';

import { newId } from '../../../core/ids';
import type { CateringMenu, Property } from '../../../core/models';
import { IconComponent } from '../../../ui/icon.component';
import { SpaceRatesComponent } from '../../spaces/space-rates.component';
import { ListingStep } from '../listing-step';

const text = (value: string) =>
  new FormControl(value, {
    nonNullable: true,
    validators: [Validators.required, Validators.pattern(/\S/)],
  });
const whole = (value: number, max: number) =>
  new FormControl(value, {
    nonNullable: true,
    validators: [
      Validators.required,
      Validators.min(1),
      Validators.max(max),
      Validators.pattern(/^\d+$/),
    ],
  });

@Component({
  selector: 'app-space-rates-step',
  imports: [
    IconComponent,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatInputModule,
    MatSlideToggleModule,
    ReactiveFormsModule,
    SpaceRatesComponent,
  ],
  providers: [{ provide: ListingStep, useExisting: SpaceRatesStepComponent }],
  template: `
    <app-space-rates [propertyId]="property().id" />
    <div class="panel">
      <h3>Catering menus</h3>
      <p class="small muted">
        Set menus you serve at events, priced for each guest. Guests read them here and agree the
        catering with you. It is not part of the booking price.
      </p>
      @for (g of menus.controls; track g.controls.id.value; let i = $index) {
        <div class="menu" [formGroup]="g">
          <mat-form-field class="wide">
            <mat-label>Menu name</mat-label>
            <input matInput formControlName="name" maxlength="60" />
            <mat-error>Name the menu</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Price per guest</mat-label>
            <span matTextPrefix>₹&nbsp;</span>
            <input matInput type="number" formControlName="pricePerPlate" min="1" />
            <mat-error>Enter whole rupees</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Fewest guests</mat-label>
            <input matInput type="number" formControlName="minGuests" min="1" />
            <mat-error>Enter 1 to 5000</mat-error>
          </mat-form-field>
          <mat-form-field class="wide">
            <mat-label>Dishes</mat-label>
            <textarea matInput formControlName="description" rows="2" maxlength="300"></textarea>
            <mat-error>List the dishes</mat-error>
          </mat-form-field>
          <div class="row wide">
            <mat-slide-toggle
              formControlName="on"
              [aria-label]="'Guests see ' + (g.controls.name.value || 'this menu')"
              >Guests see it</mat-slide-toggle
            >
            <mat-button-toggle-group
              formControlName="veg"
              [attr.aria-label]="'Food type of ' + (g.controls.name.value || 'this menu')"
              hideSingleSelectionIndicator
            >
              <mat-button-toggle [value]="true"
                ><span class="veg-mark"></span> Veg</mat-button-toggle
              >
              <mat-button-toggle [value]="false"
                ><span class="veg-mark non-veg"></span> Non-veg</mat-button-toggle
              >
            </mat-button-toggle-group>
            <button
              type="button"
              class="btn btn--danger btn--icon"
              [attr.aria-label]="'Remove ' + (g.controls.name.value || 'menu')"
              (click)="menus.removeAt(i)"
            >
              <app-icon name="trash-2" />
            </button>
          </div>
        </div>
      }
      <div>
        <button type="button" class="btn btn--outline" (click)="add()">
          <app-icon name="plus" />Add a menu
        </button>
      </div>
    </div>
  `,
  styles: `
    :host {
      display: grid;
      gap: 1rem;
    }
    .menu {
      display: grid;
      gap: 0.75rem;
      grid-template-columns: 1fr 1fr;
      padding-bottom: 1rem;
      border-bottom: 1px solid var(--byh-border-subtle);
    }
    .wide {
      grid-column: 1 / -1;
    }
    .veg-mark {
      margin-right: 0.25rem;
      vertical-align: -1px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SpaceRatesStepComponent extends ListingStep implements OnInit {
  readonly property = input.required<Property>();
  protected readonly menus = new FormArray<ReturnType<typeof this.group>>([]);

  ngOnInit(): void {
    for (const m of this.property().catering) this.menus.push(this.group(m));
  }

  protected add(): void {
    this.menus.push(
      this.group({
        id: newId('menu'),
        name: '',
        pricePerPlate: 0,
        veg: true,
        description: '',
        minGuests: 20,
        on: true,
      }),
    );
  }

  /** Each space rate saves itself, so only the menus are left. */
  collect(): Partial<Property> | null {
    if (this.menus.invalid) {
      this.menus.markAllAsTouched();
      return null;
    }
    return { catering: this.menus.getRawValue() };
  }

  private group(m: CateringMenu) {
    return new FormGroup({
      id: new FormControl(m.id, { nonNullable: true }),
      name: text(m.name),
      pricePerPlate: whole(m.pricePerPlate, 100_000),
      veg: new FormControl(m.veg, { nonNullable: true }),
      description: text(m.description),
      minGuests: whole(m.minGuests, 5000),
      on: new FormControl(m.on, { nonNullable: true }),
    });
  }
}
