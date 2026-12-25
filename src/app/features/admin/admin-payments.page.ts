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
  /** A tab to start on, from the address. */
  readonly open = input<string>();

  protected readonly service = inject(PayoutsService);
  protected readonly session = inject(SessionService);
  private readonly properties = inject(PropertiesService);
  private readonly vendors = inject(VendorsService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  protected readonly tabs: { id: Tab; label: string }[] = [
    { id: 'balances', label: 'Owed to vendors' },
    { id: 'transactions', label: 'Guest payments' },
    { id: 'attempts', label: 'Failed and pending' },
    { id: 'refunds', label: 'Refunds' },
    { id: 'payouts', label: 'Payout history' },
  ];
  protected readonly tab = linkedSignal<Tab>(
    () => this.tabs.find((t) => t.id === this.open())?.id ?? 'balances',
  );
  protected readonly labels = MONEY_LABELS;
  protected readonly states = Object.keys(MONEY_LABELS) as MoneyState[];
  protected readonly paidInApp = paidInApp;
  protected readonly methods: Record<Booking['payment'], string> = {
    prepaid: 'Prepaid',
    hold: 'Table hold',
    advance: 'Advance',
    'at-property': 'At the property',
  };
  protected readonly state = signal<MoneyState | null>(null);
  protected readonly search = signal('');
  protected readonly limit = signal(25);

  protected readonly stats = computed(() => {
    const t = this.service.totals();
    return [
      {
        label: 'Taken in the app',
        value: t.takenInApp,
        hint: 'not counting refunds',
      },
      { label: 'Your commission', value: t.earned, hint: `plus ${inr(t.gst)} GST` },
      { label: 'Owed to vendors', value: t.toPay, hint: 'for finished visits' },
      { label: 'Held', value: t.held, hint: 'for current and later visits' },
      { label: 'Paid out', value: t.paidOut, hint: 'sent to vendors' },
      { label: 'Refunded', value: t.refunded, hint: 'returned to guests' },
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
    return this.vendors.byId(id)?.businessName ?? 'Unknown vendor';
  }

  protected propertyName(p: Payout): string {
    return this.properties.byId(p.propertyId)?.name ?? 'Unknown property';
  }

  protected account(b: Balance): string {
    const { accountName, accountNumber } = b.property.documents;
    return accountNumber ? `${accountName}, account ending ${accountNumber.slice(-4)}` : '';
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
      title: `Record a payout to ${b.property.name}?`,
      body: `Transfer ${inr(b.toPay)} to ${this.account(b)} at your bank first. This only records it. It does not move money.`,
      action: 'Record payout',
      reasonLabel: 'Bank transfer reference',
    });
    if (!reference) return;
    const payout = this.service.record(b.property.id, reference);
    this.toast.show(
      payout
        ? `${inr(payout.amount)} recorded as paid to ${b.property.name}`
        : 'Nothing was recorded, because nothing is owed any more.',
    );
  }
}
