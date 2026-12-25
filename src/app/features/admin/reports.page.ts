import { formatDate } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';

import { parseIsoDate } from '../../core/dates';
import type { PropertyKind } from '../../core/models';
import { type ReportRow, ReportsService } from '../../core/services/reports.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { BarChartComponent } from '../../ui/bar-chart.component';
import { IconComponent } from '../../ui/icon.component';
import { InrPipe, inr } from '../../ui/inr.pipe';
import { saveFile, toCsv } from '../../ui/save-file';
import { KIND_NAMES } from './admin-labels';
import { SearchStepsComponent } from './search-steps.component';

const shortInr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  notation: 'compact',
  maximumFractionDigits: 1,
});
const count = new Intl.NumberFormat('en-IN');

interface Totals {
  bookings: number;
  paid: number;
  commission: number;
  gst: number;
}
interface Group extends Totals {
  id: string;
  name: string;
  hint: string;
}

const total = (rows: ReportRow[]): Totals =>
  rows.reduce<Totals>(
    (t, r) => ({
      bookings: t.bookings + r.bookings,
      paid: t.paid + r.paid,
      commission: t.commission + r.commission,
      gst: t.gst + r.gst,
    }),
    { bookings: 0, paid: 0, commission: 0, gst: 0 },
  );

