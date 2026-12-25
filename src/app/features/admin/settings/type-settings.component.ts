import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';

import { term } from '../../../core/data/terms';
import { countOf } from '../../../core/data/app-settings';
import type { PropertyKind, TypeSetting } from '../../../core/models';
import { SessionService } from '../../../core/services/session.service';
import { SettingsService } from '../../../core/services/settings.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmService } from '../../../ui/confirm.service';
import { IconComponent } from '../../../ui/icon.component';
import { KIND_NAMES } from '../admin-labels';
import { TermPipe } from '../../../ui/term.pipe';

@Component({
  selector: 'app-type-settings',
  imports: [
    TermPipe,
    IconComponent,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
  ],
  template: `
    @if (canChange()) {
      <form class="panel" (submit)="$event.preventDefault(); add()">
        <h2 i18n>Add a property category</h2>
        <div class="form-grid">
          <mat-form-field>
            <mat-label i18n>Name</mat-label>
            <input
              matInput
              maxlength="30"
              autocomplete="off"
              placeholder="Hostel"
              i18n-placeholder
              [value]="name()"
              (input)="name.set($any($event.target).value); problem.set(null)"
            />
          </mat-form-field>
          <mat-form-field>
            <mat-label i18n>Works like</mat-label>
            <mat-select [value]="kind()" (valueChange)="kind.set($event)">
              @for (k of kinds; track k) {
                <mat-option [value]="k">{{ names[k] }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <mat-form-field>
            <mat-label i18n>Short description (optional)</mat-label>
            <input
              matInput
              maxlength="50"
              autocomplete="off"
              placeholder="Beds in shared rooms"
              i18n-placeholder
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
          <button type="submit" class="btn" [disabled]="!name().trim()" i18n>Add category</button>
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
                <strong>{{ t.type | term }}</strong>
                <p class="small muted">
                  {{ t.hint ? t.hint + '. ' : '' }}{{ count(used(t), texts.listing) }}
                </p>
              </div>
              <mat-slide-toggle
                [checked]="t.on"
                [disabled]="!canChange()"
                [aria-label]="texts.offerToVendors(t.type)"
                (change)="setOn(t, $event.checked); $event.source.checked = isOn(t.type)"
                >{{ t.on ? texts.onText : texts.off }}</mat-slide-toggle
              >
              @if (canChange()) {
                <div class="row">
                  <button type="button" class="btn btn--text btn--sm" (click)="edit(t)" i18n>
                    Edit<span class="sr-only"> {{ t.type | term }}</span>
                  </button>
                  <button type="button" class="btn btn--danger btn--sm" (click)="remove(t)" i18n>
                    Delete<span class="sr-only"> {{ t.type | term }}</span>
                  </button>
                </div>
              }
              @if (editing() === t.type) {
                <form
                  class="edit"
                  (submit)="$event.preventDefault(); save(t, newName.value, newHint.value)"
                >
                  <div class="form-grid">
                    <mat-form-field>
                      <mat-label i18n>Name</mat-label>
                      <input matInput #newName maxlength="30" autocomplete="off" [value]="t.type" />
                      @if (used(t)) {
                        <mat-hint i18n>Changes on {{ count(used(t), texts.listing) }} too</mat-hint>
                      }
                    </mat-form-field>
                    <mat-form-field>
                      <mat-label i18n>Short description (optional)</mat-label>
                      <input matInput #newHint maxlength="50" autocomplete="off" [value]="t.hint" />
                    </mat-form-field>
                  </div>
                  @if (editProblem()) {
                    <p class="notice notice--bad" role="alert">
                      <app-icon name="circle-alert" /><span>{{ editProblem() }}</span>
                    </p>
                  }
                  <div class="row">
                    <button type="submit" class="btn btn--sm" i18n>Save category</button>
                    <button
                      type="button"
                      class="btn btn--text btn--sm"
                      (click)="editing.set(null)"
                      i18n
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              }
            </li>
          }
        </ul>
      </section>
    }
    <p class="small muted" i18n>
      Switching a category off stops vendors choosing it for a new property. Its listings do not
      change. A category can be deleted only when no listing uses it.
    </p>
  `,
  styles: `
    :host {
      display: grid;
      gap: 1.5rem;
      grid-template-columns: minmax(0, 1fr);
    }
    li {
      flex-wrap: wrap;
    }
    .edit {
      flex: 1 0 100%;
      display: grid;
      gap: 0.75rem;
      margin-top: 0.75rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TypeSettingsComponent {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    listing: $localize`listing`,
    offerToVendors: (type: string) => $localize`Offer ${term(type)}:type: to vendors`,
    onText: $localize`On`,
    off: $localize`Off`,
  };

  protected readonly service = inject(SettingsService);
  private readonly session = inject(SessionService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  /** The category whose form is open. */
  protected readonly editing = signal<string | null>(null);
  protected readonly editProblem = signal<string | null>(null);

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
    this.toast.show($localize`Vendors can now list a ${name.toLowerCase()}:name:`);
  }

  protected setOn(t: TypeSetting, on: boolean): void {
    this.toast.show(
      this.service.setTypeOn(t.type, on) ??
        $localize`Vendors ${on ? $localize`can` : $localize`can no longer`}:word: choose ${term(t.type)}:type:`,
    );
  }

  protected edit(t: TypeSetting): void {
    this.editProblem.set(null);
    this.editing.set(t.type);
  }

  protected save(t: TypeSetting, name: string, hint: string): void {
    this.editProblem.set(this.service.editType(t.type, name, hint));
    if (this.editProblem()) return;
    this.editing.set(null);
    this.toast.show($localize`${name.trim()}:name: is saved`);
  }

  protected async remove(t: TypeSetting): Promise<void> {
    const inUse = this.service.typeInUse(t.type);
    if (inUse) {
      this.toast.show($localize`${term(t.type)}:type: cannot be deleted. ${inUse}:inUse:`);
      return;
    }
    const ok = await this.confirm.ask({
      title: $localize`Delete ${term(t.type)}:type:?`,
      body: $localize`No listing uses it. To stop offering it for a while, switch it off instead.`,
      action: $localize`Delete category`,
      danger: true,
    });
    if (ok)
      this.toast.show(
        this.service.removeType(t.type) ?? $localize`${term(t.type)}:type: is deleted`,
      );
  }
}
