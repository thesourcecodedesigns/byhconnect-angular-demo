import type { GuestGroup } from './booking.models';
import type { PropertyKind } from './property.models';

export interface ChatMessage {
  id: string;
  from: 'guest' | 'partner';
  text: string;
  at: string;
}

export interface Conversation {
  id: string;
  propertyId: string;
  bookingId: string | null;
  guestName: string;
  unread: number;
  messages: ChatMessage[];
}

export interface Promotion {
  id: string;
  propertyId: string;
  name: string;
  kind: 'Discount' | 'Special rate' | 'Seasonal campaign';
  percent: number;
  from: string;
  to: string;
  paused: boolean;
  bookings: number;
}

export interface Review {
  id: string;
  propertyId: string;
  guestId: string;
  guestName: string;
  group: GuestGroup;
  rating: number;
  /** Stars for single points such as cleanliness. Guests may leave any of them out. */
  aspects: { name: string; stars: number }[];
  /** Short praise the guest tapped, such as "Friendly staff". */
  tags: string[];
  photos: string[];
  /** Everyone except Book Your Hour sees the first name and an initial. */
  hideName: boolean;
  text: string;
  date: string;
  reply: { text: string; at: string } | null;
  /** Set when the property asks Book Your Hour to check it. `keptAt` means it was checked and stays. */
  report: { at: string; by: string; reason: string; keptAt: string | null } | null;
  /** Set when Book Your Hour has taken it down. Guests no longer see it. */
  hidden: { at: string; by: string; reason: string } | null;
}

export interface MonthlyFigures {
  propertyId: string;
  /** First day of the month, `yyyy-mm-01`. */
  month: string;
  revenue: number;
  /** The part of the revenue that guests paid in the app. */
  paidInApp: number;
  bookings: number;
  visits: number;
  /** Room nights sold for stays, or covers for restaurants. */
  volume: number;
  /** Room nights on sale. Zero for restaurants. */
  capacity: number;
}

export interface CalendarLink {
  id: string;
  roomTypeId: string;
  name: string;
  url: string;
  lastSyncedAt: string | null;
  /** Nights the other site has taken, as last read from it. */
  busy: OutsideStay[];
}

export interface OutsideStay {
  id: string;
  from: string;
  /** The day the guest leaves, so that night is free. */
  to: string;
}

/** A guest tapped the heart on a listing. */
export interface SavedListing {
  propertyId: string;
  guestId: string;
  at: string;
}

/** A guest tapped "Notify me" on dates that were sold out. */
export interface DateAsk {
  id: string;
  propertyId: string;
  guestId: string;
  /** Rooms only. Null for a table or a space. */
  roomTypeId: string | null;
  from: string;
  /** The day after the last night. For a table or a space, the same day as `from`. */
  to: string;
  at: string;
}

/** What guests of the app did on one day before they booked. */
export interface SearchDay {
  date: string;
  kind: PropertyKind;
  searches: number;
  /** A listing was opened from the results. */
  opened: number;
  /** The guest went on to dates, seats or a table. */
  started: number;
}
