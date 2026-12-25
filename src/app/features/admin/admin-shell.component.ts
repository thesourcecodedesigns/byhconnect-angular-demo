import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';

import { MockStore } from '../../core/data/mock-store';
import { PropertiesService } from '../../core/services/properties.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { VendorsService } from '../../core/services/vendors.service';
import { ConfirmService } from '../../ui/confirm.service';
import { IconComponent } from '../../ui/icon.component';
import type { IconName } from '../../ui/icons';

interface AdminLink {
  path: string;
  label: string;
  icon: IconName;
  /** Shown in the bottom bar on phones. */
  primary?: boolean;
}

const GROUPS: { label: string; items: AdminLink[] }[] = [
  {
    label: 'Every day',
    items: [
      { path: '/admin', label: 'Overview', icon: 'layout-grid', primary: true },
      { path: '/admin/registrations', label: 'New registrations', icon: 'flag' },
    ],
  },
  {
    label: 'Business',
    items: [
      { path: '/admin/vendors', label: 'Vendors', icon: 'building-2', primary: true },
      { path: '/admin/listings', label: 'Listing reviews', icon: 'shield-check' },
      { path: '/admin/partner-sites', label: 'Partner websites', icon: 'link' },
      { path: '/admin/payments', label: 'Payments', icon: 'indian-rupee', primary: true },
    ],
  },
  {
    label: 'People',
    items: [
      { path: '/admin/users', label: 'Users', icon: 'users', primary: true },
      { path: '/admin/activity', label: 'Activity log', icon: 'history' },
      { path: '/admin/account', label: 'My account', icon: 'key-round' },
    ],
  },
];

@Component({
  selector: 'app-admin-shell',
  imports: [IconComponent, NgTemplateOutlet, RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <button type="button" class="skip" (click)="main.focus()">Skip to content</button>

    <ng-template #navigation>
      @for (group of groups; track group.label) {
        <div class="group">
          <h2>{{ group.label }}</h2>
          <ul>
            @for (item of group.items; track item.path) {
              <li>
                <a
                  [routerLink]="item.path"
                  routerLinkActive="active"
                  [routerLinkActiveOptions]="{ exact: item.path === '/admin' }"
                  ariaCurrentWhenActive="page"
                >
                  <app-icon [name]="item.icon" />
                  <span>{{ item.label }}</span>
                  @if (badges()[item.path]; as count) {
                    <span class="badge" [attr.aria-label]="count + ' waiting'">{{ count }}</span>
                  }
                </a>
              </li>
            }
          </ul>
        </div>
      }
    </ng-template>

    <ng-template #account>
      <div class="account">
        <div>
          <strong>{{ session.account()?.name }}</strong>
          <button type="button" (click)="reset()">Reset demo data</button>
        </div>
        <button type="button" class="icon" (click)="signOut()" aria-label="Sign out">
          <app-icon name="log-out" />
        </button>
      </div>
    </ng-template>

    <aside class="side">
      <a class="brand" routerLink="/admin"
        ><img src="/logo/logo-mark-cream.svg" alt="" width="26" height="26" />BYHConnect</a
      >
      <p class="role">Super admin</p>
      <nav aria-label="Main"><ng-container [ngTemplateOutlet]="navigation" /></nav>
      <ng-container [ngTemplateOutlet]="account" />
    </aside>

    <header class="top">
      <a class="brand" routerLink="/admin"
        ><img src="/logo/logo-mark-cream.svg" alt="" width="24" height="24" />Super admin</a
      >
    </header>

    <main #main tabindex="-1"><router-outlet /></main>

    @if (moreOpen()) {
      <div class="more">
        <nav aria-label="More pages"><ng-container [ngTemplateOutlet]="navigation" /></nav>
        <ng-container [ngTemplateOutlet]="account" />
      </div>
    }

    <nav class="bottom" aria-label="Quick access">
      @for (item of primary; track item.path) {
        <a
          [routerLink]="item.path"
          [routerLinkActive]="moreOpen() ? '' : 'active'"
          [routerLinkActiveOptions]="{ exact: item.path === '/admin' }"
          ariaCurrentWhenActive="page"
        >
          <app-icon [name]="item.icon" [size]="22" />{{ item.label }}
        </a>
      }
      <button
        type="button"
        [class.active]="moreOpen()"
        [attr.aria-expanded]="moreOpen()"
        (click)="moreOpen.set(!moreOpen())"
      >
        <app-icon [name]="moreOpen() ? 'x' : 'menu'" [size]="22" />More
        @if (waiting()) {
          <span class="dot"><span class="sr-only">Something is waiting</span></span>
        }
      </button>
    </nav>
  `,
  styleUrl: '../../shell/shell.scss',
  styles: `
    .role {
      padding: 0.375rem 0.75rem;
      border: 1px solid rgb(232 236 209 / 0.28);
      border-radius: var(--byh-radius-md);
      font-size: var(--byh-text-sm);
      font-weight: 600;
    }
    .top {
      min-height: 3.75rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminShellComponent {
  protected readonly session = inject(SessionService);
  private readonly vendors = inject(VendorsService);
  private readonly properties = inject(PropertiesService);
  private readonly store = inject(MockStore);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly router = inject(Router);

  protected readonly groups = GROUPS;
  protected readonly primary = GROUPS.flatMap((g) => g.items.filter((i) => i.primary));
  protected readonly moreOpen = signal(false);
  protected readonly badges = computed<Record<string, number>>(() => ({
    '/admin/registrations': this.vendors.all().filter((v) => v.status === 'pending').length,
    '/admin/listings': this.properties.waiting().length,
  }));
  protected readonly waiting = computed(() => Object.values(this.badges()).some((n) => n > 0));

  constructor() {
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.moreOpen.set(false));
  }

  protected async reset(): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Reset the demo data?',
      body: 'Every vendor, user, payment and setting in this browser goes back to the original sample data.',
      action: 'Reset data',
      keep: 'Keep my changes',
      danger: true,
    });
    if (!ok) return;
    this.store.reset();
    await this.router.navigateByUrl('/');
    this.toast.show('Demo data reset');
  }

  protected signOut(): void {
    this.session.signOut();
    void this.router.navigateByUrl('/admin/sign-in');
  }
}
