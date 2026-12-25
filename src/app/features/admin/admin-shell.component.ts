import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';

import { MockStore } from '../../core/data/mock-store';
import type { AreaId } from '../../core/models';
import { DisputesService } from '../../core/services/disputes.service';
import { DocumentsService } from '../../core/services/documents.service';
import { PlansService } from '../../core/services/plans.service';
import { PropertiesService } from '../../core/services/properties.service';
import { ReviewsService } from '../../core/services/reviews.service';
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
  /** Staff see the link only when they may open this area. */
  area?: AreaId;
  superAdminOnly?: boolean;
}

const GROUPS: { label: string; items: AdminLink[] }[] = [
  {
    label: 'Every day',
    items: [
      { path: '/admin', label: 'Overview', icon: 'layout-grid', primary: true },
      {
        path: '/admin/registrations',
        label: 'New registrations',
        icon: 'circle-check',
        area: 'vendors',
      },
      {
        path: '/admin/bookings',
        label: 'All bookings',
        icon: 'calendar-days',
        area: 'bookings',
        primary: true,
      },
      {
        path: '/admin/disputes',
        label: 'Refunds & disputes',
        icon: 'flag',
        area: 'disputes',
      },
      { path: '/admin/reviews', label: 'Guest reviews', icon: 'star', area: 'reviews' },
    ],
  },
  {
    label: 'Business',
    items: [
      {
        path: '/admin/vendors',
        label: 'Vendors',
        icon: 'building-2',
        area: 'vendors',
        primary: true,
      },
      { path: '/admin/plans', label: 'Vendor plans', icon: 'sparkles', area: 'plans' },
      { path: '/admin/listings', label: 'Listing reviews', icon: 'shield-check', area: 'listings' },
      {
        path: '/admin/documents',
        label: 'Document expiry',
        icon: 'file-text',
        area: 'documents',
      },
      {
        path: '/admin/announcements',
        label: 'Announcements',
        icon: 'megaphone',
        area: 'announcements',
      },
      { path: '/admin/partner-sites', label: 'Partner websites', icon: 'link', area: 'websites' },
    ],
  },
  {
    label: 'Guest app',
    items: [
      {
        path: '/admin/homepage',
        label: 'Homepage and coupons',
        icon: 'house',
        area: 'homepage',
      },
    ],
  },
  {
    label: 'Money',
    items: [
      {
        path: '/admin/payments',
        label: 'Payments',
        icon: 'indian-rupee',
        area: 'payments',
        primary: true,
      },
      { path: '/admin/commission', label: 'Commission and tax', icon: 'tag', area: 'commission' },
      { path: '/admin/reports', label: 'Reports', icon: 'chart-column', area: 'reports' },
    ],
  },
  {
    label: 'People',
    items: [
      { path: '/admin/guests', label: 'Guests', icon: 'contact', area: 'guests' },
      { path: '/admin/users', label: 'Users', icon: 'users', area: 'users' },
      {
        path: '/admin/access',
        label: 'Staff permissions',
        icon: 'lock',
        superAdminOnly: true,
      },
      { path: '/admin/activity', label: 'Activity log', icon: 'history', area: 'activity' },
      { path: '/admin/account', label: 'My account', icon: 'key-round' },
    ],
  },
  {
    label: 'Setup',
    items: [{ path: '/admin/settings', label: 'App settings', icon: 'settings', area: 'settings' }],
  },
];

@Component({
  selector: 'app-admin-shell',
  imports: [IconComponent, NgTemplateOutlet, RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <button type="button" class="skip" (click)="main.focus()">Skip to content</button>

    <ng-template #navigation>
      @for (group of groups(); track group.label) {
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
      <p class="role">{{ role() }}</p>
      <nav aria-label="Main"><ng-container [ngTemplateOutlet]="navigation" /></nav>
      <ng-container [ngTemplateOutlet]="account" />
    </aside>

    <header class="top">
      <a class="brand" routerLink="/admin"
        ><img src="/logo/logo-mark-cream.svg" alt="" width="24" height="24" />{{ role() }}</a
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
      @for (item of primary(); track item.path) {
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
  private readonly disputes = inject(DisputesService);
  private readonly reviews = inject(ReviewsService);
  private readonly documents = inject(DocumentsService);
  private readonly plans = inject(PlansService);
  private readonly store = inject(MockStore);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly router = inject(Router);

  protected readonly role = computed(() =>
    this.session.isAdmin() ? 'Super admin' : 'Book Your Hour staff',
  );
  protected readonly groups = computed(() =>
    GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => this.shows(i)) })).filter(
      (g) => g.items.length,
    ),
  );
  protected readonly primary = computed(() =>
    this.groups().flatMap((g) => g.items.filter((i) => i.primary)),
  );
  protected readonly moreOpen = signal(false);
  protected readonly badges = computed<Record<string, number>>(() => ({
    '/admin/registrations': this.vendors.all().filter((v) => v.status === 'pending').length,
    '/admin/listings': this.properties.waiting().length,
    '/admin/disputes': this.disputes.open().length,
    '/admin/reviews': this.reviews.reported().length,
    '/admin/documents': this.documents.alerts().length,
    '/admin/plans': this.plans.requests().length,
  }));
  protected readonly waiting = computed(() =>
    this.groups().some((g) => g.items.some((i) => this.badges()[i.path])),
  );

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
    const page = this.session.isAdmin() ? '/admin/sign-in' : '/sign-in';
    this.session.signOut();
    void this.router.navigateByUrl(page);
  }

  private shows(item: AdminLink): boolean {
    if (item.superAdminOnly) return this.session.isAdmin();
    return !item.area || this.session.can(item.area, 'see');
  }
}
