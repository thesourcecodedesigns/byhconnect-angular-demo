import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';

import { AREAS } from '../../core/data/access';
import { ROLE_LABELS } from '../../core/data/reference.data';
import type { Member, Role, User } from '../../core/models';
import { ActivityService } from '../../core/services/activity.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { KIND_LABELS, UsersService } from '../../core/services/users.service';
import { ConfirmService } from '../../ui/confirm.service';
import { ActivityListComponent } from './activity-list.component';
import { USER_STATUS } from './admin-labels';

@Component({
  selector: 'app-user-page',
  imports: [ActivityListComponent, DatePipe, MatFormFieldModule, MatSelectModule, RouterLink],
  template: `
    @if (row(); as r) {
      <div class="page">
        <div class="page-head">
          <div>
            <h1>{{ r.user.name }}</h1>
            <p>{{ kindLabels[r.user.kind] }}</p>
          </div>
          <span class="tag" [class]="statuses[r.user.status].tone">{{
            statuses[r.user.status].label
          }}</span>
        </div>
        <div class="cols-main">
          <div class="stack" style="gap: 1.5rem">
            @if (r.user.kind === 'partner') {
              <section class="panel panel--flush">
                <h2 i18n>Properties</h2>
                <ul class="list">
                  @for (p of r.places; track p.member.id) {
                    <li>
                      <strong class="grow">{{ p.name }}</strong>
                      @if (!service.mayChange(r.user)) {
                        <span class="small muted">{{ roleLabels[p.member.role] }}</span>
                      } @else if (service.isLastOwner(p.member)) {
                        <span class="small muted" i18n>Only owner</span>
                      } @else {
                        <mat-form-field style="width: 10rem">
                          <mat-label i18n>Role</mat-label>
                          <mat-select
                            [value]="p.member.role"
                            (valueChange)="changeRole(p.member, $event)"
                          >
                            @for (role of roles; track role) {
                              <mat-option [value]="role">{{ roleLabels[role] }}</mat-option>
                            }
                          </mat-select>
                        </mat-form-field>
                        <button
                          type="button"
                          class="btn btn--danger btn--sm"
                          (click)="leave(p.member, p.name)"
                          i18n
                        >
                          Remove<span class="sr-only"> from {{ p.name }}</span>
                        </button>
                      }
                    </li>
                  } @empty {
                    <li class="empty" i18n>Not on any property’s team.</li>
                  }
                </ul>
              </section>
            }
            @if (r.user.kind === 'staff') {
              <section class="panel panel--flush">
                <div class="panel-head">
                  <h2 i18n>Permissions</h2>
                  @if (session.isAdmin()) {
                    <a
                      class="link small"
                      routerLink="/admin/access"
                      [queryParams]="{ person: r.user.email }"
                      i18n
                      >Change</a
                    >
                  }
                </div>
                <ul class="list">
                  @for (a of areas; track a.id) {
                    @if (r.user.access?.[a.id]; as level) {
                      <li>
                        <span class="grow">{{ a.name }}</span>
                        <span class="tag" [class.tag--good]="level === 'change'">{{
                          level === 'change' ? texts.canChange : texts.canSee
                        }}</span>
                      </li>
                    }
                  }
                </ul>
              </section>
            }
            @if (session.can('activity', 'see')) {
              <section class="panel panel--flush">
                <h2 i18n>Activity</h2>
                <app-activity-list
                  [entries]="log()"
                  empty="Nothing recorded for this person yet."
                  i18n-empty
                />
              </section>
            }
          </div>
          <div class="stack" style="gap: 1.5rem">
            <section class="panel">
              <h2 i18n>Details</h2>
              <dl class="facts">
                <dt i18n>Email</dt>
                <dd>{{ r.user.email }}</dd>
                <dt i18n>Mobile</dt>
                <dd>{{ r.user.mobile || texts.notGiven }}</dd>
                <dt i18n>Added</dt>
                <dd>{{ r.user.addedAt | date: 'd MMM y' }}</dd>
                <dt i18n>Last sign-in</dt>
                <dd>
                  {{
                    r.user.lastSignInAt
                      ? (r.user.lastSignInAt | date: 'd MMM y, h:mm a')
                      : texts.never
                  }}
                </dd>
                @for (v of r.owns; track v.id) {
                  <dt i18n>Owns</dt>
                  <dd>
                    @if (session.can('vendors', 'see')) {
                      <a class="link" [routerLink]="['/admin/vendors', v.id]">{{
                        v.businessName
                      }}</a>
                    } @else {
                      {{ v.businessName }}
                    }
                  </dd>
                }
              </dl>
            </section>
            <section class="panel">
              <h2 i18n>Access</h2>
              @if (service.isMe(r.user)) {
                <p class="muted" i18n>This is your account.</p>
                <a class="btn btn--outline" routerLink="/admin/account" i18n>Open my account</a>
              } @else if (!service.mayChange(r.user)) {
                <p class="muted" i18n>You can see this account, but not change it.</p>
              } @else {
                @if (r.user.kind !== 'partner') {
                  <button type="button" class="btn btn--outline" (click)="switchKind(r.user)">
                    {{ r.user.kind === 'staff' ? texts.makeSuperAdmin : texts.changeToStaff }}
                  </button>
                }
                <button type="button" class="btn btn--outline" (click)="toggle(r.user)">
                  {{ r.user.status === 'off' ? texts.turnSignInOn : texts.turnSignInOff }}
                </button>
                <button
                  type="button"
                  class="btn btn--danger"
                  [disabled]="!!service.removeProblem(r.user)"
                  (click)="remove(r.user)"
                  i18n
                >
                  Remove account
                </button>
                @if (service.removeProblem(r.user); as problem) {
                  <p class="small muted">{{ problem }}</p>
                }
              }
            </section>
          </div>
        </div>
      </div>
    } @else {
      <div class="page">
        <h1 i18n>User not found</h1>
        <p><a class="link" routerLink="/admin/users" i18n>All users</a></p>
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    canChange: $localize`Can change`,
    canSee: $localize`Can see`,
    notGiven: $localize`Not given`,
    never: $localize`Never`,
    makeSuperAdmin: $localize`Make super admin`,
    changeToStaff: $localize`Change to staff`,
    turnSignInOn: $localize`Turn sign-in on`,
    turnSignInOff: $localize`Turn sign-in off`,
  };

  readonly email = input.required<string>();

  protected readonly service = inject(UsersService);
  protected readonly session = inject(SessionService);
  protected readonly areas = AREAS;
  private readonly activity = inject(ActivityService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly kindLabels = KIND_LABELS;
  protected readonly roleLabels = ROLE_LABELS;
  protected readonly roles = Object.keys(ROLE_LABELS) as Role[];
  protected readonly statuses = USER_STATUS;
  protected readonly row = computed(() =>
    this.service.withPlaces().find((r) => r.user.email === this.email()),
  );
  protected readonly log = computed(() =>
    this.activity
      .all()
      .filter((a) => a.email === this.email())
      .slice(0, 20),
  );

  protected changeRole(m: Member, role: Role): void {
    this.service.changeRole(m.id, role);
    this.toast.show($localize`${m.name}:name: is now ${ROLE_LABELS[role].toLowerCase()}:role:`);
  }

  protected async leave(m: Member, place: string): Promise<void> {
    const ok = await this.confirm.ask({
      title: $localize`Remove ${m.name}:name: from ${place}:place:?`,
      body: $localize`They lose access to this property at once. Their account stays.`,
      action: $localize`Remove from team`,
      danger: true,
    });
    if (!ok) return;
    this.service.removeFromTeam(m.id);
    this.toast.show($localize`${m.name}:name: removed from ${place}:place:`);
  }

  protected async switchKind(user: User): Promise<void> {
    const kind = user.kind === 'staff' ? 'admin' : 'staff';
    const ok = await this.confirm.ask(
      kind === 'admin'
        ? {
            title: $localize`Make ${user.name}:name: a super admin?`,
            body: $localize`They can see and change everything, the same as you.`,
            action: $localize`Make super admin`,
          }
        : {
            title: $localize`Change ${user.name}:name: to staff?`,
            body: $localize`They can only open what you allow on the Staff permissions page.`,
            action: $localize`Change to staff`,
          },
    );
    if (!ok) return;
    this.service.setKind(user, kind);
    this.toast.show($localize`${user.name}:name: is now ${KIND_LABELS[kind]}:kind:`);
  }

  protected toggle(user: User): void {
    const off = user.status !== 'off';
    this.service.setOff(user, off);
    this.toast.show(
      `${user.name} ${off ? $localize`can no longer sign in` : $localize`can sign in again`}`,
    );
  }

  protected async remove(user: User): Promise<void> {
    const ok = await this.confirm.ask({
      title: $localize`Remove ${user.name}:name:?`,
      body: $localize`Their account and every team role are deleted. The activity log keeps their name.`,
      action: $localize`Remove account`,
      danger: true,
    });
    if (!ok) return;
    this.service.remove(user);
    await this.router.navigateByUrl('/admin/users');
    this.toast.show($localize`${user.name}:name: removed`);
  }
}
