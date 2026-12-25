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

import { TICKET_REFUNDS } from '../../core/data/event-rules';
import { refundable } from '../../core/data/money-state';
import { CANCELLATION_POLICIES } from '../../core/data/reference.data';
import { AdminBookingsService } from '../../core/services/admin-bookings.service';
import { BookingsService } from '../../core/services/bookings.service';
import { DisputesService } from '../../core/services/disputes.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { BookingWhenPipe } from '../../ui/booking-text';
import { IconComponent } from '../../ui/icon.component';
import { InrPipe, inr } from '../../ui/inr.pipe';
import { StatusTagComponent } from '../../ui/status-tag.component';
import { RefundFieldComponent } from './refund-field.component';

@Component({
  selector: 'app-dispute-page',
  imports: [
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
            <a class="link small" routerLink="/admin/disputes">All cases</a>
            <h1>{{ d.topic }}</h1>
            <p>Case {{ d.code }}, opened {{ d.openedAt | date: 'd MMM y, h:mm a' }}</p>
          </div>
          <span class="tag" [class]="d.outcome ? 'tag--good' : 'tag--wait'">{{
            d.outcome ? 'Settled' : 'Needs a decision'
          }}</span>
        </div>
        <div class="cols-main">
          <div class="stack" style="gap: 1.5rem">
            <section class="panel">
              <h2>{{ d.from === 'guest' ? 'What the guest says' : 'What the property says' }}</h2>
              <p class="said">{{ d.text }}</p>
              @if (d.asked) {
                <p class="strong">Asks for a refund of {{ d.asked | inr }}</p>
              }
            </section>

            @if (d.outcome; as o) {
              <section class="panel">
                <h2>Decision</h2>
                <p class="strong">
                  {{ o.refund ? (o.refund | inr) + ' refunded to the guest' : 'No refund' }}
                </p>
                <p class="said">{{ o.text }}</p>
                <p class="small muted">{{ o.by }}, {{ o.at | date: 'd MMM y, h:mm a' }}</p>
              </section>
            } @else if (canChange()) {
              <form class="panel" (submit)="$event.preventDefault(); settle()">
                <h2>Settle this case</h2>
                @if (most()) {
                  <app-refund-field
                    [most]="most()"
                    [asked]="d.asked"
                    [none]="true"
                    [(amount)]="amount"
                  />
                  @if (row()?.booking?.payoutId) {
                    <p class="notice">
                      <app-icon name="info" /><span
                        >The property has already been paid for this visit. A refund comes off its
                        next payout.</span
                      >
                    </p>
                  }
                } @else {
                  <p class="notice">
                    <app-icon name="info" /><span
                      >Nothing from this booking is left in the app, so it can only be settled
                      without a refund.</span
                    >
                  </p>
                }
                <mat-form-field>
                  <mat-label>Decision, shared with both sides</mat-label>
                  <textarea
                    matInput
                    rows="3"
                    maxlength="600"
                    [value]="text()"
                    (input)="text.set($any($event.target).value)"
                  ></textarea>
                </mat-form-field>
                @if (stillOpen()) {
                  <p class="small muted">
                    This does not cancel the booking. To cancel it, open the booking first.
                  </p>
                }
                <div>
                  <button type="submit" class="btn" [disabled]="!text().trim() || !!problem()">
                    {{
                      amount() && !problem()
                        ? 'Refund ' + money(amount()) + ' and settle'
                        : 'Settle without a refund'
                    }}
                  </button>
                </div>
              </form>
            }

            <section class="panel">
              <h2>Notes</h2>
              <p class="small muted">Only Book Your Hour sees these.</p>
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
                    <mat-label>Add a note</mat-label>
                    <textarea
                      matInput
                      rows="2"
                      maxlength="600"
                      [value]="note()"
                      (input)="note.set($any($event.target).value)"
                    ></textarea>
                  </mat-form-field>
                  <div>
                    <button type="submit" class="btn btn--outline" [disabled]="!note().trim()">
                      Save note
                    </button>
                  </div>
                </form>
              }
            </section>
          </div>

          @if (row(); as r) {
            <section class="panel">
              <h2>Booking</h2>
              <dl class="facts">
                <dt>Guest</dt>
                <dd>
                  {{ r.booking.guestName }}
                  <div class="small muted num">{{ r.booking.guestPhone }}</div>
                </dd>
                <dt>Property</dt>
                <dd>
                  {{ r.property.name }}
                  <div class="small muted num">{{ r.property.basic.mobile }}</div>
                </dd>
                <dt>Visit</dt>
                <dd>{{ r.booking | bookingWhen }}</dd>
                <dt>Booked</dt>
                <dd>{{ bookings.unitName(r.booking) }}</dd>
                <dt>Status</dt>
                <dd>
                  <app-status-tag
                    [status]="r.booking.status"
                    [kind]="r.booking.kind"
                    viewer="platform"
                  />
                </dd>
                <dt>Total</dt>
                <dd class="num">{{ r.booking.amount | inr }}</dd>
                <dt>Left in the app</dt>
                <dd class="num">{{ most() | inr }}</dd>
                <dt>Policy</dt>
                <dd>{{ policy() }}</dd>
              </dl>
              @if (session.can('bookings', 'see')) {
                <a class="btn btn--outline" [routerLink]="['/admin/bookings', r.booking.id]"
                  >Open the booking</a
                >
              }
            </section>
          }
        </div>
      </div>
    } @else {
      <div class="page">
        <h1>Case not found</h1>
        <p><a class="link" routerLink="/admin/disputes">All cases</a></p>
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
  readonly id = input.required<string>();

  private readonly service = inject(DisputesService);
  private readonly adminBookings = inject(AdminBookingsService);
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
    if (booking.kind === 'ticket') return TICKET_REFUNDS;
    return CANCELLATION_POLICIES.find((c) => c.id === property.policies.cancellation)![
      property.kind
    ];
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
      problem ?? (amount ? `${inr(amount)} refunded and the case is settled` : 'Case settled'),
    );
  }

  protected addNote(): void {
    this.service.addNote(this.id(), this.note().trim());
    this.note.set('');
  }
}
