import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { type MoneyState, moneyState, paidInApp } from '../../core/data/money-state';
import type { Booking } from '../../core/models';
import { BookingsService } from '../../core/services/bookings.service';
import { SessionService } from '../../core/services/session.service';
import { IconComponent } from '../../ui/icon.component';
import { InrPipe } from '../../ui/inr.pipe';

const LABELS: Record<MoneyState, { label: string; tone: string }> = {
  owed: { label: 'Owed to you', tone: 'tag--good' },
  'paid-out': { label: 'Paid out', tone: '' },
  held: { label: 'Held until the visit', tone: 'tag--info' },
  collect: { label: 'Collect from guest', tone: 'tag--wait' },
  collected: { label: 'Paid to you directly', tone: '' },
  refunded: { label: 'Refunded', tone: 'tag--bad' },
};

@Component({
  selector: 'app-payments-page',
  imports: [DatePipe, IconComponent, InrPipe, RouterLink],
  templateUrl: './payments.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentsPage {
  protected readonly session = inject(SessionService);
  private readonly bookings = inject(BookingsService);

  protected readonly filter = signal<MoneyState | null>(null);
  protected readonly limit = signal(25);
  protected readonly labels = LABELS;
  protected readonly paidInApp = paidInApp;
  protected readonly methods: Record<Booking['payment'], string> = {
    prepaid: 'Prepaid',
    hold: 'Table hold',
    advance: 'Advance',
    'at-property': 'At the property',
  };
  protected readonly paidFor = computed(
    () =>
      ({
        stay: 'for their stays',
        restaurant: 'in ₹200 table holds',
        hall: 'in space advances and for tickets',
      })[this.session.property()?.kind ?? 'stay'],
  );
  protected readonly states = Object.keys(LABELS) as MoneyState[];

  private readonly rowsAll = computed(() =>
    this.bookings
      .mine()
      .map((b) => ({ b, state: moneyState(b), unit: this.bookings.unitName(b) }))
      .filter((r): r is { b: Booking; state: MoneyState; unit: string } => r.state !== null)
      .reverse(),
  );
  protected readonly found = computed(() =>
    this.rowsAll().filter((r) => !this.filter() || r.state === this.filter()),
  );
  protected readonly rows = computed(() => this.found().slice(0, this.limit()));

  protected readonly totals = computed(() => {
    const sum = (s: MoneyState) =>
      this.rowsAll()
        .filter((r) => r.state === s)
        .reduce((t, r) => t + paidInApp(r.b), 0);
    return [
      { label: 'Owed to you', value: sum('owed'), hint: 'app payments for finished visits' },
      { label: 'Paid out', value: sum('paid-out'), hint: 'sent to your bank account' },
      { label: 'Held', value: sum('held'), hint: 'app payments for current and later visits' },
      { label: 'Collect from guests', value: sum('collect'), hint: 'pay at the property' },
      { label: 'Refunded', value: sum('refunded'), hint: 'returned to guests' },
    ];
  });

  protected show(state: MoneyState | null): void {
    this.filter.set(state);
    this.limit.set(25);
  }
}
