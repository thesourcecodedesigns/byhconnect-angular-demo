import type { Booking, FeeRule } from '../models';
import { keptInApp } from './money-state';

/** How one sum paid in the app is shared. Whole rupees, so that every total adds up. */
export interface Split {
  paid: number;
  commission: number;
  /** GST on the commission, not on the booking. */
  gst: number;
  /** What the vendor gets. */
  net: number;
}

export const split = (paid: number, rate: number, gstRate: number): Split => {
  const commission = Math.round((paid * rate) / 100);
  const gst = Math.round((commission * gstRate) / 100);
  return { paid, commission, gst, net: paid - commission - gst };
};

export const addSplits = (a: Split, b: Split): Split => ({
  paid: a.paid + b.paid,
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

/** Commission is taken only from money paid in the app, less any refund. */
export const splitBooking = (rules: FeeRule[], vendorId: string, b: Booking): Split =>
  b.payment === 'at-property'
    ? split(keptInApp(b), 0, 0)
    : split(keptInApp(b), commissionAt(rules, vendorId, b.createdAt), gstAt(rules, b.createdAt));
