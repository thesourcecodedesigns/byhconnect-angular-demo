import type { Layout, ViewVersion } from './layout.models';

export type EventCategory = 'Concert' | 'Comedy' | 'Theatre' | 'Festival';

/** A reusable seat drawing for one space. Each section of the layout is a price tier. */
export interface SeatMap {
  id: string;
  propertyId: string;
  name: string;
  /** The hall space these seats are set up in, so a show also takes that space. */
  spaceId: string;
  draft: Layout;
  draftSavedAt: string;
  versions: ViewVersion[];
}

export interface VenueEvent {
  id: string;
  propertyId: string;
  title: string;
  performer: string;
  category: EventCategory;
  language: string;
  /** Minimum age. 0 means all ages. */
  minAge: number;
  durationMinutes: number;
  image: string;
  description: string;
  seatMapId: string;
}

export type ShowStatus = 'draft' | 'on-sale' | 'cancelled';

export interface EventShow {
  id: string;
  eventId: string;
  date: string;
  time: string;
  gatesOpen: string;
  status: ShowStatus;
  /** Set when tickets go on sale and never changed after that. Drafts use the newest version. */
  mapVersion: number | null;
  /** Ticket price in whole rupees by tier. */
  prices: Record<string, number>;
  /** Seats the partner keeps off sale. */
  heldSeats: string[];
}
