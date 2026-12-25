import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { billOf } from '../core/data/bill';
import { countOf } from '../core/data/app-settings';
import { daysBetween } from '../core/dates';
import type { Booking } from '../core/models';
import { InrPipe } from './inr.pipe';
import { PriceBreakdownComponent, type PriceViewer } from './price-breakdown.component';

const PAY_WAYS: Record<Booking['payment'], string> = {
  prepaid: 'Pay now, in the app',
  'at-property': 'Pay at the property',
  hold: 'Table hold in the app, meal at the restaurant',
  advance: 'Advance in the app, balance at the venue',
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
      <p class="small">
        {{ offer.name }}: {{ offer.percent }}% off the food bill, taken off at the restaurant.
      </p>
    }
    <dl class="facts">
      <dt>How the guest pays</dt>
      <dd>{{ ways[b.payment] }}</dd>
      @if (b.kind === 'table') {
        <dt>Food bill</dt>
        <dd class="num">
          {{ b.bill === null ? (over() ? 'None' : 'Not entered yet') : (b.bill | inr) }}
        </dd>
      }
      @if (b.payment !== 'at-property') {
        <dt>Paid in the app</dt>
        <dd class="num">
          {{ m.inApp + m.refunded | inr }}{{ b.payMethod ? ' by ' + b.payMethod : '' }}
        </dd>
      }
      @if (m.refunded) {
        <dt>Refunded</dt>
        <dd class="num">{{ m.refunded | inr }}</dd>
      }
      @if (b.collected; as c) {
        <dt>Paid at the property</dt>
        <dd class="num">
          {{ c.amount | inr
          }}{{ c.amount ? (c.method ? ' by ' + c.method : ', method not recorded') : '' }}
        </dd>
      }
      <dt>Still to pay</dt>
      <dd class="num strong">{{ m.pending === null ? 'The food bill' : (m.pending | inr) }}</dd>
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
    if (b.kind === 'ticket') return countOf(b.seatIds.length, 'seat');
    if (b.kind !== 'stay') return '';
    const nights = countOf(daysBetween(b.start, b.end), 'night');
    return b.units > 1 ? `${nights}, ${countOf(b.units, 'room')}` : nights;
  });
}
