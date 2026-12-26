import type { AppPayMethod, PriceParts, VenuePayment } from './pricing.models';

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

/** What a hall is booked for, as the guest app asks it. */
export type EventType = 'Wedding' | 'Reception' | 'Birthday' | 'Conference' | 'Corporate' | 'Other';

/** How long a hall space is booked for. The super admin sets the hours of each. */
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

/** A guest asks to stay longer. Nothing changes until the property answers. */
export interface ExtendRequest {
  /** Stays: the new check-out date. */
  end: string;
  /** Spaces: the hours in all. */
  hours: number | null;
  /** Stays: check-out later on the last day. Missing when nights are added. */
  late?: LateCheckOut;
  /** The price of the whole booking after the change, and how much it adds. */
  price: PriceParts;
  extra: number;
  at: string;
  /** Set once the property has said yes and the guest still has to pay. The time is held until then. */
  payBy?: string;
}

/** Hours after the usual check-out time, and what they cost before tax and offers. */
export interface LateCheckOut {
  hours: number;
  price: number;
}

export type IdType = 'Aadhaar card' | 'Driving licence' | 'Voter ID' | 'Passport';

/** All a property ever sees of a guest's ID. The full number and the photo stay on the phone. */
export interface SharedId {
  type: IdType;
  last4: string;
  name: string;
}

/** Drinks bought with tickets. The name and price are kept as they were when ordered. */
export interface OrderedDrink {
  drinkId: string;
  name: string;
  price: number;
  alcoholic: boolean;
  quantity: number;
  /** How many the guest has picked up at the counter. */
  collected: number;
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
  /** Hours booked, kept so that a change of the rules does not change this booking. */
  hours: number | null;
  /** Stays only. Missing when the guest leaves at the usual time. */
  late?: LateCheckOut;
  eventType: EventType | null;
  /** Ticket bookings only: the show and the seats bought together. */
  showId: string | null;
  seatIds: string[];
  drinks: OrderedDrink[];
  /** Rooms and halls only. Null when the guest shows the ID on arrival instead. */
  sharedId: SharedId | null;
  /** When the shared ID was removed, because the visit was long ago. */
  idRemovedAt: string | null;
  /** When the guests came and went. */
  arrivedAt: string | null;
  leftAt: string | null;
  /** What the guest pays: tax added, every discount taken off. For a table, the hold only. */
  amount: number;
  price: PriceParts;
  /** Space bookings only: the part paid in the app. The rest is paid at the venue. */
  advance: number;
  payment: 'prepaid' | 'at-property' | 'hold' | 'advance';
  /** How the app payment was made. Null when nothing was paid in the app. */
  payMethod: AppPayMethod | null;
  paymentStatus: PaymentStatus;
  /** The part of the app payment already returned to the guest. */
  refunded: number;
  /** The payout that sent this money to the partner. */
  payoutId: string | null;
  /** Tables only: the food bill. Null until the restaurant enters it. */
  bill: number | null;
  /** Money the property took itself: a stay, the rest of a rental or of a food bill. */
  collected: VenuePayment | null;
  status: BookingStatus;
  cancelled: { by: string; reason: string } | null;
  createdAt: string;
  /** When the vendor's rules for this booking applied, if that was before `createdAt`. */
  rulesAt?: string;
  /** Set while the partner or guest still has to act. */
  expiresAt: string | null;
  note: string;
  events: BookingEvent[];
  change: ChangeProposal | null;
  /** A guest changes a booking by making a new one in its place. These point both ways. */
  replaces: string | null;
  replacedBy: string | null;
  extend: ExtendRequest | null;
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
