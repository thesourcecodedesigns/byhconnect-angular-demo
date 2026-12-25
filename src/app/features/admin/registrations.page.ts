import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { Vendor } from '../../core/models';
import { VendorsService } from '../../core/services/vendors.service';
import { KIND_NAMES } from './admin-labels';
import { VendorActions } from './vendor-actions';

@Component({
  selector: 'app-registrations-page',
  imports: [DatePipe, RouterLink],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>New registrations</h1>
          <p>Businesses that asked to join. They can sign in and add listings once you approve.</p>
        </div>
      </div>
      <section class="panel panel--flush">
        <h2>Waiting for approval</h2>
        <ul class="list">
          @for (v of pending(); track v.id) {
            <li>
              <div class="grow">
                <a class="link" [routerLink]="['/admin/vendors', v.id]">{{ v.businessName }}</a>
                <p class="small">{{ v.ownerName }}, {{ v.ownerEmail }}, {{ v.mobile }}</p>
                <p class="small muted">
                  {{ kindText(v) }} in {{ v.city }}. Registered
                  {{ v.registeredAt | date: 'd MMM, h:mm a' }}.
                </p>
                @if (v.note) {
                  <p class="small">“{{ v.note }}”</p>
                }
              </div>
              @if (actions.allowed()) {
                <div class="row">
                  <button type="button" class="btn btn--sm" (click)="actions.approve(v)">
                    Approve<span class="sr-only"> {{ v.businessName }}</span>
                  </button>
                  <button
                    type="button"
                    class="btn btn--danger btn--sm"
                    (click)="actions.decline(v)"
                  >
                    Decline<span class="sr-only"> {{ v.businessName }}</span>
                  </button>
                </div>
              }
            </li>
          } @empty {
            <li class="empty">No registrations are waiting.</li>
          }
        </ul>
      </section>
      @if (declined().length) {
        <section class="panel panel--flush">
          <h2>Declined</h2>
          <ul class="list">
            @for (v of declined(); track v.id) {
              <li>
                <div class="grow">
                  <a class="link" [routerLink]="['/admin/vendors', v.id]">{{ v.businessName }}</a>
                  <p class="small muted">{{ v.reason }}</p>
                </div>
                @if (actions.allowed()) {
                  <button
                    type="button"
                    class="btn btn--outline btn--sm"
                    (click)="actions.approve(v)"
                  >
                    Approve after all
                  </button>
                }
              </li>
            }
          </ul>
        </section>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegistrationsPage {
  protected readonly actions = inject(VendorActions);
  private readonly vendors = inject(VendorsService);

  /** Oldest first, so nobody waits longer than they need to. */
  protected readonly pending = computed(() =>
    this.vendors
      .all()
      .filter((v) => v.status === 'pending')
      .sort((a, b) => a.registeredAt.localeCompare(b.registeredAt)),
  );
  protected readonly declined = computed(() =>
    this.vendors.all().filter((v) => v.status === 'declined'),
  );

  protected kindText(v: Vendor): string {
    return v.kinds.map((k) => KIND_NAMES[k]).join(', ');
  }
}
