import type { EventType } from './booking.models';
import type { RuleVersion } from './vendor-rules.models';

/** A cinema, a seminar hall or a stadium sells numbered seats only. A hall rents its spaces too. */
export type PropertyKind = 'stay' | 'restaurant' | 'hall' | 'cinema' | 'seminar' | 'stadium';
/** The kinds that sell numbered seats and nothing else. */
export type SeatedKind = 'cinema' | 'seminar' | 'stadium';

/** The ten stay types from onboarding, plus hotels, places to eat, halls and seated venues. */
export type PropertyType =
  | 'Hotel'
  | 'Homestay'
  | 'Villa'
  | 'Apartment'
  | 'Resort'
  | 'Guest house'
  | 'Bed and breakfast'
  | 'Farm stay'
  | 'Cottage'
  | 'Houseboat'
  | 'Heritage home'
  | 'Restaurant'
  | 'Café'
  | 'Bar'
  | 'Event hall'
  | 'Meeting venue'
  | 'Movie theatre'
  | 'Seminar hall'
  | 'Stadium'
  /** Added by the super admin in the app settings. */
  | (string & {});

/** How a stay is sold. Hotels always use grouped categories. */
export type ListingChoice = 'entire' | 'individual' | 'grouped';

export type PropertyStatus = 'draft' | 'in-review' | 'changes-requested' | 'live' | 'suspended';

export type StepId =
  'basic' | 'location' | 'units' | 'amenities' | 'photos' | 'policies' | 'pricing' | 'documents';

export interface BasicInfo {
  yearBuilt: number | null;
  bookingsSince: number | null;
  hostType: 'individual' | 'business';
  hostLivesHere: boolean;
  email: string;
  emailVerified: boolean;
  mobile: string;
  mobileVerified: boolean;
  whatsapp: string;
  landline: string;
  description: string;
}

export type DescriptionStyle = 'friendly' | 'polished' | 'short';

/** Suggested text that guests never see until the partner uses it and saves the listing. */
export interface DescriptionDraft {
  text: string;
  style: DescriptionStyle;
  /** Counts up each time the partner asks for another wording. */
  variant: number;
  /** True once the partner has typed in the draft. */
  edited: boolean;
}

export interface PropertyLocation {
  address: string;
  locality: string;
  city: string;
  pincode: string;
  lat: number;
  lng: number;
  directions: string;
}

export interface RoomType {
  id: string;
  name: string;
  units: number;
  beds: string;
  sizeSqft: number;
  maxGuests: number;
  basePrice: number;
  extraGuestCharge: number;
  breakfastIncluded: boolean;
  /** What guests read about the bedroom and the bathroom, one feature each. */
  bedroom: string[];
  bathroom: string[];
  /** Only what this room has. The property's own amenities are listed once for all rooms. */
  amenities: string[];
}

/** Which of these a vendor can choose depends on the kind of property: see `PHOTO_GROUPS`. */
export type PhotoCategory =
  | 'Exterior'
  | 'Rooms'
  | 'Bathroom'
  | 'Dining'
  | 'Food'
  | 'Common areas'
  | 'Room plan'
  | 'Interiors'
  | 'Outdoor'
  | 'Halls'
  | 'Meeting rooms'
  | 'Events'
  | 'Screens'
  | 'Seminar rooms'
  | 'Foyer'
  | 'Ground'
  | 'Stands';

export interface Photo {
  id: string;
  src: string;
  category: PhotoCategory;
  /** Stays only: the room type it shows. Without one it shows the property as a whole. */
  roomTypeId?: string;
}

/** When guests pay for a room: they choose, always in the app, or always at the property. */
export type PaymentChoice = 'either' | 'now' | 'property';

export interface Policies {
  checkIn: string;
  checkOut: string;
  houseRules: string;
  idRules: string;
  petsAllowed: boolean;
  /** Stays and restaurants. Guests can look for it. */
  coupleFriendly: boolean;
  /** Stays only. Tables, spaces and tickets each have their own way to pay. */
  payment: PaymentChoice;
  cancellation: CancellationPolicyId;
  opens: string;
  closes: string;
  cuisines: string;
  dressCode: string;
}

export type CancellationPolicyId = 'flexible' | 'moderate' | 'strict' | (string & {});

export interface MenuItem {
  id: string;
  section: string;
  name: string;
  price: number;
  veg: boolean;
  description: string;
  /** Guests do not see a dish that is off. */
  on: boolean;
}

/** A set menu that a hall serves at events, priced for each guest. */
export interface CateringMenu {
  id: string;
  name: string;
  pricePerPlate: number;
  veg: boolean;
  /** The dishes, as guests read them. */
  description: string;
  minGuests: number;
  on: boolean;
}

/** A part of a restaurant as guests know it, such as a terrace. It is not tied to the table plan. */
export interface DiningSpace {
  id: string;
  name: string;
  seats: number;
}

export interface DiningOptions {
  pricePerPerson: number;
  minimumSpend: number;
}

/** Sensitive fields. Only owners and authorised staff may open them, and each view is logged. */
export interface Documents {
  pan: string;
  gstRegistered: boolean;
  gstin: string;
  fssai: string;
  /** Last valid day, `yyyy-mm-dd`. Empty when not given. */
  fssaiExpires: string;
  ownershipProof: string;
  /** The vendor rents the property. */
  leased: boolean;
  leaseExpires: string;
  accountName: string;
  accountNumber: string;
  ifsc: string;
}

export interface DocumentView {
  at: string;
  by: string;
}

export interface ReviewComment {
  step: StepId;
  text: string;
}

export interface StatusEvent {
  at: string;
  text: string;
}

/** Changes to a live listing that guests do not see until staff approve them. */
export interface PendingEdit {
  submittedAt: string;
  name?: string;
  location?: PropertyLocation;
  photos?: Photo[];
}

export interface Property {
  id: string;
  vendorId: string;
  name: string;
  kind: PropertyKind;
  type: PropertyType;
  listingChoice: ListingChoice | null;
  /** The listing's existing page on another booking site, kept for staff to check. */
  externalLink: string;
  /** Set when details were filled in from that page. Lists the steps the partner should check. */
  importedFrom?: { siteName: string; at: string; steps: StepId[] } | null;
  status: PropertyStatus;
  rating: number | null;
  reviewCount: number;
  basic: BasicInfo;
  location: PropertyLocation;
  roomTypes: RoomType[];
  amenities: string[];
  photos: Photo[];
  policies: Policies;
  /** Hotel stars, from 1 to 5. Null when the property has none. */
  stars: number | null;
  menu: MenuItem[];
  /** Halls only. */
  catering: CateringMenu[];
  eventTypes: EventType[];
  /** Restaurants only. */
  styles: string[];
  diningSpaces: DiningSpace[];
  dining: DiningOptions;
  opensOn: string;
  documents: Documents;
  documentViews: DocumentView[];
  savedSteps: StepId[];
  comments: ReviewComment[];
  events: StatusEvent[];
  submittedAt: string | null;
  pendingEdit: PendingEdit | null;
  descriptionDraft?: DescriptionDraft | null;
  /** True while the listing is offline only because its vendor is suspended or removed. */
  heldWithVendor?: boolean;
  /** When on, a booking waits for the partner before it is confirmed. */
  acceptFirst: boolean;
  welcomeNote: string;
  /** The vendor's own prices and rules. Missing while it uses the starting ones. */
  ruleVersions?: RuleVersion[];
}

export type Role = 'owner' | 'manager' | 'front-desk';

export interface Member {
  id: string;
  propertyId: string;
  name: string;
  email: string;
  role: Role;
  status: 'active' | 'invited';
}
