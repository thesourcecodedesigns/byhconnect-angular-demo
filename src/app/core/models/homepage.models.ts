import type { IconName } from '../../ui/icons';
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

/** What a tile or a quick tag narrows the results to. */
export type RuleBy =
  | 'near'
  | 'type'
  | 'amenity'
  | 'style'
  | 'event'
  | 'stars'
  | 'rating'
  | 'free-cancel'
  | 'couple'
  | 'pets'
  | 'offers';

export interface SearchRule {
  by: RuleBy;
  /** Which type, amenity, style or event, or the fewest stars. Empty for the others. */
  value: string;
}

/** The three tabs of the guest app's first screen. */
export type HomeTab = 'stay' | 'restaurant' | 'hall';

export interface CategoryTile {
  id: string;
  tab: HomeTab;
  label: string;
  icon: IconName;
  /** The results it opens. A tile can lead to another tab, as "Fine dining" does under Rooms. */
  opens: HomeTab;
  rule: SearchRule;
  on: boolean;
}

/** A chip above the search results. */
export interface QuickTag {
  id: string;
  label: string;
  rule: SearchRule;
  on: boolean;
}

export interface PopularArea {
  id: string;
  /** Matches the area and the city of a listing's address. */
  area: string;
  city: string;
  on: boolean;
}

/** Every list is in the order guests see it. */
export interface Homepage {
  tiles: CategoryTile[];
  tags: QuickTag[];
  areas: PopularArea[];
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
