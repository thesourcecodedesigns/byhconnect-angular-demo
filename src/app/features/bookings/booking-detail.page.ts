import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';

import { countOf } from '../../core/data/app-settings';
import { toCollect } from '../../core/data/bill';
import { daysBetween, today } from '../../core/dates';
import type { Booking } from '../../core/models';
import { BookingsService } from '../../core/services/bookings.service';
import { EngagementService } from '../../core/services/engagement.service';
import { EventsService } from '../../core/services/events.service';
import { SessionService } from '../../core/services/session.service';
import { SettingsService } from '../../core/services/settings.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../ui/confirm.service';
import { IconComponent } from '../../ui/icon.component';
import { QrCodeComponent } from '../../ui/qr-code.component';
import { BookingWhenPipe, KIND_TEXT, sharedIdText } from '../../ui/booking-text';
import { InrPipe, inr } from '../../ui/inr.pipe';
import { StatusTagComponent } from '../../ui/status-tag.component';
import { ClockPipe } from '../../ui/time.pipe';
import { keptInApp, refundable } from '../../core/data/money-state';
import { BookingMoneyComponent } from '../../ui/booking-money.component';
import { CancelStepsComponent } from '../../ui/cancel-steps.component';
import { qrText } from '../../core/data/gate';
import { FAIL_REASONS, PaymentAttemptsService } from '../../core/services/payment-attempts.service';
import { RefundTrackComponent } from '../../ui/refund-track.component';
import { GuestChangesComponent } from './guest-changes.component';
import { GuestDemoComponent } from './guest-demo.component';
import { DrinksOrderComponent } from './drinks-order.component';
import { MoveTableService } from './move-table.service';
import { CollectService } from './collect.service';
import { downloadVoucher } from './voucher';
import { TermPipe } from '../../ui/term.pipe';

