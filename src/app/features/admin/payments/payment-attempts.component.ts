import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { AttemptStatus, PaymentAttempt } from '../../../core/models';
import { AdminBookingsService } from '../../../core/services/admin-bookings.service';
import { PaymentAttemptsService } from '../../../core/services/payment-attempts.service';
import { SessionService } from '../../../core/services/session.service';
import { ToastService } from '../../../core/services/toast.service';
import { InrPipe } from '../../../ui/inr.pipe';
import { StatusTagComponent } from '../../../ui/status-tag.component';
import { ATTEMPT_LABELS } from '../admin-labels';
import { TermPipe } from '../../../ui/term.pipe';

/** Payments that failed or that the bank has not answered yet. */
@Component({
  selector: 'app-payment-attempts',
  imports: [TermPipe, DatePipe, InrPipe, RouterLink, StatusTagComponent],
  template: `
    <section class="panel panel--flush">
      <div class="panel-head">
        <p class="small muted" i18n>
          Payments that did not go through, and those the bank has not answered. If money arrives
          after the booking has ended, it goes back to the guest.
        </p>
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
            <th scope="col" i18n>Booking</th>
            <th scope="col" i18n>Tried</th>
            <th scope="col" i18n>Payment</th>
            <th scope="col" i18n>Booking now</th>
            <th scope="col" class="end" i18n>Amount</th>
            @if (canChange()) {
              <th scope="col"><span class="sr-only" i18n>Actions</span></th>
            }
          </tr>
        </thead>
        <tbody>
          @for (r of rows(); track r.a.id) {
            <tr>
              <td>
                @if (session.can('bookings', 'see')) {
                  <a class="link" [routerLink]="['/admin/bookings', r.booking.id]">{{
                    r.booking.guestName
                  }}</a>
                } @else {
                  {{ r.booking.guestName }}
                }
                <div class="small muted num">{{ r.booking.code }}, {{ r.property.name }}</div>
              </td>
              <td class="num">{{ r.a.at | date: 'd MMM, h:mm a' }}</td>
              <td>
                <span class="tag" [class]="labels[r.a.status].tone">{{
                  labels[r.a.status].label
                }}</span>
                <div class="small muted">
                  {{ r.a.method | term }}{{ r.a.reason ? '. ' + r.a.reason : '' }}
                </div>
              </td>
              <td>
                <app-status-tag
                  [status]="r.booking.status"
                  [kind]="r.booking.kind"
                  viewer="platform"
                />
              </td>
              <td class="end num strong">{{ r.a.amount | inr }}</td>
              @if (canChange()) {
                <td class="end">
                  @if (r.a.status === 'pending') {
                    <button type="button" class="link small" (click)="answer(r.a, true)" i18n>
                      Demo: the bank says paid
                    </button>
                    <button type="button" class="link small" (click)="answer(r.a, false)" i18n>
                      Demo: the bank refuses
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
  `,
  styles: `
    td .link {
      display: block;
      margin-left: auto;
    }
    td:first-child .link {
      display: inline;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentAttemptsComponent {
  protected readonly session = inject(SessionService);
  private readonly service = inject(PaymentAttemptsService);
  private readonly bookings = inject(AdminBookingsService);
  private readonly toast = inject(ToastService);

  protected readonly labels = ATTEMPT_LABELS;
  protected readonly canChange = computed(() => this.session.can('payments'));
  protected readonly tab = signal<AttemptStatus>(
    this.service.pending().length ? 'pending' : 'failed',
  );
  protected readonly tabs = computed(() =>
    (['pending', 'failed', 'sent-back', 'paid'] as AttemptStatus[]).map((id) => ({
      id,
      label: ATTEMPT_LABELS[id].label,
      count: this.service.all().filter((a) => a.status === id).length,
    })),
  );
  protected readonly rows = computed(() =>
    this.service
      .all()
      .filter((a) => a.status === this.tab())
      .flatMap((a) => {
        const row = this.bookings.byId(a.bookingId);
        return row ? [{ a, ...row }] : [];
      }),
  );

  protected answer(a: PaymentAttempt, paid: boolean): void {
    this.service.answer(a.id, paid);
    const now = this.service.all().find((x) => x.id === a.id)!.status;
    this.toast.show(
      {
        paid: $localize`Paid. The booking is confirmed.`,
        'sent-back': $localize`The booking had already ended, so a refund has started.`,
        failed: $localize`The payment failed. The guest can try again while there is time.`,
        pending: $localize`Nothing changed.`,
      }[now],
    );
  }
}
