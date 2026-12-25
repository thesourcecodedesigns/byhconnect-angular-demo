import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';

import { refundable } from '../../core/data/money-state';
import { AdminBookingsService } from '../../core/services/admin-bookings.service';
import { BookingsService } from '../../core/services/bookings.service';
import { DisputesService } from '../../core/services/disputes.service';
import { SessionService } from '../../core/services/session.service';
import { SettingsService } from '../../core/services/settings.service';
import { ToastService } from '../../core/services/toast.service';
import { BookingWhenPipe } from '../../ui/booking-text';
import { IconComponent } from '../../ui/icon.component';
import { InrPipe, inr } from '../../ui/inr.pipe';
import { StatusTagComponent } from '../../ui/status-tag.component';
import { RefundFieldComponent } from './refund-field.component';
import { TermPipe } from '../../ui/term.pipe';

@Component({
  selector: 'app-dispute-page',
  imports: [
    TermPipe,
    BookingWhenPipe,
    DatePipe,
    IconComponent,
    InrPipe,
    MatFormFieldModule,
    MatInputModule,
    RefundFieldComponent,
    RouterLink,
    StatusTagComponent,
  ],
  template: `
    @if (dispute(); as d) {
      <div class="page">
        <div class="page-head">
          <div>
            <h1>{{ d.topic | term }}</h1>
            <p i18n>Case {{ d.code }}, opened {{ d.openedAt | date: 'd MMM y, h:mm a' }}</p>
          </div>
          <span class="tag" [class]="d.outcome ? 'tag--good' : 'tag--wait'">{{
            d.outcome ? texts.settled : texts.needsADecision
          }}</span>
        </div>
        <div class="cols-main">
          <div class="stack" style="gap: 1.5rem">
            <section class="panel">
              <h2>{{ d.from === 'guest' ? texts.whatTheGuestSays : texts.whatThePropertySays }}</h2>
              <p class="said">{{ d.text }}</p>
              @if (d.asked) {
                <p class="strong" i18n>Asks for a refund of {{ d.asked | inr }}</p>
              }
            </section>

            @if (d.outcome; as o) {
              <section class="panel">
                <h2 i18n>Decision</h2>
                <p class="strong">
                  {{ o.refund ? texts.refundedToTheGuest(o.refund | inr) : texts.noRefund }}
                </p>
                <p class="said">{{ o.text }}</p>
                <p class="small muted">{{ o.by }}, {{ o.at | date: 'd MMM y, h:mm a' }}</p>
              </section>
            } @else if (canChange()) {
              <form class="panel" (submit)="$event.preventDefault(); settle()">
                <h2 i18n>Settle this case</h2>
                @if (most()) {
                  <app-refund-field
                    [most]="most()"
                    [asked]="d.asked"
                    [none]="true"
                    [(amount)]="amount"
                  />
                  @if (row()?.booking?.payoutId) {
                    <p class="notice">
                      <app-icon name="info" /><span i18n
                        >The property has already been paid for this visit. A refund comes off its
                        next payout.</span
                      >
                    </p>
                  }
                } @else {
                  <p class="notice">
                    <app-icon name="info" /><span i18n
                      >Nothing from this booking is left in the app, so it can only be settled
                      without a refund.</span
                    >
                  </p>
                }
                <mat-form-field>
                  <mat-label i18n>Decision, shared with both sides</mat-label>
                  <textarea
                    matInput
                    rows="3"
                    maxlength="600"
                    [value]="text()"
                    (input)="text.set($any($event.target).value)"
                  ></textarea>
                </mat-form-field>
                @if (stillOpen()) {
                  <p class="small muted" i18n>
                    This does not cancel the booking. To cancel it, open the booking first.
                  </p>
                }
                <div>
                  <button type="submit" class="btn" [disabled]="!text().trim() || !!problem()">
                    {{
                      amount() && !problem()
                        ? texts.refundAndSettle(money(amount()))
                        : texts.settleWithoutARefund
                    }}
                  </button>
                </div>
              </form>
            }

            <section class="panel">
              <h2 i18n>Notes</h2>
              <p class="small muted" i18n>Only Book Your Hour sees these.</p>
              @if (d.notes.length) {
                <ol class="stack">
                  @for (n of d.notes; track $index) {
                    <li>
                      <p class="said">{{ n.text }}</p>
                      <p class="small muted">{{ n.by }}, {{ n.at | date: 'd MMM, h:mm a' }}</p>
                    </li>
                  }
                </ol>
              }
              @if (canChange()) {
                <form class="stack" (submit)="$event.preventDefault(); addNote()">
                  <mat-form-field>
                    <mat-label i18n>Add a note</mat-label>
                    <textarea
                      matInput
                      rows="2"
                      maxlength="600"
                      [value]="note()"
                      (input)="note.set($any($event.target).value)"
                    ></textarea>
                  </mat-form-field>
                  <div>
                    <button type="submit" class="btn btn--outline" [disabled]="!note().trim()" i18n>
                      Save note
                    </button>
                  </div>
                </form>
              }
            </section>
          </div>

          @if (row(); as r) {
            <section class="panel">
              <h2 i18n>Booking</h2>
              <dl class="facts">
                <dt i18n>Guest</dt>
                <dd>
                  {{ r.booking.guestName }}
                  <div class="small muted num">{{ r.booking.guestPhone }}</div>
                </dd>
                <dt i18n>Property</dt>
                <dd>
                  {{ r.property.name }}
                  <div class="small muted num">{{ r.property.basic.mobile }}</div>
                </dd>
                <dt i18n>Visit</dt>
                <dd>{{ r.booking | bookingWhen }}</dd>
                <dt i18n>Booked</dt>
                <dd>{{ bookings.unitName(r.booking) }}</dd>
                <dt i18n>Status</dt>
                <dd>
                  <app-status-tag
                    [status]="r.booking.status"
                    [kind]="r.booking.kind"
                    viewer="platform"
                  />
                </dd>
                <dt i18n>Total</dt>
                <dd class="num">{{ r.booking.amount | inr }}</dd>
                <dt i18n>Left in the app</dt>
                <dd class="num">{{ most() | inr }}</dd>
                <dt i18n>Policy</dt>
                <dd>{{ policy() }}</dd>
              </dl>
              @if (session.can('bookings', 'see')) {
                <a class="btn btn--outline" [routerLink]="['/admin/bookings', r.booking.id]" i18n
                  >Open the booking</a
                >
              }
            </section>
          }
        </div>
      </div>
    } @else {
      <div class="page">
        <h1 i18n>Case not found</h1>
        <p><a class="link" routerLink="/admin/disputes" i18n>All cases</a></p>
      </div>
    }
  `,
  styles: `
    .said {
      max-width: 65ch;
      white-space: pre-line;
      overflow-wrap: anywhere;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DisputePage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    settled: $localize`Settled`,
    needsADecision: $localize`Needs a decision`,
    whatTheGuestSays: $localize`What the guest says`,
    whatThePropertySays: $localize`What the property says`,
    refundedToTheGuest: (amount: unknown) => $localize`${amount}:amount: refunded to the guest`,
    noRefund: $localize`No refund`,
    refundAndSettle: (amount: unknown) => $localize`Refund ${amount}:amount: and settle`,
    settleWithoutARefund: $localize`Settle without a refund`,
  };

  readonly id = input.required<string>();

  private readonly service = inject(DisputesService);
  private readonly adminBookings = inject(AdminBookingsService);
  private readonly settings = inject(SettingsService);
  private readonly toast = inject(ToastService);
  protected readonly bookings = inject(BookingsService);
  protected readonly session = inject(SessionService);
  protected readonly money = inr;

  protected readonly canChange = computed(() => this.session.can('disputes'));
  protected readonly dispute = computed(() => this.service.byId(this.id()));
  protected readonly row = computed(() => this.adminBookings.byId(this.dispute()?.bookingId ?? ''));
  protected readonly most = computed(() => {
    const b = this.row()?.booking;
    return b ? refundable(b) : 0;
  });
  protected readonly stillOpen = computed(() => {
    const b = this.row()?.booking;
    return !!b && this.adminBookings.canCancel(b);
  });
  protected readonly policy = computed(() => {
    const { booking, property } = this.row()!;
    return this.settings.policyOf(property, booking).text;
  });

  /** Starts at what was asked, as far as the payment allows. */
  protected readonly amount = linkedSignal(() => Math.min(this.dispute()?.asked ?? 0, this.most()));
  protected readonly text = signal('');
  protected readonly note = signal('');
  protected readonly problem = computed(() => {
    const b = this.row()?.booking;
    return b && this.amount() !== 0 ? this.adminBookings.refundProblem(b, this.amount()) : null;
  });

  protected settle(): void {
    const amount = this.amount();
    const problem = this.service.settle(this.id(), amount, this.text().trim());
    this.toast.show(
      problem ??
        (amount
          ? $localize`${inr(amount)}:amount: refunded and the case is settled`
          : $localize`Case settled`),
    );
  }

  protected addNote(): void {
    this.service.addNote(this.id(), this.note().trim());
    this.note.set('');
  }
}
