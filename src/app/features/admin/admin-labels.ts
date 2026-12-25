import type { ExpiryState } from '../../core/data/documents';
import type { MoneyState } from '../../core/data/money-state';
import type {
  ActivityType,
  AttemptStatus,
  DisputeTopic,
  PropertyKind,
  User,
  VendorStatus,
} from '../../core/models';

interface Label {
  label: string;
  tone: string;
}

export const VENDOR_STATUS: Record<VendorStatus, Label> = {
  pending: { label: $localize`Waiting for approval`, tone: 'tag--wait' },
  active: { label: $localize`Active`, tone: 'tag--good' },
  suspended: { label: $localize`Suspended`, tone: 'tag--bad' },
  declined: { label: $localize`Declined`, tone: '' },
  removed: { label: $localize`Removed`, tone: '' },
};

export const USER_STATUS: Record<User['status'], Label> = {
  active: { label: $localize`Active`, tone: 'tag--good' },
  invited: { label: $localize`Not signed in yet`, tone: 'tag--wait' },
  off: { label: $localize`Sign-in off`, tone: 'tag--bad' },
};

export const KIND_NAMES: Record<PropertyKind, string> = {
  stay: $localize`Stays`,
  restaurant: $localize`Restaurants and cafés`,
  hall: $localize`Halls`,
  cinema: $localize`Movie theatres`,
  seminar: $localize`Seminar halls`,
  stadium: $localize`Stadiums`,
};

export const ACTIVITY_LABELS: Record<ActivityType, string> = {
  'sign-in': $localize`Sign-ins`,
  vendors: $localize`Vendors`,
  features: $localize`Features`,
  users: $localize`Users`,
  websites: $localize`Partner websites`,
  payments: $localize`Payments`,
  commission: $localize`Commission`,
  disputes: $localize`Refunds and disputes`,
  listings: $localize`Listings`,
  bookings: $localize`Bookings`,
  selling: $localize`Rates and offers`,
  guests: $localize`Guests`,
  reviews: $localize`Guest reviews`,
  announcements: $localize`Announcements`,
  settings: $localize`App settings`,
  plans: $localize`Vendor plans`,
  homepage: $localize`Homepage and coupons`,
  tokens: $localize`Tokens`,
  support: $localize`Support tickets`,
  help: $localize`Help and legal pages`,
  notifications: $localize`Guest notifications`,
  translations: $localize`Translations`,
};

export const EXPIRY_LABELS: Record<ExpiryState, Label> = {
  expired: { label: $localize`Ended`, tone: 'tag--bad' },
  soon: { label: $localize`Ending soon`, tone: 'tag--wait' },
  missing: { label: $localize`No date`, tone: 'tag--info' },
  ok: { label: $localize`In date`, tone: 'tag--good' },
};

export const ATTEMPT_LABELS: Record<AttemptStatus, Label> = {
  pending: { label: $localize`Waiting for the bank`, tone: 'tag--wait' },
  failed: { label: $localize`Failed`, tone: 'tag--bad' },
  'sent-back': { label: $localize`Paid too late`, tone: 'tag--info' },
  paid: { label: $localize`Paid`, tone: 'tag--good' },
};

export const MONEY_LABELS: Record<MoneyState, Label> = {
  owed: { label: $localize`Owed to vendor`, tone: 'tag--good' },
  'paid-out': { label: $localize`Paid out`, tone: '' },
  held: { label: $localize`Held until the visit`, tone: 'tag--info' },
  collect: { label: $localize`Vendor collects`, tone: 'tag--wait' },
  collected: { label: $localize`Paid at the property`, tone: '' },
  refunded: { label: $localize`Refunded`, tone: 'tag--bad' },
};

export const DISPUTE_TOPICS: DisputeTopic[] = [
  'Refund request',
  'Problem at the property',
  'Marked as a no-show',
  'Guest behaviour',
  'Payment',
  'Something else',
];
