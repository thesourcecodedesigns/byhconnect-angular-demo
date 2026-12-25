import type { TypeOption } from '../data/reference.data';
import type { PriceVersion } from './pricing.models';
import type { CancellationPolicyId, PropertyKind, SeatedKind } from './property.models';

/** Someone who books in the guest app. */
export interface Guest {
  id: string;
  name: string;
  phone: string;
  email: string;
  city: string;
  joinedAt: string;
  /** Set while the guest is blocked: no new bookings or reviews. */
  blocked: { at: string; by: string; reason: string } | null;
  /** Set while the guest waits for their account to be deleted. */
  deletion: { askedAt: string; via: string } | null;
  /** The account is gone. Only the bookings stay, without anything that names the guest. */
  deletedAt: string | null;
}

/** What a guest is charged after the free period, for a stay. */
export type StayCharge = 'one-night' | 'half' | 'full';

/** The guest reads a sentence built from these numbers, so the two can never disagree. */
export interface CancellationPolicy {
  id: CancellationPolicyId;
  name: string;
  /** Vendors can choose it. Listings that already use it keep it when this is off. */
  on: boolean;
  /** Free until this many hours before check-in. */
  stayHours: number;
  /** Then half is charged until this many hours before. 0 skips this step. */
  stayHalfHours: number;
  /** What is charged after that. */
  stayCharge: StayCharge;
  /** The hold is returned until this many hours before a table booking. */
  tableHours: number;
  /** The same, for a table booked later than that. Equal to `tableHours` when there is no such rule. */
  tableLateHours: number;
  /** Then half the hold is returned until this many hours before. 0 skips this step. */
  tableHalfHours: number;
  /** Days before an event with the whole advance back, then with half of it back. */
  hallDays: number;
  hallHalfDays: number;
}

/** Refund steps and order limits for tickets. They are the same for every vendor. */
export interface TicketRules {
  /** Movies: a full refund until this many hours before the show. */
  movieHours: number;
  /** Events, seminars and matches: days before with everything back, then with half of it back. */
  fullDays: number;
  halfDays: number;
  /** Seats in one order. */
  maxSeats: Record<'hall' | SeatedKind, number>;
}

/**
 * All the policies as they were from one moment. Versions are only ever added, and a booking
 * follows the version in force when it was made.
 */
export interface PolicyVersion {
  from: string;
  by: string;
  policies: CancellationPolicy[];
  tickets: TicketRules;
}

export interface AmenityGroup {
  group: string;
  items: string[];
}

export interface TypeSetting extends TypeOption {
  /** Vendors can choose it for a new property. */
  on: boolean;
}

/** A place where vendors can list. A listing keeps the name in its address. */
export interface City {
  id: string;
  name: string;
  state: string;
  /** Where the map opens for a new listing. */
  lat: number;
  lng: number;
  /** Vendors can choose it for a listing. */
  on: boolean;
}

/** Two colours as hex codes. Every other colour is worked out from them. */
export interface ThemeColours {
  /** The sidebar, buttons and links. */
  main: string;
  /** Highlights: the strongest button and the counters. */
  accent: string;
}

export interface AppSettings {
  /** Rupees taken in the app for each table booking. */
  tableHold: number;
  /** Hours a partner has to accept a request. */
  acceptHours: number;
  /** Hours a guest then has to pay. */
  payHours: number;
  /** Days before a licence or lease ends when the alerts start. */
  alertDays: number;
  /** Days after a visit when the guest's shared ID is removed from the booking. */
  idDays: number;
  policyVersions: PolicyVersion[];
  priceVersions: PriceVersion[];
  amenities: Record<PropertyKind, AmenityGroup[]>;
  types: TypeSetting[];
  cities: City[];
  /** The Book Your Hour colours apply while this is not set. */
  theme?: ThemeColours;
}

export interface Announcement {
  id: string;
  title: string;
  text: string;
  /** Shown at the top of the vendor's first screen until it is read. */
  important: boolean;
  /** Who it was for, in words. */
  audience: string;
  /** Fixed when it is sent. Vendors who join later do not get old notices. */
  vendorIds: string[];
  sentAt: string;
  sentBy: string;
  readBy: { email: string; vendorId: string; at: string }[];
  /** Set for a reminder about one document, so we can tell when it was last sent. */
  documentKey?: string;
}
