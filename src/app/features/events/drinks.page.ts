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
          <h1>Drinks menu</h1>
          <p>
            Guests order these when they buy tickets, up to {{ max }} of each, and collect them with
            their QR code.
          </p>
        </div>
        @if (!editing()) {
          <button type="button" class="btn btn--accent" (click)="edit(null)">
            <app-icon name="plus" />Add a drink
          </button>
        }
      </div>

      @if (editing(); as e) {
        <form class="panel" [formGroup]="form" (ngSubmit)="save()">
          <h2>{{ e.id ? 'Edit drink' : 'New drink' }}</h2>
          <div class="form-grid">
            <mat-form-field>
              <mat-label>Name</mat-label>
              <input matInput formControlName="name" maxlength="40" />
              <mat-error>Name the drink</mat-error>
            </mat-form-field>
            <mat-form-field>
              <mat-label>Price, taxes included</mat-label>
              <span matTextPrefix>₹&nbsp;</span>
              <input matInput type="number" min="1" max="10000" formControlName="price" />
              <mat-error>Enter whole rupees, up to ₹10,000</mat-error>
            </mat-form-field>
          </div>
          <mat-form-field>
            <mat-label>Description</mat-label>
            <input
              matInput
              formControlName="description"
              maxlength="80"
              placeholder="Sweet, salted or plain"
            />
          </mat-form-field>
          <div>
            <mat-button-toggle-group
              formControlName="alcoholic"
              aria-label="Type of drink"
              hideSingleSelectionIndicator
            >
              <mat-button-toggle [value]="false">Non-alcoholic</mat-button-toggle>
              <mat-button-toggle [value]="true">Alcoholic</mat-button-toggle>
            </mat-button-toggle-group>
          </div>
          @if (form.controls.alcoholic.value) {
            <p class="small muted">
              Add alcoholic drinks only if your licence allows you to sell them at this venue.
            </p>
          }
          @if (problem(); as why) {
            <p class="notice notice--bad" role="alert">
              <app-icon name="circle-alert" /><span>{{ why }}</span>
            </p>
          }
          <div class="row">
            <button type="submit" class="btn">{{ e.id ? 'Save drink' : 'Add drink' }}</button>
            <button type="button" class="btn btn--text" (click)="editing.set(null)">Close</button>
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
                d.alcoholic ? 'Alcoholic' : 'Non-alcoholic'
              }}</span>
              <span class="tag" [class.tag--good]="d.on">{{ d.on ? 'On' : 'Off' }}</span>
              <button
                type="button"
                class="btn btn--outline btn--sm"
                [attr.aria-label]="(d.on ? 'Switch off ' : 'Switch on ') + d.name"
                (click)="toggle(d)"
              >
                {{ d.on ? 'Switch off' : 'Switch on' }}
              </button>
              <button
                type="button"
                class="btn btn--outline btn--sm btn--icon"
                [attr.aria-label]="'Edit ' + d.name"
                (click)="edit(d)"
              >
                <app-icon name="pencil" [size]="16" />
              </button>
              <button
                type="button"
                class="btn btn--danger btn--sm btn--icon"
                [attr.aria-label]="'Delete ' + d.name"
                (click)="remove(d)"
              >
                <app-icon name="trash-2" [size]="16" />
              </button>
            </li>
          } @empty {
            <li class="empty">No drinks yet. Without a menu, guests go straight to payment.</li>
          }
        </ul>
      </section>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DrinksPage {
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
    this.toast.show(id ? `${drink.name} saved` : `${drink.name} is on the menu`);
  }

  protected toggle(d: Drink): void {
    this.service.toggle(d);
    this.toast.show(d.on ? `${d.name} is off. Guests no longer see it.` : `${d.name} is on again`);
  }

  protected async remove(d: Drink): Promise<void> {
    const ok = await this.confirm.ask({
      title: `Delete “${d.name}”?`,
      body: 'Guests who have ordered it still get it. To hide it for a while, switch it off instead.',
      action: 'Delete drink',
      danger: true,
    });
    if (!ok) return;
    if (this.editing()?.id === d.id) this.editing.set(null);
    this.service.remove(d);
    this.toast.show(`${d.name} deleted`);
  }
}
