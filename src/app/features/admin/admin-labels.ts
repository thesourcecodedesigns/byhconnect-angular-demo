import type { ExpiryState } from '../../core/data/documents';
import type { MoneyState } from '../../core/data/money-state';
import type {
  ActivityType,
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
  pending: { label: 'Waiting for approval', tone: 'tag--wait' },
  active: { label: 'Active', tone: 'tag--good' },
  suspended: { label: 'Suspended', tone: 'tag--bad' },
  declined: { label: 'Declined', tone: '' },
  removed: { label: 'Removed', tone: '' },
};

export const USER_STATUS: Record<User['status'], Label> = {
  active: { label: 'Active', tone: 'tag--good' },
  invited: { label: 'Not signed in yet', tone: 'tag--wait' },
  off: { label: 'Sign-in off', tone: 'tag--bad' },
};

export const KIND_NAMES: Record<PropertyKind, string> = {
  stay: 'Stays',
  restaurant: 'Restaurants and cafés',
  hall: 'Halls',
  cinema: 'Movie theatres',
  seminar: 'Seminar halls',
};

export const ACTIVITY_LABELS: Record<ActivityType, string> = {
  'sign-in': 'Sign-ins',
  vendors: 'Vendors',
  features: 'Features',
  users: 'Users',
  websites: 'Partner websites',
  payments: 'Payments',
  commission: 'Commission',
  disputes: 'Refunds and disputes',
  listings: 'Listings',
  bookings: 'Bookings',
  selling: 'Rates and offers',
  guests: 'Guests',
  reviews: 'Guest reviews',
  announcements: 'Announcements',
  settings: 'App settings',
  plans: 'Vendor plans',
  homepage: 'Homepage and coupons',
};

export const EXPIRY_LABELS: Record<ExpiryState, Label> = {
  expired: { label: 'Ended', tone: 'tag--bad' },
  soon: { label: 'Ending soon', tone: 'tag--wait' },
  missing: { label: 'No date', tone: 'tag--info' },
  ok: { label: 'In date', tone: 'tag--good' },
};

export const MONEY_LABELS: Record<MoneyState, Label> = {
  owed: { label: 'Owed to vendor', tone: 'tag--good' },
  'paid-out': { label: 'Paid out', tone: '' },
  held: { label: 'Held until the visit', tone: 'tag--info' },
  collect: { label: 'Vendor collects', tone: 'tag--wait' },
  collected: { label: 'Paid at the property', tone: '' },
  refunded: { label: 'Refunded', tone: 'tag--bad' },
};

export const DISPUTE_TOPICS: DisputeTopic[] = [
  'Refund request',
  'Problem at the property',
  'Marked as a no-show',
  'Guest behaviour',
  'Payment',
  'Something else',
];
