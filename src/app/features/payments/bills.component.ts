import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { type Bill, billOf, toCollect } from '../../core/data/bill';
import type { Booking } from '../../core/models';
import { BookingsService } from '../../core/services/bookings.service';
import { InrPipe } from '../../ui/inr.pipe';
import { CollectService } from '../bookings/collect.service';
import { TermPipe } from '../../ui/term.pipe';

type Filter = 'pending' | 'paid';

/** The bill of every booking that goes ahead: what it comes to, what is paid and what is not. */
@Component({
  selector: 'app-bills',
  imports: [TermPipe, DatePipe, InrPipe, RouterLink],
  template: `
    <section class="panel panel--flush">
      <div class="panel-head">
        <div class="row" role="group" aria-label="Bills" i18n-aria-label>
          @for (f of filters(); track f.id) {
            <button
              type="button"
              class="chip"
              [attr.aria-pressed]="filter() === f.id"
              (click)="show(f.id)"
            >
              {{ f.label }} <span class="num">{{ f.count }}</span>
            </button>
          }
        </div>
        @if (filter() === 'pending') {
          <p class="small" i18n>
            <strong class="num">{{ due() | inr }}</strong> to collect from visits that have started
            or ended
          </p>
        }
      </div>
      <table class="table table--cards">
        <thead>
          <tr>
            <th scope="col" i18n>Booking</th>
            <th scope="col" i18n>Visit</th>
            <th scope="col" class="end" i18n>Bill</th>
            <th scope="col" class="end" i18n>Paid in the app</th>
            <th scope="col" class="end" i18n>Paid at the property</th>
            <th scope="col" class="end" i18n>Pending</th>
            <th scope="col"><span class="sr-only" i18n>Record a payment</span></th>
          </tr>
        </thead>
        <tbody>
          @for (r of rows(); track r.b.id) {
            <tr>
              <td>
                <a class="link" [routerLink]="['/bookings', r.b.id]">{{ r.b.guestName }}</a>
                <div class="small muted num">{{ r.b.code }}</div>
              </td>
              <td>
                {{ r.b.start | date: 'd MMM' }}
                <div class="small muted">{{ r.unit }}</div>
              </td>
              <td class="end num">
                <span class="cell-label" i18n>Bill </span
                >{{ r.bill.total === null ? texts.notEntered : (r.bill.total | inr) }}
              </td>
              <td class="end num">
                <span class="cell-label" i18n>In the app </span>{{ r.bill.inApp | inr }}
                @if (r.bill.inApp && r.b.payMethod) {
                  <div class="small muted">{{ r.b.payMethod | term }}</div>
                }
                @if (r.bill.refunded) {
                  <div class="small muted" i18n>after {{ r.bill.refunded | inr }} refund</div>
                }
              </td>
              <td class="end num">
                <span class="cell-label" i18n>At the property </span>{{ r.bill.atVenue | inr }}
                @if (r.bill.atVenue) {
                  <div class="small muted">{{ r.b.collected?.method ?? texts.notRecorded }}</div>
                }
              </td>
              <td class="end num strong">
                <span class="cell-label" i18n>Pending </span
                >{{ r.bill.pending === null ? texts.foodBill : (r.bill.pending | inr) }}
              </td>
              <td class="end">
                @if (r.canCollect) {
                  <button
                    type="button"
                    class="btn btn--outline btn--sm"
                    (click)="collect.record(r.b)"
                  >
                    {{ r.b.kind === 'table' ? texts.enterBill : texts.recordPayment
                    }}<span class="sr-only" i18n> of {{ r.b.guestName }}</span>
                  </button>
                }
              </td>
            </tr>
          }
        </tbody>
      </table>
      @if (!rows().length) {
        <p class="empty">
          {{ filter() === 'pending' ? texts.noBillIsPending : texts.noBillIsPaid }}
        </p>
      }
      @if (found().length > rows().length) {
        <div class="row" style="padding: 1rem 1.25rem">
          <button type="button" class="btn btn--outline" (click)="limit.set(limit() + 25)" i18n>
            Show more ({{ found().length - rows().length }} left)
          </button>
        </div>
      }
    </section>
  `,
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
export class BillsComponent {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    notEntered: $localize`Not entered`,
    notRecorded: $localize`Not recorded`,
    foodBill: $localize`Food bill`,
    enterBill: $localize`Enter bill`,
    recordPayment: $localize`Record payment`,
    noBillIsPending: $localize`No bill is pending.`,
    noBillIsPaid: $localize`No bill is paid yet.`,
  };

  private readonly bookings = inject(BookingsService);
  protected readonly collect = inject(CollectService);

  protected readonly filter = signal<Filter>('pending');
  protected readonly limit = signal(25);

  private readonly all = computed(() =>
    this.bookings.mine().map((b) => ({ b, bill: billOf(b), started: this.started(b) })),
  );
  /** Pending bills of visits that have started come first, because those can be collected now. */
  private readonly byFilter = computed(() => {
    const of = (state: Bill['state']) => this.all().filter((r) => r.bill.state === state);
    return {
      pending: of('pending').sort((a, b) => Number(b.started) - Number(a.started)),
      paid: of('paid').reverse(),
    };
  });
  protected readonly filters = computed(() => [
    { id: 'pending' as const, label: $localize`Pending`, count: this.byFilter().pending.length },
    { id: 'paid' as const, label: $localize`Paid`, count: this.byFilter().paid.length },
  ]);
  protected readonly found = computed(() => this.byFilter()[this.filter()]);
  protected readonly rows = computed(() =>
    this.found()
      .slice(0, this.limit())
      .map((r) => ({
        ...r,
        unit: this.bookings.unitName(r.b),
        canCollect: r.started && toCollect(r.b),
      })),
  );
  protected readonly due = computed(() =>
    this.byFilter()
      .pending.filter((r) => r.started)
      .reduce((sum, r) => sum + (r.bill.pending ?? 0), 0),
  );

  protected show(f: Filter): void {
    this.filter.set(f);
    this.limit.set(25);
  }

  private started(b: Booking): boolean {
    return b.status === 'checked-in' || b.status === 'completed';
  }
}
