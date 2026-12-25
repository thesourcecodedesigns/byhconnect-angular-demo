import type { Access, AccessLevel, AreaId, User } from '../models';

export interface Area {
  id: AreaId;
  name: string;
  /** What a person who can change things here may do. */
  change: string;
  /** There is nothing to change here. */
  seeOnly?: boolean;
}

export const AREAS: Area[] = [
  {
    id: 'vendors',
    name: 'Vendors and registrations',
    change: 'Approve, suspend and remove vendors, and switch their features',
  },
  {
    id: 'plans',
    name: 'Vendor plans',
    change: 'Change plans and their prices, and move vendors between them',
  },
  { id: 'listings', name: 'Listing reviews', change: 'Approve, send back and suspend listings' },
  {
    id: 'documents',
    name: 'Document expiry',
    change: 'Remind vendors about licences and leases',
  },
  { id: 'websites', name: 'Partner websites', change: 'Add, remove and switch import websites' },
  {
    id: 'bookings',
    name: 'All bookings',
    change: 'Correct a booking, or cancel it and choose the refund',
  },
  {
    id: 'disputes',
    name: 'Refunds and disputes',
    change: 'Refund guests, open cases and settle them',
  },
  { id: 'reviews', name: 'Guest reviews', change: 'Hide reviews and put them back' },
  {
    id: 'guests',
    name: 'Guest accounts',
    change: 'Block and unblock guests, delete accounts and set how long IDs are kept',
  },
  {
    id: 'support',
    name: 'Support tickets',
    change: 'Answer guests, and open and resolve tickets',
  },
  {
    id: 'announcements',
    name: 'Announcements',
    change: 'Send notices to vendors and withdraw them',
  },
  {
    id: 'homepage',
    name: 'Homepage and coupons',
    change: 'Change the search tiles, banners and featured listings, and create coupons',
  },
  {
    id: 'tokens',
    name: 'Tokens and scratch cards',
    change: 'Change the token rules, and add or remove a guest’s tokens',
  },
  {
    id: 'notifications',
    name: 'Guest notifications',
    change: 'Choose what guests are told, how, and in which words',
  },
  {
    id: 'help',
    name: 'Help and legal pages',
    change: 'Write help answers, the support contact and the legal pages',
  },
  {
    id: 'translations',
    name: 'Translations',
    change: 'Write and approve the Hindi and Malayalam texts',
  },
  {
    id: 'payments',
    name: 'Payments',
    change: 'Record payouts to vendors, check failed payments and follow refunds',
  },
  { id: 'commission', name: 'Commission and tax', change: 'Change the commission and GST rates' },
  { id: 'reports', name: 'Reports', change: '', seeOnly: true },
  {
    id: 'users',
    name: 'Partner users',
    change: 'Add, remove and switch off people who work for vendors',
  },
  {
    id: 'settings',
    name: 'App settings',
    change: 'Change policies, limits, amenities, cities, property categories and the app colours',
  },
  { id: 'activity', name: 'Activity log', change: '', seeOnly: true },
];

export const areaName = (id: AreaId): string => AREAS.find((a) => a.id === id)!.name;

export interface Preset {
  name: string;
  access: Access;
}

/** Starting points for common jobs. */
export const PRESETS: Preset[] = [
  { name: 'Listing reviewer', access: { listings: 'change', documents: 'change', vendors: 'see' } },
  {
    name: 'Guest support',
    access: {
      bookings: 'change',
      disputes: 'change',
      reviews: 'change',
      guests: 'change',
      support: 'change',
      help: 'change',
      tokens: 'see',
      vendors: 'see',
      users: 'see',
    },
  },
  {
    name: 'Finance',
    access: {
      payments: 'change',
      commission: 'see',
      disputes: 'see',
      bookings: 'see',
      reports: 'see',
      plans: 'see',
    },
  },
  {
    name: 'Marketing',
    access: {
      homepage: 'change',
      announcements: 'change',
      tokens: 'change',
      notifications: 'change',
      help: 'change',
      translations: 'change',
      reports: 'see',
    },
  },
];

/** Super admins can do everything. Partners never come here. */
export const mayUse = (user: User | null, area: AreaId, level: AccessLevel): boolean => {
  if (user?.kind === 'admin') return true;
  if (user?.kind !== 'staff') return false;
  const has = user.access?.[area];
  return level === 'see' ? !!has : has === 'change';
};
