import type {
  Coupon,
  PriceParts,
  PriceRules,
  Promotion,
  PropertyKind,
  SpaceDuration,
} from '../models';
import { showState, tryCoupon } from './homepage';

/** The super admin can change these. The tax rates are still to be checked by an accountant. */
export const defaultPrices = (): PriceRules => ({
  stayTax: 12,
  spaceTax: 12.5,
  ticketTax: 18,
  payNowOff: 5,
  durations: {
    '4-hours': { hours: 4, percent: 40 },
    'half-day': { hours: 6, percent: 60 },
    'full-day': { hours: 12, percent: 100 },
  },
  advancePart: 3,
  advanceStep: 1000,
});

const share = (amount: number, percent: number): number => Math.round((amount * percent) / 100);

/** What the vendor charges before tax, after its own offer. Drinks are counted apart. */
export const vendorPrice = (p: PriceParts): number => p.base - (p.promotion?.off ?? 0);

/** What the tokens took off, in rupees. */
export const tokensOff = (p: Pick<PriceParts, 'tokens' | 'tokenValue'>): number =>
  p.tokens * p.tokenValue;

/** Discounts that Book Your Hour pays for. */
export const paidByUs = (p: PriceParts): number =>
  (p.payNow?.off ?? 0) + (p.coupon?.off ?? 0) + tokensOff(p);

export const totalOf = (p: PriceParts): number => vendorPrice(p) + p.tax + p.drinks - paidByUs(p);

/** A price with nothing taken off and no tax, such as the hold for a table. */
export const plainPrice = (base: number): PriceParts => ({
  base,
  promotion: null,
  payNow: null,
  coupon: null,
  tokens: 0,
  tokenValue: 1,
  taxRate: 0,
  tax: 0,
  drinks: 0,
});

/** The best offer running on a day. Offers do not add up. */
export const promotionOn = (
  promotions: Promotion[],
  propertyId: string,
  day: string,
): Promotion | null =>
  promotions
    .filter((p) => p.propertyId === propertyId && showState(p, day) === 'running')
    .reduce<Promotion | null>((best, p) => (best && best.percent >= p.percent ? best : p), null);

/** A price with an offer taken off, as listings show it. */
export const offerPrice = (price: number, promotion: { percent: number } | null): number =>
  price - share(price, promotion?.percent ?? 0);

/** An offer with its percentage, unless the vendor put that in the name. */
export const offerName = (o: { name: string; percent: number }): string =>
  o.name.includes(`${o.percent}%`)
    ? o.name
    : $localize`${o.name}:name: (${o.percent}:percent:% off)`;

export interface PriceOrder {
  base: number;
  taxRate: number;
  promotion: Pick<Promotion, 'id' | 'name' | 'percent'> | null;
  /** The pay-now discount in percent, or 0 when it does not apply. */
  payNowOff?: number;
  /** A code the guest typed. */
  coupon?: { coupon: Coupon; kind: PropertyKind; day: string; usedByGuest: number };
  /** How many tokens the guest wants to use, and what each is worth. */
  tokens?: number;
  tokenValue?: number;
  /** Drinks ordered with tickets, taxes included. No offer comes off them. */
  drinks?: number;
}

/**
 * Works out one price. The order of the steps matters: the vendor's offer comes off first, tax is
 * charged on what is left, and discounts paid for by Book Your Hour never lower the tax or what
 * the vendor gets. A coupon that cannot be used comes back as a problem and takes nothing off.
 */
export const priceOf = (o: PriceOrder): { parts: PriceParts; couponProblem: string | null } => {
  const off = share(o.base, o.promotion?.percent ?? 0);
  const net = o.base - off;
  const payNow = o.payNowOff ? { percent: o.payNowOff, off: share(net, o.payNowOff) } : null;
  const tax = share(net, o.taxRate);
  const tried = o.coupon
    ? tryCoupon(o.coupon.coupon, {
        kind: o.coupon.kind,
        amount: net - (payNow?.off ?? 0),
        day: o.coupon.day,
        usedByGuest: o.coupon.usedByGuest,
      })
    : null;
  const parts: PriceParts = {
    base: o.base,
    promotion: o.promotion && {
      id: o.promotion.id,
      name: o.promotion.name,
      percent: o.promotion.percent,
      off,
    },
    payNow,
    coupon:
      tried && 'off' in tried
        ? { id: o.coupon!.coupon.id, code: o.coupon!.coupon.code, off: tried.off }
        : null,
    tokens: 0,
    tokenValue: o.tokenValue ?? 1,
    taxRate: o.taxRate,
    tax,
    drinks: o.drinks ?? 0,
  };
  // Tokens come off the final total, after tax and every other discount.
  parts.tokens = Math.min(o.tokens ?? 0, Math.floor(totalOf(parts) / parts.tokenValue));
  return { parts, couponProblem: tried && 'problem' in tried ? tried.problem : null };
};

/** The price after a booking gets longer. Offers and the tax rate stay as they were agreed. */
export const longerPrice = (p: PriceParts, extraBase: number): PriceParts => {
  const base = p.base + extraBase;
  const promotion = p.promotion && {
    ...p.promotion,
    off: p.promotion.off + share(extraBase, p.promotion.percent),
  };
  const more = extraBase - share(extraBase, p.promotion?.percent ?? 0);
  return {
    ...p,
    base,
    promotion,
    payNow: p.payNow && { ...p.payNow, off: p.payNow.off + share(more, p.payNow.percent) },
    tax: p.tax + share(more, p.taxRate),
  };
};

/** The rental before tax. */
export const spacePrice = (dayRate: number, duration: SpaceDuration, rules: PriceRules): number =>
  share(dayRate, rules.durations[duration].percent);

/** The part of the total, tax included, that is paid in the app to hold the date. */
export const spaceAdvance = (total: number, rules: PriceRules): number =>
  Math.min(total, Math.ceil(total / rules.advancePart / rules.advanceStep) * rules.advanceStep);

export const ADVANCE_PARTS: Record<PriceRules['advancePart'], string> = {
  1: $localize`the whole amount`,
  2: $localize`half`,
  3: $localize`a third`,
  4: $localize`a quarter`,
  5: $localize`a fifth`,
};
