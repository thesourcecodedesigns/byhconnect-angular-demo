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
  kind: 'stay' | 'table';
  guestName: string;
  guestPhone: string;
  group: GuestGroup;
  guests: number;
  /** Local dates, `yyyy-mm-dd`. For a table, start and end are the same day. */
  start: string;
  end: string;
  /** Table bookings only, `HH:mm`. */
  time: string | null;
  roomTypeId: string | null;
  units: number;
  unitId: string | null;
  /** Room total for stays, or the table hold for restaurants, in whole rupees. */
  amount: number;
  payment: 'prepaid' | 'at-property' | 'hold';
  paymentStatus: PaymentStatus;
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
