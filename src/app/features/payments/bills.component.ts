import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { type Bill, billOf, toCollect } from '../../core/data/bill';
import type { Booking } from '../../core/models';
import { BookingsService } from '../../core/services/bookings.service';
import { InrPipe } from '../../ui/inr.pipe';
import { CollectService } from '../bookings/collect.service';

type Filter = 'pending' | 'paid';

/** The bill of every booking that goes ahead: what it comes to, what is paid and what is not. */
@Component({
  selector: 'app-bills',
  imports: [DatePipe, InrPipe, RouterLink],
  template: `
    <section class="panel panel--flush">
      <div class="panel-head">
        <div class="row" role="group" aria-label="Bills">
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
          <p class="small">
            <strong class="num">{{ due() | inr }}</strong> to collect from visits that have started
            or ended
          </p>
        }
      </div>
      <table class="table table--cards">
        <thead>
          <tr>
            <th scope="col">Booking</th>
            <th scope="col">Visit</th>
            <th scope="col" class="end">Bill</th>
            <th scope="col" class="end">Paid in the app</th>
            <th scope="col" class="end">Paid at the property</th>
            <th scope="col" class="end">Pending</th>
            <th scope="col"><span class="sr-only">Record a payment</span></th>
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
                <span class="cell-label">Bill </span
                >{{ r.bill.total === null ? 'Not entered' : (r.bill.total | inr) }}
              </td>
              <td class="end num">
                <span class="cell-label">In the app </span>{{ r.bill.inApp | inr }}
                @if (r.bill.inApp && r.b.payMethod) {
                  <div class="small muted">{{ r.b.payMethod }}</div>
                }
                @if (r.bill.refunded) {
                  <div class="small muted">after {{ r.bill.refunded | inr }} refund</div>
                }
              </td>
              <td class="end num">
                <span class="cell-label">At the property </span>{{ r.bill.atVenue | inr }}
                @if (r.bill.atVenue) {
                  <div class="small muted">{{ r.b.collected?.method ?? 'Not recorded' }}</div>
                }
              </td>
              <td class="end num strong">
                <span class="cell-label">Pending </span
                >{{ r.bill.pending === null ? 'Food bill' : (r.bill.pending | inr) }}
              </td>
              <td class="end">
                @if (r.canCollect) {
                  <button
                    type="button"
                    class="btn btn--outline btn--sm"
                    (click)="collect.record(r.b)"
                  >
                    {{ r.b.kind === 'table' ? 'Enter bill' : 'Record payment'
                    }}<span class="sr-only"> of {{ r.b.guestName }}</span>
                  </button>
                }
              </td>
            </tr>
          }
        </tbody>
      </table>
      @if (!rows().length) {
        <p class="empty">
          {{ filter() === 'pending' ? 'No bill is pending.' : 'No bill is paid yet.' }}
        </p>
      }
      @if (found().length > rows().length) {
        <div class="row" style="padding: 1rem 1.25rem">
          <button type="button" class="btn btn--outline" (click)="limit.set(limit() + 25)">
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
    { id: 'pending' as const, label: 'Pending', count: this.byFilter().pending.length },
    { id: 'paid' as const, label: 'Paid', count: this.byFilter().paid.length },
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
