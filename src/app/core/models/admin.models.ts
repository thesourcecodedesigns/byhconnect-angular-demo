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
}

/** Parts of the partner app that the super admin can switch off for one vendor. */
export type FeatureId =
  | 'messages'
  | 'promotions'
  | 'calendar-sync'
  | 'events'
  | 'reviews'
  | 'performance'
  | 'ai-descriptions';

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
  /** Everything is on unless it is listed here. */
  featuresOff: FeatureId[];
}

export type ActivityType =
  | 'sign-in'
  | 'websites'
  | 'vendors'
  | 'features'
  | 'users'
  | 'payments'
  | 'listings'
  | 'bookings'
  | 'selling';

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
  amount: number;
  bookings: number;
  reference: string;
  paidAt: string;
  paidBy: string;
}
