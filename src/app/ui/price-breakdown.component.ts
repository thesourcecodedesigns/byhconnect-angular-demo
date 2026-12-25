import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { countOf } from '../core/language';
import { offerName, tokensOff, totalOf } from '../core/data/price';
import type { BookingKind, OrderedDrink, PriceParts } from '../core/models';
import { inr } from './inr.pipe';

export type PriceViewer = 'guest' | 'vendor' | 'platform';

interface Line {
  label: string;
  value: string;
  /** Who pays for a discount. Guests do not see it. */
  hint?: string;
}

const BASE: Record<BookingKind, string> = {
  stay: $localize`Room`,
  table: $localize`Table hold`,
  space: $localize`Space rental`,
  ticket: $localize`Tickets`,
};

/** How one price was worked out, line by line. The same lines for the guest, the vendor and us. */
@Component({
  selector: 'app-price-breakdown',
  template: `
    <dl class="num">
      @for (l of lines(); track l.label) {
        <div>
          <dt>
            {{ l.label }}
            @if (l.hint) {
              <span class="hint">{{ l.hint }}</span>
            }
          </dt>
          <dd>{{ l.value }}</dd>
        </div>
      }
      <div class="total">
        <dt i18n>Total</dt>
        <dd>{{ total() }}</dd>
      </div>
    </dl>
  `,
  styles: `
    dl {
      display: grid;
      gap: 0.375rem;
      margin: 0;
    }
    div {
      display: flex;
      justify-content: space-between;
      gap: 1rem;
    }
    dt,
    dd {
      margin: 0;
    }
    dd {
      white-space: nowrap;
    }
    .hint {
      display: block;
      font-size: var(--byh-text-xs);
      opacity: 0.75;
    }
    .total {
      padding-top: 0.5rem;
      border-top: 1px solid var(--byh-border-subtle);
      font-weight: 700;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PriceBreakdownComponent {
  readonly parts = input.required<PriceParts>();
  readonly kind = input.required<BookingKind>();
  readonly viewer = input<PriceViewer>('guest');
  /** For example "2 nights". Added to the first line. */
  readonly detail = input('');
  /** Shown line by line. The price holds only their sum. */
  readonly drinks = input<OrderedDrink[]>([]);

  protected readonly total = computed(() => inr(totalOf(this.parts())));
  protected readonly lines = computed<Line[]>(() => {
    const p = this.parts();
    const less = (n: number) => `−${inr(n)}`;
    const byVendor = {
      guest: '',
      vendor: $localize`Paid for by you`,
      platform: $localize`Paid for by the vendor`,
    };
    const byUs = {
      guest: '',
      vendor: $localize`Paid for by Book Your Hour`,
      platform: $localize`Paid for by Book Your Hour`,
    };
    const vendor = byVendor[this.viewer()];
    const us = byUs[this.viewer()];
    const out: Line[] = [
      {
        label: `${BASE[this.kind()]}${this.detail() ? `, ${this.detail()}` : ''}`,
        value: inr(p.base),
      },
    ];
    if (p.promotion?.off)
      out.push({
        label: offerName(p.promotion),
        value: less(p.promotion.off),
        hint: vendor,
      });
    if (p.taxRate)
      out.push({
        label:
          this.kind() === 'ticket'
            ? $localize`GST (${p.taxRate}:taxRate:%)`
            : $localize`Taxes (${p.taxRate}:taxRate:%)`,
        value: inr(p.tax),
      });
    for (const d of this.drinks())
      out.push({ label: `${d.name} × ${d.quantity}`, value: inr(d.price * d.quantity) });
    if (p.payNow?.off)
      out.push({
        label: $localize`Pay-now discount (${p.payNow.percent}:percent:%)`,
        value: less(p.payNow.off),
        hint: us,
      });
    if (p.coupon)
      out.push({
        label: $localize`Coupon ${p.coupon.code}:code:`,
        value: less(p.coupon.off),
        hint: us,
      });
    if (p.tokens)
      out.push({
        label: countOf(p.tokens, $localize`token`),
        value: less(tokensOff(p)),
        hint: us,
      });
    return out;
  });
}