@Component({
  selector: 'app-booking-detail-page',
  imports: [
    TermPipe,
    BookingMoneyComponent,
    BookingWhenPipe,
    CancelStepsComponent,
    ClockPipe,
    DatePipe,
    DrinksOrderComponent,
    GuestChangesComponent,
    GuestDemoComponent,
    IconComponent,
    InrPipe,
    MatFormFieldModule,
    MatInputModule,
    QrCodeComponent,
    RefundTrackComponent,
    RouterLink,
    StatusTagComponent,
  ],
  templateUrl: './booking-detail.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookingDetailPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    night: $localize`night`,
    nights: $localize`nights`,
    removedBecauseTheVisit: $localize`Removed, because the visit was long ago`,
    declined: $localize`Declined`,
    cancelled: $localize`Cancelled`,
    checkIn: $localize`Check-in`,
    date: $localize`Date`,
    theseDatesAreFree: $localize`These dates are free. The price stays the same.`,
    enterTheFoodBill: $localize`Enter the food bill`,
    recordThePayment: $localize`Record the payment`,
    qrCodeOfBooking: (code: unknown) => $localize`QR code of booking ${code}:code:`,
  };

  readonly id = input.required<string>();

  protected readonly session = inject(SessionService);
  private readonly service = inject(BookingsService);
  private readonly events = inject(EventsService);
  private readonly engagement = inject(EngagementService);
  private readonly settings = inject(SettingsService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly router = inject(Router);

  private readonly attempts = inject(PaymentAttemptsService);

  protected readonly booking = computed(() => this.service.byId(this.id()));
  protected readonly unit = computed(() =>
    this.booking() ? this.service.unitName(this.booking()!) : '',
  );
  protected readonly eventId = computed(
    () => this.events.show(this.booking()?.showId ?? '')?.eventId ?? '',
  );
  protected readonly nights = computed(() =>
    daysBetween(this.booking()!.start, this.booking()!.end),
  );
  protected readonly day = today();
  protected readonly text = KIND_TEXT;
  protected readonly hours = (n: number) => countOf(n, $localize`hour`);
  protected readonly idText = sharedIdText;
  protected readonly qrText = qrText;
  protected readonly tables = inject(MoveTableService);

  protected readonly policy = computed(
    () => this.settings.policyOf(this.session.property()!, this.booking()).text,
  );
  /** Only while the guest can still cancel. */
  protected readonly cancelSteps = computed(() =>
    this.canCancel() ? this.settings.cancelSteps(this.session.property()!, this.booking()!) : null,
  );
  protected readonly paid = computed(() => refundable(this.booking()!));
  protected readonly canCollect = computed(() => {
    const b = this.booking()!;
    return ['checked-in', 'completed'].includes(b.status) && toCollect(b);
  });
  protected readonly collect = inject(CollectService);

  protected readonly canCancel = computed(() =>
    ['confirmed', 'awaiting-payment'].includes(this.booking()!.status),
  );
  protected readonly canChange = computed(
    () =>
      this.booking()!.status === 'confirmed' &&
      !this.booking()!.change &&
      this.booking()!.kind !== 'ticket',
  );

  /** The change form, or null while it is closed. */
  protected readonly draft = signal<{ start: string; end: string; time: string | null } | null>(
    null,
  );
  protected readonly draftProblem = computed(() => {
    const d = this.draft();
    const b = this.booking();
    if (!d || !b) return null;
    if (d.start === b.start && d.end === b.end && d.time === b.time)
      return $localize`Choose a different date or time.`;
    return this.service.changeProblem(b, d.start, d.end, d.time);
  });

  protected accept(b: Booking): void {
    const { payTime } = this.settings.rules(this.session.property()!, b);
    this.service.accept(b.id);
    this.toast.show(
      b.payment === 'prepaid'
        ? payTime.enabled
          ? $localize`Accepted. The guest now has ${countOf(payTime.hours, $localize`hour`)}:payHours: to pay.`
          : $localize`Accepted. The guest can pay until the booking ends.`
        : $localize`Accepted and confirmed`,
    );
  }

  protected async decline(b: Booking): Promise<void> {
    const reason = await this.confirm.ask({
      title: $localize`Decline ${b.guestName}:guestName:’s booking?`,
      body: $localize`The room goes back on sale and the guest is told. They have not been charged.`,
      action: $localize`Decline booking`,
      danger: true,
      reasons: [
        $localize`Rooms not available`,
        $localize`Guest request cannot be met`,
        $localize`Property closed on these dates`,
      ],
    });
    if (!reason) return;
    this.service.decline(b.id, reason);
    this.toast.show($localize`Booking declined`);
  }

  protected async cancel(b: Booking): Promise<void> {
    const refund =
      b.paymentStatus === 'paid'
        ? $localize`The guest gets a full refund of ${inr(keptInApp(b))}:amount:.`
        : $localize`The guest has not paid anything.`;
    const reason = await this.confirm.ask({
      title: $localize`Cancel ${b.guestName}:guestName:’s booking?`,
      body: $localize`${refund}:refund: This cannot be undone.`,
      action: $localize`Cancel booking`,
      keep: $localize`Keep booking`,
      danger: true,
      reasons: [
        $localize`Maintenance problem`,
        $localize`Overbooked on another site`,
        $localize`Property closed`,
        $localize`The guest asked us to cancel`,
      ],
    });
    if (!reason) return;
    this.service.cancel(b.id, reason);
    this.toast.show($localize`Booking cancelled`);
  }

  protected markPaid(b: Booking): void {
    this.service.markPaid(b.id);
    this.toast.show($localize`Payment received. The booking is confirmed.`);
  }

  /** Why the latest payment did not go through, or null when it did. */
  protected readonly lastFailure = computed(() => {
    const [last] = this.attempts.ofBooking(this.id());
    return last?.status === 'failed' ? last.reason : null;
  });

  protected failPayment(b: Booking): void {
    this.attempts.fail(b.id, FAIL_REASONS[this.attempts.ofBooking(b.id).length % 4]);
    this.toast.show(
      $localize`The payment failed. The guest can try again until the time runs out.`,
    );
  }

  protected message(b: Booking): void {
    const conversation = this.engagement.conversationFor(b.id, b.guestName);
    void this.router.navigate(['/messages'], { queryParams: { chat: conversation } });
  }

  protected startChange(b: Booking): void {
    this.draft.set({ start: b.start, end: b.end, time: b.time });
  }

  protected editDraft(patch: Partial<{ start: string; end: string; time: string }>): void {
    this.draft.update((d) => {
      const next = { ...d!, ...patch };
      return this.booking()!.kind === 'stay' ? next : { ...next, end: next.start };
    });
  }

  protected propose(b: Booking): void {
    this.service.proposeChange(b.id, this.draft()!);
    this.draft.set(null);
    this.toast.show($localize`Change sent. The booking stays as it is until the guest agrees.`);
  }

  protected withdraw(b: Booking): void {
    this.service.withdrawChange(b.id);
    this.toast.show($localize`Proposed change withdrawn`);
  }

  protected agree(b: Booking): void {
    this.toast.show(
      this.service.agreeChange(b.id) ?? $localize`The guest agreed. The booking is updated.`,
    );
  }

  protected voucher(b: Booking): void {
    downloadVoucher(b, this.unit(), this.session.property()!);
  }
}
