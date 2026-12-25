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

import { type MoneyState, paidInApp } from '../../core/data/money-state';
import type { Booking, Payout } from '../../core/models';
import { type Balance, PayoutsService } from '../../core/services/payouts.service';
import { PropertiesService } from '../../core/services/properties.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { VendorsService } from '../../core/services/vendors.service';
import { ConfirmService } from '../../ui/confirm.service';
import { InrPipe, inr } from '../../ui/inr.pipe';
import { MONEY_LABELS } from './admin-labels';
import { PaymentAttemptsComponent } from './payments/payment-attempts.component';
import { RefundTracksComponent } from './payments/refund-tracks.component';

type Tab = 'balances' | 'transactions' | 'attempts' | 'refunds' | 'payouts';

@Component({
  selector: 'app-admin-payments-page',
  imports: [
    DatePipe,
    InrPipe,
    MatFormFieldModule,
    MatInputModule,
    PaymentAttemptsComponent,
    RefundTracksComponent,
    RouterLink,
  ],
  templateUrl: './admin-payments.page.html',
  styles: `
    .cell-label {
      display: none;
      font-weight: 400;
      color: var(--byh-text-secondary);
    }
    .nowrap {
      white-space: nowrap;
    }
    @media (max-width: 47.99rem) {
      .owed td:nth-child(-n + 2) {
        grid-column: 1 / -1;
      }
      .cell-label {
        display: inline;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminPaymentsPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    noneOnFile: $localize`None on file`,
    booking: $localize`booking`,
    bookings: $localize`bookings`,
  };

  /** A tab to start on, from the address. */
  readonly open = input<string>();

  protected readonly service = inject(PayoutsService);
  protected readonly session = inject(SessionService);
  private readonly properties = inject(PropertiesService);
  private readonly vendors = inject(VendorsService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  protected readonly tabs: { id: Tab; label: string }[] = [
    { id: 'balances', label: $localize`Owed to vendors` },
    { id: 'transactions', label: $localize`Guest payments` },
    { id: 'attempts', label: $localize`Failed and pending` },
    { id: 'refunds', label: $localize`Refunds` },
    { id: 'payouts', label: $localize`Payout history` },
  ];
  protected readonly tab = linkedSignal<Tab>(
    () => this.tabs.find((t) => t.id === this.open())?.id ?? 'balances',
  );
  protected readonly labels = MONEY_LABELS;
  protected readonly states = Object.keys(MONEY_LABELS) as MoneyState[];
  protected readonly paidInApp = paidInApp;
  protected readonly methods: Record<Booking['payment'], string> = {
    prepaid: $localize`Prepaid`,
    hold: $localize`Table hold`,
    advance: $localize`Advance`,
    'at-property': $localize`At the property`,
  };
  protected readonly state = signal<MoneyState | null>(null);
  protected readonly search = signal('');
  protected readonly limit = signal(25);

  protected readonly stats = computed(() => {
    const t = this.service.totals();
    return [
      {
        label: $localize`Taken in the app`,
        value: t.takenInApp,
        hint: $localize`not counting refunds`,
      },
      {
        label: $localize`Your commission`,
        value: t.earned,
        hint: $localize`plus ${inr(t.gst)}:amount: GST`,
      },
      { label: $localize`Owed to vendors`, value: t.toPay, hint: $localize`for finished visits` },
      { label: $localize`Held`, value: t.held, hint: $localize`for current and later visits` },
      { label: $localize`Paid out`, value: t.paidOut, hint: $localize`sent to vendors` },
      { label: $localize`Refunded`, value: t.refunded, hint: $localize`returned to guests` },
    ];
  });

  protected readonly found = computed(() => {
    const words = this.search().trim().toLowerCase();
    return this.service
      .transactions()
      .filter(
        (t) =>
          (!this.state() || t.state === this.state()) &&
          `${t.booking.guestName} ${t.booking.code} ${t.property.name} ${this.vendorName(t.property.vendorId)}`
            .toLowerCase()
            .includes(words),
      );
  });
  protected readonly rows = computed(() => this.found().slice(0, this.limit()));

  protected vendorName(id: string): string {
    return this.vendors.byId(id)?.businessName ?? $localize`Unknown vendor`;
  }

  protected propertyName(p: Payout): string {
    return this.properties.byId(p.propertyId)?.name ?? $localize`Unknown property`;
  }

  protected account(b: Balance): string {
    const { accountName, accountNumber } = b.property.documents;
    return accountNumber
      ? $localize`${accountName}:accountName:, account ending ${accountNumber.slice(-4)}:accountNumber:`
      : '';
  }

  protected show(state: MoneyState | null): void {
    this.state.set(state);
    this.limit.set(25);
  }

  protected find(text: string): void {
    this.search.set(text);
    this.limit.set(25);
  }

  protected async payOut(b: Balance): Promise<void> {
    const reference = await this.confirm.ask({
      title: $localize`Record a payout to ${b.property.name}:name:?`,
      body: $localize`Transfer ${inr(b.toPay)}:amount: to ${this.account(b)}:b: at your bank first. This only records it. It does not move money.`,
      action: $localize`Record payout`,
      reasonLabel: $localize`Bank transfer reference`,
    });
    if (!reference) return;
    const payout = this.service.record(b.property.id, reference);
    this.toast.show(
      payout
        ? $localize`${inr(payout.amount)}:amount: recorded as paid to ${b.property.name}:name:`
        : $localize`Nothing was recorded, because nothing is owed any more.`,
    );
  }
}
