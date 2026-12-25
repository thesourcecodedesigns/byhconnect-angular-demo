import { allUnits } from '@byh/layout';
import { banquetVenue, diningFloor, layoutFromCounts, seatTemplates } from '@byh/layout/categories';

import type {
  ActivityEntry,
  Announcement,
  AppPayMethod,
  AppSettings,
  Booking,
  BookingKind,
  BookingStatus,
  BookingView,
  CalendarLink,
  Conversation,
  Coupon,
  DateAsk,
  Dispute,
  Documents,
  Drink,
  EventShow,
  FeeRule,
  Guest,
  GuestGroup,
  HelpCentre,
  Homepage,
  IdType,
  Landmark,
  LandmarkKind,
  Layout,
  LayoutUnit,
  LegalPage,
  Member,
  MonthlyFigures,
  MovieFormat,
  NoticeRule,
  OrderedDrink,
  PartnerSite,
  PaymentAttempt,
  Payout,
  Photo,
  PhotoCategory,
  Policies,
  Promotion,
  Property,
  RateDays,
  Refund,
  RefundTrack,
  Review,
  RoomType,
  SeatMap,
  SentNotice,
  SavedListing,
  SearchDay,
  SpaceDuration,
  SupportTicket,
  TableFilter,
  TokenBatch,
  TokenMove,
  TokenRules,
  Translation,
  User,
  Vendor,
  VendorPlan,
  VenueEvent,
  VenuePayMethod,
} from '../models';
import { addDays, daysBetween, toIsoDate, today } from '../dates';
import {
  OTHER_OWNERS,
  VENDOR_OF,
  buildActivity,
  buildDisputes,
  buildFees,
  buildPayouts,
  buildUsers,
  buildVendors,
} from './admin-seed';
import {
  buildAttempts,
  buildHelp,
  buildLegal,
  buildRefundTracks,
  buildTickets,
  buildTokens,
} from './care-seed';
import { defaultNotices } from './guest-notices';
import { defaultTokenRules } from './tokens';
import { buildCoupons, buildHomepage } from './homepage-seed';
import { withDetails } from './listing-seed';
import { buildPlans } from './plans';
import { buildAsks, buildSaves, buildSearchDays } from './reach-seed';
import { buildTranslations } from './translation-seed';
import { isTableTaken, nightState, rateKey } from './availability';
import { STEPS } from './listing-quality';
import { buildSettings } from './app-settings';
import { DEMO_GUEST, buildAnnouncements, buildGuests, buildReviews } from './oversight-seed';
import { img, poster, stadiumArt } from './reference.data';
import { doorsOpen } from './showtimes';
import { mapIdOf, showLayout, soldSeats, ticketTotal } from './event-rules';
import { drinksTotal, orderedDrink } from './drinks';
import { slotsOverlap, spaceSlots } from './spaces';
import {
  longerPrice,
  plainPrice,
  priceOf,
  promotionOn,
  spaceAdvance,
  spacePrice,
  totalOf,
} from './price';

export interface DbState {
  /** The local date the relative dates below were written for. */
  seededOn: string;
  vendors: Vendor[];
  users: User[];
  activity: ActivityEntry[];
  payouts: Payout[];
  fees: FeeRule[];
  refunds: Refund[];
  disputes: Dispute[];
  properties: Property[];
  members: Member[];
  bookings: Booking[];
  rates: RateDays;
  views: BookingView[];
  seatMaps: SeatMap[];
  events: VenueEvent[];
  shows: EventShow[];
  drinks: Drink[];
  conversations: Conversation[];
  promotions: Promotion[];
  reviews: Review[];
  calendarLinks: CalendarLink[];
  partnerSites: PartnerSite[];
  guests: Guest[];
  settings: AppSettings;
  announcements: Announcement[];
  plans: VendorPlan[];
  homepage: Homepage;
  coupons: Coupon[];
  tokenRules: TokenRules;
  tokenBatches: TokenBatch[];
  tokenMoves: TokenMove[];
  attempts: PaymentAttempt[];
  refundTracks: RefundTrack[];
  tickets: SupportTicket[];
  help: HelpCentre;
  legal: LegalPage[];
  noticeRules: NoticeRule[];
  sentNotices: SentNotice[];
  saves: SavedListing[];
  dateAsks: DateAsk[];
  searchDays: SearchDay[];
  translations: Translation[];
}

/** Repeatable pseudo-random numbers, so everyone sees the same demo. */
const randomFrom = (seed: number) => (): number => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const hoursFromNow = (h: number): string => new Date(Date.now() + h * 3_600_000).toISOString();

export const emptyDocuments = (): Documents => ({
  pan: '',
  gstRegistered: false,
  gstin: '',
  fssai: '',
  fssaiExpires: '',
  ownershipProof: '',
  leased: false,
  leaseExpires: '',
  accountName: '',
  accountNumber: '',
  ifsc: '',
});

const filedDocuments = (accountName: string, more: Partial<Documents> = {}): Documents => ({
  ...emptyDocuments(),
  pan: 'ABCDE1234F',
  gstRegistered: true,
  gstin: '32ABCDE1234F1Z5',
  ownershipProof: 'property-tax-receipt.pdf',
  accountName,
  accountNumber: '000012345678',
  ifsc: 'DEMO0001234',
  ...more,
});

export const defaultPolicies = (): Policies => ({
  checkIn: '14:00',
  checkOut: '11:00',
  houseRules: '',
  idRules: 'Every adult shows a government photo ID at check-in.',
  petsAllowed: false,
  coupleFriendly: false,
  payment: 'either',
  cancellation: 'flexible',
  opens: '12:00',
  closes: '23:00',
  cuisines: '',
  dressCode: '',
});

export const emptyProperty = (id: string): Property => ({
  id,
  vendorId: '',
  name: '',
  kind: 'stay',
  type: 'Homestay',
  listingChoice: null,
  externalLink: '',
  status: 'draft',
  rating: null,
  reviewCount: 0,
  basic: {
    yearBuilt: null,
    bookingsSince: null,
    hostType: 'individual',
    hostLivesHere: false,
    email: '',
    emailVerified: false,
    mobile: '',
    mobileVerified: false,
    whatsapp: '',
    landline: '',
    description: '',
  },
  location: {
    address: '',
    locality: '',
    city: '',
    pincode: '',
    lat: 9.9312,
    lng: 76.2673,
    directions: '',
  },
  roomTypes: [],
  amenities: [],
  photos: [],
  policies: defaultPolicies(),
  stars: null,
  menu: [],
  catering: [],
  eventTypes: [],
  styles: [],
  diningSpaces: [],
  dining: { pricePerPerson: 0, minimumSpend: 0 },
  opensOn: today(),
  documents: emptyDocuments(),
  documentViews: [],
  savedSteps: [],
  comments: [],
  events: [],
  submittedAt: null,
  pendingEdit: null,
  acceptFirst: false,
  welcomeNote:
    'Thank you for booking with us. Reply here if you need directions or anything before you arrive.',
});

const photos = (id: string, list: [string, PhotoCategory][]): Photo[] =>
  list.map(([name, category], i) => ({ id: `${id}-p${i}`, src: img(name), category }));

const room = (
  id: string,
  name: string,
  units: number,
  basePrice: number,
  maxGuests: number,
  beds: string,
  sizeSqft: number,
  breakfastIncluded = true,
): RoomType => ({
  id,
  name,
  units,
  basePrice,
  maxGuests,
  beds,
  sizeSqft,
  breakfastIncluded,
  extraGuestCharge: Math.round(basePrice * 0.15),
  bedroom: [],
  bathroom: [],
  amenities: [],
});

const HOTEL_PHOTOS: [string, PhotoCategory][] = [
  ['room-grand-deluxe-hero', 'Rooms'],
  ['gallery-suite-01', 'Rooms'],
  ['gallery-suite-02', 'Rooms'],
  ['gallery-suite-03', 'Rooms'],
  ['feature-bathroom', 'Bathroom'],
  ['photo-atrium-dining', 'Dining'],
  ['photo-lounge-view', 'Common areas'],
];

const AMBER_PHOTOS: [string, PhotoCategory][] = [
  ['amber-dining-room', 'Interiors'],
  ['amber-terrace', 'Outdoor'],
  ['amber-rooftop-lounge', 'Outdoor'],
  ['amber-plated-duck', 'Food'],
  ['amber-chef-plating', 'Food'],
  ['photo-bar-lounge', 'Interiors'],
];

const AMBER_MENU: [string, string, number, boolean][] = [
  ['Starters', 'Burrata and heirloom tomato', 650, true],
  ['Starters', 'Seared scallops', 890, false],
  ['Starters', 'Arancini', 520, true],
  ['Mains', 'Hand-cut pappardelle', 980, false],
  ['Mains', 'Cacio e pepe', 760, true],
  ['Mains', 'Roast duck breast', 1450, false],
  ['Desserts', 'Tiramisu', 480, true],
  ['Desserts', 'Panna cotta', 420, true],
  ['Drinks', 'Fresh lime soda', 180, true],
];

