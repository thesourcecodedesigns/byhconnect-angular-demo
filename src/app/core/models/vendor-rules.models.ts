/** A rule with its values. The values are kept while the vendor has it switched off. */
export type VendorRule<Values = unknown> = Values & { enabled: boolean };

/**
 * The prices and limits a vendor sets for its own rooms, tables and halls. The guest app reads the
 * same shape, so keep the names equal there. Shares are parts of a price: 0.1 is 10%. Taxes,
 * coupons, tokens and the pay-now discount are not here, because Book Your Hour sets those.
 */
export interface VendorRules {
  /** Stays: check out later on the last day, by the hour. Off: not offered. */
  lateCheckOut: VendorRule<{
    /** Each hour costs this share of the nightly rate. */
    hourShare: number;
    maxHours: number;
  }>;
  /** Stays: add nights at the nightly rate. Off: not offered. */
  extraNights: VendorRule<{
    /** Most nights that can be added at once. */
    maxNights: number;
  }>;
  /** Halls: add hours to a booking. Off: not offered. */
  extraHallHours: VendorRule<{
    /** Each hour costs this share of the day rate. */
    hourShare: number;
    /** Longest booking in all. */
    maxHours: number;
  }>;
  /** Halls: shorter events cost this share of the day rate. Off: every event costs the full day. */
  shortEvents: VendorRule<{ fourHours: number; halfDay: number }>;
  /** Halls: paid in the app to hold the date. Off: everything is paid at the venue. */
  hallAdvance: VendorRule<{
    /** This share of the total, rounded up to a multiple of `roundTo` rupees. */
    share: number;
    roundTo: number;
  }>;
  /** Tables: paid in the app and taken off the bill. Off: a table is booked without paying. */
  tableHold: VendorRule<{ amount: number }>;
  /** Stays: how long the guest has to pay after a yes. Off: until the booking ends. */
  payTime: VendorRule<{ hours: number }>;
  /** The date and time can move only while cancelling is free. Off: until the day before. */
  dateLock: VendorRule;
}

export type RuleId = keyof VendorRules;

/**
 * The rules a vendor changed for one property, from one moment. Versions are only ever added, and
 * a booking follows the version in force when it was made.
 */
export interface RuleVersion {
  from: string;
  by: string;
  rules: Partial<VendorRules>;
}
