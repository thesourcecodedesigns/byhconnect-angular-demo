import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { Dispute } from '../../core/models';
import { AdminBookingsService } from '../../core/services/admin-bookings.service';
import { DisputesService } from '../../core/services/disputes.service';
import { SessionService } from '../../core/services/session.service';
import { InrPipe } from '../../ui/inr.pipe';
import { TermPipe } from '../../ui/term.pipe';

type Tab = 'open' | 'settled' | 'refunds';

@Component({
  selector: 'app-disputes-page',
  imports: [TermPipe, DatePipe, InrPipe, RouterLink],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1 i18n>Refunds and disputes</h1>
          <p i18n>
            Requests and complaints from guests and vendors, the oldest first. To add one, open the
            booking and choose “Open a case”.
          </p>
        </div>
      </div>
      <dl class="stats">
        <div>
          <dt i18n>Open cases</dt>
          <dd class="num">{{ service.open().length }}</dd>
          <p i18n>need a decision</p>
        </div>
        <div>
          <dt i18n>Refunds asked for</dt>
          <dd class="num">{{ asked() | inr }}</dd>
          <p i18n>in open cases</p>
        </div>
        <div>
          <dt i18n>Refunded by you</dt>
          <dd class="num">{{ returned() | inr }}</dd>
          <p i18n>by Book Your Hour so far</p>
        </div>
      </dl>
      <section class="panel panel--flush">
        <div class="panel-head">
          <div class="row" role="group" aria-label="View" i18n-aria-label>
            @for (t of tabs; track t.id) {
              <button
                type="button"
                class="chip"
                [attr.aria-pressed]="tab() === t.id"
                (click)="tab.set(t.id)"
              >
                {{ t.label }}
              </button>
            }
          </div>
        </div>
        @if (tab() === 'refunds') {
          <table class="table table--cards">
            <thead>
              <tr>
                <th scope="col" i18n>Guest</th>
                <th scope="col" i18n>Reason</th>
                <th scope="col" i18n>Refunded by</th>
                <th scope="col" i18n>From the vendor</th>
                <th scope="col" class="end" i18n>Amount</th>
              </tr>
            </thead>
            <tbody>
              @for (r of refunds(); track r.refund.id) {
                <tr>
                  <td>
                    @if (session.can('bookings', 'see')) {
                      <a class="link" [routerLink]="['/admin/bookings', r.refund.bookingId]">{{
                        r.row?.booking?.guestName
                      }}</a>
                    } @else {
                      {{ r.row?.booking?.guestName }}
                    }
                    <div class="small muted">{{ r.row?.property?.name }}</div>
                  </td>
                  <td>{{ r.refund.reason }}</td>
                  <td>
                    {{ r.refund.by }}
                    <div class="small muted num">{{ r.refund.at | date: 'd MMM y' }}</div>
                  </td>
                  <td>
                    @if (!r.refund.takeBack) {
                      <span class="muted" i18n>Not paid out yet</span>
                    } @else if (r.refund.takenBackIn) {
                      <span class="muted" i18n>{{ r.refund.takeBack | inr }} taken back</span>
                    } @else {
                      <span class="tag tag--wait" i18n
                        >{{ r.refund.takeBack | inr }} off the next payout</span
                      >
                    }
                  </td>
                  <td class="end num strong">{{ r.refund.amount | inr }}</td>
                </tr>
              }
            </tbody>
          </table>
          @if (!refunds().length) {
            <p class="empty" i18n>No refunds yet.</p>
          }
        } @else {
          <ul class="list">
            @for (r of cases(); track r.d.id) {
              <li>
                <div class="grow">
                  <a class="link" [routerLink]="['/admin/disputes', r.d.id]">{{
                    r.d.topic | term
                  }}</a>
                  <p class="small" i18n>
                    {{ who(r.d) }}, {{ r.row?.booking?.guestName }} at {{ r.row?.property?.name }}
                  </p>
                  <p class="small muted" i18n>
                    {{ r.d.code }}, opened {{ r.d.openedAt | date: 'd MMM' }}
                  </p>
                </div>
                @if (r.d.outcome; as o) {
                  <span class="tag" [class.tag--good]="o.refund">{{
                    o.refund ? texts.refunded(o.refund | inr) : texts.noRefund
                  }}</span>
                } @else if (r.d.asked) {
                  <span class="num strong" i18n>{{ r.d.asked | inr }} asked</span>
                }
              </li>
            } @empty {
              <li class="empty">
                {{ tab() === 'open' ? texts.noOpenCases : texts.noSettledCasesYet }}
              </li>
            }
          </ul>
        }
      </section>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DisputesPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    refunded: (amount: unknown) => $localize`${amount}:amount: refunded`,
    noRefund: $localize`No refund`,
    noOpenCases: $localize`No open cases.`,
    noSettledCasesYet: $localize`No settled cases yet.`,
  };

  protected readonly service = inject(DisputesService);
  protected readonly session = inject(SessionService);
  private readonly bookings = inject(AdminBookingsService);

  protected readonly tabs: { id: Tab; label: string }[] = [
    { id: 'open', label: $localize`Needs a decision` },
    { id: 'settled', label: $localize`Settled` },
    { id: 'refunds', label: $localize`Refund history` },
  ];
  protected readonly tab = signal<Tab>('open');
  protected readonly asked = computed(() =>
    this.service.open().reduce((sum, d) => sum + d.asked, 0),
  );
  protected readonly returned = computed(() =>
    this.bookings.refunds().reduce((sum, r) => sum + r.amount, 0),
  );
  protected readonly cases = computed(() =>
    (this.tab() === 'settled' ? this.service.settled() : this.service.open()).map((d) => ({
      d,
      row: this.bookings.byId(d.bookingId),
    })),
  );
  protected readonly refunds = computed(() =>
    this.bookings.refunds().map((refund) => ({
      refund,
      row: this.bookings.byId(refund.bookingId),
    })),
  );

  protected who(d: Dispute): string {
    return d.from === 'guest'
      ? $localize`From the guest`
      : $localize`From the property about the guest`;
  }
}