const buildProperties = (day: string): Property[] => {
  const allSteps = STEPS.map((s) => s.id);
  const leased = (daysLeft: number): Partial<Documents> => ({
    ownershipProof: 'lease-agreement.pdf',
    leased: true,
    leaseExpires: addDays(day, daysLeft),
  });
  const contact = (email: string, mobile: string) => ({
    email,
    emailVerified: true,
    mobile,
    mobileVerified: true,
    whatsapp: mobile,
    landline: '',
  });

  const make = (id: string, patch: Partial<Property>): Property => ({
    ...emptyProperty(id),
    vendorId: VENDOR_OF[id] ?? 'v-marina',
    savedSteps: allSteps,
    ...patch,
  });
  const live = (since: number) => ({
    status: 'live' as const,
    submittedAt: `${addDays(day, -since - 2)}T06:00:00.000Z`,
    events: [
      { at: `${addDays(day, -since - 2)}T06:00:00.000Z`, text: 'Sent for review' },
      { at: `${addDays(day, -since)}T09:30:00.000Z`, text: 'Approved by Meera Thomas' },
    ],
  });

  const list = [
    make('marina', {
      ...live(210),
      name: 'The Marina Hotel',
      type: 'Hotel',
      listingChoice: 'grouped',
      rating: 4.8,
      reviewCount: 1650,
      basic: {
        yearBuilt: 2011,
        bookingsSince: 2012,
        hostType: 'business',
        hostLivesHere: false,
        ...contact('stay@marina.example', '+91 90000 00001'),
        description:
          'A 20-room waterfront hotel on Marine Drive with sea-view suites, a pool and an all-day restaurant. Fort Kochi is a short ferry ride away.',
      },
      location: {
        address: '14 Marine Drive',
        locality: 'Marine Drive',
        city: 'Kochi',
        pincode: '682031',
        lat: 9.9822,
        lng: 76.276,
        directions: 'Enter from Shanmugham Road. Parking is behind the main building.',
      },
      roomTypes: [
        room('marina-grand', 'Grand Deluxe Suite', 4, 12500, 3, '1 king bed', 620),
        room('marina-junior', 'Junior Suite', 6, 7800, 3, '1 king bed', 460),
        room('marina-deluxe', 'Deluxe Room', 10, 5900, 2, '1 queen bed', 320),
      ],
      amenities: [
        'Pool',
        'Free WiFi',
        'Parking',
        'AC',
        'Gym',
        'Spa',
        'Window View',
        'Room service',
        'Lift',
      ],
      photos: photos('marina', HOTEL_PHOTOS),
      policies: {
        ...defaultPolicies(),
        coupleFriendly: true,
        houseRules: 'No smoking indoors. Quiet hours from 10 PM to 7 AM.',
      },
      documents: filedDocuments('Marina Hospitality LLP'),
    }),
    make('courtyard', {
      ...live(95),
      name: 'Kowdiar Courtyard',
      type: 'Homestay',
      listingChoice: 'individual',
      rating: 4.6,
      reviewCount: 64,
      acceptFirst: true,
      basic: {
        yearBuilt: 1938,
        bookingsSince: 2019,
        hostType: 'individual',
        hostLivesHere: true,
        ...contact('courtyard@marina.example', '+91 90000 00002'),
        description:
          'A family home around a planted courtyard in Kowdiar. Three different rooms, home-cooked breakfast and a host who lives on site.',
      },
      location: {
        address: '7 Palace Road',
        locality: 'Kowdiar',
        city: 'Trivandrum',
        pincode: '695003',
        lat: 8.523,
        lng: 76.9612,
        directions: 'The blue gate opposite the park.',
      },
      roomTypes: [
        room('court-garden', 'Garden Room', 1, 2400, 2, '1 double bed', 240),
        room('court-attic', 'Attic Room', 1, 1900, 2, '2 single beds', 200),
        room('court-family', 'Family Room', 1, 3200, 4, '1 double, 2 single beds', 380),
      ],
      amenities: ['Free WiFi', 'Breakfast included', 'Pet friendly', 'Garden', 'Parking'],
      photos: photos('courtyard', [
        ['photo-courtyard', 'Exterior'],
        ['strip-cabin-twin', 'Rooms'],
        ['hotel-room-twin-white', 'Rooms'],
        ['strip-breakfast-bed', 'Dining'],
        ['feature-bathroom', 'Bathroom'],
      ]),
      policies: {
        ...defaultPolicies(),
        petsAllowed: true,
        cancellation: 'moderate',
        houseRules: 'Please remove shoes indoors.',
      },
      documents: filedDocuments('Anjali Nair'),
    }),
    make('amber', {
      ...live(180),
      name: 'The Amber Table',
      kind: 'restaurant',
      type: 'Restaurant',
      rating: 4.9,
      reviewCount: 1240,
      basic: {
        yearBuilt: 2016,
        bookingsSince: 2016,
        hostType: 'business',
        hostLivesHere: false,
        ...contact('tables@amber.example', '+91 90000 00003'),
        description:
          'A refined Italian tasting menu in a warm, intimate setting, with handmade pasta, seasonal small plates and a curated wine list.',
      },
      location: {
        address: '14 Marine Drive',
        locality: 'Marine Drive',
        city: 'Kochi',
        pincode: '682031',
        lat: 9.9808,
        lng: 76.2768,
        directions: 'Beside the Marina Hotel lobby.',
      },
      amenities: ['AC', 'Parking', 'Free WiFi', 'Outdoor seating', 'Valet parking'],
      photos: photos('amber', AMBER_PHOTOS),
      policies: {
        ...defaultPolicies(),
        coupleFriendly: true,
        cancellation: 'standard',
        closes: '23:30',
        cuisines: 'Italian, Wine bar',
        dressCode: 'Smart casual',
      },
      menu: AMBER_MENU.map(([section, name, price, veg], i) => ({
        id: `amber-m${i}`,
        section,
        name,
        price,
        veg,
        description: '',
        on: true,
      })),
      dining: { pricePerPerson: 2500, minimumSpend: 1500 },
      documents: filedDocuments('Marina Hospitality LLP', {
        fssai: '10012345678901',
        fssaiExpires: addDays(day, 18),
        ...leased(210),
      }),
    }),
    make('amber-hall', {
      ...live(140),
      name: 'The Amber Hall',
      kind: 'hall',
      type: 'Event hall',
      rating: 4.9,
      reviewCount: 1240,
      basic: {
        yearBuilt: 2017,
        bookingsSince: 2018,
        hostType: 'business',
        hostLivesHere: false,
        ...contact('events@amberhall.example', '+91 90000 00010'),
        description:
          'A bright, versatile venue with high ceilings and a stage. Four spaces suit weddings, corporate dinners, screenings and ticketed shows.',
      },
      location: {
        address: '14 Marine Drive',
        locality: 'Marine Drive',
        city: 'Kochi',
        pincode: '682031',
        lat: 9.9812,
        lng: 76.278,
        directions: 'Use the second gate, past the hotel. Valet parking is at the entrance.',
      },
      amenities: [
        'AC',
        'Parking',
        'Free WiFi',
        'Stage and mics',
        'Sound system',
        'Catering',
        'Valet parking',
      ],
      photos: photos('amber-hall', [
        ['hall-amber-ballroom', 'Halls'],
        ['hall-banquet-screen', 'Halls'],
        ['hall-rooftop-event', 'Outdoor'],
        ['hall-screening-room', 'Halls'],
        ['hall-grand-heritage', 'Halls'],
        ['photo-plated-dish', 'Food'],
      ]),
      policies: {
        ...defaultPolicies(),
        opens: '08:00',
        closes: '23:30',
        cancellation: 'moderate',
        houseRules: 'Music stops at 10 PM on the terrace. Candles only in glass holders.',
      },
      documents: filedDocuments('Marina Hospitality LLP'),
    }),
    make('marina-cinemas', {
      ...live(75),
      name: 'Marina Cinemas',
      kind: 'cinema',
      type: 'Movie theatre',
      rating: 4.6,
      reviewCount: 2180,
      basic: {
        yearBuilt: 2021,
        bookingsSince: 2021,
        hostType: 'business',
        hostLivesHere: false,
        ...contact('hello@marinacinemas.example', '+91 90000 00013'),
        description:
          'Three screens on Marine Drive with Dolby sound, 3D and recliner rows. Choose your own seats and walk in with the ticket on your phone.',
      },
      location: {
        address: '22 Marine Drive, Level 3',
        locality: 'Marine Drive',
        city: 'Kochi',
        pincode: '682031',
        lat: 9.9826,
        lng: 76.2769,
        directions: 'Take the mall lift to level 3. Park in the basement.',
      },
      amenities: ['AC', 'Parking', '3D', 'Dolby sound', 'Recliner seats', 'Food court', 'M-ticket'],
      photos: photos('marina-cinemas', [
        ['hall-screening-room', 'Screens'],
        ['photo-bar-lounge', 'Foyer'],
        ['photo-lounge-view', 'Foyer'],
      ]),
      policies: {
        ...defaultPolicies(),
        opens: '09:00',
        closes: '00:00',
        houseRules:
          'No outside food. For an A or UA 16+ movie, carry a photo ID that shows your age.',
      },
      documents: filedDocuments('Marina Hospitality LLP'),
    }),
    make('kayal-seminars', {
      ...live(50),
      name: 'Kayal Seminar Hall',
      kind: 'seminar',
      type: 'Seminar hall',
      rating: 4.5,
      reviewCount: 164,
      basic: {
        yearBuilt: 2018,
        bookingsSince: 2019,
        hostType: 'business',
        hostLivesHere: false,
        ...contact('hello@kayalseminars.example', '+91 90000 00014'),
        description:
          'A 152-seat auditorium and a training room near the metro, for seminars, workshops and talks. Every seat is numbered and has a clear view.',
      },
      location: {
        address: '8 Park Avenue',
        locality: 'Ernakulam South',
        city: 'Kochi',
        pincode: '682011',
        lat: 9.9705,
        lng: 76.2852,
        directions: 'Two minutes on foot from the metro station.',
      },
      amenities: ['AC', 'Free WiFi', 'Projector', 'Stage and mics', 'Writing tablets', 'Lift'],
      photos: photos('kayal-seminars', [
        ['hall-banquet-screen', 'Seminar rooms'],
        ['hall-video-boardroom', 'Seminar rooms'],
        ['hall-boardroom-view', 'Seminar rooms'],
      ]),
      policies: {
        ...defaultPolicies(),
        opens: '08:00',
        closes: '21:00',
        houseRules: 'Phones on silent. Doors close ten minutes after the start.',
      },
      documents: filedDocuments('Marina Hospitality LLP'),
    }),
    make('periyar-stadium', {
      ...live(40),
      name: 'Periyar Cricket Stadium',
      kind: 'stadium',
      type: 'Stadium',
      rating: 4.7,
      reviewCount: 912,
      basic: {
        yearBuilt: 2016,
        bookingsSince: 2017,
        hostType: 'business',
        hostLivesHere: false,
        ...contact('hello@periyarstadium.example', '+91 90000 00015'),
        description:
          'A floodlit cricket ground by the river, with a pavilion, nine stands and an upper tier. Choose your stand and your own seats, and enter by the gate on your ticket.',
      },
      location: {
        address: 'Stadium Road, Thottakkattukara',
        locality: 'Aluva',
        city: 'Kochi',
        pincode: '683108',
        lat: 10.1152,
        lng: 76.3489,
        directions: 'Ten minutes on foot from Aluva metro station. Parking is behind Gate 5.',
      },
      amenities: ['Parking', 'Covered seats', 'Floodlights', 'Food stalls', 'Big screen'],
      photos: [
        ['night-match', 'Ground'] as const,
        ['stands', 'Stands'] as const,
        ['day-ground', 'Ground'] as const,
        ['pitch', 'Ground'] as const,
      ].map(([name, category], i): Photo => ({
        id: `periyar-stadium-ph${i}`,
        src: stadiumArt(name),
        category,
      })),
      policies: {
        ...defaultPolicies(),
        opens: '09:00',
        closes: '23:00',
        houseRules:
          'No bottles, cans, fireworks or outside food. Bags are checked at every gate. You cannot come back in after you leave.',
      },
      documents: filedDocuments('Marina Hospitality LLP'),
    }),
    make('villa', {
      name: 'Vembanad Lake Villa',
      type: 'Villa',
      listingChoice: 'entire',
      savedSteps: ['basic', 'location', 'units', 'amenities'],
      basic: {
        yearBuilt: 2020,
        bookingsSince: null,
        hostType: 'individual',
        hostLivesHere: false,
        ...contact('villa@marina.example', '+91 90000 00004'),
        description: 'A two-bedroom villa on the lake with a private jetty.',
      },
      location: {
        address: 'Lakeshore Road',
        locality: 'Kumarakom',
        city: 'Kottayam',
        pincode: '686563',
        lat: 9.6175,
        lng: 76.4301,
        directions: '',
      },
      roomTypes: [
        {
          ...room(
            'villa-entire',
            'Entire villa',
            1,
            0,
            6,
            '2 king beds, 2 single beds',
            1450,
            false,
          ),
        },
      ],
      amenities: ['Parking', 'AC', 'Kitchen', 'Garden', 'Window View'],
      photos: photos('villa', [['photo-lounge-view', 'Common areas']]),
      externalLink: 'https://www.airbnb.co.in/rooms/0000000',
    }),
    make('brew', {
      name: 'Brew & Bake',
      kind: 'restaurant',
      type: 'Café',
      status: 'changes-requested',
      submittedAt: `${addDays(day, -3)}T06:10:00.000Z`,
      events: [
        { at: `${addDays(day, -3)}T06:10:00.000Z`, text: 'Sent for review' },
        { at: `${addDays(day, -1)}T10:20:00.000Z`, text: 'Changes requested by Meera Thomas' },
      ],
      comments: [
        {
          step: 'photos',
          text: 'The cover photo is too dark. Please choose a daytime photo of the seating area.',
        },
        { step: 'documents', text: 'The FSSAI licence number has 13 digits. It should have 14.' },
      ],
      basic: {
        yearBuilt: 2022,
        bookingsSince: 2022,
        hostType: 'business',
        hostLivesHere: false,
        ...contact('hello@brew.example', '+91 90000 00005'),
        description:
          'A neighbourhood café with its own bakery, single-origin coffee and light lunches until early evening.',
      },
      location: {
        address: '3 Museum Road',
        locality: 'Vellayambalam',
        city: 'Trivandrum',
        pincode: '695010',
        lat: 8.509,
        lng: 76.959,
        directions: 'Next to the museum gate.',
      },
      amenities: ['AC', 'Free WiFi', 'Pet friendly', 'Outdoor seating'],
      photos: photos('brew', [
        ['photo-bar-lounge', 'Interiors'],
        ['strip-dine-3', 'Interiors'],
        ['photo-plated-dish', 'Food'],
      ]),
      policies: { ...defaultPolicies(), opens: '08:00', closes: '20:00', cuisines: 'Café, Bakery' },
      menu: [
        {
          id: 'brew-m1',
          section: 'Coffee',
          name: 'Pour over',
          price: 220,
          veg: true,
          description: '',
          on: true,
        },
        {
          id: 'brew-m2',
          section: 'Bakes',
          name: 'Cardamom bun',
          price: 140,
          veg: true,
          description: '',
          on: true,
        },
        {
          id: 'brew-m3',
          section: 'Lunch',
          name: 'Roast chicken sandwich',
          price: 340,
          veg: false,
          description: '',
          on: true,
        },
      ],
      dining: { pricePerPerson: 450, minimumSpend: 0 },
      documents: filedDocuments('Brew and Bake', {
        fssai: '1001234567890',
        fssaiExpires: addDays(day, 330),
      }),
    }),
    make('slate', {
      name: 'Slate House',
      type: 'Apartment',
      listingChoice: 'grouped',
      status: 'in-review',
      submittedAt: `${addDays(day, -1)}T04:45:00.000Z`,
      events: [{ at: `${addDays(day, -1)}T04:45:00.000Z`, text: 'Sent for review' }],
      externalLink: 'https://www.booking.com/hotel/in/example.html',
      basic: {
        yearBuilt: 2018,
        bookingsSince: 2021,
        hostType: 'business',
        hostLivesHere: false,
        ...contact('host@slate.example', '+91 90000 00006'),
        description:
          'Serviced studios in Kaloor with work desks, fast WiFi and a small gym, close to the metro station.',
      },
      location: {
        address: '22 Stadium Link Road',
        locality: 'Kaloor',
        city: 'Kochi',
        pincode: '682017',
        lat: 9.9975,
        lng: 76.292,
        directions: 'Two minutes from the metro station.',
      },
      roomTypes: [room('slate-studio', 'Modern Studio', 8, 1800, 2, '1 double bed', 280, false)],
      amenities: ['Free WiFi', 'AC', 'Pet friendly', 'Parking', 'Work desk'],
      photos: photos('slate', [
        ['hotel-room-modern-slats', 'Rooms'],
        ['strip-tufted-bed', 'Rooms'],
        ['strip-window-tub', 'Bathroom'],
        ['photo-lounge-view', 'Common areas'],
      ]),
      documents: filedDocuments('Slate Stays Pvt Ltd'),
    }),
    make('spice', {
      name: 'Spice Route Kitchen',
      kind: 'restaurant',
      type: 'Restaurant',
      status: 'in-review',
      submittedAt: `${addDays(day, -2)}T11:15:00.000Z`,
      events: [{ at: `${addDays(day, -2)}T11:15:00.000Z`, text: 'Sent for review' }],
      basic: {
        yearBuilt: 2014,
        bookingsSince: 2015,
        hostType: 'business',
        hostLivesHere: false,
        ...contact('hello@spiceroute.example', '+91 90000 00007'),
        description:
          'Coastal Kerala cooking in a restored spice warehouse in Fort Kochi, with the day’s catch on the board.',
      },
      location: {
        address: '9 Bazaar Road',
        locality: 'Fort Kochi',
        city: 'Kochi',
        pincode: '682001',
        lat: 9.9668,
        lng: 76.241,
        directions: 'Beside the old spice market.',
      },
      amenities: ['AC', 'Free WiFi', 'Outdoor seating', 'High chairs'],
      photos: photos('spice', [
        ['photo-dining-tables', 'Interiors'],
        ['photo-atrium-dining', 'Interiors'],
        ['photo-plated-dish', 'Food'],
        ['strip-dine-2', 'Food'],
      ]),
      policies: { ...defaultPolicies(), cuisines: 'Kerala, Seafood' },
      menu: [
        {
          id: 'spice-m1',
          section: 'Starters',
          name: 'Banana flower cutlets',
          price: 260,
          veg: true,
          description: '',
          on: true,
        },
        {
          id: 'spice-m2',
          section: 'Mains',
          name: 'Karimeen pollichathu',
          price: 620,
          veg: false,
          description: '',
          on: true,
        },
        {
          id: 'spice-m3',
          section: 'Mains',
          name: 'Vegetable stew with appam',
          price: 340,
          veg: true,
          description: '',
          on: true,
        },
      ],
      dining: { pricePerPerson: 900, minimumSpend: 600 },
      documents: filedDocuments('Spice Route Foods', {
        fssai: '10098765432109',
        fssaiExpires: addDays(day, 400),
      }),
    }),
    make('kovalam', {
      ...live(300),
      name: 'Kovalam Palm Resort',
      type: 'Resort',
      listingChoice: 'grouped',
      rating: 4.2,
      reviewCount: 156,
      basic: {
        yearBuilt: 2006,
        bookingsSince: 2008,
        hostType: 'business',
        hostLivesHere: false,
        ...contact('stay@kovalampalm.example', '+91 90000 00008'),
        description:
          'Garden cottages and a pool, a five-minute walk from Lighthouse Beach, with a small ayurvedic spa.',
      },
      location: {
        address: 'Lighthouse Road',
        locality: 'Kovalam',
        city: 'Trivandrum',
        pincode: '695527',
        lat: 8.4008,
        lng: 76.979,
        directions: '',
      },
      roomTypes: [room('kovalam-twin', 'Twin Garden Room', 12, 2400, 2, '2 single beds', 300)],
      amenities: ['Pool', 'Free WiFi', 'Breakfast included', 'Spa', 'Parking'],
      photos: photos('kovalam', [
        ['hotel-room-twin-white', 'Rooms'],
        ['photo-courtyard', 'Exterior'],
        ['feature-living-area', 'Common areas'],
      ]),
      documents: filedDocuments('Palm Resorts'),
      pendingEdit: {
        submittedAt: `${addDays(day, -1)}T08:00:00.000Z`,
        name: 'Kovalam Palm Beach Resort',
      },
    }),
    make('harbour', {
      name: 'Harbour View Guest House',
      type: 'Guest house',
      listingChoice: 'grouped',
      status: 'suspended',
      submittedAt: `${addDays(day, -60)}T08:00:00.000Z`,
      events: [
        { at: `${addDays(day, -60)}T08:00:00.000Z`, text: 'Sent for review' },
        { at: `${addDays(day, -58)}T08:00:00.000Z`, text: 'Approved by Meera Thomas' },
        {
          at: `${addDays(day, -6)}T12:00:00.000Z`,
          text: 'Suspended by Meera Thomas: guests report the rooms are closed for repairs',
        },
      ],
      basic: {
        ...emptyProperty('x').basic,
        ...contact('harbour@guesthouse.example', '+91 90000 00009'),
        description:
          'Simple rooms near the Fort Kochi jetty with a shared terrace and a view of the harbour.',
      },
      location: {
        address: '2 Jetty Lane',
        locality: 'Fort Kochi',
        city: 'Kochi',
        pincode: '682001',
        lat: 9.9685,
        lng: 76.2432,
        directions: '',
      },
      roomTypes: [room('harbour-double', 'Double Room', 5, 1400, 2, '1 double bed', 180, false)],
      amenities: ['Free WiFi', 'Window View'],
      photos: photos('harbour', [
        ['room-deluxe-alt', 'Rooms'],
        ['room-executive-peek', 'Rooms'],
        ['feature-bedroom', 'Rooms'],
      ]),
      documents: filedDocuments('Harbour View'),
    }),
    make('highrange', {
      ...live(150),
      name: 'Cloud Ridge Resort',
      type: 'Resort',
      listingChoice: 'grouped',
      rating: 4.5,
      reviewCount: 212,
      basic: {
        yearBuilt: 2015,
        bookingsSince: 2016,
        hostType: 'business',
        hostLivesHere: false,
        ...contact('stay@cloudridge.example', '+91 90000 00041'),
        description:
          'Cottages on a tea estate above Munnar, with valley views, campfires and guided walks.',
      },
      location: {
        address: 'Pothamedu Road',
        locality: 'Pothamedu',
        city: 'Munnar',
        pincode: '685612',
        lat: 10.0668,
        lng: 77.0563,
        directions: '',
      },
      roomTypes: [
        room('highrange-valley', 'Valley Cottage', 6, 5600, 3, '1 king bed', 420),
        room('highrange-estate', 'Estate Room', 8, 3900, 2, '1 queen bed', 300),
      ],
      amenities: ['Free WiFi', 'Parking', 'Breakfast included', 'Garden', 'Window View'],
      photos: photos('highrange', [
        ['feature-bedroom', 'Rooms'],
        ['room-junior-suite', 'Rooms'],
        ['photo-lounge-view', 'Common areas'],
      ]),
      documents: filedDocuments('Highrange Stays', { ...leased(0), leaseExpires: '' }),
    }),
    make('beypore', {
      ...live(120),
      name: 'Beypore Bay Hotel',
      type: 'Hotel',
      listingChoice: 'grouped',
      rating: 4.3,
      reviewCount: 178,
      basic: {
        yearBuilt: 2009,
        bookingsSince: 2011,
        hostType: 'business',
        hostLivesHere: false,
        ...contact('stay@beyporebay.example', '+91 90000 00042'),
        description: 'A business hotel near Kozhikode beach, ten minutes from the railway station.',
      },
      location: {
        address: '21 Beach Road',
        locality: 'Vellayil',
        city: 'Kozhikode',
        pincode: '673032',
        lat: 11.2672,
        lng: 75.7652,
        directions: '',
      },
      roomTypes: [room('beypore-classic', 'Classic Room', 14, 3100, 2, '1 queen bed', 260)],
      amenities: ['AC', 'Free WiFi', 'Parking', 'Lift', 'Room service'],
      photos: photos('beypore', [
        ['hotel-room-modern-slats', 'Rooms'],
        ['hotel-room-yellow-bed', 'Rooms'],
        ['photo-atrium-dining', 'Dining'],
      ]),
      documents: filedDocuments('Beypore Bay Hotels', leased(26)),
    }),
    make('lakeside', {
      ...live(88),
      name: 'Punnamada Queen',
      type: 'Houseboat',
      listingChoice: 'grouped',
      rating: 4.7,
      reviewCount: 69,
      basic: {
        yearBuilt: 2018,
        bookingsSince: 2018,
        hostType: 'business',
        hostLivesHere: false,
        ...contact('stay@lakesidecruises.example', '+91 90000 00043'),
        description:
          'Two-bedroom houseboats on Punnamada Lake, with a crew of three and all meals cooked on board.',
      },
      location: {
        address: 'Finishing Point Road',
        locality: 'Punnamada',
        city: 'Alappuzha',
        pincode: '688006',
        lat: 9.5113,
        lng: 76.3523,
        directions: '',
      },
      roomTypes: [room('lakeside-boat', 'Two-bedroom boat', 3, 11500, 4, '2 king beds', 700)],
      amenities: ['AC', 'Breakfast included', 'Window View'],
      photos: photos('lakeside', [
        ['strip-cabin-twin', 'Rooms'],
        ['strip-window-tub', 'Bathroom'],
        ['photo-plated-dish', 'Food'],
      ]),
      documents: filedDocuments('Lakeside Cruises', leased(-4)),
    }),
  ];
  return list.map(withDetails);
};

