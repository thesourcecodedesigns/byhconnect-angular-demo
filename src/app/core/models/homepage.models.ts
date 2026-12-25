import type { PropertyKind } from './property.models';

/** When something shows on the guest app's homepage. Local dates, `yyyy-mm-dd`. */
export interface Schedule {
  from: string;
  /** The last day. Empty while there is no end date. */
  to: string;
}

export interface FeaturedListing extends Schedule {
  id: string;
  propertyId: string;
}

/** What opens when a guest taps a banner. */
export type BannerTarget =
  | { to: 'none' }
  | { to: 'kind'; kind: PropertyKind }
  | { to: 'listing'; propertyId: string }
  | { to: 'coupon'; couponId: string };

export interface Banner extends Schedule {
  id: string;
  title: string;
  text: string;
  image: string;
  target: BannerTarget;
  paused: boolean;
}

/** Both lists are in the order guests see them. */
export interface Homepage {
  banners: Banner[];
  featured: FeaturedListing[];
}

/** A code that works at every vendor. Book Your Hour pays the discount, not the vendor. */
export interface Coupon extends Schedule {
  id: string;
  code: string;
  /** What the guest reads, for example "Monsoon weekends". */
  title: string;
  type: 'percent' | 'amount';
  /** A percentage, or whole rupees. */
  value: number;
  /** The most a percentage can take off, in rupees. Null when there is no limit. */
  maxDiscount: number | null;
  minSpend: number;
  /** Empty means every kind of property. */
  kinds: PropertyKind[];
  /** Uses by all guests together. Null when there is no limit. */
  totalUses: number | null;
  usesPerGuest: number;
  /** Listed on the homepage. Otherwise guests need to know the code. */
  onHomepage: boolean;
  paused: boolean;
  used: number;
  /** Rupees given away so far. */
  given: number;
}
