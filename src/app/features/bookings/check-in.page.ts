import {
  ChangeDetectionStrategy,
  Component,
  type OnInit,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';

import { billOf, toCollect } from '../../core/data/bill';
import { drinksLeft } from '../../core/data/drinks';
import { arrivalProblem, codeFromQr } from '../../core/data/gate';
import { isSeated } from '../../core/data/reference.data';
import { countOf } from '../../core/data/app-settings';
import { today } from '../../core/dates';
import type { Booking } from '../../core/models';
import { BookingsService } from '../../core/services/bookings.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { BookingWhenPipe, KIND_TEXT, sharedIdText } from '../../ui/booking-text';
import { ConfirmService } from '../../ui/confirm.service';
import { IconComponent } from '../../ui/icon.component';
import { InrPipe, inr } from '../../ui/inr.pipe';
import { StatusTagComponent } from '../../ui/status-tag.component';
import { ClockPipe } from '../../ui/time.pipe';
import { CollectService } from './collect.service';
import { DrinksOrderComponent } from './drinks-order.component';
import { MoveTableService } from './move-table.service';
import { QrScannerComponent } from './qr-scanner.component';
import { TermPipe } from '../../ui/term.pipe';

/** What the last scan did, shown large enough to read at a busy gate. */
interface Outcome {
  tone: 'good' | 'wait' | 'bad';
  title: string;
  text: string;
  /** The group has only just come in, so staff confirm that it leaves. */
  ask?: boolean;
}

@Component({
  selector: 'app-check-in-page',
  imports: [
    TermPipe,
    BookingWhenPipe,
    ClockPipe,
    DrinksOrderComponent,
    IconComponent,
    InrPipe,
    MatFormFieldModule,
    MatInputModule,
    QrScannerComponent,
    RouterLink,
    StatusTagComponent,
  ],
  templateUrl: './check-in.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CheckInPage implements OnInit {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    scanTheTicketTo: $localize`Scan the ticket to see the drinks ordered with it. This does not check anyone in or out.`,
    scanTheQrCode: $localize`Scan the QR code on the guest’s phone, or type the code under it.`,
    dates: $localize`Dates`,
    time: $localize`Time`,
    toCollect: (drinks: unknown) => $localize`${drinks}:drinks: to collect`,
    allCollected: $localize`All collected`,
    matchTheSharedId: $localize`Match the shared ID with the original.`,
    checkTheGovernmentPhoto: $localize`Check the government photo ID of the person who booked.`,
    matchTheSharedId2: $localize`Match the shared ID with the original, and check a photo ID for every other adult.`,
    checkAGovernmentPhoto: $localize`Check a government photo ID for every adult.`,
    drinksStillToCollect: $localize`Drinks still to collect`,
    expectedToday: $localize`Expected today`,
    nobodyInsideIsWaiting: $localize`Nobody inside is waiting for drinks.`,
    everyoneExpectedTodayHas: $localize`Everyone expected today has arrived.`,
  };

  /** From the address bar, so other pages can open a booking here. */
  readonly code = input<string>();
  /** Demo only: treat that code as if the camera had just read it. */
  readonly scan = input<string>();

  protected readonly session = inject(SessionService);
  private readonly service = inject(BookingsService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly router = inject(Router);
  protected readonly collect = inject(CollectService);
  protected readonly tables = inject(MoveTableService);

  /** The bar scans the same code as the gate, but a scan there must not let anyone in or out. */
  protected readonly at = signal<'gate' | 'counter'>('gate');
  protected readonly sellsTickets = computed(() => {
    const kind = this.session.property()?.kind;
    return kind === 'hall' || isSeated(kind);
  });
  protected readonly atCounter = computed(() => this.sellsTickets() && this.at() === 'counter');
  protected readonly outcome = signal<Outcome | null>(null);
  protected readonly icons = { good: 'circle-check', wait: 'clock', bad: 'ban' } as const;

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

  /** Who is still to come or, at the drinks counter, who still has drinks to collect. */
  protected readonly expected = computed(() =>
    this.service
      .mine()
      .filter((b) =>
        this.atCounter()
          ? b.status === 'checked-in' && drinksLeft(b.drinks) > 0
          : b.start === this.day && b.status === 'confirmed',
      ),
  );

  /** Why this booking cannot be checked in now, or null when it can. */
  protected readonly problem = computed(() => {
    const b = this.booking();
    return b && b.status !== 'checked-in' ? arrivalProblem(b, this.day) : null;
  });
  protected readonly idText = sharedIdText;
  protected readonly drinksLeft = drinksLeft;

  ngOnInit(): void {
    const code = this.code();
    if (!this.scan() || !code) return;
    this.scanned(code);
    // Opening this page again from the history must not scan the ticket once more.
    void this.router.navigate([], { queryParams: { code }, replaceUrl: true });
  }

  protected unit(b: Booking): string {
    return this.service.unitName(b);
  }

  protected standAt(place: 'gate' | 'counter'): void {
    this.at.set(place);
    this.outcome.set(null);
  }

  /** At the gate, a ticket checks the group in or out at once. Everything else opens for staff. */
  protected scanned(text: string): void {
    const code = codeFromQr(text);
    if (!code) {
      this.find('');
      this.outcome.set({
        tone: 'bad',
        title: $localize`Not a booking code`,
        text: $localize`This QR code does not come from the Book Your Hour app.`,
      });
      return;
    }
    this.find(code);
    const b = this.booking();
    if (b?.kind !== 'ticket' || this.atCounter()) return;
    const scan = this.service.scanTicket(b.id);
    const group = countOf(b.guests, $localize`guest`);
    if (scan === 'enter') {
      const drinks = drinksLeft(b.drinks);
      this.outcome.set({
        tone: 'good',
        title: $localize`Checked in: ${group}:group:`,
        text: drinks
          ? $localize`Let the whole group in. ${countOf(drinks, $localize`drink`)}:drinks: to collect at the counter.`
          : $localize`Let the whole group in.`,
      });
    } else if (scan === 'leave') {
      this.outcome.set({
        tone: 'good',
        title: $localize`Checked out: ${group}:group:`,
        text: $localize`This ticket is used up. The group cannot come back in with it.`,
      });
    } else if (scan === 'ask') {
      this.outcome.set({
        tone: 'wait',
        title: $localize`Checked in a moment ago`,
        text: $localize`Is the group leaving already? After check-out, this ticket cannot be used again.`,
        ask: true,
      });
    } else {
      this.outcome.set({
        tone: 'bad',
        title: $localize`Do not let this group in`,
        text: scan.problem,
      });
    }
  }

  protected find(code: string): void {
    this.outcome.set(null);
    this.entered.set(code);
    this.searched.set(code.trim());
  }

  protected finish(b: Booking): void {
    this.outcome.set(null);
    void this.collect.finish(b);
  }

  protected arrive(b: Booking): void {
    this.service.checkIn(b.id);
    this.toast.show(`${b.guestName} ${KIND_TEXT[b.kind].arrived}`);
  }

  protected async noShow(b: Booking): Promise<void> {
    const ok = await this.confirm.ask({
      title: $localize`Mark ${b.guestName}:guestName: as a no-show?`,
      body: {
        stay: $localize`The room goes back on sale and the cancellation policy applies.`,
        table: $localize`The table becomes free and the ${inr(b.amount)}:amount: hold is kept.`,
        space: $localize`The space becomes free and the advance is kept.`,
        ticket: $localize`The tickets are not refunded and the seats stay sold.`,
      }[b.kind],
      action: $localize`Mark as no-show`,
      danger: true,
    });
    if (!ok) return;
    this.service.noShow(b.id);
    this.toast.show($localize`Marked as a no-show`);
  }
}