const MEMBERS: Member[] = [
  ...OTHER_OWNERS,
  ...[
    'marina',
    'courtyard',
    'amber',
    'amber-hall',
    'marina-cinemas',
    'kayal-seminars',
    'periyar-stadium',
    'villa',
    'brew',
  ].map((propertyId): Member => ({
    id: `m-anjali-${propertyId}`,
    propertyId,
    name: 'Anjali Nair',
    email: 'anjali@marina.example',
    role: 'owner',
    status: 'active',
  })),
  ...['marina', 'amber', 'amber-hall', 'marina-cinemas', 'kayal-seminars', 'periyar-stadium'].map(
    (propertyId): Member => ({
      id: `m-rahul-${propertyId}`,
      propertyId,
      name: 'Rahul Das',
      email: 'rahul@marina.example',
      role: 'front-desk',
      status: 'active',
    }),
  ),
  {
    id: 'm-farah',
    propertyId: 'marina',
    name: 'Farah Ali',
    email: 'farah@marina.example',
    role: 'manager',
    status: 'active',
  },
  {
    id: 'm-joseph',
    propertyId: 'amber',
    name: 'Joseph Mathew',
    email: 'joseph@amber.example',
    role: 'manager',
    status: 'invited',
  },
];

const CODE_PREFIX: Record<BookingKind, string> = {
  stay: 'HTL',
  table: 'DIN',
  space: 'HAL',
  ticket: 'EVT',
};
const GROUPS: GuestGroup[] = ['Solo', 'Business', 'Group', 'Family'];

