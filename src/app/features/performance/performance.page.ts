import { formatDate } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { isSeated } from '../../core/data/reference.data';
import { monthlyFigures } from '../../core/data/seed.data';
import { parseIsoDate } from '../../core/dates';
import { SessionService } from '../../core/services/session.service';
import { BarChartComponent, type ChartPoint } from '../../ui/bar-chart.component';
import { inr } from '../../ui/inr.pipe';

const shortInr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  notation: 'compact',
  maximumFractionDigits: 1,
});
const count = new Intl.NumberFormat('en-IN');

@Component({
  selector: 'app-performance-page',
  imports: [BarChartComponent],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Performance</h1>
          <p>
            The last six complete months at {{ session.property()?.name }}. These are sample
            figures.
          </p>
        </div>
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
            [hint]="
              isSeated()
                ? 'Ticket income by month'
                : isHall()
                  ? 'Space and ticket income by month'
                  : 'Room and table income by month'
            "
            [points]="revenue()"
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
                [format]="percent"
                [max]="100"
              />
            } @else if (isSeated()) {
              <app-bar-chart
                name="Tickets sold"
                hint="Seats booked through Book Your Hour"
                [points]="covers()"
                [format]="number"
              />
            } @else if (isHall()) {
              <app-bar-chart
                name="Space bookings"
                hint="Times a space was rented"
                [points]="covers()"
                [format]="number"
              />
            } @else {
              <app-bar-chart
                name="Covers"
                hint="Guests served through Book Your Hour"
                [points]="covers()"
                [format]="number"
              />
            }
          </section>
          <section class="panel">
            <app-bar-chart
              name="Listing visits"
              hint="Times guests opened your listing"
              [points]="visits()"
              [format]="number"
            />
          </section>
        </div>
      } @else {
        <section class="panel">
          <p class="empty">Figures appear after your first full month of bookings.</p>
        </section>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PerformancePage {
  protected readonly session = inject(SessionService);
  protected readonly isStay = computed(() => this.session.property()?.kind === 'stay');

  protected readonly isHall = computed(() => this.session.property()?.kind === 'hall');

  protected readonly isSeated = computed(() => isSeated(this.session.property()?.kind));

  protected readonly figures = computed(() => {
    const p = this.session.property();
    return p
      ? monthlyFigures(
          p.id,
          p.roomTypes.reduce((sum, r) => sum + r.units, 0),
        )
      : [];
  });

  protected readonly money = (v: number): string => shortInr.format(v);
  protected readonly number = (v: number): string => count.format(v);
  protected readonly percent = (v: number): string => `${Math.round(v)}%`;

  protected readonly revenue = computed(() => this.series((f) => f.revenue));
  protected readonly visits = computed(() => this.series((f) => f.visits));
  protected readonly covers = computed(() => this.series((f) => f.volume));
  protected readonly occupancy = computed(() => this.series((f) => (f.volume / f.capacity) * 100));

  protected readonly stats = computed(() => {
    const all = this.figures();
    const total = (pick: (f: (typeof all)[number]) => number) =>
      all.reduce((sum, f) => sum + pick(f), 0);
    const revenue = total((f) => f.revenue);
    const volume = total((f) => f.volume);
    const visits = total((f) => f.visits);
    const shared = [
      { label: 'Revenue', value: inr(revenue), hint: 'six months' },
      { label: 'Listing visits', value: count.format(visits), hint: 'six months' },
    ];
    return this.isStay()
      ? [
          ...shared,
          {
            label: 'Room nights sold',
            value: count.format(volume),
            hint: `${this.percent((volume / total((f) => f.capacity)) * 100)} occupancy`,
          },
          {
            label: 'Average nightly rate',
            value: inr(revenue / volume),
            hint: 'revenue per room night sold',
          },
        ]
      : [
          ...shared,
          {
            label: this.isSeated() ? 'Tickets sold' : this.isHall() ? 'Space bookings' : 'Covers',
            value: count.format(volume),
            hint: this.isHall()
              ? 'six months'
              : `${inr(revenue / volume)} a ${this.isSeated() ? 'ticket' : 'guest'}`,
          },
        ];
  });

  private series(pick: (f: ReturnType<typeof this.figures>[number]) => number): ChartPoint[] {
    return this.figures().map((f) => ({
      label: formatDate(parseIsoDate(f.month), 'MMM', 'en-IN'),
      value: pick(f),
    }));
  }
}
