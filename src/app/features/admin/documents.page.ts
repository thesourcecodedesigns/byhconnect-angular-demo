import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import {
  DOCUMENT_NAMES,
  type ExpiringDocument,
  type ExpiryState,
  expiryText,
} from '../../core/data/documents';
import { DocumentsService } from '../../core/services/documents.service';
import { SessionService } from '../../core/services/session.service';
import { SettingsService } from '../../core/services/settings.service';
import { ToastService } from '../../core/services/toast.service';
import { VendorsService } from '../../core/services/vendors.service';
import { EXPIRY_LABELS } from './admin-labels';

type Tab = 'alerts' | ExpiryState;

/** Licences and leases of every listing, the first to run out at the top. */
@Component({
  selector: 'app-documents-page',
  imports: [DatePipe, RouterLink],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1 i18n>Document expiry</h1>
          <p>
            <ng-container i18n
              >FSSAI licences and leases of listings that have been approved. Alerts start
              {{ settings.all().alertDays }} days before the end date, here and on the vendor’s
              first screen.</ng-container
            >
            @if (session.can('settings', 'see')) {
              <a class="link" routerLink="/admin/settings" i18n
                >Change the {{ settings.all().alertDays }} days</a
              >
            }
          </p>
        </div>
      </div>
      <section class="panel panel--flush">
        <div class="panel-head">
          <div class="row" role="group" aria-label="Show" i18n-aria-label>
            @for (t of tabs(); track t.id) {
              <button
                type="button"
                class="chip"
                [attr.aria-pressed]="tab() === t.id"
                (click)="tab.set(t.id)"
              >
                {{ t.label }} <span class="num">{{ t.count }}</span>
              </button>
            }
          </div>
        </div>
        <table class="table table--cards">
          <thead>
            <tr>
              <th scope="col" i18n>Document</th>
              <th scope="col" i18n>Vendor</th>
              <th scope="col" i18n>End date</th>
              <th scope="col" i18n>Status</th>
              <th scope="col" i18n>Last reminder</th>
              @if (session.can('documents')) {
                <th scope="col"><span class="sr-only" i18n>Remind</span></th>
              }
            </tr>
          </thead>
          <tbody>
            @for (r of rows(); track r.d.key) {
              <tr>
                <td>
                  <strong>{{ names[r.d.type] }}</strong>
                  <div class="small">
                    @if (session.can('listings', 'see')) {
                      <a
                        class="link"
                        [routerLink]="['/admin/listings/properties', r.d.property.id]"
                        >{{ r.d.property.name }}</a
                      >
                    } @else {
                      {{ r.d.property.name }}
                    }
                  </div>
                </td>
                <td>
                  @if (session.can('vendors', 'see')) {
                    <a class="link" [routerLink]="['/admin/vendors', r.d.property.vendorId]">{{
                      r.vendor
                    }}</a>
                  } @else {
                    {{ r.vendor }}
                  }
                </td>
                <td class="num">
                  {{ r.d.expires ? (r.d.expires | date: 'd MMM y') : texts.notGiven }}
                  <div class="small muted">{{ text(r.d) }}</div>
                </td>
                <td>
                  <span class="tag" [class]="labels[r.d.state].tone">{{
                    labels[r.d.state].label
                  }}</span>
                </td>
                <td class="num">
                  @if (r.reminded) {
                    {{ r.reminded | date: 'd MMM, h:mm a' }}
                  } @else {
                    <span class="muted" i18n>Not sent</span>
                  }
                </td>
                @if (session.can('documents')) {
                  <td class="end">
                    @if (r.d.state !== 'ok') {
                      <button
                        type="button"
                        class="btn btn--outline btn--sm"
                        [attr.aria-label]="
                          texts.remindAbout(r.vendor, r.d.property.name, names[r.d.type])
                        "
                        (click)="remind(r.d, r.vendor)"
                      >
                        {{ r.reminded ? texts.remindAgain : texts.remindVendor }}
                      </button>
                    }
                  </td>
                }
              </tr>
            }
          </tbody>
        </table>
        @if (!rows().length) {
          <p class="empty" i18n>Nothing here.</p>
        }
      </section>
      <p class="small muted" i18n>
        A listing stays live after a document ends. To take it offline, open the listing and suspend
        it.
      </p>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentsPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    notGiven: $localize`Not given`,
    remindAbout: (vendor: unknown, name: unknown, type: unknown) =>
      $localize`Remind ${vendor}:vendor: about ${name}:name:, ${type}:type:`,
    remindAgain: $localize`Remind again`,
    remindVendor: $localize`Remind vendor`,
  };

  protected readonly session = inject(SessionService);
  protected readonly settings = inject(SettingsService);
  private readonly service = inject(DocumentsService);
  private readonly vendors = inject(VendorsService);
  private readonly toast = inject(ToastService);

  protected readonly labels = EXPIRY_LABELS;
  protected readonly names = DOCUMENT_NAMES;
  protected readonly text = expiryText;
  protected readonly tab = signal<Tab>('alerts');

  protected readonly tabs = computed(() =>
    (
      [
        ['alerts', $localize`Needs attention`],
        ['expired', EXPIRY_LABELS.expired.label],
        ['soon', EXPIRY_LABELS.soon.label],
        ['missing', EXPIRY_LABELS.missing.label],
        ['ok', EXPIRY_LABELS.ok.label],
      ] as [Tab, string][]
    ).map(([id, label]) => ({ id, label, count: this.list(id).length })),
  );
  protected readonly rows = computed(() =>
    this.list(this.tab()).map((d) => ({
      d,
      vendor: this.vendors.byId(d.property.vendorId)?.businessName ?? '',
      reminded: this.service.remindedAt(d),
    })),
  );

  protected remind(d: ExpiringDocument, vendor: string): void {
    this.toast.show(
      this.service.remind(d)
        ? $localize`Reminder sent to ${vendor}:vendor:`
        : $localize`${vendor}:vendor: cannot sign in, so the reminder was not sent`,
    );
  }

  private list(tab: Tab): ExpiringDocument[] {
    return tab === 'alerts'
      ? this.service.alerts()
      : this.service.all().filter((d) => d.state === tab);
  }
}