const HALL_LAYOUT = banquetVenue('amber-hall');
const HALL_SPACES = allUnits(HALL_LAYOUT);
/** Full-day rates in rupees. The Main Hall matches the guest app. */
const HALL_RATES: Record<string, number> = {
  'amber-hall-main-hall': 85000,
  'amber-hall-screening-room': 30000,
  'amber-hall-private-room': 18000,
  'amber-hall-terrace': 35000,
};
/** How full each sample show is. */
const SOLD_SHARE: Record<string, number> = {
  'show-comedy-past': 0.8,
  'show-comedy-tonight': 0.62,
  'show-comedy-next': 0.28,
  'show-film': 0.15,
  'show-photo': 0.8,
  'show-business': 0.65,
  'show-startup': 0.3,
};

const SCREENS = [
  {
    id: 'screen-1',
    name: 'Screen 1',
    template: 'multiplex',
    prices: { classic: 160, prime: 230, recliner: 450 },
  },
  {
    id: 'screen-2',
    name: 'Screen 2',
    template: 'multiplex',
    prices: { classic: 150, prime: 210, recliner: 420 },
  },
  {
    id: 'screen-3',
    name: 'Screen 3',
    template: 'small-screen',
    prices: { classic: 140, prime: 190, recliner: 380 },
  },
];

const drink = (
  id: string,
  propertyId: string,
  name: string,
  description: string,
  price: number,
  more: Partial<Drink> = {},
): Drink => ({ id, propertyId, name, description, price, alcoholic: false, on: true, ...more });

const DRINKS: Drink[] = [
  drink('dr-soda', 'amber-hall', 'Fresh lime soda', 'Sweet, salted or plain', 120),
  drink('dr-coffee', 'amber-hall', 'Cold coffee', 'Blended with vanilla ice cream', 180),
  drink('dr-beer', 'amber-hall', 'Draught lager', 'A 330 ml glass', 350, { alcoholic: true }),
  drink('dr-mocktail', 'amber-hall', 'Mocktail of the night', 'Ask the bar what is in it', 250),
  drink('dr-wine', 'amber-hall', 'House red wine', 'A 150 ml glass', 450, { alcoholic: true }),
  drink('dr-water', 'amber-hall', 'Mineral water', 'A 500 ml bottle', 60),
  drink('dr-toddy', 'amber-hall', 'Tender coconut cooler', 'Back in the summer', 160, {
    on: false,
  }),
  drink('dr-cola', 'marina-cinemas', 'Cola', 'Large, 650 ml', 190),
  drink('dr-icetea', 'marina-cinemas', 'Lemon iced tea', 'Large, 650 ml', 210),
  drink('dr-cine-water', 'marina-cinemas', 'Mineral water', 'A 500 ml bottle', 60),
  drink('dr-filter', 'kayal-seminars', 'Filter coffee', 'Served in the foyer', 80),
  drink('dr-lime', 'kayal-seminars', 'Fresh lime juice', 'With or without sugar', 70),
  drink('dr-st-cola', 'periyar-stadium', 'Cola', 'In a paper cup, 400 ml', 120),
  drink('dr-st-lime', 'periyar-stadium', 'Lime soda', 'Sweet or salted', 90),
  drink('dr-st-water', 'periyar-stadium', 'Drinking water', 'In a paper cup, 400 ml', 30),
];

/** Invented movies, so the demo uses nobody's title or artwork. */
const MOVIES: VenueEvent[] = [
  {
    id: 'movie-orbit',
    propertyId: 'marina-cinemas',
    title: 'Orbit Nine',
    performer: 'Maya Fernandes, Arun Dev',
    category: 'Movie',
    genre: 'Science fiction',
    certificate: 'UA 7+',
    language: 'English, Hindi',
    minAge: 0,
    durationMinutes: 134,
    image: poster('orbit-nine'),
    description: 'A repair crew on a fading space station has nine orbits to bring everyone home.',
    seatMapId: '',
    organiserPhone: '',
    tags: [],
  },
  {
    id: 'movie-kadal',
    propertyId: 'marina-cinemas',
    title: 'Kadal Kaatu',
    performer: 'Nila Varma, Adith Kurian',
    category: 'Movie',
    genre: 'Drama',
    certificate: 'UA 13+',
    language: 'Malayalam',
    minAge: 0,
    durationMinutes: 142,
    image: poster('kadal-kaatu'),
    description:
      'A fishing village waits out the longest monsoon in memory, and two families settle an old debt.',
    seatMapId: '',
    organiserPhone: '',
    tags: [],
  },
  {
    id: 'movie-tuskers',
    propertyId: 'marina-cinemas',
    title: 'Tiny Tuskers',
    performer: 'Voices of Leela Das and Rohan Pai',
    category: 'Movie',
    genre: 'Animation',
    certificate: 'U',
    language: 'Malayalam, English',
    minAge: 0,
    durationMinutes: 96,
    image: poster('tiny-tuskers'),
    description: 'Three elephant calves set off to find the festival drums that went missing.',
    seatMapId: '',
    organiserPhone: '',
    tags: [],
  },
  {
    id: 'movie-ferry',
    propertyId: 'marina-cinemas',
    title: 'The Last Ferry',
    performer: 'Ira Joseph, Sameer Rao',
    category: 'Movie',
    genre: 'Thriller',
    certificate: 'UA 16+',
    language: 'English',
    minAge: 0,
    durationMinutes: 118,
    image: poster('last-ferry'),
    description: 'Eleven strangers board the night boat. Ten of them get off.',
    seatMapId: '',
    organiserPhone: '',
    tags: [],
  },
];

const SEMINARS: VenueEvent[] = [
  {
    id: 'event-photo',
    propertyId: 'kayal-seminars',
    title: 'Food Photography, Hands On',
    performer: 'Tessa Paul',
    category: 'Workshop',
    language: 'English',
    minAge: 16,
    durationMinutes: 180,
    image: img('photo-plated-dish'),
    description: 'Light, angles and styling with the phone you already have. Bring a charger.',
    seatMapId: 'room-training',
    organiserPhone: '+91 98470 33410',
    tags: ['Hands-on', 'Photography'],
  },
  {
    id: 'event-business',
    propertyId: 'kayal-seminars',
    title: 'Growing a Small Business',
    performer: 'Priya Raghavan',
    category: 'Seminar',
    language: 'English, Malayalam',
    minAge: 0,
    durationMinutes: 150,
    image: img('hall-video-boardroom'),
    description: 'Pricing, cash flow and hiring your first five people, with time for questions.',
    seatMapId: 'room-main',
    organiserPhone: '+91 98470 33411',
    tags: ['Business', 'Money'],
  },
  {
    id: 'event-startup',
    propertyId: 'kayal-seminars',
    title: 'Kayal Founders Day',
    performer: 'Twelve founders from Kerala',
    category: 'Conference',
    language: 'English',
    minAge: 0,
    durationMinutes: 480,
    image: img('hall-banquet-screen'),
    description: 'A day of short talks and panels for people who are starting something new.',
    seatMapId: 'room-main',
    organiserPhone: '+91 98470 33412',
    tags: ['Startups', 'Networking'],
  },
  {
    id: 'event-exam',
    propertyId: 'kayal-seminars',
    title: 'Exam Stress: A Talk for Parents',
    performer: 'Dr Anita Joseph',
    category: 'Talk',
    language: 'Malayalam',
    minAge: 0,
    durationMinutes: 90,
    image: img('hall-boardroom-view'),
    description: 'What helps, what does not, and when to ask for more support.',
    seatMapId: 'room-main',
    organiserPhone: '+91 98470 33413',
    tags: ['Parenting', 'Health'],
  },
];

/** Invented teams and tournaments, so the demo uses nobody's name. */
const match = (
  id: string,
  home: string,
  away: string,
  tournament: string,
  format: string,
  more: Partial<VenueEvent>,
): VenueEvent => ({
  id,
  propertyId: 'periyar-stadium',
  title: `${home} v ${away}`,
  performer: tournament,
  category: 'Cricket',
  language: '',
  minAge: 0,
  durationMinutes: 240,
  image: stadiumArt('night-match'),
  description: '',
  seatMapId: 'ground-main',
  organiserPhone: '+91 98470 44510',
  tags: [],
  match: { home, away, format },
  ...more,
});

