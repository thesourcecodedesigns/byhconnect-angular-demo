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

import { billOf, toCollect } from '../../core/data/bill';
import { today } from '../../core/dates';
import type { Booking } from '../../core/models';
import { BookingsService } from '../../core/services/bookings.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { BookingWhenPipe, KIND_TEXT } from '../../ui/booking-text';
import { ConfirmService } from '../../ui/confirm.service';
import { IconComponent } from '../../ui/icon.component';
import { InrPipe, inr } from '../../ui/inr.pipe';
import { StatusTagComponent } from '../../ui/status-tag.component';
import { ClockPipe } from '../../ui/time.pipe';

@Component({
  selector: 'app-check-in-page',
  imports: [
    BookingWhenPipe,
    ClockPipe,
    IconComponent,
    InrPipe,
    MatFormFieldModule,
    MatInputModule,
    RouterLink,
    StatusTagComponent,
  ],
  templateUrl: './check-in.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CheckInPage {
  /** From the address bar, so other pages can open a booking here. */
  readonly code = input<string>();

  protected readonly session = inject(SessionService);
  private readonly service = inject(BookingsService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly entered = linkedSignal(() => this.code() ?? '');
  protected readonly searched = linkedSignal(() => this.code() ?? '');
  protected readonly booking = computed(() =>
    this.searched() ? this.service.byCode(this.searched()) : undefined,
  );
  protected readonly pending = computed(() => {
    const b = this.booking();
    return (b && toCollect(b) && billOf(b).pending) || 0;
  });
  protected readonly day = today();
  protected readonly text = KIND_TEXT;
  protected readonly limit = signal(25);

  protected readonly expected = computed(() =>
    this.service.mine().filter((b) => b.start === this.day && b.status === 'confirmed'),
  );

  /** Why this booking cannot be checked in now, or null when it can. */
  protected readonly problem = computed(() => {
    const b = this.booking();
    if (!b || b.status !== 'confirmed') return null;
    if (b.start > this.day) return 'This booking is for a later date.';
    if (b.kind === 'stay' ? b.end <= this.day : b.start < this.day)
      return 'This booking is for an earlier date.';
    return null;
  });

  protected unit(b: Booking): string {
    return this.service.unitName(b);
  }

  protected find(code: string): void {
    this.entered.set(code);
    this.searched.set(code.trim());
  }

  protected arrive(b: Booking): void {
    this.service.checkIn(b.id);
    this.toast.show(`${b.guestName} ${KIND_TEXT[b.kind].arrived}`);
  }

  protected async noShow(b: Booking): Promise<void> {
    const ok = await this.confirm.ask({
      title: `Mark ${b.guestName} as a no-show?`,
      body: {
        stay: 'The room goes back on sale and the cancellation policy applies.',
        table: `The table becomes free and the ${inr(b.amount)} hold is kept.`,
        space: 'The space becomes free and the advance is kept.',
        ticket: 'The tickets are not refunded and the seats stay sold.',
      }[b.kind],
      action: 'Mark as no-show',
      danger: true,
    });
    if (!ok) return;
    this.service.noShow(b.id);
    this.toast.show('Marked as a no-show');
  }
}
