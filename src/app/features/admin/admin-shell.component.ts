import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterOutlet } from '@angular/router';

import type { AreaId } from '../../core/models';
import { DisputesService } from '../../core/services/disputes.service';
import { DocumentsService } from '../../core/services/documents.service';
import { PaymentAttemptsService } from '../../core/services/payment-attempts.service';
import { PlansService } from '../../core/services/plans.service';
import { PrivacyService } from '../../core/services/privacy.service';
import { PropertiesService } from '../../core/services/properties.service';
import { RefundTracksService } from '../../core/services/refund-tracks.service';
import { ReviewsService } from '../../core/services/reviews.service';
import { SessionService } from '../../core/services/session.service';
import { SupportService } from '../../core/services/support.service';
import { TranslationsService } from '../../core/services/translations.service';
import { VendorsService } from '../../core/services/vendors.service';
import { AppShellComponent } from '../../shell/app-shell.component';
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
    label: $localize`Every day`,
    items: [
      { path: '/admin', label: $localize`Overview`, icon: 'layout-grid', primary: true },
      {
        path: '/admin/registrations',
        label: $localize`New registrations`,
        icon: 'circle-check',
        area: 'vendors',
      },
      {
        path: '/admin/bookings',
        label: $localize`All bookings`,
        icon: 'calendar-days',
        area: 'bookings',
        primary: true,
      },
      {
        path: '/admin/disputes',
        label: $localize`Refunds & disputes`,
        icon: 'flag',
        area: 'disputes',
      },
      {
        path: '/admin/tickets',
        label: $localize`Support tickets`,
        icon: 'message-square',
        area: 'support',
      },
      { path: '/admin/reviews', label: $localize`Guest reviews`, icon: 'star', area: 'reviews' },
    ],
  },
  {
    label: $localize`Business`,
    items: [
      {
        path: '/admin/vendors',
        label: $localize`Vendors`,
        icon: 'building-2',
        area: 'vendors',
        primary: true,
      },
      { path: '/admin/plans', label: $localize`Vendor plans`, icon: 'sparkles', area: 'plans' },
      {
        path: '/admin/listings',
        label: $localize`Listing reviews`,
        icon: 'shield-check',
        area: 'listings',
      },
      {
        path: '/admin/documents',
        label: $localize`Document expiry`,
        icon: 'file-text',
        area: 'documents',
      },
      {
        path: '/admin/announcements',
        label: $localize`Announcements`,
        icon: 'megaphone',
        area: 'announcements',
      },
      {
        path: '/admin/partner-sites',
        label: $localize`Partner websites`,
        icon: 'link',
        area: 'websites',
      },
    ],
  },
  {
    label: $localize`Guest app`,
    items: [
      {
        path: '/admin/homepage',
        label: $localize`Homepage and coupons`,
        icon: 'house',
        area: 'homepage',
      },
      {
        path: '/admin/tokens',
        label: $localize`Tokens and scratch cards`,
        icon: 'ticket',
        area: 'tokens',
      },
      {
        path: '/admin/notifications',
        label: $localize`Guest notifications`,
        icon: 'bell',
        area: 'notifications',
      },
      {
        path: '/admin/translations',
        label: $localize`Translations`,
        icon: 'languages',
        area: 'translations',
      },
      { path: '/admin/help', label: $localize`Help and legal pages`, icon: 'info', area: 'help' },
    ],
  },
  {
    label: $localize`Money`,
    items: [
      {
        path: '/admin/payments',
        label: $localize`Payments`,
        icon: 'indian-rupee',
        area: 'payments',
        primary: true,
      },
      {
        path: '/admin/commission',
        label: $localize`Commission and tax`,
        icon: 'tag',
        area: 'commission',
      },
      { path: '/admin/reports', label: $localize`Reports`, icon: 'chart-column', area: 'reports' },
    ],
  },
  {
    label: $localize`People`,
    items: [
      { path: '/admin/guests', label: $localize`Guests`, icon: 'contact', area: 'guests' },
      {
        path: '/admin/account-requests',
        label: $localize`Account requests`,
        icon: 'trash-2',
        area: 'guests',
      },
      { path: '/admin/users', label: $localize`Users`, icon: 'users', area: 'users' },
      {
        path: '/admin/access',
        label: $localize`Staff permissions`,
        icon: 'lock',
        superAdminOnly: true,
      },
      {
        path: '/admin/activity',
        label: $localize`Activity log`,
        icon: 'history',
        area: 'activity',
      },
      { path: '/admin/account', label: $localize`My account`, icon: 'key-round' },
    ],
  },
  {
    label: $localize`Setup`,
    items: [
      {
        path: '/admin/settings',
        label: $localize`App settings`,
        icon: 'settings',
        area: 'settings',
      },
      { path: '/admin/theme', label: $localize`Theme`, icon: 'palette', area: 'settings' },
    ],
  },
];

