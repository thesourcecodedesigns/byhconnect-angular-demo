import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';

import { ROLE_LABELS } from '../../core/data/reference.data';
import type { Member, Role, User } from '../../core/models';
import { ActivityService } from '../../core/services/activity.service';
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
            <a class="link small" routerLink="/admin/users">All users</a>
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
                <h2>Properties</h2>
                <ul class="list">
                  @for (p of r.places; track p.member.id) {
                    <li>
                      <strong class="grow">{{ p.name }}</strong>
                      @if (service.isLastOwner(p.member)) {
                        <span class="small muted">Only owner</span>
                      } @else {
                        <mat-form-field style="width: 10rem">
                          <mat-label>Role</mat-label>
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
                        >
                          Remove<span class="sr-only"> from {{ p.name }}</span>
                        </button>
                      }
                    </li>
                  } @empty {
                    <li class="empty">Not on any property’s team.</li>
                  }
                </ul>
              </section>
            }
            <section class="panel panel--flush">
              <h2>Activity</h2>
              <app-activity-list [entries]="log()" empty="Nothing recorded for this person yet." />
            </section>
          </div>
          <div class="stack" style="gap: 1.5rem">
            <section class="panel">
              <h2>Details</h2>
              <dl class="facts">
                <dt>Email</dt>
                <dd>{{ r.user.email }}</dd>
                <dt>Mobile</dt>
                <dd>{{ r.user.mobile || 'Not given' }}</dd>
                <dt>Added</dt>
                <dd>{{ r.user.addedAt | date: 'd MMM y' }}</dd>
                <dt>Last sign-in</dt>
                <dd>
                  {{
                    r.user.lastSignInAt ? (r.user.lastSignInAt | date: 'd MMM y, h:mm a') : 'Never'
                  }}
                </dd>
                @for (v of r.owns; track v.id) {
                  <dt>Owns</dt>
                  <dd>
                    <a class="link" [routerLink]="['/admin/vendors', v.id]">{{ v.businessName }}</a>
                  </dd>
                }
              </dl>
            </section>
            <section class="panel">
              <h2>Access</h2>
              @if (service.isMe(r.user)) {
                <p class="muted">This is your account.</p>
                <a class="btn btn--outline" routerLink="/admin/account">Open my account</a>
              } @else {
                @if (r.user.kind !== 'partner') {
                  <button type="button" class="btn btn--outline" (click)="switchKind(r.user)">
                    {{ r.user.kind === 'staff' ? 'Make super admin' : 'Change to staff' }}
                  </button>
                }
                <button type="button" class="btn btn--outline" (click)="toggle(r.user)">
                  {{ r.user.status === 'off' ? 'Turn sign-in on' : 'Turn sign-in off' }}
                </button>
                <button
                  type="button"
                  class="btn btn--danger"
                  [disabled]="!!service.removeProblem(r.user)"
                  (click)="remove(r.user)"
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
        <h1>User not found</h1>
        <p><a class="link" routerLink="/admin/users">All users</a></p>
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserPage {
  readonly email = input.required<string>();

  protected readonly service = inject(UsersService);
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
    this.toast.show(`${m.name} is now ${ROLE_LABELS[role].toLowerCase()}`);
  }

  protected async leave(m: Member, place: string): Promise<void> {
    const ok = await this.confirm.ask({
      title: `Remove ${m.name} from ${place}?`,
      body: 'They lose access to this property at once. Their account stays.',
      action: 'Remove from team',
      danger: true,
    });
    if (!ok) return;
    this.service.removeFromTeam(m.id);
    this.toast.show(`${m.name} removed from ${place}`);
  }

  protected async switchKind(user: User): Promise<void> {
    const kind = user.kind === 'staff' ? 'admin' : 'staff';
    const ok = await this.confirm.ask(
      kind === 'admin'
        ? {
            title: `Make ${user.name} a super admin?`,
            body: 'They can manage every vendor, user and payment, the same as you.',
            action: 'Make super admin',
          }
        : {
            title: `Change ${user.name} to staff?`,
            body: 'They can still review listings, but not manage vendors, users or payments.',
            action: 'Change to staff',
          },
    );
    if (!ok) return;
    this.service.setKind(user, kind);
    this.toast.show(`${user.name} is now ${KIND_LABELS[kind]}`);
  }

  protected toggle(user: User): void {
    const off = user.status !== 'off';
    this.service.setOff(user, off);
    this.toast.show(`${user.name} ${off ? 'can no longer sign in' : 'can sign in again'}`);
  }

  protected async remove(user: User): Promise<void> {
    const ok = await this.confirm.ask({
      title: `Remove ${user.name}?`,
      body: 'Their account and every team role are deleted. The activity log keeps their name.',
      action: 'Remove account',
      danger: true,
    });
    if (!ok) return;
    this.service.remove(user);
    await this.router.navigateByUrl('/admin/users');
    this.toast.show(`${user.name} removed`);
  }
}
