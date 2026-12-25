import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { MockStore } from '../../core/data/mock-store';
import { today } from '../../core/dates';
import type { AreaId } from '../../core/models';
import { ActivityService } from '../../core/services/activity.service';
import { DisputesService } from '../../core/services/disputes.service';
import { DocumentsService } from '../../core/services/documents.service';
import { PayoutsService } from '../../core/services/payouts.service';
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
import type { IconName } from '../../ui/icons';
import { IconComponent } from '../../ui/icon.component';
import { inr } from '../../ui/inr.pipe';
import { ActivityListComponent } from './activity-list.component';

@Component({
  selector: 'app-overview-page',
  imports: [ActivityListComponent, DatePipe, IconComponent, RouterLink],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1 i18n>Overview</h1>
          <p i18n>{{ day | date: 'EEEE, d MMMM' }}, across every vendor.</p>
        </div>
        @if (session.can('vendors')) {
          <a class="btn btn--accent" routerLink="/admin/vendors/new" i18n
            ><app-icon name="plus" />Add a vendor</a
          >
        }
      </div>
      @if (stats().length) {
        <dl class="stats">
          @for (s of stats(); track s.label) {
            <div>
              <dt>{{ s.label }}</dt>
              <dd class="num">{{ s.value }}</dd>
              <p>{{ s.hint }}</p>
            </div>
          }
        </dl>
      } @else {
        <p class="notice">
          <app-icon name="lock" />
          <span i18n>Nothing is open to you yet. Ask a super admin to give you permissions.</span>
        </p>
      }
      <div [class.cols-main]="session.can('activity', 'see')">
        @if (session.can('activity', 'see')) {
          <section class="panel panel--flush">
            <div class="panel-head">
              <h2 i18n>Latest activity</h2>
              <a class="link small" routerLink="/admin/activity" i18n>See all</a>
            </div>
            <app-activity-list [entries]="latest()" />
          </section>
        }
        <section class="panel panel--flush">
          <h2 i18n>Waiting for you</h2>
          <ul class="list">
            @for (t of tasks(); track t.text) {
              <li>
                <app-icon [name]="t.icon" />
                <a class="link grow" [routerLink]="t.link" [queryParams]="{ open: t.open }">{{
                  t.text
                }}</a>
              </li>
            } @empty {
              <li class="muted" i18n>Nothing is waiting for you.</li>
            }
          </ul>
        </section>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OverviewPage {
  protected readonly session = inject(SessionService);
  private readonly disputes = inject(DisputesService);
  private readonly reviews = inject(ReviewsService);
  private readonly documents = inject(DocumentsService);
  private readonly vendors = inject(VendorsService);
  private readonly translations = inject(TranslationsService);
  private readonly properties = inject(PropertiesService);
  private readonly payouts = inject(PayoutsService);
  private readonly plans = inject(PlansService);
  private readonly support = inject(SupportService);
  private readonly privacy = inject(PrivacyService);
  private readonly refunds = inject(RefundTracksService);
  private readonly attempts = inject(PaymentAttemptsService);
  private readonly activity = inject(ActivityService);
  private readonly bookings = inject(MockStore).select('bookings');

  protected readonly day = today();
  protected readonly latest = computed(() => this.activity.all().slice(0, 8));

  private readonly pending = computed(
    () => this.vendors.all().filter((v) => v.status === 'pending').length,
  );
  private readonly toPay = computed(
    () => this.payouts.balances().filter((b) => b.toPay > 0).length,
  );

  protected readonly stats = computed(() => {
    const vendors = this.vendors.all();
    const money = this.payouts.totals();
    const listings = this.properties.all();
    const made = this.bookings().filter((b) => b.start === this.day && b.status !== 'cancelled');
    const all: { area: AreaId; label: string; value: string | number; hint: string }[] = [
      {
        area: 'vendors',
        label: $localize`Active vendors`,
        value: vendors.filter((v) => v.status === 'active').length,
        hint: $localize`${this.pending()}:pending: waiting for approval`,
      },
      {
        area: 'listings',
        label: $localize`Live listings`,
        value: listings.filter((p) => p.status === 'live').length,
        hint: $localize`${this.properties.waiting().length}:count: to review`,
      },
      {
        area: 'bookings',
        label: $localize`Arrivals today`,
        value: made.length,
        hint: $localize`rooms, tables, spaces and tickets`,
      },
      {
        area: 'commission',
        label: $localize`Commission earned`,
        value: inr(money.earned),
        hint: $localize`${inr(money.expected)}:amount: still to come`,
      },
      {
        area: 'payments',
        label: $localize`Owed to vendors`,
        value: inr(money.toPay),
        hint: $localize`after commission and GST`,
      },
    ];
    return all.filter((s) => this.session.can(s.area, 'see'));
  });

  protected readonly tasks = computed(() => {
    const out: { icon: IconName; text: string; link: string; open?: string }[] = [];
    const add = (
      area: AreaId,
      n: number,
      icon: IconName,
      link: string,
      one: string,
      many: string,
      open?: string,
    ) => {
      if (n && this.session.can(area, 'see'))
        out.push({ icon, link, open, text: `${n} ${n === 1 ? one : many}` });
    };
    add(
      'vendors',
      this.pending(),
      'circle-check',
      '/admin/registrations',
      $localize`new registration to check`,
      $localize`new registrations to check`,
    );
    add(
      'plans',
      this.plans.requests().length,
      'sparkles',
      '/admin/plans',
      $localize`plan request to answer`,
      $localize`plan requests to answer`,
    );
    add(
      'disputes',
      this.disputes.open().length,
      'flag',
      '/admin/disputes',
      $localize`refund or dispute to decide`,
      $localize`refunds and disputes to decide`,
    );
    add(
      'support',
      this.support.toAnswer().length,
      'message-square',
      '/admin/tickets',
      $localize`support ticket to answer`,
      $localize`support tickets to answer`,
    );
    add(
      'payments',
      this.refunds.toCheck().length,
      'triangle-alert',
      '/admin/payments',
      $localize`refund stuck at the bank`,
      $localize`refunds stuck at the bank`,
      'refunds',
    );
    add(
      'payments',
      this.attempts.pending().length,
      'clock',
      '/admin/payments',
      $localize`payment waiting for the bank`,
      $localize`payments waiting for the bank`,
      'attempts',
    );
    add(
      'guests',
      this.privacy.requests().length,
      'contact',
      '/admin/account-requests',
      $localize`account to delete`,
      $localize`accounts to delete`,
    );
    add(
      'listings',
      this.properties.waiting().length,
      'shield-check',
      '/admin/listings',
      $localize`listing to review`,
      $localize`listings to review`,
    );
    add(
      'reviews',
      this.reviews.reported().length,
      'star',
      '/admin/reviews',
      $localize`reported review to check`,
      $localize`reported reviews to check`,
    );
    add(
      'documents',
      this.documents.alerts().length,
      'file-text',
      '/admin/documents',
      $localize`licence or lease to follow up`,
      $localize`licences and leases to follow up`,
    );
    add(
      'payments',
      this.toPay(),
      'indian-rupee',
      '/admin/payments',
      $localize`property to pay out`,
      $localize`properties to pay out`,
    );
    add(
      'translations',
      this.translations.waiting().length,
      'languages',
      '/admin/translations',
      $localize`translation to approve`,
      $localize`translations to approve`,
    );
    return out;
  });
}
