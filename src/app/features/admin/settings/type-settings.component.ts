import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';

import { countOf } from '../../../core/data/app-settings';
import type { PropertyKind, TypeSetting } from '../../../core/models';
import { SessionService } from '../../../core/services/session.service';
import { SettingsService } from '../../../core/services/settings.service';
import { ToastService } from '../../../core/services/toast.service';
import { IconComponent } from '../../../ui/icon.component';
import { KIND_NAMES } from '../admin-labels';

@Component({
  selector: 'app-type-settings',
  imports: [
    IconComponent,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
  ],
  template: `
    @if (canChange()) {
      <form class="panel" (submit)="$event.preventDefault(); add()">
        <h2>Add a property type</h2>
        <div class="form-grid">
          <mat-form-field>
            <mat-label>Name</mat-label>
            <input
              matInput
              maxlength="30"
              autocomplete="off"
              placeholder="Hostel"
              [value]="name()"
              (input)="name.set($any($event.target).value); problem.set(null)"
            />
          </mat-form-field>
          <mat-form-field>
            <mat-label>Works like</mat-label>
            <mat-select [value]="kind()" (valueChange)="kind.set($event)">
              @for (k of kinds; track k) {
                <mat-option [value]="k">{{ names[k] }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Short description (optional)</mat-label>
            <input
              matInput
              maxlength="50"
              autocomplete="off"
              placeholder="Beds in shared rooms"
              [value]="hint()"
              (input)="hint.set($any($event.target).value)"
            />
          </mat-form-field>
        </div>
        @if (problem()) {
          <p class="notice notice--bad" role="alert">
            <app-icon name="circle-alert" /><span>{{ problem() }}</span>
          </p>
        }
        <div>
          <button type="submit" class="btn" [disabled]="!name().trim()">Add type</button>
        </div>
      </form>
    }
    @for (g of groups(); track g.kind) {
      <section class="panel panel--flush">
        <h2>{{ names[g.kind] }}</h2>
        <ul class="list">
          @for (t of g.types; track t.type) {
            <li>
              <app-icon [name]="t.icon" />
              <div class="grow">
                <strong>{{ t.type }}</strong>
                <p class="small muted">
                  {{ t.hint ? t.hint + '. ' : '' }}{{ count(used(t), 'listing') }}
                </p>
              </div>
              <mat-slide-toggle
                [checked]="t.on"
                [disabled]="!canChange()"
                [aria-label]="'Offer ' + t.type + ' to vendors'"
                (change)="setOn(t, $event.checked); $event.source.checked = isOn(t.type)"
                >{{ t.on ? 'On' : 'Off' }}</mat-slide-toggle
              >
              @if (canChange() && service.canRemoveType(t)) {
                <button
                  type="button"
                  class="btn btn--danger btn--sm"
                  [attr.aria-label]="'Remove ' + t.type"
                  (click)="remove(t)"
                >
                  Remove
                </button>
              }
            </li>
          }
        </ul>
      </section>
    }
    <p class="small muted">
      Switching a type off stops vendors choosing it for a new property. Listings of that type do
      not change.
    </p>
  `,
  styles: `
    :host {
      display: grid;
      gap: 1.5rem;
      grid-template-columns: minmax(0, 1fr);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TypeSettingsComponent {
  protected readonly service = inject(SettingsService);
  private readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);

  protected readonly canChange = computed(() => this.session.can('settings'));
  protected readonly names = KIND_NAMES;
  protected readonly kinds = Object.keys(KIND_NAMES) as PropertyKind[];
  protected readonly count = countOf;
  protected readonly groups = computed(() =>
    this.kinds.map((kind) => ({
      kind,
      types: this.service.all().types.filter((t) => t.kind === kind),
    })),
  );
  protected readonly name = signal('');
  protected readonly hint = signal('');
  protected readonly kind = signal<PropertyKind>('stay');
  protected readonly problem = signal<string | null>(null);

  protected used(t: TypeSetting): number {
    return this.service.listingsOfType(t.type);
  }

  protected isOn(type: string): boolean {
    return this.service.types().some((t) => t.type === type);
  }

  protected add(): void {
    const name = this.name().trim();
    this.problem.set(this.service.addType(this.kind(), name, this.hint()));
    if (this.problem()) return;
    this.name.set('');
    this.hint.set('');
    this.toast.show(`Vendors can now list a ${name.toLowerCase()}`);
  }

  protected setOn(t: TypeSetting, on: boolean): void {
    this.toast.show(
      this.service.setTypeOn(t.type, on) ??
        `Vendors ${on ? 'can' : 'can no longer'} choose ${t.type}`,
    );
  }

  protected remove(t: TypeSetting): void {
    this.service.removeType(t.type);
    this.toast.show(`${t.type} is removed`);
  }
}
