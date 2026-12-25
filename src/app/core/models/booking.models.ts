export type BookingStatus =
  | 'awaiting'
  | 'awaiting-payment'
  | 'confirmed'
  | 'checked-in'
  | 'completed'
  | 'no-show'
  | 'cancelled'
  | 'declined'
  | 'expired';

export type BookingKind = 'stay' | 'table' | 'space' | 'ticket';

/** How long a hall space is booked for. The lengths match the guest app. */
export type SpaceDuration = '4-hours' | 'half-day' | 'full-day';

export type PaymentStatus = 'due' | 'paid' | 'refunded' | 'none';
export type GuestGroup = 'Solo' | 'Business' | 'Group' | 'Family';

export interface BookingEvent {
  at: string;
  text: string;
}

export interface ChangeProposal {
  start: string;
  end: string;
  time: string | null;
  status: 'waiting' | 'agreed';
}

export interface Booking {
  id: string;
  /** The code the guest shows at check-in. */
  code: string;
  propertyId: string;
  kind: BookingKind;
  /** The account that booked. The name and mobile below can be corrected for one booking. */
  guestId: string;
  guestName: string;
  guestPhone: string;
  group: GuestGroup;
  guests: number;
  /** Local dates, `yyyy-mm-dd`. Only stays end on a later day. */
  start: string;
  end: string;
  /** Start time, `HH:mm`. Null for stays. */
  time: string | null;
  roomTypeId: string | null;
  units: number;
  /** The table or space booked. */
  unitId: string | null;
  /** Space bookings only. */
  duration: SpaceDuration | null;
  /** Ticket bookings only: the show and the seats bought together. */
  showId: string | null;
  seatIds: string[];
  /** Room total, table hold, space rental or ticket total, in whole rupees. */
  amount: number;
  /** Space bookings only: the part paid in the app. The rest is paid at the venue. */
  advance: number;
  payment: 'prepaid' | 'at-property' | 'hold' | 'advance';
  paymentStatus: PaymentStatus;
  /** The part of the app payment already returned to the guest. */
  refunded: number;
  /** The payout that sent this money to the partner. */
  payoutId: string | null;
  status: BookingStatus;
  createdAt: string;
  /** Set while the partner or guest still has to act. */
  expiresAt: string | null;
  note: string;
  events: BookingEvent[];
  change: ChangeProposal | null;
}

/** A change to one night of one room type. Missing fields fall back to the room type. */
export interface RateDay {
  price?: number;
  /** Rooms the partner has taken off sale. */
  blocked?: number;
  minStay?: number;
  closedToArrival?: boolean;
}

/** Keyed by `${roomTypeId}|${yyyy-mm-dd}`. */
export type RateDays = Record<string, RateDay>;
