import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

import { countOf } from '../../../core/data/app-settings';
import type { PropertyKind } from '../../../core/models';
import { SessionService } from '../../../core/services/session.service';
import { SettingsService } from '../../../core/services/settings.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmService } from '../../../ui/confirm.service';
import { IconComponent } from '../../../ui/icon.component';
import { KIND_NAMES } from '../admin-labels';
import { TermPipe } from '../../../ui/term.pipe';
import { term } from '../../../core/data/terms';

@Component({
  selector: 'app-amenity-settings',
  imports: [TermPipe, IconComponent, MatFormFieldModule, MatInputModule, MatSelectModule],
  template: `
    <section class="panel">
      <div class="panel-head">
        <div>
          <h2 i18n>Amenities</h2>
          <p class="small muted" i18n>What vendors can tick on a listing.</p>
        </div>
        <div class="row" role="group" aria-label="Kind of property" i18n-aria-label>
          @for (k of kinds; track k) {
            <button type="button" class="chip" [attr.aria-pressed]="kind() === k" (click)="open(k)">
              {{ names[k] }}
            </button>
          }
        </div>
      </div>
      @for (g of groups(); track g.group) {
        <div>
          <h3>{{ g.group | term }}</h3>
          <ul class="row items">
            @for (a of g.items; track a) {
              <li class="item">
                {{ a | term }}
                @if (canChange()) {
                  <button type="button" [attr.aria-label]="texts.remove(a)" (click)="remove(a)">
                    <app-icon name="x" [size]="14" />
                  </button>
                }
              </li>
            } @empty {
              <li class="small muted" i18n>Nothing in this group. Vendors do not see it.</li>
            }
          </ul>
        </div>
      }
      @if (canChange()) {
        <form (submit)="$event.preventDefault(); add()">
          <h3 i18n>Add an amenity</h3>
          <div class="form-grid">
            <mat-form-field>
              <mat-label i18n>Name</mat-label>
              <input
                matInput
                maxlength="30"
                autocomplete="off"
                [value]="name()"
                (input)="name.set($any($event.target).value); problem.set(null)"
              />
            </mat-form-field>
            <mat-form-field>
              <mat-label i18n>Group</mat-label>
              <mat-select [value]="group()" (valueChange)="chosenGroup.set($event)">
                @for (g of groups(); track g.group) {
                  <mat-option [value]="g.group">{{ g.group | term }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
          </div>
          @if (problem()) {
            <p class="notice notice--bad" role="alert">
              <app-icon name="circle-alert" /><span>{{ problem() }}</span>
            </p>
          }
          <button type="submit" class="btn" [disabled]="!name().trim()" i18n>Add amenity</button>
        </form>
      }
    </section>
  `,
  styles: `
    .items {
      margin-top: 0.5rem;
    }
    .item {
      display: inline-flex;
      align-items: center;
      gap: 0.25rem;
      min-height: 2.25rem;
      padding: 0 0.875rem;
      border: 1px solid var(--byh-border-control);
      border-radius: var(--byh-radius-pill);
      font-size: var(--byh-text-sm);
      font-weight: 600;
    }
    .item button {
      display: grid;
      place-items: center;
      width: 1.75rem;
      height: 1.75rem;
      margin-right: -0.625rem;
      border: 0;
      border-radius: 50%;
      background: none;
      cursor: pointer;
    }
    .item button:hover {
      background: var(--byh-bg-brand-subtle);
      color: var(--byh-text-brand);
    }
    form {
      display: grid;
      gap: 0.75rem;
      justify-items: start;
    }
    .form-grid {
      width: 100%;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AmenitySettingsComponent {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    remove: (a: string) => $localize`Remove ${term(a)}:a:`,
  };

  private readonly service = inject(SettingsService);
  private readonly session = inject(SessionService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  protected readonly canChange = computed(() => this.session.can('settings'));
  protected readonly names = KIND_NAMES;
  protected readonly kinds = Object.keys(KIND_NAMES) as PropertyKind[];
  protected readonly kind = signal<PropertyKind>('stay');
  protected readonly groups = computed(() => this.service.all().amenities[this.kind()]);
  protected readonly name = signal('');
  protected readonly chosenGroup = signal<string | null>(null);
  protected readonly group = computed(() => this.chosenGroup() ?? this.groups().at(-1)!.group);
  protected readonly problem = signal<string | null>(null);

  protected open(kind: PropertyKind): void {
    this.kind.set(kind);
    this.chosenGroup.set(null);
    this.problem.set(null);
  }

  protected add(): void {
    const name = this.name().trim();
    this.problem.set(this.service.addAmenity(this.kind(), this.group(), name));
    if (this.problem()) return;
    this.name.set('');
    this.toast.show($localize`Vendors can now choose ${name}:name:`);
  }

  protected async remove(name: string): Promise<void> {
    const kind = this.kind();
    const used = this.service.listingsWithAmenity(kind, name);
    const ok = await this.confirm.ask({
      title: $localize`Remove ${name}:name:?`,
      body: used
        ? $localize`Vendors can no longer add it. It stays on ${countOf(used, $localize`listing`)}:used: until the vendor unticks it.`
        : $localize`Vendors can no longer choose it. No listing uses it.`,
      action: $localize`Remove amenity`,
      danger: true,
    });
    if (!ok) return;
    this.service.removeAmenity(kind, name);
    this.toast.show($localize`${name}:name: is removed`);
  }
}
