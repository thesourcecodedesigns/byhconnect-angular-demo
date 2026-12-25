import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { type MoneyState, moneyState, paidInApp } from '../../core/data/money-state';
import type { Booking } from '../../core/models';
import { BookingsService } from '../../core/services/bookings.service';
import { FeesService } from '../../core/services/fees.service';
import { PayoutsService } from '../../core/services/payouts.service';
import { SessionService } from '../../core/services/session.service';
import { IconComponent } from '../../ui/icon.component';
import { InrPipe, inr } from '../../ui/inr.pipe';
import { BillsComponent } from './bills.component';

const LABELS: Record<MoneyState, { label: string; tone: string }> = {
  owed: { label: $localize`Owed to you`, tone: 'tag--good' },
  'paid-out': { label: $localize`Paid out`, tone: '' },
  held: { label: $localize`Held until the visit`, tone: 'tag--info' },
  collect: { label: $localize`Collect from guest`, tone: 'tag--wait' },
  collected: { label: $localize`Paid to you directly`, tone: '' },
  refunded: { label: $localize`Refunded`, tone: 'tag--bad' },
};

@Component({
  selector: 'app-payments-page',
  imports: [BillsComponent, DatePipe, IconComponent, InrPipe, RouterLink],
  templateUrl: './payments.page.html',
  styles: `
    .cell-label {
      display: none;
      font-weight: 400;
      color: var(--byh-text-secondary);
    }
    @media (max-width: 47.99rem) {
      .cell-label {
        display: inline;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentsPage {
  protected readonly session = inject(SessionService);
  private readonly bookings = inject(BookingsService);
  private readonly payouts = inject(PayoutsService);
  protected readonly fees = inject(FeesService);
  protected readonly rate = computed(() => this.fees.rate(this.vendorId()));
  private readonly vendorId = computed(() => this.session.property()?.vendorId ?? '');

  protected readonly tab = signal<'app' | 'bills'>('app');
  protected readonly filter = signal<MoneyState | null>(null);
  protected readonly limit = signal(25);
  protected readonly labels = LABELS;
  protected readonly paidInApp = paidInApp;
  protected readonly methods: Record<Booking['payment'], string> = {
    prepaid: $localize`Prepaid`,
    hold: $localize`Table hold`,
    advance: $localize`Advance`,
    'at-property': $localize`At the property`,
  };
  protected readonly paidFor = computed(
    () =>
      ({
        stay: $localize`for their stays`,
        restaurant: $localize`in table holds`,
        hall: $localize`in space advances and for tickets`,
        cinema: $localize`for movie tickets`,
        seminar: $localize`for seminar tickets`,
        stadium: $localize`for match tickets`,
      })[this.session.property()?.kind ?? 'stay'],
  );
  protected readonly states = Object.keys(LABELS) as MoneyState[];

  private readonly rowsAll = computed(() =>
    this.bookings
      .mine()
      .map((b) => ({
        b,
        state: moneyState(b),
        unit: this.bookings.unitName(b),
        split: this.fees.split(this.vendorId(), b),
      }))
      .filter((r): r is typeof r & { state: MoneyState } => r.state !== null)
      .reverse(),
  );
  protected readonly found = computed(() =>
    this.rowsAll().filter((r) => !this.filter() || r.state === this.filter()),
  );
  protected readonly rows = computed(() => this.found().slice(0, this.limit()));

  protected readonly totals = computed(() => {
    const line = this.payouts.balanceOf(this.session.property()?.id ?? '');
    return [
      {
        label: $localize`Owed to you`,
        value: line?.toPay ?? 0,
        hint: line?.takeBack
          ? $localize`after commission, GST and ${inr(line.takeBack)}:amount: for refunds`
          : $localize`for finished visits, after commission and GST`,
      },
      {
        label: $localize`Paid out`,
        value: line?.paidOut ?? 0,
        hint: $localize`sent to your bank account`,
      },
      {
        label: $localize`Held`,
        value: line?.sums.held.net ?? 0,
        hint: $localize`for current and later visits, after commission and GST`,
      },
      {
        label: $localize`Collect from guests`,
        value: line?.sums.collect.paid ?? 0,
        hint: $localize`pay at the property`,
      },
      {
        label: $localize`Refunded`,
        value: line?.refunded ?? 0,
        hint: $localize`returned to guests`,
      },
    ];
  });

  protected show(state: MoneyState | null): void {
    this.filter.set(state);
    this.limit.set(25);
  }
}
