import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { MAX_DRINKS } from '../../core/data/drinks';
import type { Drink } from '../../core/models';
import { DrinksService } from '../../core/services/drinks.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../ui/confirm.service';
import { IconComponent } from '../../ui/icon.component';
import { InrPipe } from '../../ui/inr.pipe';

/** The drinks guests can order with their tickets. */
@Component({
  selector: 'app-drinks-page',
  imports: [
    IconComponent,
    InrPipe,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
  ],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1 i18n>Drinks menu</h1>
          <p i18n>
            Guests order these when they buy tickets, up to {{ max }} of each, and collect them with
            their QR code.
          </p>
        </div>
        @if (!editing()) {
          <button type="button" class="btn btn--accent" (click)="edit(null)" i18n>
            <app-icon name="plus" />Add a drink
          </button>
        }
      </div>

      @if (editing(); as e) {
        <form class="panel" [formGroup]="form" (ngSubmit)="save()">
          <h2>{{ e.id ? texts.editDrink : texts.newDrink }}</h2>
          <div class="form-grid">
            <mat-form-field>
              <mat-label i18n>Name</mat-label>
              <input matInput formControlName="name" maxlength="40" />
              <mat-error i18n>Name the drink</mat-error>
            </mat-form-field>
            <mat-form-field>
              <mat-label i18n>Price, taxes included</mat-label>
              <span matTextPrefix>₹&nbsp;</span>
              <input matInput type="number" min="1" max="10000" formControlName="price" />
              <mat-error i18n>Enter whole rupees, up to ₹10,000</mat-error>
            </mat-form-field>
          </div>
          <mat-form-field>
            <mat-label i18n>Description</mat-label>
            <input
              matInput
              formControlName="description"
              maxlength="80"
              placeholder="Sweet, salted or plain"
              i18n-placeholder
            />
          </mat-form-field>
          <div>
            <mat-button-toggle-group
              formControlName="alcoholic"
              aria-label="Type of drink"
              i18n-aria-label
              hideSingleSelectionIndicator
            >
              <mat-button-toggle [value]="false" i18n>Non-alcoholic</mat-button-toggle>
              <mat-button-toggle [value]="true" i18n>Alcoholic</mat-button-toggle>
            </mat-button-toggle-group>
          </div>
          @if (form.controls.alcoholic.value) {
            <p class="small muted" i18n>
              Add alcoholic drinks only if your licence allows you to sell them at this venue.
            </p>
          }
          @if (problem(); as why) {
            <p class="notice notice--bad" role="alert">
              <app-icon name="circle-alert" /><span>{{ why }}</span>
            </p>
          }
          <div class="row">
            <button type="submit" class="btn">{{ e.id ? texts.saveDrink : texts.addDrink }}</button>
            <button type="button" class="btn btn--text" (click)="editing.set(null)" i18n>
              Close
            </button>
          </div>
        </form>
      }

      <section class="panel panel--flush">
        <ul class="list">
          @for (d of service.menu(); track d.id) {
            <li>
              <div class="grow">
                <strong>{{ d.name }}</strong>
                <p class="small muted">{{ d.description }}</p>
              </div>
              <strong class="num">{{ d.price | inr }}</strong>
              <span class="tag" [class.tag--wait]="d.alcoholic">{{
                d.alcoholic ? texts.alcoholic : texts.nonAlcoholic
              }}</span>
              <span class="tag" [class.tag--good]="d.on">{{
                d.on ? texts.onText : texts.off
              }}</span>
              <button
                type="button"
                class="btn btn--outline btn--sm"
                [attr.aria-label]="(d.on ? texts.switchOff : texts.switchOn) + d.name"
                (click)="toggle(d)"
              >
                {{ d.on ? texts.switchOff2 : texts.switchOn2 }}
              </button>
              <button
                type="button"
                class="btn btn--outline btn--sm btn--icon"
                [attr.aria-label]="texts.edit(d.name)"
                (click)="edit(d)"
              >
                <app-icon name="pencil" [size]="16" />
              </button>
              <button
                type="button"
                class="btn btn--danger btn--sm btn--icon"
                [attr.aria-label]="texts.deleteText(d.name)"
                (click)="remove(d)"
              >
                <app-icon name="trash-2" [size]="16" />
              </button>
            </li>
          } @empty {
            <li class="empty" i18n>
              No drinks yet. Without a menu, guests go straight to payment.
            </li>
          }
        </ul>
      </section>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DrinksPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    editDrink: $localize`Edit drink`,
    newDrink: $localize`New drink`,
    saveDrink: $localize`Save drink`,
    addDrink: $localize`Add drink`,
    alcoholic: $localize`Alcoholic`,
    nonAlcoholic: $localize`Non-alcoholic`,
    onText: $localize`On`,
    off: $localize`Off`,
    switchOff: $localize`Switch off `,
    switchOn: $localize`Switch on `,
    switchOff2: $localize`Switch off`,
    switchOn2: $localize`Switch on`,
    edit: (name: unknown) => $localize`Edit ${name}:name:`,
    deleteText: (name: unknown) => $localize`Delete ${name}:name:`,
  };

  protected readonly service = inject(DrinksService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly max = MAX_DRINKS;
  /** The drink in the form, without an ID when it is new. Null while the form is closed. */
  protected readonly editing = signal<{ id?: string } | null>(null);
  protected readonly problem = signal<string | null>(null);

  protected readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/\S/)],
    }),
    price: new FormControl<number | null>(null, [
      Validators.required,
      Validators.min(1),
      Validators.max(10_000),
      Validators.pattern(/^\d+$/),
    ]),
    description: new FormControl('', { nonNullable: true }),
    alcoholic: new FormControl(false, { nonNullable: true }),
  });

  protected edit(d: Drink | null): void {
    this.problem.set(null);
    this.form.reset(d ?? {});
    this.editing.set(d ? { id: d.id } : {});
    if (d) window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { name, description, price, alcoholic } = this.form.getRawValue();
    const drink = {
      name: name.trim(),
      description: description.trim(),
      price: price!,
      alcoholic,
    };
    const id = this.editing()?.id;
    const problem = this.service.problem(drink, id);
    this.problem.set(problem);
    if (problem) return;
    if (id) this.service.save(id, drink);
    else this.service.add(drink);
    this.editing.set(null);
    this.toast.show(
      id ? $localize`${drink.name}:name: saved` : $localize`${drink.name}:name: is on the menu`,
    );
  }

  protected toggle(d: Drink): void {
    this.service.toggle(d);
    this.toast.show(
      d.on
        ? $localize`${d.name}:name: is off. Guests no longer see it.`
        : $localize`${d.name}:name: is on again`,
    );
  }

  protected async remove(d: Drink): Promise<void> {
    const ok = await this.confirm.ask({
      title: $localize`Delete “${d.name}:name:”?`,
      body: $localize`Guests who have ordered it still get it. To hide it for a while, switch it off instead.`,
      action: $localize`Delete drink`,
      danger: true,
    });
    if (!ok) return;
    if (this.editing()?.id === d.id) this.editing.set(null);
    this.service.remove(d);
    this.toast.show($localize`${d.name}:name: deleted`);
  }
}
