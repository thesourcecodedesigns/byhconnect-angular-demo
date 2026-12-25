import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { AREAS, type Area, PRESETS, type Preset } from '../../core/data/access';
import type { AccessLevel } from '../../core/models';
import { ToastService } from '../../core/services/toast.service';
import { UsersService } from '../../core/services/users.service';
import { IconComponent } from '../../ui/icon.component';
import { USER_STATUS } from './admin-labels';

type Choice = AccessLevel | 'none';

/** Where a super admin decides what each member of staff can see and do. */
@Component({
  selector: 'app-access-page',
  imports: [IconComponent, RouterLink],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1 i18n>Staff permissions</h1>
          <p i18n>
            Choose what each member of staff can see and do. Super admins can do everything.
          </p>
        </div>
        <a class="btn btn--accent" routerLink="/admin/users" [queryParams]="{ add: 'staff' }" i18n
          ><app-icon name="plus" />Add staff</a
        >
      </div>
      @if (person(); as p) {
        <div class="row" role="group" aria-label="Member of staff" i18n-aria-label>
          @for (s of staff(); track s.email) {
            <button
              type="button"
              class="chip"
              [attr.aria-pressed]="s.email === p.email"
              (click)="email.set(s.email)"
            >
              {{ s.name }}
            </button>
          }
        </div>
        <section class="panel panel--flush">
          <div class="panel-head">
            <div>
              <h2>{{ p.name }}</h2>
              <p class="small muted">{{ p.email }}</p>
            </div>
            <span class="tag" [class]="statuses[p.status].tone">{{
              statuses[p.status].label
            }}</span>
          </div>
          <div class="presets row">
            <span class="small muted" id="presets" i18n>Start from a job</span>
            <div class="row" role="group" aria-labelledby="presets">
              @for (preset of presets; track preset.name) {
                <button
                  type="button"
                  class="chip"
                  [attr.aria-pressed]="matches(preset)"
                  (click)="use(preset)"
                >
                  {{ preset.name }}
                </button>
              }
            </div>
          </div>
          <ul class="list">
            @for (a of areas; track a.id) {
              <li>
                <div class="grow">
                  <strong [id]="'area-' + a.id">{{ a.name }}</strong>
                  @if (a.change) {
                    <p class="small muted">{{ a.change }}</p>
                  }
                </div>
                <div class="levels" role="radiogroup" [attr.aria-labelledby]="'area-' + a.id">
                  @for (c of choices(a); track c.id) {
                    <label>
                      <input
                        type="radio"
                        [name]="'level-' + a.id"
                        [checked]="level(a) === c.id"
                        (change)="set(a, c.id)"
                      />
                      <span>{{ c.label }}</span>
                    </label>
                  }
                </div>
              </li>
            }
          </ul>
        </section>
        <p class="small muted" i18n>
          Changes are saved at once. Only a super admin can change permissions, or add and remove
          staff.
        </p>
      } @else {
        <section class="panel">
          <p class="empty" i18n>No staff yet. Add someone to choose what they can do.</p>
        </section>
      }
    </div>
  `,
  styles: `
    .presets {
      padding: 0 1.25rem 1rem;
    }
    .levels {
      display: grid;
      grid-template-columns: 5.5rem 5.5rem 7.5rem;
      border: 1px solid var(--byh-border-control);
      border-radius: var(--byh-radius-md);
      overflow: hidden;
      font-size: var(--byh-text-sm);
      font-weight: 600;
    }
    label {
      position: relative;
      cursor: pointer;
    }
    label + label {
      border-left: 1px solid var(--byh-border-control);
    }
    input {
      position: absolute;
      inset: 0;
      opacity: 0;
      cursor: pointer;
    }
    label span {
      display: grid;
      place-items: center;
      min-height: 2.25rem;
      padding: 0 0.5rem;
    }
    input:hover + span {
      background: var(--byh-bg-olive-subtle);
    }
    input:checked + span {
      background: var(--byh-bg-dark);
      color: var(--byh-text-inverse);
    }
    input:focus-visible + span {
      outline: 2px solid var(--byh-text-info);
      outline-offset: -4px;
    }
    @media (max-width: 47.99rem) {
      .levels {
        flex: 1 1 100%;
        grid-template-columns: 1fr 1fr 1.3fr;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccessPage {
  /** Set by a link from a person's page. */
  readonly chosen = input<string>(undefined, { alias: 'person' });

  private readonly users = inject(UsersService);
  private readonly toast = inject(ToastService);

  protected readonly areas = AREAS;
  protected readonly presets = PRESETS;
  protected readonly statuses = USER_STATUS;
  protected readonly staff = computed(() =>
    this.users
      .all()
      .filter((u) => u.kind === 'staff')
      .sort((a, b) => a.name.localeCompare(b.name)),
  );
  protected readonly email = linkedSignal(() => this.chosen() ?? '');
  protected readonly person = computed(
    () =>
      this.staff().find((u) => u.email === this.email()) ??
      this.staff().find((u) => u.status === 'active') ??
      this.staff()[0],
  );

  protected choices(a: Area): { id: Choice; label: string }[] {
    return [
      { id: 'none', label: $localize`Hidden` },
      { id: 'see', label: $localize`Can see` },
      ...(a.seeOnly ? [] : [{ id: 'change' as const, label: $localize`Can change` }]),
    ];
  }

  protected level(a: Area): Choice {
    return this.person()?.access?.[a.id] ?? 'none';
  }

  protected set(a: Area, choice: Choice): void {
    const { [a.id]: _old, ...rest } = this.person()!.access ?? {};
    this.users.setAccess(this.person()!, choice === 'none' ? rest : { ...rest, [a.id]: choice });
  }

  protected matches(preset: Preset): boolean {
    return AREAS.every((a) => (preset.access[a.id] ?? 'none') === this.level(a));
  }

  protected use(preset: Preset): void {
    const p = this.person()!;
    this.users.setAccess(p, preset.access);
    this.toast.show(
      $localize`${p.name}:name: now has the ${preset.name.toLowerCase()}:name2: permissions`,
    );
  }
}
