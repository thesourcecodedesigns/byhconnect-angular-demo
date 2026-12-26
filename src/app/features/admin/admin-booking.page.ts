import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';

import { stepNow } from '../../core/data/cancellation';
import { moneyState, refundable } from '../../core/data/money-state';
import type { Dispute, DisputeTopic } from '../../core/models';
import { AdminBookingsService, type Correction } from '../../core/services/admin-bookings.service';
import { BookingsService } from '../../core/services/bookings.service';
import { DisputesService } from '../../core/services/disputes.service';
import { FeesService } from '../../core/services/fees.service';
import { GuestsService } from '../../core/services/guests.service';
import { PaymentAttemptsService } from '../../core/services/payment-attempts.service';
import { SessionService } from '../../core/services/session.service';
import { SettingsService } from '../../core/services/settings.service';
import { ToastService } from '../../core/services/toast.service';
import { BookingWhenPipe, KIND_TEXT } from '../../ui/booking-text';
import { BookingMoneyComponent } from '../../ui/booking-money.component';
import { CancelStepsComponent } from '../../ui/cancel-steps.component';
import { IconComponent } from '../../ui/icon.component';
import { InrPipe, inr } from '../../ui/inr.pipe';
import { RefundTrackComponent } from '../../ui/refund-track.component';
import { StatusTagComponent } from '../../ui/status-tag.component';
import { ATTEMPT_LABELS, DISPUTE_TOPICS, MONEY_LABELS } from './admin-labels';
import { RefundFieldComponent } from './refund-field.component';
import { TermPipe } from '../../ui/term.pipe';

type Panel = 'correct' | 'cancel' | 'refund' | 'case';

@Component({
  selector: 'app-admin-booking-page',
  imports: [
    TermPipe,
    BookingMoneyComponent,
    BookingWhenPipe,
    CancelStepsComponent,
    DatePipe,
    IconComponent,
    InrPipe,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    RefundFieldComponent,
    RefundTrackComponent,
    RouterLink,
    StatusTagComponent,
  ],
  templateUrl: './admin-booking.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminBookingPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    askedToStay: $localize`The guest asked to stay longer. The property has not answered yet.`,
    payingToStay: $localize`The property accepted a longer visit. The guest has not paid for it yet.`,
    settled: $localize`Settled`,
    open: $localize`Open`,
    theGuestChangedThis: $localize`The guest changed this from an earlier booking.`,
    theGuestChangedThis2: $localize`The guest changed this to a new booking, and the payment moved with it.`,
    earlier: $localize`earlier`,
    newText: $localize`new`,
    checkIn: $localize`Check-in`,
    date: $localize`Date`,
    declined: $localize`Declined`,
    cancelled: $localize`Cancelled`,
  };

  readonly id = input.required<string>();

  protected readonly service = inject(AdminBookingsService);
  protected readonly bookings = inject(BookingsService);
  protected readonly session = inject(SessionService);
  private readonly payments = inject(PaymentAttemptsService);
  private readonly disputes = inject(DisputesService);
  private readonly fees = inject(FeesService);
  private readonly settings = inject(SettingsService);
  private readonly guests = inject(GuestsService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly text = KIND_TEXT;
  protected readonly moneyLabels = MONEY_LABELS;
  protected readonly topics = DISPUTE_TOPICS;
  protected readonly attemptLabels = ATTEMPT_LABELS;
  protected readonly attempts = computed(() => this.payments.ofBooking(this.id()));

  protected readonly row = computed(() => this.service.byId(this.id()));
  private readonly booking = computed(() => this.row()!.booking);
  protected readonly guest = computed(
    () => this.guests.all().find((g) => g.id === this.booking().guestId) ?? null,
  );
  protected readonly state = computed(() => moneyState(this.booking()));
  protected readonly most = computed(() => refundable(this.booking()));
  protected readonly share = computed(() => this.fees.split(this.row()!.vendor.id, this.booking()));
  protected readonly cases = computed(() =>
    this.session.can('disputes', 'see') ? this.disputes.ofBooking(this.id()) : [],
  );
  protected readonly hasOpenCase = computed(() => this.cases().some((d) => !d.outcome));
  protected readonly policy = computed(() => {
    const { booking, property } = this.row()!;
    const policy = this.settings.policyOf(property, booking);
    if (booking.kind === 'ticket') return $localize`Ticket rules: ${policy.text}:policy:.`;
    return $localize`The property’s policy is ${policy.name.toLowerCase()}:name:: ${policy.text}:policy:.`;
  });

  protected readonly steps = computed(() =>
    this.settings.cancelSteps(this.row()!.property, this.booking()),
  );

  /** The form that is open. One at a time. */
  protected readonly panel = signal<Panel | null>(null);
  protected readonly amount = signal(0);
  protected readonly reason = signal('');
  protected readonly from = signal<Dispute['from']>('guest');
  protected readonly topic = signal<DisputeTopic>('Problem at the property');
  protected readonly draft = signal<Correction>({
    guestName: '',
    guestPhone: '',
    guests: 1,
    start: '',
    end: '',
    time: null,
  });
  protected readonly draftProblem = computed(() =>
    this.service.correctionProblem(this.booking(), this.draft()),
  );
  protected readonly amountProblem = computed(() =>
    this.amount() === 0 ? null : this.service.refundProblem(this.booking(), this.amount()),
  );

  protected open(panel: Panel): void {
    const { guestName, guestPhone, guests, start, end, time } = this.booking();
    this.draft.set({ guestName, guestPhone, guests, start, end, time });
    // A cancellation starts at what the policy gives back today.
    this.amount.set(panel === 'cancel' && this.most() ? stepNow(this.steps()).back : this.most());
    this.reason.set('');
    this.panel.set(panel);
  }

  protected edit(patch: Partial<Correction>): void {
    this.draft.update((d) => {
      const next = { ...d, ...patch };
      return this.booking().kind === 'stay' ? next : { ...next, end: next.start };
    });
  }

  protected saveCorrection(): void {
    this.done(this.service.correct(this.id(), this.draft()), $localize`Booking corrected`);
  }

  protected cancel(): void {
    const amount = this.amount();
    this.done(
      this.service.cancel(this.id(), amount, this.reason().trim()),
      amount
        ? $localize`Booking cancelled and ${inr(amount)}:amount: refunded`
        : $localize`Booking cancelled`,
    );
  }

  protected refund(): void {
    const amount = this.amount();
    this.done(
      this.service.refund(this.id(), amount, this.reason().trim()),
      $localize`${inr(amount)}:amount: refunded to ${this.booking().guestName}:guestName:`,
    );
  }

  protected openCase(): void {
    const id = this.disputes.create({
      bookingId: this.id(),
      from: this.from(),
      topic: this.topic(),
      text: this.reason().trim(),
      asked: 0,
    });
    void this.router.navigate(['/admin/disputes', id]);
  }

  protected setVisit(status: 'completed' | 'no-show'): void {
    this.service.setVisit(this.id(), status);
    this.toast.show(
      status === 'completed'
        ? $localize`Changed to a finished visit`
        : $localize`Changed to a no-show`,
    );
  }

  private done(problem: string | null, message: string): void {
    this.toast.show(problem ?? message);
    if (!problem) this.panel.set(null);
  }
}