const MATCHES: VenueEvent[] = [
  match('match-t20', 'Kochi Kingfishers', 'Malabar Hornbills', 'Backwater T20 Cup', 'T20', {
    description:
      'The opening night of the cup, under lights. Gates open two hours early, with music before the toss.',
    tags: ['Under lights', 'Opening night'],
  }),
  match('match-women', 'Kerala Queens', 'Nilgiri Falcons', 'Women’s Backwater T20 Cup', 'T20', {
    image: stadiumArt('stands'),
    description: 'Both sides are unbeaten, and the winner goes straight to the final.',
    tags: ['Women’s cricket'],
  }),
  match('match-one-day', 'Kochi Kingfishers', 'Konkan Rays', 'Coastal One-Day Trophy', 'One-day', {
    durationMinutes: 480,
    image: stadiumArt('day-ground'),
    description: 'Fifty overs a side, with a 45-minute break between the innings.',
    tags: ['Day match'],
  }),
];

/** Screen, movie, format, language and the times it plays each day. */
const PROGRAMME: [string, string, MovieFormat, string, string[]][] = [
  ['screen-1', 'movie-orbit', '3D', 'English', ['10:00', '16:30', '19:45', '22:45']],
  ['screen-1', 'movie-orbit', '2D', 'Hindi', ['13:15']],
  ['screen-2', 'movie-kadal', '2D', 'Malayalam', ['10:30', '14:00', '17:30', '21:00']],
  ['screen-3', 'movie-tuskers', '2D', 'Malayalam', ['11:00', '13:30']],
  ['screen-3', 'movie-ferry', '2D', 'English', ['16:00', '18:45', '21:30']],
];

/** A week of showtimes, and yesterday. The last late show is still a draft. */
const movieShows = (day: string): EventShow[] =>
  PROGRAMME.flatMap(([screen, eventId, format, language, times]) =>
    times.flatMap((time) =>
      Array.from({ length: 8 }, (_, i): EventShow => {
        const draft = screen === 'screen-3' && time === '21:30' && i === 7;
        return {
          id: `show-${screen}-${time.replace(':', '')}-d${i - 1}`,
          eventId,
          seatMapId: screen,
          format,
          language,
          date: addDays(day, i - 1),
          time,
          gatesOpen: doorsOpen(time),
          status: draft ? 'draft' : 'on-sale',
          mapVersion: draft ? null : 1,
          prices: { ...SCREENS.find((s) => s.id === screen)!.prices },
          heldSeats: [],
        };
      }),
    ),
  );

/** Evenings and the nearest days fill first, and one show tonight is sold out. */
const movieShare = (show: EventShow, day: string): number => {
  if (show.date === day && show.seatMapId === 'screen-3' && show.time === '18:45') return 1;
  const ahead = daysBetween(day, show.date);
  const near = ({ [-1]: 0.6, 0: 0.7, 1: 0.35, 2: 0.12 } as Record<number, number>)[ahead] ?? 0;
  return near * (show.time >= '16:00' && show.time < '22:00' ? 1 : 0.5);
};

const buildEvents = (day: string): Pick<DbState, 'seatMaps' | 'events' | 'shows'> => {
  const map = (
    id: string,
    name: string,
    spaceId: string,
    template: string,
    more: Partial<SeatMap> = {},
  ): SeatMap => {
    const layout = seatTemplates()
      .find((t) => t.id === template)!
      .build(id);
    return {
      id,
      propertyId: 'amber-hall',
      name,
      spaceId,
      draft: layout,
      draftSavedAt: `${addDays(day, -60)}T07:00:00.000Z`,
      versions: [
        {
          number: 1,
          layout: structuredClone(layout),
          publishedAt: `${addDays(day, -60)}T07:05:00.000Z`,
          publishedBy: 'Anjali Nair',
        },
      ],
      ...more,
    };
  };
  const comedy = { vip: 1499, gold: 899, silver: 499 };
  const show = (id: string, eventId: string, patch: Partial<EventShow>): EventShow => ({
    id,
    eventId,
    date: day,
    time: '20:00',
    gatesOpen: '19:15',
    status: 'on-sale',
    mapVersion: 1,
    prices: comedy,
    heldSeats: [],
    ...patch,
  });
  const ground = map('ground-main', 'Main Ground', 'ground-main', 'cricket-ground', {
    propertyId: 'periyar-stadium',
    prices: { pavilion: 2500, premium: 1200, general: 600, upper: 350 },
  });
  const upperF = ground.draft.floors.at(-1)!.units.map((u) => u.unitId);
  return {
    seatMaps: [
      map('map-main', 'Main Hall, theatre rows', 'amber-hall-main-hall', 'theatre'),
      map('map-screen', 'Screening Room', 'amber-hall-screening-room', 'screening'),
      ...SCREENS.map(({ id, name, template, prices }) =>
        map(id, name, id, template, { propertyId: 'marina-cinemas', prices }),
      ),
      map('room-main', 'Main Auditorium', 'room-main', 'lecture', {
        propertyId: 'kayal-seminars',
        prices: { front: 799, standard: 499 },
      }),
      map('room-training', 'Training Room', 'room-training', 'training', {
        propertyId: 'kayal-seminars',
        prices: { standard: 1200 },
      }),
      ground,
    ],
    events: [
      {
        id: 'event-comedy',
        propertyId: 'amber-hall',
        title: 'Amber Comedy Night',
        performer: 'Anu Varghese and friends',
        category: 'Comedy',
        language: 'English, Malayalam',
        minAge: 16,
        durationMinutes: 120,
        image: img('hall-amber-ballroom'),
        description:
          'Four comics, one mic and two hours of jokes about Kerala weddings, Kochi traffic and Gulf uncles.',
        seatMapId: 'map-main',
        organiserPhone: '+91 98470 22310',
        tags: ['Stand-up', 'English', 'Malayalam'],
      },
      {
        id: 'event-film',
        propertyId: 'amber-hall',
        title: 'Monsoon Film Fest: Opening Night',
        performer: 'Kochi Film Society',
        category: 'Festival',
        language: 'Malayalam (English subtitles)',
        minAge: 13,
        durationMinutes: 240,
        image: img('hall-screening-room'),
        description:
          'The festival opens with the premiere of a new Malayalam feature and a Q&A with the director and cast.',
        seatMapId: 'map-screen',
        organiserPhone: '+91 98470 22311',
        tags: ['Premiere', 'Malayalam', 'Q&A'],
      },
      {
        id: 'event-strings',
        propertyId: 'amber-hall',
        title: 'Strings of Malabar',
        performer: 'The Kayal Collective',
        category: 'Concert',
        language: 'Malayalam',
        minAge: 0,
        durationMinutes: 150,
        image: img('hall-grand-heritage'),
        description:
          'An evening of Malayalam indie and folk with a 12-piece string section and songs from the new album.',
        seatMapId: 'map-main',
        organiserPhone: '+91 98470 22312',
        tags: ['Malayalam', 'Indie', 'Folk'],
      },
      ...MOVIES,
      ...SEMINARS,
      ...MATCHES,
    ],
    shows: [
      show('show-comedy-past', 'event-comedy', { date: addDays(day, -7) }),
      show('show-comedy-tonight', 'event-comedy', {
        heldSeats: ['map-main-A5', 'map-main-A6'],
      }),
      show('show-comedy-next', 'event-comedy', { date: addDays(day, 7) }),
      show('show-film', 'event-film', {
        date: addDays(day, 21),
        time: '18:00',
        gatesOpen: '17:00',
        prices: { vip: 1299, gold: 799, silver: 399 },
      }),
      show('show-strings', 'event-strings', {
        date: addDays(day, 45),
        time: '19:00',
        gatesOpen: '18:15',
        status: 'draft',
        mapVersion: null,
        prices: { vip: 1999, gold: 1199, silver: 0 },
      }),
      ...movieShows(day),
      show('show-photo', 'event-photo', {
        time: '14:00',
        gatesOpen: '13:30',
        prices: { standard: 1200 },
      }),
      show('show-business', 'event-business', {
        date: addDays(day, 3),
        time: '10:00',
        gatesOpen: '09:15',
        prices: { front: 799, standard: 499 },
        heldSeats: ['room-main-A1', 'room-main-A2'],
      }),
      show('show-startup', 'event-startup', {
        date: addDays(day, 12),
        time: '09:30',
        gatesOpen: '08:30',
        prices: { front: 1499, standard: 899 },
      }),
      show('show-exam', 'event-exam', {
        date: addDays(day, 20),
        time: '17:00',
        gatesOpen: '16:30',
        status: 'draft',
        mapVersion: null,
        prices: { front: 299, standard: 199 },
      }),
      show('show-match-today', 'match-t20', {
        time: '19:30',
        gatesOpen: '17:30',
        prices: { pavilion: 2500, premium: 1200, general: 600, upper: 350 },
        // The whole of Upper F is kept for the sponsor.
        heldSeats: upperF,
      }),
      show('show-match-women', 'match-women', {
        date: addDays(day, 5),
        time: '19:00',
        gatesOpen: '17:30',
        prices: { pavilion: 1500, premium: 700, general: 300, upper: 150 },
      }),
      show('show-match-one-day', 'match-one-day', {
        date: addDays(day, 16),
        time: '13:30',
        gatesOpen: '11:30',
        status: 'draft',
        mapVersion: null,
        prices: { pavilion: 2000, premium: 900, general: 450, upper: 250 },
      }),
    ],
  };
};

/** A blank confirmed booking made now. Callers fill in what was booked. */
export const emptyBooking = (
  id: string,
  propertyId: string,
  kind: BookingKind,
  start: string,
): Booking => {
  const createdAt = new Date().toISOString();
  return {
    id,
    code: `${CODE_PREFIX[kind]}${String(Date.now()).slice(-7)}`,
    propertyId,
    kind,
    guestId: DEMO_GUEST.id,
    guestName: DEMO_GUEST.name,
    guestPhone: DEMO_GUEST.phone,
    group: 'Group',
    guests: 1,
    start,
    end: start,
    time: null,
    roomTypeId: null,
    units: 1,
    unitId: null,
    duration: null,
    hours: null,
    eventType: null,
    showId: null,
    seatIds: [],
    drinks: [],
    sharedId: null,
    idRemovedAt: null,
    arrivedAt: null,
    leftAt: null,
    amount: 0,
    price: plainPrice(0),
    advance: 0,
    payment: 'at-property',
    payMethod: null,
    paymentStatus: 'due',
    refunded: 0,
    payoutId: null,
    bill: null,
    collected: null,
    status: 'confirmed',
    cancelled: null,
    createdAt,
    expiresAt: null,
    note: '',
    events: [{ at: createdAt, text: 'Booked in the Book Your Hour app' }],
    change: null,
    replaces: null,
    replacedBy: null,
    extend: null,
  };
};

const ID_TYPES: IdType[] = [
  'Aadhaar card',
  'Driving licence',
  'Aadhaar card',
  'Passport',
  'Voter ID',
];
const APP_METHODS: AppPayMethod[] = ['UPI', 'Card', 'UPI', 'Net banking'];
const VENUE_METHODS: VenuePayMethod[] = ['UPI', 'Card', 'Cash'];

