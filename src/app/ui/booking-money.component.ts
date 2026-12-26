import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { billOf } from '../core/data/bill';
import { countOf } from '../core/data/app-settings';
import { daysBetween } from '../core/dates';
import type { Booking } from '../core/models';
import { InrPipe } from './inr.pipe';
import { PriceBreakdownComponent, type PriceViewer } from './price-breakdown.component';
import { term } from '../core/data/terms';
import { lateText } from './booking-text';

const PAY_WAYS: Record<Booking['payment'], string> = {
  prepaid: $localize`Pay now, in the app`,
  'at-property': $localize`Pay at the property`,
  hold: $localize`Table hold in the app, meal at the restaurant`,
  advance: $localize`Advance in the app, balance at the venue`,
};

/** The price of one booking, what has been paid and what is still to pay. The same for everyone. */
@Component({
  selector: 'app-booking-money',
  imports: [InrPipe, PriceBreakdownComponent],
  template: `
    @let b = booking();
    @let m = bill();
    <app-price-breakdown
      [parts]="b.price"
      [kind]="b.kind"
      [detail]="detail()"
      [viewer]="viewer()"
      [drinks]="b.drinks"
    />
    @if (b.kind === 'table' && b.price.promotion; as offer) {
      <p class="small" i18n>
        {{ offer.name }}: {{ offer.percent }}% off the food bill, taken off at the restaurant.
      </p>
    }
    <dl class="facts">
      <dt i18n>How the guest pays</dt>
      <dd>{{ ways[b.payment] }}</dd>
      @if (b.kind === 'table') {
        <dt i18n>Food bill</dt>
        <dd class="num">
          {{ b.bill === null ? (over() ? texts.none : texts.notEnteredYet) : (b.bill | inr) }}
        </dd>
      }
      @if (b.payment !== 'at-property') {
        <dt i18n>Paid in the app</dt>
        <dd class="num">
          {{ m.inApp + m.refunded | inr }}{{ b.payMethod ? texts.by(b.payMethod) : '' }}
        </dd>
      }
      @if (m.refunded) {
        <dt i18n>Refunded</dt>
        <dd class="num">{{ m.refunded | inr }}</dd>
      }
      @if (b.collected; as c) {
        <dt i18n>Paid at the property</dt>
        <dd class="num">
          {{ c.amount | inr
          }}{{ c.amount ? (c.method ? texts.by2(c.method) : texts.methodNotRecorded) : '' }}
        </dd>
      }
      <dt i18n>Still to pay</dt>
      <dd class="num strong">{{ m.pending === null ? texts.theFoodBill : (m.pending | inr) }}</dd>
    </dl>
  `,
  styles: `
    :host {
      display: grid;
      gap: 1rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookingMoneyComponent {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    none: $localize`None`,
    notEnteredYet: $localize`Not entered yet`,
    by: (payMethod: unknown) => $localize` by ${payMethod}:payMethod:`,
    by2: (method: string) => $localize` by ${term(method)}:method:`,
    methodNotRecorded: $localize`, method not recorded`,
    theFoodBill: $localize`The food bill`,
  };

  readonly booking = input.required<Booking>();
  readonly viewer = input.required<PriceViewer>();

  protected readonly ways = PAY_WAYS;
  protected readonly bill = computed(() => billOf(this.booking()));
  /** No visit took place, so there is no bill to wait for. */
  protected readonly over = computed(() =>
    ['cancelled', 'declined', 'expired', 'no-show'].includes(this.booking().status),
  );
  protected readonly detail = computed(() => {
    const b = this.booking();
    if (b.kind === 'ticket') return countOf(b.seatIds.length, $localize`seat`);
    if (b.kind !== 'stay') return '';
    const nights = countOf(daysBetween(b.start, b.end), $localize`night`);
    return [
      nights,
      b.units > 1 && countOf(b.units, $localize`room`),
      b.late && lateText(b.late.hours),
    ]
      .filter(Boolean)
      .join(', ');
  });
}
