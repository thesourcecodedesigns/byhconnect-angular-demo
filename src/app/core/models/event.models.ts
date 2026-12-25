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
  | 'Talk';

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
   * A screen or a seminar room is its own space, so there this is the ID of the map.
   */
  spaceId: string;
  draft: Layout;
  draftSavedAt: string;
  versions: ViewVersion[];
  /** Cinemas and seminar halls: the usual price of each tier, which new shows start with. */
  prices?: Record<string, number>;
}

export interface VenueEvent {
  id: string;
  propertyId: string;
  title: string;
  /** The performer, the speaker, or the cast of a movie. */
  performer: string;
  category: EventCategory;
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