const buildBookings = (
  day: string,
  properties: Property[],
  tables: LayoutUnit[],
  hall: Pick<DbState, 'seatMaps' | 'events' | 'shows'>,
  guests: Guest[],
  settings: AppSettings,
  offers: { promotions: Promotion[]; coupons: Coupon[] },
): Booking[] => {
  const { tableHold } = settings;
  const { rules } = settings.priceVersions[0];
  const rnd = randomFrom(20261224);
  const pick = <T>(list: T[]): T => list[Math.floor(rnd() * list.length)];
  const out: Booking[] = [];
  const regulars = guests.filter((g) => g.id.startsWith('g-r'));
  let serial = 0;

  const base = (
    propertyId: string,
    kind: Booking['kind'],
    start: string,
    daysAhead: number,
  ): Booking => {
    serial++;
    const guest = regulars[(serial * 7) % regulars.length];
    const createdAt = `${addDays(start < day ? start : day, -daysAhead)}T05:${String(10 + (serial % 50))}:00.000Z`;
    return {
      ...emptyBooking(`b${serial}`, propertyId, kind, start),
      code: `${CODE_PREFIX[kind]}${String(8834900 + serial * 37).slice(-7)}`,
      guestId: guest.id,
      guestName: guest.name,
      guestPhone: guest.phone,
      group: pick(GROUPS),
      guests: 2,
      // Three guests in four share a saved ID. The others show it on arrival.
      sharedId:
        (kind === 'stay' || kind === 'space') && serial % 4
          ? {
              type: ID_TYPES[serial % ID_TYPES.length],
              last4: String(1000 + ((serial * 613) % 9000)),
              name: guest.name,
            }
          : null,
      createdAt,
      events: [{ at: createdAt, text: 'Booked in the Book Your Hour app' }],
    };
  };

  /** Prices one booking as the guest app does. Now and then a guest uses a coupon or tokens. */
  const usedCode = new Set<string>();
  const setPrice = (b: Booking, amount: number, drinks = 0): void => {
    const day = b.createdAt.slice(0, 10);
    const kind = properties.find((p) => p.id === b.propertyId)!.kind;
    const inApp = b.payment !== 'at-property';
    const coupon = offers.coupons.find(
      (c) => c.id === (b.kind === 'stay' ? 'cp-welcome' : 'cp-event'),
    )!;
    const { parts } = priceOf({
      base: amount,
      taxRate: { stay: rules.stayTax, space: rules.spaceTax, ticket: rules.ticketTax, table: 0 }[
        b.kind
      ],
      promotion: promotionOn(offers.promotions, b.propertyId, b.start),
      payNowOff: b.kind === 'stay' && inApp ? rules.payNowOff : 0,
      coupon:
        inApp && b.kind !== 'ticket' && serial % 5 === 0 && !usedCode.has(b.guestId)
          ? { coupon, kind, day, usedByGuest: 0 }
          : undefined,
      tokens: inApp && serial % 17 === 0 ? 100 : 0,
      drinks,
    });
    if (parts.coupon) usedCode.add(b.guestId);
    b.price = parts;
    b.amount = totalOf(parts);
    b.payMethod = inApp ? APP_METHODS[serial % APP_METHODS.length] : null;
  };
  /** What the property took itself when the visit ended. */
  const collect = (b: Booking, amount: number): void => {
    b.collected = {
      amount,
      method: VENUE_METHODS[serial % VENUE_METHODS.length],
      at: `${b.end}T05:20:00.000Z`,
    };
  };

  const stayStatus = (start: string, end: string): BookingStatus => {
    if (end < day) return rnd() < 0.05 ? 'no-show' : 'completed';
    return start < day ? 'checked-in' : 'confirmed';
  };

  const addStay = (
    propertyId: string,
    r: RoomType,
    start: string,
    nights: number,
    units: number,
  ): Booking | null => {
    const end = addDays(start, nights);
    for (let d = start; d < end; d = addDays(d, 1)) {
      if (nightState(r, d, {}, out, []).free < units) return null;
    }
    const b = base(propertyId, 'stay', start, 3 + Math.floor(rnd() * 12));
    b.end = end;
    b.units = units;
    b.roomTypeId = r.id;
    b.guests = Math.max(
      1,
      Math.min(r.maxGuests * units, 1 + Math.floor(rnd() * r.maxGuests * units)),
    );
    if (b.group === 'Solo') b.guests = 1;
    b.payment = rnd() < 0.55 ? 'prepaid' : 'at-property';
    setPrice(b, r.basePrice * nights * units);
    b.status = stayStatus(start, end);
    b.paymentStatus = b.payment === 'prepaid' || b.status === 'completed' ? 'paid' : 'due';
    if (b.status === 'no-show' && b.payment === 'at-property') b.paymentStatus = 'none';
    if (b.status === 'completed' && b.payment === 'at-property') {
      // A company stay that is still to be settled.
      if (serial % 7 === 0 && end >= addDays(day, -5)) b.paymentStatus = 'due';
      else collect(b, b.amount);
    }
    out.push(b);
    return b;
  };

  // The hotel: steady arrivals, busier at weekends.
  const marina = properties.find((p) => p.id === 'marina')!;
  for (let offset = -14; offset <= 28; offset++) {
    const start = addDays(day, offset);
    const arrivals = offset > 14 ? 1 : 2 + Math.floor(rnd() * 3);
    for (let i = 0; i < arrivals; i++) {
      const r = marina.roomTypes[[2, 2, 1, 1, 0][Math.floor(rnd() * 5)]];
      addStay('marina', r, start, 1 + Math.floor(rnd() * 3), rnd() < 0.12 ? 2 : 1);
    }
  }
  const lateArrival = out.find((b) => b.start === day);
  if (lateArrival) lateArrival.note = 'Arriving after 10 PM. Please keep the room.';

  // The homestay: some stays are waiting for the host to accept.
  const courtyard = properties.find((p) => p.id === 'courtyard')!;
  const [garden, attic, family] = courtyard.roomTypes;
  addStay('courtyard', garden, addDays(day, -5), 3, 1);
  addStay('courtyard', family, addDays(day, -2), 3, 1);
  addStay('courtyard', attic, day, 2, 1);
  const waiting: [RoomType, number, number, Booking['payment'], number][] = [
    [garden, 4, 2, 'prepaid', 1.7],
    [family, 9, 3, 'at-property', 1.2],
  ];
  for (const [r, offset, nights, payment, hours] of waiting) {
    const b = addStay('courtyard', r, addDays(day, offset), nights, 1);
    if (!b) continue;
    b.status = 'awaiting';
    b.payment = payment;
    setPrice(b, r.basePrice * nights);
    b.payMethod = null;
    b.paymentStatus = 'due';
    b.createdAt = hoursFromNow(hours - 2);
    b.expiresAt = hoursFromNow(hours);
    b.events = [{ at: b.createdAt, text: 'Requested in the Book Your Hour app' }];
    b.note = payment === 'prepaid' ? 'We are travelling with a small dog. Is that fine?' : '';
  }

  // The restaurant: lunch and dinner tables on every floor.
  const slots = ['12:30', '13:00', '14:00', '18:30', '19:00', '19:30', '20:00', '20:30', '21:00'];
  for (let offset = -10; offset <= 10; offset++) {
    const start = addDays(day, offset);
    const count = offset > 4 ? 3 : 6 + Math.floor(rnd() * 5);
    for (let i = 0; i < count; i++) {
      const table = pick(tables);
      const time = pick(slots);
      if (isTableTaken(table.unitId, start, time, 120, out)) continue;
      const b = base('amber', 'table', start, 1 + Math.floor(rnd() * 5));
      b.time = time;
      b.unitId = table.unitId;
      b.guests = Math.max(1, table.seats - Math.floor(rnd() * 2));
      b.amount = tableHold;
      // The offer comes off the food bill, not off the hold.
      const offer = promotionOn(offers.promotions, 'amber', start);
      b.price = {
        ...plainPrice(tableHold),
        promotion: offer && { id: offer.id, name: offer.name, percent: offer.percent, off: 0 },
      };
      b.payment = 'hold';
      b.payMethod = APP_METHODS[serial % APP_METHODS.length];
      b.paymentStatus = 'paid';
      if (offset < 0) b.status = rnd() < 0.08 ? 'no-show' : 'completed';
      if (offset >= 0 && rnd() < 0.05) {
        b.status = 'cancelled';
        b.paymentStatus = 'refunded';
        b.cancelled = { by: 'the guest', reason: 'Change of plans' };
        b.events.push({ at: b.createdAt, text: 'Cancelled by the guest: change of plans' });
      }
      // A few food bills are still to be entered.
      if (b.status === 'completed' && serial % 9) {
        b.bill = b.guests * 1950 + (serial % 8) * 85;
        collect(b, Math.max(0, b.bill - tableHold));
      }
      if (b.guests > 3 && offset === 0) b.note = 'Birthday dinner. A quiet corner would be lovely.';
      out.push(b);
    }
  }

  // The hall: each space is rented on its own, around the shows that take a space.
  const addSpace = (
    offset: number,
    name: string,
    time: string,
    duration: SpaceDuration,
    note = '',
  ): void => {
    const start = addDays(day, offset);
    const space = HALL_SPACES.find((x) => x.unitId === `amber-hall-${name}`)!;
    const [h, m] = time.split(':').map(Number);
    const from = h * 60 + m;
    const slot = { from, to: from + rules.durations[duration].hours * 60 };
    const taken = spaceSlots(space.unitId, start, { ...hall, bookings: out });
    if (taken.some((x) => slotsOverlap(x, slot))) return;
    const b = base('amber-hall', 'space', start, 20 + Math.floor(rnd() * 40));
    b.unitId = space.unitId;
    b.time = time;
    b.duration = duration;
    b.hours = rules.durations[duration].hours;
    b.group = rnd() < 0.5 ? 'Business' : 'Family';
    b.guests = Math.round((space.seats * (0.5 + rnd() * 0.45)) / 5) * 5;
    b.eventType = (
      b.group === 'Business'
        ? (['Conference', 'Corporate'] as const)
        : (['Wedding', 'Reception', 'Birthday', 'Other'] as const)
    )[serial % (b.group === 'Business' ? 2 : 4)];
    b.payment = 'advance';
    setPrice(b, spacePrice(HALL_RATES[space.unitId], duration, rules));
    b.advance = spaceAdvance(b.amount, rules);
    b.paymentStatus = 'paid';
    b.note = note;
    if (offset < 0) {
      b.status = 'completed';
      if (serial % 6) collect(b, b.amount - b.advance);
    }
    out.push(b);
  };
  addSpace(0, 'main-hall', '10:00', 'half-day', 'We need the stage and two mics from 10 AM.');
  addSpace(0, 'terrace', '11:00', 'full-day', 'Engagement lunch, then an evening tea.');
  addSpace(0, 'private-room', '09:00', '4-hours');
  addSpace(0, 'private-room', '15:00', '4-hours');
  const spaceNames = ['main-hall', 'terrace', 'private-room', 'screening-room'];
  const starts: [string, SpaceDuration][] = [
    ['09:00', '4-hours'],
    ['10:00', 'full-day'],
    ['14:00', 'half-day'],
    ['17:00', 'half-day'],
  ];
  for (let offset = -12; offset <= 40; offset++) {
    if (offset === 0) continue;
    for (const name of spaceNames)
      if (rnd() < (offset > 14 ? 0.2 : 0.4)) addSpace(offset, name, ...pick(starts));
  }

  /** Every third order comes with drinks: one for each person, of one or two kinds. */
  const orderDrinks = (propertyId: string, people: number): OrderedDrink[] => {
    const menu = DRINKS.filter((d) => d.propertyId === propertyId && d.on);
    if (serial % 3 || !menu.length) return [];
    const first = Math.ceil(people / 2);
    return [first, people - first]
      .map((quantity, i) => orderedDrink(menu[(serial / 3 + i) % menu.length], quantity))
      .filter((d) => d.quantity);
  };

  // Tickets: small groups buy seats next to each other until the show reaches its share.
  const sellTickets = (showId: string, share: number): void => {
    const show = hall.shows.find((x) => x.id === showId)!;
    const event = hall.events.find((e) => e.id === show.eventId)!;
    const layout = showLayout(
      show,
      hall.seatMaps.find((m) => m.id === mapIdOf(show, event))!,
    );
    const seats = allUnits(layout);
    const gone = new Set([...show.heldSeats, ...soldSeats(show.id, out).keys()]);
    const target = Math.floor(seats.length * share);
    let sold = 0;
    for (let tries = 0; sold < target && tries < 4000; tries++) {
      const first = Math.floor(rnd() * seats.length);
      const size = 1 + Math.floor(rnd() * 4);
      const group = seats.slice(first, first + size);
      if (group.some((u) => gone.has(u.unitId) || u.row !== group[0].row)) continue;
      const b = base(event.propertyId, 'ticket', show.date, 1 + Math.floor(rnd() * 14));
      b.time = show.time;
      b.showId = show.id;
      b.seatIds = group.map((u) => u.unitId);
      b.guests = group.length;
      b.payment = 'prepaid';
      b.drinks = orderDrinks(event.propertyId, group.length);
      setPrice(b, ticketTotal(layout, show, b.seatIds), drinksTotal(b.drinks));
      b.paymentStatus = 'paid';
      if (show.date < day) b.status = rnd() < 0.06 ? 'no-show' : 'completed';
      if (b.status === 'completed') {
        b.arrivedAt = `${show.date}T13:${String(10 + (serial % 50))}:00.000Z`;
        b.leftAt = `${show.date}T16:${String(10 + (serial % 50))}:00.000Z`;
        b.drinks = b.drinks.map((d) => ({ ...d, collected: d.quantity }));
      }
      out.push(b);
      for (const u of group) gone.add(u.unitId);
      sold += group.length;
    }
  };
  const seatedOnly = ['show-photo', 'show-business', 'show-startup'];
  for (const [id, share] of Object.entries(SOLD_SHARE))
    if (!seatedOnly.includes(id)) sellTickets(id, share);

  // The resort of another vendor: a few arrivals each day.
  const kovalam = properties.find((p) => p.id === 'kovalam')!;
  for (let offset = -14; offset <= 14; offset++)
    for (let i = 0; i < 2; i++)
      addStay(
        'kovalam',
        kovalam.roomTypes[0],
        addDays(day, offset),
        1 + Math.floor(rnd() * 3),
        rnd() < 0.2 ? 2 : 1,
      );

  // Vendors in other cities, with a quieter calendar.
  for (const [id, chance] of [
    ['highrange', 0.8],
    ['beypore', 0.7],
    ['lakeside', 0.35],
  ] as const) {
    const { roomTypes } = properties.find((p) => p.id === id)!;
    for (let offset = -14; offset <= 14; offset++)
      if (rnd() < chance)
        addStay(id, pick(roomTypes), addDays(day, offset), 1 + Math.floor(rnd() * 2), 1);
  }

  for (const id of seatedOnly) sellTickets(id, SOLD_SHARE[id]);
  for (const s of hall.shows) if (s.seatMapId) sellTickets(s.id, movieShare(s, day));
  sellTickets('show-match-today', 0.2);
  sellTickets('show-match-women', 0.04);

  // One guest who keeps missing table bookings. The latest one belongs to a sample dispute.
  const absent = guests.find((g) => g.id === 'g-absent')!;
  const missed = out.filter((b) => b.propertyId === 'amber' && b.status === 'no-show');
  for (const b of missed.slice(0, -1).slice(0, 3))
    Object.assign(b, { guestId: absent.id, guestName: absent.name, guestPhone: absent.phone });

  // Accepted requests that the guest still has to pay. Sample payments go with them.
  for (const [r, offset] of [
    [attic, 16],
    [garden, 18],
  ] as const) {
    const b = addStay('courtyard', r, addDays(day, offset), 2, 1);
    if (!b) continue;
    b.payment = 'prepaid';
    setPrice(b, r.basePrice * 2);
    Object.assign(b, {
      status: 'awaiting-payment',
      paymentStatus: 'due',
      createdAt: hoursFromNow(-1),
      expiresAt: hoursFromNow(1.5),
      events: [
        { at: hoursFromNow(-1), text: 'Requested in the Book Your Hour app' },
        { at: hoursFromNow(-0.5), text: 'Accepted by Anjali Nair. The guest has 2 hours to pay.' },
      ],
    });
  }

  // Bookings that guests moved to another date. The earlier one stays, without its money.
  for (const id of ['marina', 'amber']) {
    const b = out.find(
      (x) =>
        x.propertyId === id &&
        x.start > addDays(day, 3) &&
        x.status === 'confirmed' &&
        x.paymentStatus === 'paid',
    );
    if (!b) continue;
    serial++;
    const at = `${b.createdAt.slice(0, 10)}T09:15:00.000Z`;
    const old: Booking = {
      ...structuredClone(b),
      id: `b${serial}`,
      code: `${CODE_PREFIX[b.kind]}${String(8834900 + serial * 37).slice(-7)}`,
      start: addDays(b.start, 1),
      end: addDays(b.end, 1),
      status: 'cancelled',
      paymentStatus: 'none',
      cancelled: { by: 'the guest', reason: `Changed to ${b.code}` },
      replacedBy: b.id,
      events: [...b.events, { at, text: `The guest changed this to booking ${b.code}` }],
    };
    b.replaces = old.id;
    b.createdAt = at;
    b.events = [{ at, text: `Takes the place of booking ${old.code}, changed by the guest` }];
    out.push(old);
  }

  // Guests who want to stay longer.
  const longer = out.find(
    (b) =>
      b.propertyId === 'marina' &&
      b.status === 'checked-in' &&
      b.end > day &&
      nightState(
        marina.roomTypes.find((r) => r.id === b.roomTypeId)!,
        b.end,
        {},
        out,
        [],
      ).free >= b.units,
  );
  if (longer) {
    const room = marina.roomTypes.find((r) => r.id === longer.roomTypeId)!;
    const price = longerPrice(longer.price, room.basePrice * longer.units);
    longer.extend = {
      end: addDays(longer.end, 1),
      hours: null,
      price,
      extra: totalOf(price) - longer.amount,
      at: hoursFromNow(-1),
    };
    longer.events.push({ at: hoursFromNow(-1), text: 'The guest asked to stay longer' });
  }
  return out;
};

