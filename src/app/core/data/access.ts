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
    name: $localize`Vendors and registrations`,
    change: $localize`Approve, suspend and remove vendors, and switch their features`,
  },
  {
    id: 'plans',
    name: $localize`Vendor plans`,
    change: $localize`Change plans and their prices, and move vendors between them`,
  },
  {
    id: 'listings',
    name: $localize`Listing reviews`,
    change: $localize`Approve, send back and suspend listings`,
  },
  {
    id: 'documents',
    name: $localize`Document expiry`,
    change: $localize`Remind vendors about licences and leases`,
  },
  {
    id: 'websites',
    name: $localize`Partner websites`,
    change: $localize`Add, remove and switch import websites`,
  },
  {
    id: 'bookings',
    name: $localize`All bookings`,
    change: $localize`Correct a booking, or cancel it and choose the refund`,
  },
  {
    id: 'disputes',
    name: $localize`Refunds and disputes`,
    change: $localize`Refund guests, open cases and settle them`,
  },
  {
    id: 'reviews',
    name: $localize`Guest reviews`,
    change: $localize`Hide reviews and put them back`,
  },
  {
    id: 'guests',
    name: $localize`Guest accounts`,
    change: $localize`Block and unblock guests, delete accounts and set how long IDs are kept`,
  },
  {
    id: 'support',
    name: $localize`Support tickets`,
    change: $localize`Answer guests, and open and resolve tickets`,
  },
  {
    id: 'announcements',
    name: $localize`Announcements`,
    change: $localize`Send notices to vendors and withdraw them`,
  },
  {
    id: 'homepage',
    name: $localize`Homepage and coupons`,
    change: $localize`Change the search tiles, banners and featured listings, and create coupons`,
  },
  {
    id: 'tokens',
    name: $localize`Tokens and scratch cards`,
    change: $localize`Change the token rules, and add or remove a guest’s tokens`,
  },
  {
    id: 'notifications',
    name: $localize`Guest notifications`,
    change: $localize`Choose what guests are told, how, and in which words`,
  },
  {
    id: 'help',
    name: $localize`Help and legal pages`,
    change: $localize`Write help answers, the support contact and the legal pages`,
  },
  {
    id: 'translations',
    name: $localize`Translations`,
    change: $localize`Write and approve the Hindi and Malayalam texts`,
  },
  {
    id: 'payments',
    name: $localize`Payments`,
    change: $localize`Record payouts to vendors, check failed payments and follow refunds`,
  },
  {
    id: 'commission',
    name: $localize`Commission and tax`,
    change: $localize`Change the commission and GST rates`,
  },
  { id: 'reports', name: $localize`Reports`, change: '', seeOnly: true },
  {
    id: 'users',
    name: $localize`Partner users`,
    change: $localize`Add, remove and switch off people who work for vendors`,
  },
  {
    id: 'settings',
    name: $localize`App settings`,
    change: $localize`Change policies, limits, amenities, cities, property categories and the app colours`,
  },
  { id: 'activity', name: $localize`Activity log`, change: '', seeOnly: true },
];

export const areaName = (id: AreaId): string => AREAS.find((a) => a.id === id)!.name;

export interface Preset {
  name: string;
  access: Access;
}

/** Starting points for common jobs. */
export const PRESETS: Preset[] = [
  {
    name: $localize`Listing reviewer`,
    access: { listings: 'change', documents: 'change', vendors: 'see' },
  },
  {
    name: $localize`Guest support`,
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
    name: $localize`Finance`,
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
    name: $localize`Marketing`,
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
