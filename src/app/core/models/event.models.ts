import type { OutOfService } from '@byh/layout';

import type { Layout, ViewVersion } from './layout.models';

export type EventCategory =
  | 'Concert'
  | 'Comedy'
  | 'Theatre'
  | 'Festival'
  | 'Movie'
  | 'Seminar'
  | 'Workshop'
  | 'Conference'
  | 'Talk'
  | Sport;

export type Sport = 'Cricket' | 'Football' | 'Hockey' | 'Kabaddi';

/** The two sides of a match, and what is played, such as T20. */
export interface Match {
  home: string;
  away: string;
  format: string;
}

/** The certificates of the film board (CBFC) that a public show can have. */
export type Certificate = 'U' | 'UA 7+' | 'UA 13+' | 'UA 16+' | 'A';
export type MovieFormat = '2D' | '3D';

/** A reusable seat drawing for one space. Each section of the layout is a price tier. */
export interface SeatMap {
  id: string;
  propertyId: string;
  name: string;
  /**
   * The hall space these seats are set up in, so a show also takes that space.
   * A screen, a seminar room or a cricket ground is its own space, so there this is the ID of the map.
   */
  spaceId: string;
  draft: Layout;
  draftSavedAt: string;
  versions: ViewVersion[];
  /** Broken seats and stands, for every show from today on. */
  outOfService?: OutOfService;
  /** Cinemas, seminar halls and stadiums: the usual price of each tier, which new shows start with. */
  prices?: Record<string, number>;
}

export interface VenueEvent {
  id: string;
  propertyId: string;
  title: string;
  /** The performer, the speaker, the cast of a movie, or the tournament of a match. */
  performer: string;
  category: EventCategory;
  /** Empty for a match. */
  language: string;
  /** Minimum age. 0 means all ages. */
  minAge: number;
  durationMinutes: number;
  image: string;
  description: string;
  /** Empty for a movie, which can play on any screen. Each of its shows names one. */
  seatMapId: string;
  /** Guests call this number from the event page. Empty for movies. */
  organiserPhone: string;
  /** Short words guests see on the event, such as Indie or Folk. */
  tags: string[];
  /** Movies only. */
  certificate?: Certificate;
  genre?: string;
  /** Matches only. */
  match?: Match;
}

/** One line of the drinks menu that guests order from when they buy tickets. */
export interface Drink {
  id: string;
  propertyId: string;
  name: string;
  description: string;
  /** Whole rupees, taxes included. */
  price: number;
  alcoholic: boolean;
  /** Guests see only drinks that are switched on. */
  on: boolean;
}

export type ShowStatus = 'draft' | 'on-sale' | 'cancelled';

export interface EventShow {
  id: string;
  eventId: string;
  /** Movies only: the screen, the format and the language of this show. */
  seatMapId?: string;
  format?: MovieFormat;
  language?: string;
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