const buildRates = (day: string, properties: Property[]): RateDays => {
  const rates: RateDays = {};
  for (const r of properties.find((p) => p.id === 'marina')!.roomTypes) {
    for (let i = 0; i < 75; i++) {
      const date = addDays(day, i);
      const [y, m, d] = date.split('-').map(Number);
      const weekday = new Date(y, m - 1, d).getDay();
      if (weekday === 5 || weekday === 6)
        rates[rateKey(r.id, date)] = { price: Math.round((r.basePrice * 1.15) / 100) * 100 };
    }
    for (let i = 6; i < 10; i++) {
      const key = rateKey(r.id, addDays(day, i));
      rates[key] = {
        ...rates[key],
        price: Math.round((r.basePrice * 1.4) / 100) * 100,
        minStay: 2,
      };
    }
  }
  const twoRoomsOut = 'marina-deluxe';
  for (let i = 12; i < 16; i++) {
    const key = rateKey(twoRoomsOut, addDays(day, i));
    rates[key] = { ...rates[key], blocked: 2 };
  }
  return rates;
};

const defaultOptions = () => ({
  firstSlot: '12:00',
  lastSlot: '22:00',
  visitMinutes: 120,
  minParty: 1,
  maxParty: 8,
  filters: ['section', 'size', 'number'] as TableFilter[],
});

/** The three floors of The Amber Table. */
const amberLayout = (prefix: string): Layout => ({
  schemaVersion: 1,
  viewType: 'tablePlan',
  floors: [
    diningFloor(prefix, 1, back('1F-pool', 'pool', 'Pool', 4, 16, 5)),
    diningFloor(prefix, 2, back('2F-bar', 'bar', 'Wine bar', 4, 16, 4)),
    diningFloor(prefix, 3, back('3F-window', 'window', 'Harbour view', 1, 22, 2)),
  ],
});
const back = (
  id: string,
  kind: LandmarkKind,
  label: string,
  x: number,
  w: number,
  h: number,
): Landmark => ({ id, kind, label, x, y: 1, w, h });

const buildViews = (day: string): BookingView[] => {
  const amber = amberLayout('amber');
  const earlier = structuredClone(amber);
  earlier.floors = earlier.floors.slice(0, 2);
  return [
    {
      propertyId: 'amber',
      options: defaultOptions(),
      draft: structuredClone(amber),
      draftSavedAt: `${addDays(day, -20)}T07:00:00.000Z`,
      versions: [
        {
          number: 2,
          layout: amber,
          publishedAt: `${addDays(day, -20)}T07:05:00.000Z`,
          publishedBy: 'Anjali Nair',
        },
        {
          number: 1,
          layout: earlier,
          publishedAt: `${addDays(day, -178)}T07:05:00.000Z`,
          publishedBy: 'Anjali Nair',
        },
      ],
      closures: [
        {
          id: 'closure-1',
          target: 'unit',
          targetId: 'amber-u112',
          label: 'Table 112',
          from: day,
          to: addDays(day, 3),
          hours: null,
          reason: 'Chair repair',
        },
        {
          id: 'closure-2',
          target: 'all',
          targetId: '',
          label: 'The whole restaurant',
          from: addDays(day, 12),
          to: addDays(day, 12),
          hours: { from: '12:00', to: '17:00' },
          reason: 'Private lunch',
        },
      ],
      dayRates: {},
    },
    {
      propertyId: 'amber-hall',
      options: defaultOptions(),
      draft: structuredClone(HALL_LAYOUT),
      draftSavedAt: `${addDays(day, -90)}T07:00:00.000Z`,
      versions: [
        {
          number: 1,
          layout: structuredClone(HALL_LAYOUT),
          publishedAt: `${addDays(day, -90)}T07:05:00.000Z`,
          publishedBy: 'Anjali Nair',
        },
      ],
      closures: [
        {
          id: 'closure-hall-1',
          target: 'unit',
          targetId: 'amber-hall-terrace',
          label: 'Terrace',
          from: addDays(day, 50),
          to: addDays(day, 56),
          hours: null,
          reason: 'New flooring',
        },
      ],
      dayRates: { ...HALL_RATES },
    },
    {
      propertyId: 'brew',
      options: { ...defaultOptions(), firstSlot: '08:00', lastSlot: '18:30', visitMinutes: 90 },
      draft: layoutFromCounts('brew', [
        { seats: 2, count: 5 },
        { seats: 4, count: 3 },
      ]),
      draftSavedAt: `${addDays(day, -3)}T06:00:00.000Z`,
      versions: [],
      closures: [],
      dayRates: {},
    },
    {
      propertyId: 'spice',
      options: defaultOptions(),
      draft: layoutFromCounts('spice', [
        { seats: 2, count: 6 },
        { seats: 4, count: 6 },
      ]),
      draftSavedAt: `${addDays(day, -2)}T11:00:00.000Z`,
      versions: [],
      closures: [],
      dayRates: {},
    },
  ];
};

