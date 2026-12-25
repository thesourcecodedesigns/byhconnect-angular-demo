import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';

import { ROLE_LABELS } from '../../core/data/reference.data';
import type { AccountKind, Role } from '../../core/models';
import { PropertiesService } from '../../core/services/properties.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { KIND_LABELS, UsersService } from '../../core/services/users.service';
import { IconComponent } from '../../ui/icon.component';
import { USER_STATUS } from './admin-labels';

@Component({
  selector: 'app-users-page',
  imports: [
    DatePipe,
    IconComponent,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    ReactiveFormsModule,
    RouterLink,
  ],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1 i18n>Users</h1>
          <p i18n>Everyone who can sign in: partners, their teams, and Book Your Hour.</p>
        </div>
        @if (!adding() && session.can('users')) {
          <button type="button" class="btn btn--accent" (click)="adding.set(true)" i18n>
            <app-icon name="plus" />Add a user
          </button>
        }
      </div>

      @if (adding()) {
        <form class="panel" [formGroup]="form" (ngSubmit)="add()">
          <h2 i18n>Add a user</h2>
          <div class="form-grid">
            <mat-form-field>
              <mat-label i18n>Name</mat-label>
              <input matInput formControlName="name" maxlength="80" autocomplete="off" />
              <mat-error i18n>Enter a name</mat-error>
            </mat-form-field>
            <mat-form-field>
              <mat-label i18n>Email</mat-label>
              <input matInput type="email" formControlName="email" autocomplete="off" />
              <mat-error i18n>Enter a full email address</mat-error>
            </mat-form-field>
            <mat-form-field>
              <mat-label i18n>Kind of account</mat-label>
              <mat-select formControlName="kind">
                @for (k of addable(); track k) {
                  <mat-option [value]="k">{{
                    k === 'partner' ? texts.propertyTeamMember : labels[k]
                  }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
            @if (form.controls.kind.value === 'partner') {
              <mat-form-field>
                <mat-label i18n>Property</mat-label>
                <mat-select formControlName="propertyId">
                  @for (p of properties(); track p.id) {
                    <mat-option [value]="p.id">{{ p.name }}</mat-option>
                  }
                </mat-select>
              </mat-form-field>
              <mat-form-field>
                <mat-label i18n>Role</mat-label>
                <mat-select formControlName="role">
                  @for (r of roles; track r) {
                    <mat-option [value]="r">{{ roleLabels[r] }}</mat-option>
                  }
                </mat-select>
              </mat-form-field>
            }
          </div>
          @if (problem()) {
            <p class="notice notice--bad" role="alert">
              <app-icon name="circle-alert" /><span>{{ problem() }}</span>
            </p>
          }
          @if (form.controls.kind.value === 'staff') {
            <p class="small muted" i18n>
              New staff can review listings and see vendors. Change that on
              <a class="link" routerLink="/admin/access">Staff permissions</a>.
            </p>
          }
          <p class="small muted" i18n>
            To add a hotel, restaurant or hall owner, use
            <a class="link" routerLink="/admin/vendors/new">Add a vendor</a>.
          </p>
          <div class="row">
            <button type="submit" class="btn" i18n>Add user</button>
            <button type="button" class="btn btn--text" (click)="adding.set(false)" i18n>
              Close
            </button>
          </div>
        </form>
      }

      <section class="panel panel--flush">
        <div class="panel-head">
          <div class="row">
            <button
              type="button"
              class="chip"
              [attr.aria-pressed]="!kind()"
              (click)="kind.set(null)"
              i18n
            >
              Everyone
            </button>
            @for (k of kinds; track k) {
              <button
                type="button"
                class="chip"
                [attr.aria-pressed]="kind() === k"
                (click)="kind.set(k)"
              >
                {{ k === 'partner' ? texts.partners : labels[k] }}
              </button>
            }
          </div>
          <mat-form-field class="search">
            <mat-label i18n>Search by name or email</mat-label>
            <input
              matInput
              type="search"
              [value]="search()"
              (input)="search.set($any($event.target).value)"
            />
          </mat-form-field>
        </div>
        <table class="table table--cards">
          <thead>
            <tr>
              <th scope="col" i18n>Name</th>
              <th scope="col" i18n>Works at</th>
              <th scope="col" i18n>Last sign-in</th>
              <th scope="col" i18n>Status</th>
            </tr>
          </thead>
          <tbody>
            @for (r of rows(); track r.user.email) {
              <tr>
                <td>
                  <a class="link" [routerLink]="['/admin/users', r.user.email]">{{
                    r.user.name
                  }}</a>
                  <div class="small muted">{{ r.user.email }}</div>
                </td>
                <td>{{ r.where }}</td>
                <td class="num">
                  {{
                    r.user.lastSignInAt
                      ? (r.user.lastSignInAt | date: 'd MMM, h:mm a')
                      : texts.never
                  }}
                </td>
                <td>
                  <span class="tag" [class]="statuses[r.user.status].tone">{{
                    statuses[r.user.status].label
                  }}</span>
                </td>
              </tr>
            }
          </tbody>
        </table>
        @if (!rows().length) {
          <p class="empty" i18n>No users match.</p>
        }
      </section>
    </div>
  `,
  styles: `
    .search {
      max-width: 22rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsersPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    propertyTeamMember: $localize`Property team member`,
    partners: $localize`Partners`,
    never: $localize`Never`,
  };

  /** Set by the link on the staff permissions page. */
  readonly preset = input<string>(undefined, { alias: 'add' });

  protected readonly session = inject(SessionService);
  private readonly service = inject(UsersService);
  private readonly toast = inject(ToastService);
  private readonly propertyService = inject(PropertiesService);

  protected readonly labels = KIND_LABELS;
  protected readonly statuses = USER_STATUS;
  protected readonly roleLabels = ROLE_LABELS;
  protected readonly roles = Object.keys(ROLE_LABELS) as Role[];
  protected readonly kinds: AccountKind[] = ['partner', 'staff', 'admin'];
  /** Only a super admin adds people to Book Your Hour itself. */
  protected readonly addable = computed(() =>
    this.session.isAdmin() ? this.kinds : this.kinds.slice(0, 1),
  );
  protected readonly adding = linkedSignal(() => this.preset() === 'staff');
  protected readonly problem = signal<string | null>(null);
  protected readonly kind = signal<AccountKind | null>(null);
  protected readonly search = signal('');
  protected readonly properties = computed(() => this.propertyService.open().filter((p) => p.name));

  protected readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/\S/)],
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    kind: new FormControl<AccountKind>('partner', { nonNullable: true }),
    propertyId: new FormControl('', { nonNullable: true }),
    role: new FormControl<Role>('front-desk', { nonNullable: true }),
  });

  constructor() {
    effect(() => {
      if (this.preset() === 'staff') this.form.controls.kind.setValue('staff');
    });
  }

  protected readonly rows = computed(() => {
    const words = this.search().trim().toLowerCase();
    return this.service
      .withPlaces()
      .filter(
        ({ user }) =>
          (!this.kind() || user.kind === this.kind()) &&
          `${user.name} ${user.email}`.toLowerCase().includes(words),
      )
      .map(({ user, owns, places }) => ({
        user,
        where:
          user.kind !== 'partner'
            ? KIND_LABELS[user.kind]
            : owns.length
              ? $localize`${owns.map((v) => v.businessName).join(', ')}:owns:, owner`
              : places.length
                ? places.map((p) => p.name).join(', ')
                : $localize`No property`,
      }))
      .sort((a, b) => a.user.name.localeCompare(b.user.name));
  });

  protected add(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const name = v.name.trim();
    const email = v.email.trim().toLowerCase();
    if (v.kind === 'partner') {
      this.problem.set(
        v.propertyId
          ? this.service.teamProblem(email, v.propertyId)
          : $localize`Choose a property.`,
      );
      if (this.problem()) return;
      this.service.addToTeam(v.propertyId, name, email, v.role);
    } else {
      this.problem.set(
        this.service.byEmail(email) ? $localize`This email already has an account.` : null,
      );
      if (this.problem()) return;
      this.service.addPlatformUser(name, email, v.kind);
    }
    this.form.reset();
    this.adding.set(false);
    this.toast.show($localize`${name}:name: added. The demo does not send emails.`);
  }
}
