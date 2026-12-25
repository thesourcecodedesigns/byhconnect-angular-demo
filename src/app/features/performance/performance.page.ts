import { formatDate } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { locale } from '../../core/language';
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

const shortInr = new Intl.NumberFormat(locale(), {
  style: 'currency',
  currency: 'INR',
  notation: 'compact',
  maximumFractionDigits: 1,
});
const count = new Intl.NumberFormat('en-IN');

const DAYS = 14;

type Period = 'last' | 'next' | 'samples';
const PERIODS: { id: Period; label: string }[] = [
  { id: 'last', label: $localize`Last ${DAYS}:DAYS: days` },
  { id: 'next', label: $localize`Next ${DAYS}:DAYS: days, booked so far` },
  { id: 'samples', label: $localize`Six months, samples` },
];

@Component({
  selector: 'app-performance-page',
  imports: [BarChartComponent, IconComponent, RouterLink],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1 i18n>Performance</h1>
          <p>
            @if (samples()) {
              <ng-container i18n
                >The last six complete months at {{ session.property()?.name }}. These are sample
                figures.</ng-container
              >
            } @else {
              <ng-container i18n
                >Counted from the bookings of {{ session.property()?.name }}, by the day of the
                visit.</ng-container
              >
            }
          </p>
        </div>
      </div>
      <div class="row" role="group" aria-label="Period" i18n-aria-label>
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
            i18n-name
            [hint]="incomeHint()"
            [points]="revenue()"
            [unit]="samples() ? texts.month : texts.day"
            [format]="money"
          />
        </section>
        <div class="cols-2">
          <section class="panel">
            @if (isStay()) {
              <app-bar-chart
                name="Occupancy"
                i18n-name
                hint="Share of room nights sold"
                i18n-hint
                [points]="occupancy()"
                [unit]="samples() ? texts.month : texts.day"
                [format]="percent"
                [max]="100"
              />
            } @else if (isSeated()) {
              <app-bar-chart
                name="Tickets sold"
                i18n-name
                hint="Seats booked through Book Your Hour"
                i18n-hint
                [points]="covers()"
                [unit]="samples() ? texts.month : texts.day"
                [format]="number"
              />
            } @else if (isHall()) {
              <app-bar-chart
                [name]="samples() ? texts.spaceBookings : texts.spacesAndTicketsSold"
                [hint]="samples() ? texts.timesASpaceWas : texts.spaceBookingsAndEvent"
                [points]="covers()"
                [unit]="samples() ? texts.month : texts.day"
                [format]="number"
              />
            } @else {
              <app-bar-chart
                name="Covers"
                i18n-name
                hint="Guests served through Book Your Hour"
                i18n-hint
                [points]="covers()"
                [unit]="samples() ? texts.month : texts.day"
                [format]="number"
              />
            }
          </section>
          @if (samples()) {
            <section class="panel">
              <app-bar-chart
                name="Listing visits"
                i18n-name
                hint="Times guests opened your listing"
                i18n-hint
                [points]="visits()"
                [unit]="samples() ? texts.month : texts.day"
                [format]="number"
              />
            </section>
          } @else {
            <section class="panel">
              <app-bar-chart
                name="Bookings"
                i18n-name
                hint="Visits that start on each day"
                i18n-hint
                [points]="starts()"
                unit="Day"
                i18n-unit
                [format]="number"
              />
            </section>
          }
        </div>
      } @else {
        <section class="panel">
          <p class="empty" i18n>Figures appear after your first full month of bookings.</p>
        </section>
      }
      <section class="panel panel--flush">
        <div class="panel-head">
          <h2 i18n>What guests want</h2>
        </div>
        <ul class="list">
          <li>
            <app-icon name="heart" />
            <div class="grow">
              <strong i18n
                >{{ saved().all }} {{ saved().all === 1 ? texts.guestHas : texts.guestsHave }} saved
                this listing</strong
              >
              <p class="small muted" i18n>{{ saved().lately }} of them in the last 30 days</p>
            </div>
          </li>
          @for (a of asked(); track $index) {
            <li>
              <app-icon name="calendar-days" />
              <div class="grow">
                <strong>{{ a.room }}, {{ a.dates }}</strong>
                <p class="small muted" i18n>
                  {{ a.guests }} {{ a.guests === 1 ? texts.guest : texts.guests }} asked to be told
                  when it is free
                </p>
              </div>
              @if (isStay()) {
                <a class="btn btn--outline btn--sm" routerLink="/rates" i18n>Open rates</a>
              }
            </li>
          } @empty {
            <li class="muted" i18n>Nobody has asked about sold-out dates.</li>
          }
        </ul>
        <p class="small muted hint" i18n>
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
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    month: $localize`Month`,
    day: $localize`Day`,
    spaceBookings: $localize`Space bookings`,
    spacesAndTicketsSold: $localize`Spaces and tickets sold`,
    timesASpaceWas: $localize`Times a space was rented`,
    spaceBookingsAndEvent: $localize`Space bookings and event tickets`,
    guestHas: $localize`guest has`,
    guestsHave: $localize`guests have`,
    guest: $localize`guest`,
    guests: $localize`guests`,
  };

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
        label: formatDate(parseIsoDate(d.date), 'd', locale()),
        name: formatDate(parseIsoDate(d.date), 'EEE, d MMM', locale()),
      }));
    }
    return monthlyFigures(
      p.id,
      p.roomTypes.reduce((sum, r) => sum + r.units, 0),
    ).map((f) => ({
      ...f,
      bookings: 0,
      label: formatDate(parseIsoDate(f.month), 'MMM', locale()),
      name: formatDate(parseIsoDate(f.month), 'MMMM y', locale()),
    }));
  });
  protected readonly incomeHint = computed(() => {
    const what = this.isStay()
      ? $localize`Room income`
      : this.isSeated()
        ? $localize`Ticket income`
        : this.isHall()
          ? $localize`Space and ticket income`
          : $localize`Table bills and holds`;
    return this.samples()
      ? $localize`${what}:what: by month`
      : $localize`${what}:what: by day, with tax`;
  });

  protected readonly saved = computed(() => this.interest.saved(this.session.property()?.id ?? ''));
  protected readonly asked = computed(() => {
    const p = this.session.property();
    const day = (iso: string) => formatDate(parseIsoDate(iso), 'd MMM', locale());
    return this.interest.asked(p?.id ?? '').map((a) => ({
      guests: a.guests,
      room:
        p?.roomTypes.find((r) => r.id === a.roomTypeId)?.name ??
        (this.isHall() ? $localize`Any space` : $localize`Any table`),
      dates: a.to > a.from ? $localize`${day(a.from)}:date: to ${day(a.to)}:date2:` : day(a.from),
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
    const span = this.samples() ? $localize`six months` : $localize`${DAYS}:DAYS: days`;
    const each = (part: number, whole: number) => (whole ? part / whole : 0);
    const shared = [
      { label: $localize`Revenue`, value: inr(revenue), hint: span },
      this.samples()
        ? { label: $localize`Listing visits`, value: count.format(visits), hint: span }
        : {
            label: $localize`Bookings`,
            value: count.format(total((f) => f.bookings)),
            hint: $localize`visits that start then`,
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
            label: $localize`Room nights sold`,
            value: count.format(volume),
            hint: $localize`${share}:share: occupancy`,
          },
          {
            label: $localize`Average nightly rate`,
            value: inr(each(revenue, volume)),
            hint: $localize`revenue per room night sold`,
          },
        ]
      : [
          ...shared,
          {
            label: this.isSeated()
              ? $localize`Tickets sold`
              : !this.isHall()
                ? $localize`Covers`
                : this.samples()
                  ? $localize`Space bookings`
                  : $localize`Spaces and tickets sold`,
            value: count.format(volume),
            hint: this.isHall()
              ? span
              : this.isSeated()
                ? $localize`${inr(each(revenue, volume))}:amount: a ticket`
                : $localize`${inr(each(revenue, volume))}:amount: a guest`,
          },
        ];
  });

  private series(pick: (f: ReturnType<typeof this.figures>[number]) => number): ChartPoint[] {
    return this.figures().map((f) => ({ label: f.label, name: f.name, value: pick(f) }));
  }
}
