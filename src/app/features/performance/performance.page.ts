import { formatDate } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { MockStore } from '../../core/data/mock-store';
import { dailyFigures } from '../../core/data/performance';
import { isSeated } from '../../core/data/reference.data';
import { monthlyFigures } from '../../core/data/seed.data';
import { addDays, parseIsoDate, today } from '../../core/dates';
import { InterestService } from '../../core/services/interest.service';
import { SessionService } from '../../core/services/session.service';
import { BarChartComponent, type ChartPoint } from '../../ui/bar-chart.component';
import { IconComponent } from '../../ui/icon.component';
import { inr } from '../../ui/inr.pipe';

const shortInr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  notation: 'compact',
  maximumFractionDigits: 1,
});
const count = new Intl.NumberFormat('en-IN');

const DAYS = 14;

type Period = 'last' | 'next' | 'samples';
const PERIODS: { id: Period; label: string }[] = [
  { id: 'last', label: `Last ${DAYS} days` },
  { id: 'next', label: `Next ${DAYS} days, booked so far` },
  { id: 'samples', label: 'Six months, samples' },
];

@Component({
  selector: 'app-performance-page',
  imports: [BarChartComponent, IconComponent, RouterLink],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Performance</h1>
          <p>
            @if (samples()) {
              The last six complete months at {{ session.property()?.name }}. These are sample
              figures.
            } @else {
              Counted from the bookings of {{ session.property()?.name }}, by the day of the visit.
            }
          </p>
        </div>
      </div>
      <div class="row" role="group" aria-label="Period">
        @for (x of periods; track x.id) {
          <button
            type="button"
            class="chip"
            [attr.aria-pressed]="x.id === period()"
            (click)="period.set(x.id)"
          >
            {{ x.label }}
          </button>
        }
      </div>
      @if (figures().length) {
        <dl class="stats">
          @for (s of stats(); track s.label) {
            <div>
              <dt>{{ s.label }}</dt>
              <dd class="num">{{ s.value }}</dd>
              <p>{{ s.hint }}</p>
            </div>
          }
        </dl>
        <section class="panel">
          <app-bar-chart
            name="Revenue"
            [hint]="incomeHint()"
            [points]="revenue()"
            [unit]="samples() ? 'Month' : 'Day'"
            [format]="money"
          />
        </section>
        <div class="cols-2">
          <section class="panel">
            @if (isStay()) {
              <app-bar-chart
                name="Occupancy"
                hint="Share of room nights sold"
                [points]="occupancy()"
                [unit]="samples() ? 'Month' : 'Day'"
                [format]="percent"
                [max]="100"
              />
            } @else if (isSeated()) {
              <app-bar-chart
                name="Tickets sold"
                hint="Seats booked through Book Your Hour"
                [points]="covers()"
                [unit]="samples() ? 'Month' : 'Day'"
                [format]="number"
              />
            } @else if (isHall()) {
              <app-bar-chart
                [name]="samples() ? 'Space bookings' : 'Spaces and tickets sold'"
                [hint]="samples() ? 'Times a space was rented' : 'Space bookings and event tickets'"
                [points]="covers()"
                [unit]="samples() ? 'Month' : 'Day'"
                [format]="number"
              />
            } @else {
              <app-bar-chart
                name="Covers"
                hint="Guests served through Book Your Hour"
                [points]="covers()"
                [unit]="samples() ? 'Month' : 'Day'"
                [format]="number"
              />
            }
          </section>
          @if (samples()) {
            <section class="panel">
              <app-bar-chart
                name="Listing visits"
                hint="Times guests opened your listing"
                [points]="visits()"
                [unit]="samples() ? 'Month' : 'Day'"
                [format]="number"
              />
            </section>
          } @else {
            <section class="panel">
              <app-bar-chart
                name="Bookings"
                hint="Visits that start on each day"
                [points]="starts()"
                unit="Day"
                [format]="number"
              />
            </section>
          }
        </div>
      } @else {
        <section class="panel">
          <p class="empty">Figures appear after your first full month of bookings.</p>
        </section>
      }
      <section class="panel panel--flush">
        <div class="panel-head">
          <h2>What guests want</h2>
        </div>
        <ul class="list">
          <li>
            <app-icon name="heart" />
            <div class="grow">
              <strong
                >{{ saved().all }} {{ saved().all === 1 ? 'guest has' : 'guests have' }} saved this
                listing</strong
              >
              <p class="small muted">{{ saved().lately }} of them in the last 30 days</p>
            </div>
          </li>
          @for (a of asked(); track $index) {
            <li>
              <app-icon name="calendar-days" />
              <div class="grow">
                <strong>{{ a.room }}, {{ a.dates }}</strong>
                <p class="small muted">
                  {{ a.guests }} {{ a.guests === 1 ? 'guest' : 'guests' }} asked to be told when it
                  is free
                </p>
              </div>
              @if (isStay()) {
                <a class="btn btn--outline btn--sm" routerLink="/rates">Open rates</a>
              }
            </li>
          } @empty {
            <li class="muted">Nobody has asked about sold-out dates.</li>
          }
        </ul>
        <p class="small muted hint">
          You see how many guests, never who they are. When a room is free again, the app tells
          them.
        </p>
      </section>
    </div>
  `,
  styles: `
    .hint {
      padding: 0 1.25rem 1.25rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PerformancePage {
  protected readonly session = inject(SessionService);
  protected readonly isStay = computed(() => this.session.property()?.kind === 'stay');

  protected readonly isHall = computed(() => this.session.property()?.kind === 'hall');

  protected readonly isSeated = computed(() => isSeated(this.session.property()?.kind));

  private readonly interest = inject(InterestService);
  private readonly bookings = inject(MockStore).select('bookings');

  protected readonly periods = PERIODS;
  protected readonly period = signal<Period>('last');
  protected readonly samples = computed(() => this.period() === 'samples');

  /** One entry for each month of samples, or for each day counted from bookings. */
  protected readonly figures = computed(() => {
    const p = this.session.property();
    if (!p) return [];
    if (!this.samples()) {
      const from = this.period() === 'last' ? addDays(today(), 1 - DAYS) : addDays(today(), 1);
      return dailyFigures(p, this.bookings(), from, DAYS).map((d) => ({
        ...d,
        visits: 0,
        label: formatDate(parseIsoDate(d.date), 'd', 'en-IN'),
        name: formatDate(parseIsoDate(d.date), 'EEE, d MMM', 'en-IN'),
      }));
    }
    return monthlyFigures(
      p.id,
      p.roomTypes.reduce((sum, r) => sum + r.units, 0),
    ).map((f) => ({
      ...f,
      bookings: 0,
      label: formatDate(parseIsoDate(f.month), 'MMM', 'en-IN'),
      name: formatDate(parseIsoDate(f.month), 'MMMM y', 'en-IN'),
    }));
  });
  protected readonly incomeHint = computed(() => {
    const what = this.isStay()
      ? 'Room income'
      : this.isSeated()
        ? 'Ticket income'
        : this.isHall()
          ? 'Space and ticket income'
          : 'Table bills and holds';
    return this.samples() ? `${what} by month` : `${what} by day, with tax`;
  });

  protected readonly saved = computed(() => this.interest.saved(this.session.property()?.id ?? ''));
  protected readonly asked = computed(() => {
    const p = this.session.property();
    const day = (iso: string) => formatDate(parseIsoDate(iso), 'd MMM', 'en-IN');
    return this.interest.asked(p?.id ?? '').map((a) => ({
      guests: a.guests,
      room:
        p?.roomTypes.find((r) => r.id === a.roomTypeId)?.name ??
        (this.isHall() ? 'Any space' : 'Any table'),
      dates: a.to > a.from ? `${day(a.from)} to ${day(a.to)}` : day(a.from),
    }));
  });

  protected readonly money = (v: number): string => shortInr.format(v);
  protected readonly number = (v: number): string => count.format(v);
  protected readonly percent = (v: number): string => `${Math.round(v)}%`;

  protected readonly revenue = computed(() => this.series((f) => f.revenue));
  protected readonly starts = computed(() => this.series((f) => f.bookings));
  protected readonly visits = computed(() => this.series((f) => f.visits));
  protected readonly covers = computed(() => this.series((f) => f.volume));
  protected readonly occupancy = computed(() =>
    this.series((f) => (f.capacity ? (f.volume / f.capacity) * 100 : 0)),
  );

  protected readonly stats = computed(() => {
    const all = this.figures();
    const total = (pick: (f: (typeof all)[number]) => number) =>
      all.reduce((sum, f) => sum + pick(f), 0);
    const revenue = total((f) => f.revenue);
    const volume = total((f) => f.volume);
    const visits = total((f) => f.visits);
    const span = this.samples() ? 'six months' : `${DAYS} days`;
    const each = (part: number, whole: number) => (whole ? part / whole : 0);
    const shared = [
      { label: 'Revenue', value: inr(revenue), hint: span },
      this.samples()
        ? { label: 'Listing visits', value: count.format(visits), hint: span }
        : {
            label: 'Bookings',
            value: count.format(total((f) => f.bookings)),
            hint: 'visits that start then',
          },
    ];
    const share = this.percent(
      each(
        volume,
        total((f) => f.capacity),
      ) * 100,
    );
    return this.isStay()
      ? [
          ...shared,
          {
            label: 'Room nights sold',
            value: count.format(volume),
            hint: `${share} occupancy`,
          },
          {
            label: 'Average nightly rate',
            value: inr(each(revenue, volume)),
            hint: 'revenue per room night sold',
          },
        ]
      : [
          ...shared,
          {
            label: this.isSeated()
              ? 'Tickets sold'
              : !this.isHall()
                ? 'Covers'
                : this.samples()
                  ? 'Space bookings'
                  : 'Spaces and tickets sold',
            value: count.format(volume),
            hint: this.isHall()
              ? span
              : `${inr(each(revenue, volume))} a ${this.isSeated() ? 'ticket' : 'guest'}`,
          },
        ];
  });

  private series(pick: (f: ReturnType<typeof this.figures>[number]) => number): ChartPoint[] {
    return this.figures().map((f) => ({ label: f.label, name: f.name, value: pick(f) }));
  }
}
