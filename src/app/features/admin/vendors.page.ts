import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';

import type { PropertyKind, VendorStatus } from '../../core/models';
import { PayoutsService } from '../../core/services/payouts.service';
import { PlansService } from '../../core/services/plans.service';
import { SessionService } from '../../core/services/session.service';
import { VendorsService } from '../../core/services/vendors.service';
import { IconComponent } from '../../ui/icon.component';
import { InrPipe } from '../../ui/inr.pipe';
import { KIND_NAMES, VENDOR_STATUS } from './admin-labels';

type Shown = Exclude<VendorStatus, 'pending' | 'declined'>;

@Component({
  selector: 'app-vendors-page',
  imports: [IconComponent, InrPipe, MatFormFieldModule, MatInputModule, RouterLink],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1 i18n>Vendors</h1>
          <p i18n>Owners of hotels, restaurants and halls. Open one to manage its account.</p>
        </div>
        @if (session.can('vendors')) {
          <a class="btn btn--accent" routerLink="/admin/vendors/new" i18n
            ><app-icon name="plus" />Add a vendor</a
          >
        }
      </div>
      <section class="panel panel--flush">
        <div class="panel-head">
          <div class="row">
            @for (s of statuses(); track s.id) {
              <button
                type="button"
                class="chip"
                [attr.aria-pressed]="status() === s.id"
                (click)="status.set(s.id)"
              >
                {{ s.label }} <span class="num">{{ s.count }}</span>
              </button>
            }
          </div>
          <div class="row" role="group" aria-label="What they list" i18n-aria-label>
            @for (k of kinds; track k) {
              <button
                type="button"
                class="chip"
                [attr.aria-pressed]="kind() === k"
                (click)="kind.set(kind() === k ? null : k)"
              >
                {{ names[k] }}
              </button>
            }
          </div>
          <mat-form-field>
            <mat-label i18n>Search by business, owner, email or city</mat-label>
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
              <th scope="col" i18n>Business</th>
              <th scope="col" i18n>Owner</th>
              <th scope="col" i18n>Listings</th>
              <th scope="col" i18n>Plan</th>
              <th scope="col" i18n>Status</th>
              @if (session.can('payments', 'see')) {
                <th scope="col" class="end" i18n>Owed</th>
              }
            </tr>
          </thead>
          <tbody>
            @for (r of rows(); track r.v.id) {
              <tr>
                <td>
                  <a class="link" [routerLink]="['/admin/vendors', r.v.id]">{{
                    r.v.businessName
                  }}</a>
                  <div class="small muted">{{ r.v.city }}</div>
                </td>
                <td>
                  {{ r.v.ownerName }}
                  <div class="small muted">{{ r.v.ownerEmail }}</div>
                </td>
                <td i18n>{{ r.live }} live of {{ r.total }}</td>
                <td>
                  {{ plans.of(r.v).name }}
                  @if (r.v.status === 'active' && r.v.planRequest) {
                    <span class="tag tag--wait" i18n>Asked to change</span>
                  }
                </td>
                <td>
                  <span class="tag" [class]="labels[r.v.status].tone">{{
                    labels[r.v.status].label
                  }}</span>
                </td>
                @if (session.can('payments', 'see')) {
                  <td class="end num">{{ r.owed | inr }}</td>
                }
              </tr>
            }
          </tbody>
        </table>
        @if (!rows().length) {
          <p class="empty" i18n>No vendors match.</p>
        }
      </section>
    </div>
  `,
  styles: `
    mat-form-field {
      max-width: 26rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VendorsPage {
  protected readonly session = inject(SessionService);
  private readonly service = inject(VendorsService);
  private readonly payouts = inject(PayoutsService);
  protected readonly plans = inject(PlansService);

  protected readonly labels = VENDOR_STATUS;
  protected readonly names = KIND_NAMES;
  protected readonly kinds = Object.keys(KIND_NAMES) as PropertyKind[];
  protected readonly status = signal<Shown>('active');
  protected readonly kind = signal<PropertyKind | null>(null);
  protected readonly search = signal('');

  protected readonly statuses = computed(() =>
    (['active', 'suspended', 'removed'] as Shown[]).map((id) => ({
      id,
      label: VENDOR_STATUS[id].label,
      count: this.service.all().filter((v) => v.status === id).length,
    })),
  );

  protected readonly rows = computed(() => {
    const words = this.search().trim().toLowerCase();
    const kind = this.kind();
    return this.service
      .all()
      .filter(
        (v) =>
          v.status === this.status() &&
          (!kind || v.kinds.includes(kind)) &&
          `${v.businessName} ${v.ownerName} ${v.ownerEmail} ${v.city}`
            .toLowerCase()
            .includes(words),
      )
      .map((v) => {
        const listings = this.service.propertiesOf(v.id);
        return {
          v,
          total: listings.length,
          live: listings.filter((p) => p.status === 'live').length,
          owed: this.payouts
            .balances()
            .filter((b) => b.vendor.id === v.id)
            .reduce((sum, b) => sum + b.toPay, 0),
        };
      })
      .sort((a, b) => a.v.businessName.localeCompare(b.v.businessName));
  });
}