const buildConversations = (day: string, bookings: Booking[]): Conversation[] => {
  const guestOf = (test: (b: Booking) => boolean) => bookings.find(test);
  const talk = (
    id: string,
    propertyId: string,
    b: Booking | undefined,
    lines: ['guest' | 'partner', string, string][],
    unread: number,
  ): Conversation => ({
    id,
    propertyId,
    bookingId: b?.id ?? null,
    guestName: b?.guestName ?? 'Guest',
    unread,
    messages: lines.map(([from, at, text], i) => ({ id: `${id}-${i}`, from, at, text })),
  });
  const y = addDays(day, -1);
  const future = (propertyId: string, n: number) =>
    bookings.filter(
      (b) => b.propertyId === propertyId && b.start > day && b.status === 'confirmed',
    )[n];
  return [
    talk(
      'c1',
      'marina',
      guestOf((b) => b.propertyId === 'marina' && b.start === day),
      [
        [
          'partner',
          `${y}T04:30:00.000Z`,
          'Thank you for booking with us. Reply here if you need directions or anything before you arrive.',
        ],
        [
          'guest',
          `${y}T12:05:00.000Z`,
          'Our flight lands at 9.40 PM, so we will reach after 10. Will someone be at the desk?',
        ],
      ],
      1,
    ),
    talk(
      'c2',
      'marina',
      future('marina', 3),
      [
        ['guest', `${addDays(day, -2)}T09:15:00.000Z`, 'Can we get an extra bed for our son?'],
        [
          'partner',
          `${addDays(day, -2)}T09:40:00.000Z`,
          'Yes, we can add one. The extra guest charge applies per night.',
        ],
        ['guest', `${addDays(day, -2)}T09:42:00.000Z`, 'That works, thank you.'],
      ],
      0,
    ),
    talk(
      'c3',
      'amber',
      guestOf((b) => b.propertyId === 'amber' && b.start === day && b.status === 'confirmed'),
      [
        [
          'guest',
          `${y}T14:20:00.000Z`,
          'One of us is vegan. Can the kitchen adapt the tasting menu?',
        ],
      ],
      1,
    ),
    talk(
      'c5',
      'amber-hall',
      future('amber-hall', 0),
      [['guest', `${y}T10:10:00.000Z`, 'Can our decorator come in two hours before we start?']],
      1,
    ),
    talk(
      'c4',
      'courtyard',
      guestOf((b) => b.propertyId === 'courtyard' && b.status === 'awaiting'),
      [['guest', hoursFromNow(-0.3), 'We are travelling with a small dog. Is that fine?']],
      1,
    ),
  ];
};

const buildPromotions = (day: string): Promotion[] => [
  {
    id: 'pr1',
    propertyId: 'marina',
    name: 'Extra 10% off',
    kind: 'Discount',
    percent: 10,
    from: addDays(day, -30),
    to: addDays(day, 30),
    paused: false,
    bookings: 41,
  },
  {
    id: 'pr2',
    propertyId: 'marina',
    name: 'Monsoon escape',
    kind: 'Seasonal campaign',
    percent: 20,
    from: addDays(day, -190),
    to: addDays(day, -100),
    paused: false,
    bookings: 87,
  },
  {
    id: 'pr3',
    propertyId: 'marina',
    name: 'Long stay rate',
    kind: 'Special rate',
    percent: 15,
    from: addDays(day, 12),
    to: addDays(day, 70),
    paused: false,
    bookings: 0,
  },
  {
    id: 'pr4',
    propertyId: 'amber',
    name: 'Winter table offer',
    kind: 'Special rate',
    percent: 15,
    from: addDays(day, -14),
    to: addDays(day, 45),
    paused: false,
    bookings: 23,
  },
  {
    id: 'pr5',
    propertyId: 'courtyard',
    name: 'First stay offer',
    kind: 'Discount',
    percent: 10,
    from: addDays(day, -40),
    to: addDays(day, 20),
    paused: true,
    bookings: 6,
  },
];

/** The booking sites partners can import from until the super admin changes the list. */
const buildPartnerSites = (day = today()): PartnerSite[] =>
  (
    [
      ['airbnb', 'Airbnb', ['airbnb.com', 'airbnb.co.in']],
      ['booking', 'Booking.com', ['booking.com']],
      ['makemytrip', 'MakeMyTrip', ['makemytrip.com']],
      ['oyo', 'OYO', ['oyorooms.com']],
      ['goibibo', 'Goibibo', ['goibibo.com']],
    ] as [string, string, string[]][]
  ).map(([id, name, domains]) => ({
    id,
    name,
    domains,
    active: true,
    addedAt: `${addDays(day, -30)}T05:30:00.000Z`,
    addedBy: 'Book Your Hour',
  }));

/** Creates a fresh copy of the demo data, dated around today. */
export const buildSeed = (day = today()): DbState => {
  const properties = buildProperties(day);
  const views = buildViews(day);
  const hall = buildEvents(day);
  const guests = buildGuests(day);
  const settings = buildSettings(`${addDays(day, -400)}T05:00:00.000Z`);
  const promotions = buildPromotions(day);
  const coupons = buildCoupons(day);
  const help = buildHelp(day);
  const bookings = buildBookings(
    day,
    properties,
    allUnits(views[0].draft),
    hall,
    guests,
    settings,
    { promotions, coupons },
  );
  const fees = buildFees(day);
  const { disputes, refunds } = buildDisputes(day, bookings);
  const payouts = buildPayouts(day, bookings, fees);
  // One guest can be deleted at once. The other still has a booking to come.
  const coming = bookings.find((b) => b.start > day && b.status === 'confirmed')!.guestId;
  for (const [id, daysAgo] of [
    ['g-fake', 2],
    [coming, 1],
  ] as const) {
    const guest = guests.find((g) => g.id === id)!;
    guest.deletion = {
      askedAt: `${addDays(day, -daysAgo)}T07:45:00.000Z`,
      via: 'In the Book Your Hour app',
    };
  }
  return {
    seededOn: day,
    vendors: buildVendors(day),
    users: buildUsers(day),
    activity: buildActivity(day),
    payouts,
    fees,
    refunds,
    disputes,
    properties,
    members: structuredClone(MEMBERS),
    bookings,
    rates: buildRates(day, properties),
    views,
    ...hall,
    drinks: DRINKS.map((d) => ({ ...d })),
    conversations: buildConversations(day, bookings),
    promotions,
    reviews: buildReviews(day, guests),
    calendarLinks: [
      {
        id: 'cal1',
        roomTypeId: 'court-garden',
        name: 'Airbnb',
        url: 'https://www.airbnb.co.in/calendar/ical/example.ics',
        lastSyncedAt: hoursFromNow(-2),
        busy: [
          // The second of these nights is also asked for in our own app.
          { id: 'out1', from: addDays(day, 5), to: addDays(day, 7) },
          { id: 'out2', from: addDays(day, 11), to: addDays(day, 13) },
        ],
      },
    ],
    partnerSites: buildPartnerSites(day),
    guests,
    settings,
    announcements: buildAnnouncements(day),
    plans: buildPlans(),
    homepage: buildHomepage(day),
    coupons,
    tokenRules: defaultTokenRules(),
    ...buildTokens(day, bookings),
    attempts: buildAttempts(day, bookings),
    refundTracks: buildRefundTracks(day, bookings, refunds),
    tickets: buildTickets(day, bookings),
    help,
    legal: buildLegal(day),
    noticeRules: defaultNotices(),
    sentNotices: [],
    saves: buildSaves(day, guests),
    dateAsks: buildAsks(day, guests),
    searchDays: buildSearchDays(day, properties, bookings),
    translations: buildTranslations(day, properties, hall.events, help),
  };
};

/**
 * Moves every stored date forward by the days that have passed, so that
 * "arriving today" still means today when the demo is opened again.
 */
export const rollForward = (state: DbState, day = today()): DbState => {
  const shift = daysBetween(state.seededOn, day);
  if (shift === 0) return state;
  const json = JSON.stringify(state).replace(/(?<![\w-])\d{4}-\d{2}-\d{2}(?!\d)/g, (d) =>
    addDays(d, shift),
  );
  return JSON.parse(json) as DbState;
};

/** The last six complete months. These are sample totals, not a sum of the sample bookings. */
export const monthlyFigures = (
  propertyId: string,
  capacityPerNight: number,
  day = today(),
): MonthlyFigures[] => {
  const shape: Record<
    string,
    { revenue: number; paidInApp: number; bookings: number; visits: number; volume: number }
  > = {
    marina: { revenue: 2_650_000, paidInApp: 1_457_000, bookings: 188, visits: 8200, volume: 372 },
    courtyard: { revenue: 118_000, paidInApp: 64_000, bookings: 22, visits: 940, volume: 49 },
    amber: { revenue: 1_480_000, paidInApp: 46_000, bookings: 230, visits: 6100, volume: 690 },
    'amber-hall': {
      revenue: 1_120_000,
      paidInApp: 604_000,
      bookings: 96,
      visits: 3900,
      volume: 41,
    },
    'marina-cinemas': {
      revenue: 3_420_000,
      paidInApp: 3_420_000,
      bookings: 5900,
      visits: 21_400,
      volume: 14_300,
    },
    'kayal-seminars': {
      revenue: 386_000,
      paidInApp: 386_000,
      bookings: 310,
      visits: 1900,
      volume: 620,
    },
    'periyar-stadium': {
      revenue: 4_180_000,
      paidInApp: 4_180_000,
      bookings: 2650,
      visits: 18_700,
      volume: 6400,
    },
    kovalam: { revenue: 610_000, paidInApp: 336_000, bookings: 121, visits: 3100, volume: 236 },
    highrange: { revenue: 742_000, paidInApp: 452_000, bookings: 74, visits: 3400, volume: 142 },
    beypore: { revenue: 498_000, paidInApp: 268_000, bookings: 81, visits: 2300, volume: 158 },
    lakeside: { revenue: 356_000, paidInApp: 249_000, bookings: 26, visits: 2700, volume: 31 },
  };
  const base = shape[propertyId];
  if (!base) return [];
  const season = [0.72, 0.78, 0.86, 0.93, 1.08, 1.16];
  const [y, m] = day.split('-').map(Number);
  return season.map((factor, i) => {
    const first = new Date(y, m - 1 - (6 - i), 1);
    const nights = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const wobble = 1 + ((i * 37) % 11) / 200;
    return {
      propertyId,
      month: toIsoDate(first),
      revenue: Math.round((base.revenue * factor * wobble) / 100) * 100,
      visits: Math.round(base.visits * factor * (2 - wobble)),
      paidInApp: Math.round((base.paidInApp * factor * wobble) / 100) * 100,
      bookings: Math.round(base.bookings * factor),
      volume: Math.round(base.volume * factor),
      capacity: capacityPerNight * nights,
    };
  });
};
