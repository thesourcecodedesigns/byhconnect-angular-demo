import type { GuestGroup } from './booking.models';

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
}
