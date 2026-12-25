import type { SpaceDuration } from './booking.models';

/** The part of a hall booking paid in the app: 1 is all of it, 3 is a third. */
export type AdvancePart = 1 | 2 | 3 | 4 | 5;

/** The numbers behind every price. Percentages are whole or half, such as 12.5. */
export interface PriceRules {
  stayTax: number;
  spaceTax: number;
  ticketTax: number;
  /** Taken off a room when the guest pays in the app. Book Your Hour pays for it. */
  payNowOff: number;
  /** How long each hall booking lasts, and its share of the day rate. */
  durations: Record<SpaceDuration, { hours: number; percent: number }>;
  advancePart: AdvancePart;
  /** The advance is rounded up to a multiple of this many rupees. */
  advanceStep: number;
}

/** Versions are only ever added. A booking stores its own price, so an old one never changes. */
export interface PriceVersion {
  from: string;
  by: string;
  rules: PriceRules;
}

/** How the total of one booking was worked out, in whole rupees. */
export interface PriceParts {
  /** Room nights, space rental, tickets or the table hold, before anything comes off. */
  base: number;
  /** The vendor's own offer. For a table it comes off the food bill, so `off` is 0. */
  promotion: { id: string; name: string; percent: number; off: number } | null;
  /** The next three are paid for by Book Your Hour, so the vendor still gets the full price. */
  payNow: { percent: number; off: number } | null;
  coupon: { id: string; code: string; off: number } | null;
  tokens: number;
  /** Rupees each token took off when the guest booked. */
  tokenValue: number;
  taxRate: number;
  tax: number;
  /** Drinks ordered with tickets. Their prices include taxes, so no tax is added. */
  drinks: number;
}

/** How a guest paid in the app. */
export type AppPayMethod = 'UPI' | 'Card' | 'Net banking';

/** How a guest paid at the property. */
export type VenuePayMethod = 'Cash' | 'Card' | 'UPI';

export interface VenuePayment {
  amount: number;
  /** Null when nobody recorded it. */
  method: VenuePayMethod | null;
  at: string;
}
