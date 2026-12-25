import type {
  ListingChoice,
  Photo,
  Policies,
  PropertyLocation,
  PropertyType,
  RoomType,
} from './property.models';

/** A booking site whose listing links partners may import from. The super admin keeps the list. */
export interface PartnerSite {
  id: string;
  name: string;
  /** Lower-case domains without "www". Subdomains of these match too. */
  domains: string[];
  active: boolean;
  addedAt: string;
  addedBy: string;
}

/** What a listing page gave us. The partner checks it before it fills in their own listing. */
export interface ImportedListing {
  siteName: string;
  link: string;
  type: PropertyType;
  listingChoice: ListingChoice;
  name: string;
  description: string;
  location: PropertyLocation;
  roomTypes: RoomType[];
  amenities: string[];
  photos: Photo[];
  policies: Pick<Policies, 'checkIn' | 'checkOut' | 'houseRules' | 'petsAllowed'>;
}

export type ImportPart =
  'about' | 'location' | 'rooms' | 'prices' | 'amenities' | 'photos' | 'policies';