@Component({
  selector: 'app-reports-page',
  imports: [
    BarChartComponent,
    IconComponent,
    InrPipe,
    MatFormFieldModule,
    MatSelectModule,
    RouterLink,
    SearchStepsComponent,
  ],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Reports</h1>
          <p>App payments, bookings and your commission, by month, city and vendor.</p>
        </div>
        <button
          type="button"
          class="btn btn--accent"
          [disabled]="!rows().length"
          (click)="download()"
        >
          <app-icon name="download" />Download for Excel
        </button>
      </div>
      <div class="filters">
        <mat-form-field>
          <mat-label>Period</mat-label>
          <mat-select [value]="period()" (valueChange)="period.set($event)">
            <mat-option value="six">Last six months</mat-option>
            <mat-option [value]="service.thisMonth">This month so far</mat-option>
            @for (m of pastMonths(); track m) {
              <mat-option [value]="m">{{ monthName(m) }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <mat-form-field>
          <mat-label>City</mat-label>
          <mat-select [value]="city()" (valueChange)="city.set($event)">
            <mat-option value="">All cities</mat-option>
            @for (c of cities(); track c) {
              <mat-option [value]="c">{{ c }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Kind of property</mat-label>
          <mat-select [value]="kind()" (valueChange)="kind.set($event)">
            <mat-option value="">All kinds</mat-option>
            @for (k of kinds; track k) {
              <mat-option [value]="k">{{ kindNames[k] }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
      </div>
      <dl class="stats">
        <div>
          <dt>Paid in the app</dt>
          <dd class="num">{{ totals().paid | inr }}</dd>
          <p>by guests, after refunds</p>
        </div>
        <div>
          <dt>Your commission</dt>
          <dd class="num">{{ totals().commission | inr }}</dd>
          <p>before GST</p>
        </div>
        <div>
          <dt>Bookings</dt>
          <dd class="num">{{ number(totals().bookings) }}</dd>
          <p>including those paid at the property</p>
        </div>
        <div>
          <dt>Vendors with bookings</dt>
          <dd class="num">{{ vendors().length }}</dd>
          <p>in {{ byCity().length }} {{ byCity().length === 1 ? 'city' : 'cities' }}</p>
        </div>
      </dl>
      <p class="notice">
        <app-icon name="info" />
        <span>{{
          period() === service.thisMonth
            ? 'This month is counted from the bookings in the demo, which go back 14 days at most.'
            : 'Past months are sample figures, so refunds and rates you change today do not alter them.'
        }}</span>
      </p>

      @if (rows().length) {
        <div class="cols-2">
          <section class="panel">
            <app-bar-chart
              name="Paid in the app"
              hint="Last six complete months"
              [points]="paidByMonth()"
              [format]="money"
            />
          </section>
          <section class="panel">
            <app-bar-chart
              name="Your commission"
              hint="Last six complete months, before GST"
              [points]="commissionByMonth()"
              [format]="money"
            />
          </section>
        </div>
        <section class="panel panel--flush">
          <h2>Top vendors</h2>
          <table class="table table--cards">
            <thead>
              <tr>
                <th scope="col">Vendor</th>
                <th scope="col" class="end">Bookings</th>
                <th scope="col" class="end">Paid in the app</th>
                <th scope="col" class="end">Your commission</th>
              </tr>
            </thead>
            <tbody>
              @for (v of vendors(); track v.id; let i = $index) {
                <tr>
                  <td>
                    <span class="muted num">{{ i + 1 }}.</span>&ngsp;
                    @if (canOpenVendors()) {
                      <a class="link" [routerLink]="['/admin/vendors', v.id]">{{ v.name }}</a>
                    } @else {
                      <strong>{{ v.name }}</strong>
                    }
                    <div class="small muted">{{ v.hint }}</div>
                  </td>
                  <td class="end num">
                    {{ number(v.bookings) }}<span class="cell-label"> bookings</span>
                  </td>
                  <td class="end num"><span class="cell-label">Paid </span>{{ v.paid | inr }}</td>
                  <td class="end num strong">
                    <span class="cell-label">Commission </span>{{ v.commission | inr }}
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </section>
        <section class="panel panel--flush">
          <h2>By city</h2>
          <table class="table table--cards">
            <thead>
              <tr>
                <th scope="col">City</th>
                <th scope="col" class="end">Bookings</th>
                <th scope="col" class="end">Paid in the app</th>
                <th scope="col" class="end">Your commission</th>
              </tr>
            </thead>
            <tbody>
              @for (c of byCity(); track c.id) {
                <tr>
                  <td>
                    <strong>{{ c.name }}</strong>
                    <div class="small muted">{{ c.hint }}</div>
                  </td>
                  <td class="end num">
                    {{ number(c.bookings) }}<span class="cell-label"> bookings</span>
                  </td>
                  <td class="end num"><span class="cell-label">Paid </span>{{ c.paid | inr }}</td>
                  <td class="end num strong">
                    <span class="cell-label">Commission </span>{{ c.commission | inr }}
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </section>
      } @else {
        <section class="panel"><p class="empty">Nothing was booked with these filters.</p></section>
      }
      <app-search-steps [kind]="kind()" />
    </div>
  `,
  styles: `
    .filters {
      display: grid;
      gap: 0.75rem;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
      max-width: 46rem;
    }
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
export class ReportsPage {
  protected readonly service = inject(ReportsService);
  private readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);

  protected readonly kindNames = KIND_NAMES;
  protected readonly kinds = Object.keys(KIND_NAMES) as PropertyKind[];
  protected readonly canOpenVendors = computed(() => this.session.can('vendors', 'see'));
  protected readonly money = (v: number): string => shortInr.format(v);
  protected readonly number = (v: number): string => count.format(v);

  /** `six`, or the first day of one month. */
  protected readonly period = signal('six');
  protected readonly city = signal('');
  protected readonly kind = signal<PropertyKind | ''>('');

  protected readonly cities = computed(() =>
    [...new Set(this.service.rows().map((r) => r.city))].sort(),
  );
  /** Newest first. */
  protected readonly pastMonths = computed(() =>
    [...new Set(this.service.rows().map((r) => r.month))]
      .filter((m) => m !== this.service.thisMonth)
      .sort()
      .reverse(),
  );

  private readonly inPlace = computed(() =>
    this.service
      .rows()
      .filter(
        (r) =>
          (!this.city() || r.city === this.city()) &&
          (!this.kind() || r.property.kind === this.kind()),
      ),
  );
  protected readonly rows = computed(() =>
    this.inPlace().filter((r) =>
      this.period() === 'six' ? r.month !== this.service.thisMonth : r.month === this.period(),
    ),
  );
  protected readonly totals = computed(() => total(this.rows()));

  protected readonly vendors = computed(() =>
    this.group(
      (r) => r.vendor.id,
      (r) => r[0].vendor.businessName,
      (r) => [...new Set(r.map((x) => x.city))].join(', '),
    ),
  );
  protected readonly byCity = computed(() =>
    this.group(
      (r) => r.city,
      (r) => r[0].city,
      (r) => {
        const n = new Set(r.map((x) => x.property.id)).size;
        return `${n} ${n === 1 ? 'property' : 'properties'}`;
      },
    ),
  );

  protected readonly paidByMonth = computed(() => this.series((t) => t.paid));
  protected readonly commissionByMonth = computed(() => this.series((t) => t.commission));

  protected monthName(month: string): string {
    return formatDate(parseIsoDate(month), 'MMMM y', 'en-IN');
  }

  /** One line for each property and month, so that Excel can sort and add up any way. */
  protected download(): void {
    const rows = [...this.rows()].sort((a, b) => a.month.localeCompare(b.month) || b.paid - a.paid);
    const head = [
      'Month',
      'City',
      'Vendor',
      'Property',
      'Kind',
      'Bookings',
      'Paid in the app (INR)',
      'Commission (INR)',
      'GST on commission (INR)',
    ];
    const lines = rows.map((r) => [
      this.monthName(r.month),
      r.city,
      r.vendor.businessName,
      r.property.name,
      r.property.type,
      r.bookings,
      r.paid,
      r.commission,
      r.gst,
    ]);
    const name = this.period() === 'six' ? 'last-six-months' : this.period().slice(0, 7);
    saveFile(`book-your-hour-report-${name}.csv`, toCsv([head, ...lines]), 'text/csv');
    this.toast.show(`${inr(this.totals().paid)} across ${lines.length} lines downloaded`);
  }

  private group(
    key: (r: ReportRow) => string,
    name: (rows: ReportRow[]) => string,
    hint: (rows: ReportRow[]) => string,
  ): Group[] {
    const groups = new Map<string, ReportRow[]>();
    for (const r of this.rows()) groups.set(key(r), [...(groups.get(key(r)) ?? []), r]);
    return [...groups]
      .map(([id, rows]) => ({ id, name: name(rows), hint: hint(rows), ...total(rows) }))
      .sort((a, b) => b.paid - a.paid);
  }

  private series(pick: (t: Totals) => number) {
    return [...this.pastMonths()].reverse().map((month) => ({
      label: formatDate(parseIsoDate(month), 'MMM', 'en-IN'),
      value: pick(total(this.inPlace().filter((r) => r.month === month))),
    }));
  }
}
