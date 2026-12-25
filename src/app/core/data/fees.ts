import type { Booking, FeeRule } from '../models';
import { keptInApp, paidInApp } from './money-state';
import { paidByUs, vendorPrice } from './price';

/** How one sum paid in the app is shared. Whole rupees, so that every total adds up. */
export interface Split {
  paid: number;
  /** Discounts Book Your Hour pays for. They are added to what the guest paid. */
  topUp: number;
  commission: number;
  /** GST on the commission, not on the booking. */
  gst: number;
  /** What the vendor gets. */
  net: number;
}

/** `taxShare` is the part of the money that is tax. It goes to the vendor without commission. */
export const split = (
  paid: number,
  rate: number,
  gstRate: number,
  topUp = 0,
  taxShare = 0,
): Split => {
  const commission = Math.round(((paid + topUp) * (1 - taxShare) * rate) / 100);
  const gst = Math.round((commission * gstRate) / 100);
  return { paid, topUp, commission, gst, net: paid + topUp - commission - gst };
};

export const addSplits = (a: Split, b: Split): Split => ({
  paid: a.paid + b.paid,
  topUp: a.topUp + b.topUp,
  commission: a.commission + b.commission,
  gst: a.gst + b.gst,
  net: a.net + b.net,
});

const ruleAt = (rules: FeeRule[], scope: string, at: string): FeeRule | undefined =>
  rules.filter((r) => r.scope === scope && r.from <= at).at(-1);

/** The vendor's own rate, or null when it is on the default. */
export const ownRateAt = (rules: FeeRule[], vendorId: string, at: string): number | null =>
  ruleAt(rules, vendorId, at)?.rate ?? null;

export const commissionAt = (rules: FeeRule[], vendorId: string, at: string): number =>
  ownRateAt(rules, vendorId, at) ?? ruleAt(rules, 'default', at)?.rate ?? 0;

export const gstAt = (rules: FeeRule[], at: string): number => ruleAt(rules, 'gst', at)?.rate ?? 0;

/**
 * Commission is taken only from money paid in the app, less any refund, and not from tax.
 * Discounts from Book Your Hour are added back first, so they never cost the vendor anything.
 */
export const splitBooking = (rules: FeeRule[], vendorId: string, b: Booking): Split => {
  const kept = keptInApp(b);
  if (b.payment === 'at-property') return split(kept, 0, 0);
  const paid = paidInApp(b);
  const keptShare = paid ? kept / paid : b.paymentStatus === 'refunded' ? 0 : 1;
  const beforeTax = vendorPrice(b.price) + b.price.drinks;
  return split(
    kept,
    commissionAt(rules, vendorId, b.createdAt),
    gstAt(rules, b.createdAt),
    Math.round(paidByUs(b.price) * keptShare),
    beforeTax + b.price.tax ? b.price.tax / (beforeTax + b.price.tax) : 0,
  );
};