@Component({
  selector: 'app-admin-shell',
  imports: [AppShellComponent, IconComponent, MatTooltipModule, RouterOutlet],
  template: `
    <ng-template #role let-slim="slim">
      <p
        class="role"
        [class.slim]="slim"
        [matTooltip]="roleName()"
        matTooltipPosition="right"
        [matTooltipDisabled]="!slim"
      >
        @if (slim) {
          <app-icon name="shield-check" />
        }
        <span [class.sr-only]="slim">{{ roleName() }}</span>
      </p>
    </ng-template>
    <app-shell [groups]="groups()" [badges]="badges()" [context]="role"
      ><router-outlet
    /></app-shell>
  `,
  styles: `
    :host {
      display: block;
    }
    .role {
      padding: 0.375rem 0.75rem;
      border: 1px solid color-mix(in srgb, var(--byh-text-side) 28%, transparent);
      border-radius: var(--byh-radius-md);
      font-size: var(--byh-text-sm);
      font-weight: 600;
    }
    .role.slim {
      display: grid;
      place-items: center;
      min-height: 2.75rem;
      padding: 0;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminShellComponent {
  private readonly session = inject(SessionService);
  private readonly vendors = inject(VendorsService);
  private readonly properties = inject(PropertiesService);
  private readonly disputes = inject(DisputesService);
  private readonly reviews = inject(ReviewsService);
  private readonly documents = inject(DocumentsService);
  private readonly plans = inject(PlansService);
  private readonly support = inject(SupportService);
  private readonly privacy = inject(PrivacyService);
  private readonly refunds = inject(RefundTracksService);
  private readonly attempts = inject(PaymentAttemptsService);

  private readonly translations = inject(TranslationsService);

  protected readonly roleName = computed(() =>
    this.session.isAdmin() ? $localize`Super admin` : $localize`Book Your Hour staff`,
  );
  protected readonly groups = computed(() =>
    GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => this.shows(i)) })).filter(
      (g) => g.items.length,
    ),
  );
  protected readonly badges = computed<Record<string, number>>(() => ({
    '/admin/registrations': this.vendors.all().filter((v) => v.status === 'pending').length,
    '/admin/listings': this.properties.waiting().length,
    '/admin/disputes': this.disputes.open().length,
    '/admin/tickets': this.support.toAnswer().length,
    '/admin/account-requests': this.privacy.requests().length,
    '/admin/payments': this.refunds.toCheck().length + this.attempts.pending().length,
    '/admin/reviews': this.reviews.reported().length,
    '/admin/documents': this.documents.alerts().length,
    '/admin/translations': this.translations.waiting().length,
    '/admin/plans': this.plans.requests().length,
  }));

  private shows(item: AdminLink): boolean {
    if (item.superAdminOnly) return this.session.isAdmin();
    return !item.area || this.session.can(item.area, 'see');
  }
}
