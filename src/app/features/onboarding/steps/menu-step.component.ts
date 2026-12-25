import { ChangeDetectionStrategy, Component, type OnInit, inject, input } from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { RouterLink } from '@angular/router';

import { newId } from '../../../core/ids';
import type { MenuItem, Property } from '../../../core/models';
import { BookingViewService } from '../../../core/services/booking-view.service';
import { IconComponent } from '../../../ui/icon.component';
import { ListingStep } from '../listing-step';

const rupees = (value: number, min = 0) =>
  new FormControl(value, {
    nonNullable: true,
    validators: [
      Validators.required,
      Validators.min(min),
      Validators.max(100_000),
      Validators.pattern(/^\d+$/),
    ],
  });
const required = (value: string) =>
  new FormControl(value, {
    nonNullable: true,
    validators: [Validators.required, Validators.pattern(/\S/)],
  });

@Component({
  selector: 'app-menu-step',
  imports: [
    IconComponent,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatInputModule,
    MatSlideToggleModule,
    ReactiveFormsModule,
    RouterLink,
  ],
  providers: [{ provide: ListingStep, useExisting: MenuStepComponent }],
  template: `
    <div class="panel" [formGroup]="dining">
      <div class="form-grid">
        <mat-form-field>
          <mat-label i18n>Usual price per person</mat-label>
          <span matTextPrefix>₹&nbsp;</span>
          <input matInput type="number" formControlName="pricePerPerson" min="0" />
          <mat-error i18n>Enter whole rupees</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label i18n>Minimum spend per table</mat-label>
          <span matTextPrefix>₹&nbsp;</span>
          <input matInput type="number" formControlName="minimumSpend" min="0" />
          <mat-error i18n>Enter whole rupees</mat-error>
        </mat-form-field>
      </div>
      <p class="muted small">
        @if (views.forProperty(property().id)) {
          <ng-container i18n
            >Time slots, visit length and party size are in
            <a class="link" routerLink="/booking-view">Booking view</a>, under Booking
            options.</ng-container
          >
        } @else {
          <ng-container i18n
            >Time slots, visit length and party size open once you draw a table plan in step
            3.</ng-container
          >
        }
      </p>
    </div>
    <div class="panel">
      <h3 i18n>Menu</h3>
      <p class="small muted" i18n>Guests do not see a dish while it is off.</p>
      @for (g of items.controls; track g.controls.id.value; let i = $index) {
        <div class="item" [formGroup]="g">
          <mat-form-field>
            <mat-label i18n>Section</mat-label>
            <input
              matInput
              formControlName="section"
              maxlength="30"
              placeholder="Starters"
              i18n-placeholder
            />
            <mat-error i18n>Add a section</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label i18n>Dish</mat-label>
            <input matInput formControlName="name" maxlength="60" />
            <mat-error i18n>Name the dish</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label i18n>Price</mat-label>
            <span matTextPrefix>₹&nbsp;</span>
            <input matInput type="number" formControlName="price" min="1" />
            <mat-error i18n>Enter rupees</mat-error>
          </mat-form-field>
          <mat-form-field class="wide">
            <mat-label i18n>Description (optional)</mat-label>
            <input
              matInput
              formControlName="description"
              maxlength="160"
              placeholder="What is in it, and allergens"
              i18n-placeholder
            />
          </mat-form-field>
          <div class="row wide">
            <mat-slide-toggle
              formControlName="on"
              [aria-label]="texts.onTheMenu(g.controls.name.value || texts.thisDish)"
              i18n
              >On the menu</mat-slide-toggle
            >
            <mat-button-toggle-group
              formControlName="veg"
              [attr.aria-label]="texts.foodTypeOf(g.controls.name.value || texts.thisDish2)"
              hideSingleSelectionIndicator
            >
              <mat-button-toggle [value]="true" i18n
                ><span class="veg-mark"></span> Veg</mat-button-toggle
              >
              <mat-button-toggle [value]="false" i18n
                ><span class="veg-mark non-veg"></span> Non-veg</mat-button-toggle
              >
            </mat-button-toggle-group>
            <button
              type="button"
              class="btn btn--danger btn--icon"
              [attr.aria-label]="texts.remove(g.controls.name.value || 'dish')"
              (click)="items.removeAt(i)"
            >
              <app-icon name="trash-2" />
            </button>
          </div>
        </div>
      }
      <div>
        <button type="button" class="btn btn--outline" (click)="add()" i18n>
          <app-icon name="plus" />Add a dish
        </button>
      </div>
    </div>
  `,
  styles: `
    :host {
      display: grid;
      gap: 1rem;
    }
    .item {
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
export class MenuStepComponent extends ListingStep implements OnInit {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    onTheMenu: (controls: unknown) => $localize`${controls}:controls: on the menu`,
    thisDish: $localize`This dish`,
    foodTypeOf: (controls: unknown) => $localize`Food type of ${controls}:controls:`,
    thisDish2: $localize`this dish`,
    remove: (controls: unknown) => $localize`Remove ${controls}:controls:`,
  };

  readonly property = input.required<Property>();
  protected readonly views = inject(BookingViewService);

  protected readonly dining = new FormGroup({ pricePerPerson: rupees(0), minimumSpend: rupees(0) });
  protected readonly items = new FormArray<ReturnType<typeof this.group>>([]);

  ngOnInit(): void {
    this.dining.setValue(this.property().dining);
    for (const m of this.property().menu) this.items.push(this.group(m));
  }

  protected add(): void {
    const section = this.items.controls.at(-1)?.controls.section.value ?? '';
    this.items.push(
      this.group({
        id: newId('dish'),
        section,
        name: '',
        price: 0,
        veg: true,
        description: '',
        on: true,
      }),
    );
  }

  collect(): Partial<Property> | null {
    if (this.dining.invalid || this.items.invalid) {
      this.dining.markAllAsTouched();
      this.items.markAllAsTouched();
      return null;
    }
    return { dining: this.dining.getRawValue(), menu: this.items.getRawValue() };
  }

  private group(m: MenuItem) {
    return new FormGroup({
      id: new FormControl(m.id, { nonNullable: true }),
      section: required(m.section),
      name: required(m.name),
      price: rupees(m.price, 1),
      veg: new FormControl(m.veg, { nonNullable: true }),
      description: new FormControl(m.description, { nonNullable: true }),
      on: new FormControl(m.on, { nonNullable: true }),
    });
  }
}
