import type { PropertyKind } from './property.models';

export type AccountKind = 'partner' | 'staff' | 'admin';

/** Someone who can sign in. What a partner may do is set per property, in `Member`. */
export interface User {
  email: string;
  name: string;
  mobile: string;
  kind: AccountKind;
  /** An invited person becomes active the first time they sign in. */
  status: 'active' | 'invited' | 'off';
  addedAt: string;
  lastSignInAt: string | null;
  /** Staff only: what a super admin lets this person open. An area that is missing is hidden. */
  access?: Access;
}

/** Parts of the admin area that a super admin can open up to staff. */
export type AreaId =
  | 'vendors'
  | 'listings'
  | 'websites'
  | 'bookings'
  | 'disputes'
  | 'payments'
  | 'commission'
  | 'reports'
  | 'users'
  | 'activity'
  | 'guests'
  | 'reviews'
  | 'documents'
  | 'announcements'
  | 'settings'
  | 'plans'
  | 'homepage'
  | 'tokens'
  | 'support'
  | 'help'
  | 'notifications'
  | 'translations';

export type AccessLevel = 'see' | 'change';
export type Access = Partial<Record<AreaId, AccessLevel>>;

/** Parts of the partner app that the super admin can switch off for one vendor. */
export type FeatureId =
  | 'messages'
  | 'promotions'
  | 'calendar-sync'
  | 'events'
  | 'reviews'
  | 'performance'
  | 'ai-descriptions';

/** A tier that vendors pay for by the month. */
export interface VendorPlan {
  id: string;
  name: string;
  summary: string;
  /** Rupees a month, before GST. 0 is free. */
  price: number;
  features: FeatureId[];
  /** New vendors start here. Exactly one plan has this. */
  isDefault: boolean;
}

export type VendorStatus = 'pending' | 'active' | 'suspended' | 'declined' | 'removed';

export interface VendorDetails {
  businessName: string;
  ownerName: string;
  ownerEmail: string;
  mobile: string;
  city: string;
  /** What the business plans to list. */
  kinds: PropertyKind[];
  note: string;
}

/** A business that lists properties: a hotel, restaurant or hall owner. */
export interface Vendor extends VendorDetails {
  id: string;
  status: VendorStatus;
  registeredAt: string;
  /** Why the vendor was declined, suspended or removed. */
  reason: string;
  /** The plan decides which features are on. */
  planId: string;
  planSince: string;
  /** Switched by hand for this vendor, whatever the plan says. */
  featureOverrides: Partial<Record<FeatureId, boolean>>;
  /** Another plan the owner asked for, until Book Your Hour decides. */
  planRequest: { planId: string; at: string; by: string } | null;
}

export type ActivityType =
  | 'sign-in'
  | 'websites'
  | 'vendors'
  | 'features'
  | 'users'
  | 'payments'
  | 'commission'
  | 'disputes'
  | 'listings'
  | 'bookings'
  | 'selling'
  | 'guests'
  | 'reviews'
  | 'announcements'
  | 'settings'
  | 'plans'
  | 'homepage'
  | 'tokens'
  | 'support'
  | 'help'
  | 'notifications'
  | 'translations';

export interface ActivityEntry {
  id: string;
  at: string;
  type: ActivityType;
  text: string;
  /** Empty when nobody was signed in. */
  email: string;
  name: string;
  kind: AccountKind | 'visitor';
  vendorId: string | null;
  /** The browser used. Sign-ins only. */
  device?: string;
  failed?: boolean;
}

/** Money sent to the bank account of one property. Each booking it covers holds its id. */
export interface Payout {
  id: string;
  propertyId: string;
  vendorId: string;
  /** The sum transferred: what guests paid and our discounts, less commission, GST and money taken back. */
  amount: number;
  /** What guests paid in the app for the bookings covered. */
  paid: number;
  /** Discounts Book Your Hour paid for on those bookings. */
  topUp: number;
  commission: number;
  gst: number;
  /** Refunds on bookings that an earlier payout had already covered. */
  takenBack: number;
  bookings: number;
  reference: string;
  paidAt: string;
  paidBy: string;
}

/**
 * One change of a rate. Rules are only ever added, and a booking follows the rules in force
 * when it was made, so a new rate never changes what a vendor is already owed.
 */
export interface FeeRule {
  id: string;
  /** The default commission, the GST on commission, or the id of one vendor. */
  scope: 'default' | 'gst' | (string & {});
  /** A percentage. Null puts the vendor back on the default rate. */
  rate: number | null;
  from: string;
  by: string;
}

/** Money returned to a guest by Book Your Hour. */
export interface Refund {
  id: string;
  bookingId: string;
  propertyId: string;
  vendorId: string;
  amount: number;
  reason: string;
  at: string;
  by: string;
  /** What the vendor owes back, because an earlier payout covered the booking. */
  takeBack: number;
  /** The later payout that took it back. */
  takenBackIn: string | null;
}

export type DisputeTopic =
  | 'Refund request'
  | 'Problem at the property'
  | 'Marked as a no-show'
  | 'Guest behaviour'
  | 'Payment'
  | 'Something else';

export interface Dispute {
  id: string;
  /** The number people quote, for example "C1042". */
  code: string;
  bookingId: string;
  propertyId: string;
  vendorId: string;
  from: 'guest' | 'vendor';
  topic: DisputeTopic;
  text: string;
  /** The refund asked for. 0 when it is not about money. */
  asked: number;
  openedAt: string;
  /** Seen by Book Your Hour only. */
  notes: { at: string; by: string; text: string }[];
  /** Null while the case is open. */
  outcome: { at: string; by: string; refund: number; text: string } | null;
}
