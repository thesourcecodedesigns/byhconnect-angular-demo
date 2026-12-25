import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { MockStore } from '../../core/data/mock-store';
import { today } from '../../core/dates';
import { ActivityService } from '../../core/services/activity.service';
import { PayoutsService } from '../../core/services/payouts.service';
import { PropertiesService } from '../../core/services/properties.service';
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
          <h1>Overview</h1>
          <p>{{ day | date: 'EEEE, d MMMM' }}, across every vendor.</p>
        </div>
        <a class="btn btn--accent" routerLink="/admin/vendors/new"
          ><app-icon name="plus" />Add a vendor</a
        >
      </div>
      <dl class="stats">
        @for (s of stats(); track s.label) {
          <div>
            <dt>{{ s.label }}</dt>
            <dd class="num">{{ s.value }}</dd>
            <p>{{ s.hint }}</p>
          </div>
        }
      </dl>
      <div class="cols-main">
        <section class="panel panel--flush">
          <div class="panel-head">
            <h2>Latest activity</h2>
            <a class="link small" routerLink="/admin/activity">See all</a>
          </div>
          <app-activity-list [entries]="latest()" />
        </section>
        <section class="panel panel--flush">
          <h2>Waiting for you</h2>
          <ul class="list">
            @for (t of tasks(); track t.link) {
              <li>
                <app-icon [name]="t.icon" />
                <a class="link grow" [routerLink]="t.link">{{ t.text }}</a>
              </li>
            } @empty {
              <li class="muted">Nothing is waiting for you.</li>
            }
          </ul>
        </section>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OverviewPage {
  private readonly vendors = inject(VendorsService);
  private readonly properties = inject(PropertiesService);
  private readonly payouts = inject(PayoutsService);
  private readonly activity = inject(ActivityService);
  private readonly bookings = inject(MockStore).select('bookings');

  protected readonly day = today();
  protected readonly latest = computed(() => this.activity.all().slice(0, 8));

  private readonly pending = computed(
    () => this.vendors.all().filter((v) => v.status === 'pending').length,
  );
  private readonly toPay = computed(
    () => this.payouts.balances().filter((b) => b.sums.owed > 0).length,
  );

  protected readonly stats = computed(() => {
    const vendors = this.vendors.all();
    const money = this.payouts.totals();
    const listings = this.properties.all();
    const made = this.bookings().filter((b) => b.start === this.day && b.status !== 'cancelled');
    return [
      {
        label: 'Active vendors',
        value: vendors.filter((v) => v.status === 'active').length,
        hint: `${this.pending()} waiting for approval`,
      },
      {
        label: 'Live listings',
        value: listings.filter((p) => p.status === 'live').length,
        hint: `${this.properties.waiting().length} to review`,
      },
      { label: 'Arrivals today', value: made.length, hint: 'rooms, tables, spaces and tickets' },
      { label: 'Owed to vendors', value: inr(money.owed), hint: 'before commission and tax' },
    ];
  });

  protected readonly tasks = computed(() => {
    const out: { icon: IconName; text: string; link: string }[] = [];
    const add = (n: number, icon: IconName, link: string, one: string, many: string) => {
      if (n) out.push({ icon, link, text: `${n} ${n === 1 ? one : many}` });
    };
    add(
      this.pending(),
      'flag',
      '/admin/registrations',
      'new registration to check',
      'new registrations to check',
    );
    add(
      this.properties.waiting().length,
      'shield-check',
      '/admin/listings',
      'listing to review',
      'listings to review',
    );
    add(
      this.toPay(),
      'indian-rupee',
      '/admin/payments',
      'property to pay out',
      'properties to pay out',
    );
    return out;
  });
}
