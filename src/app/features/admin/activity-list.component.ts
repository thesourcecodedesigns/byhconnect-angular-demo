import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { ActivityEntry } from '../../core/models';
import { SessionService } from '../../core/services/session.service';
import { KIND_LABELS, UsersService } from '../../core/services/users.service';
import { TermPipe } from '../../ui/term.pipe';

@Component({
  selector: 'app-activity-list',
  imports: [TermPipe, DatePipe, RouterLink],
  template: `
    <ul class="list">
      @for (a of entries(); track a.id) {
        <li>
          <div class="grow">
            <p>
              {{ a.text | term }}
              @if (a.failed) {
                <span class="tag tag--bad" i18n>Failed</span>
              }
            </p>
            <p class="small muted">
              @if (canOpenUsers() && users.byEmail(a.email)) {
                <a class="who" [routerLink]="['/admin/users', a.email]">{{ a.name }}</a>,
                {{ label(a) }}
              } @else if (a.email) {
                {{ a.name }}, {{ label(a) }}
              } @else {
                <ng-container i18n>Nobody signed in</ng-container>
              }
              @if (a.device) {
                <span>&middot; {{ a.device }}</span>
              }
            </p>
          </div>
          <time class="small muted num" [attr.datetime]="a.at">{{
            a.at | date: 'd MMM, h:mm a'
          }}</time>
        </li>
      } @empty {
        <li class="empty">{{ empty() }}</li>
      }
    </ul>
  `,
  styles: `
    .who {
      text-underline-offset: 3px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActivityListComponent {
  readonly entries = input.required<ActivityEntry[]>();
  readonly empty = input($localize`Nothing here yet.`);
  protected readonly users = inject(UsersService);
  private readonly session = inject(SessionService);
  protected readonly canOpenUsers = computed(() => this.session.can('users', 'see'));

  protected label(a: ActivityEntry): string {
    return a.kind === 'visitor' ? $localize`new registration` : KIND_LABELS[a.kind];
  }
}
