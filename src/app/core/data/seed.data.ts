import type {
  Account,
  Booking,
  BookingStatus,
  BookingView,
  CalendarLink,
  Conversation,
  Documents,
  GuestGroup,
  LayoutUnit,
  Member,
  MonthlyFigures,
  Photo,
  PhotoCategory,
  Policies,
  Promotion,
  Property,
  RateDays,
  Review,
  RoomType,
} from '../models';
import { addDays, daysBetween, toIsoDate, today } from '../dates';
import { isTableTaken, nightState, rateKey } from './availability';
import { allUnits } from './layout-checks';
import { amberLayout, layoutFromCounts } from './layout-templates';
import { STEPS } from './listing-quality';
import { TABLE_HOLD, img } from './reference.data';

export interface DbState {
  /** The local date the relative dates below were written for. */
  seededOn: string;
  properties: Property[];
  members: Member[];
  bookings: Booking[];
  rates: RateDays;
  views: BookingView[];
  conversations: Conversation[];
  promotions: Promotion[];
  reviews: Review[];
  calendarLinks: CalendarLink[];
}

export const ACCOUNTS: Account[] = [
  {
    email: 'anjali@marina.example',
    name: 'Anjali Nair',
    kind: 'partner',
    summary: 'Owner of a hotel, a homestay and two restaurants',
  },
  {
    email: 'rahul@marina.example',
    name: 'Rahul Das',
    kind: 'partner',
    summary: 'Front desk at The Marina Hotel and The Amber Table',
  },
  {
    email: 'meera@bookyourhour.example',
    name: 'Meera Thomas',
    kind: 'staff',
    summary: 'Book Your Hour staff',
  },
];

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
  ownershipProof: '',
  accountName: '',
  accountNumber: '',
  ifsc: '',
});

const filedDocuments = (accountName: string, fssai = ''): Documents => ({
  pan: 'ABCDE1234F',
  gstRegistered: true,
  gstin: '32ABCDE1234F1Z5',
  fssai,
  ownershipProof: 'property-tax-receipt.pdf',
  accountName,
  accountNumber: '000012345678',
  ifsc: 'DEMO0001234',
});

export const defaultPolicies = (): Policies => ({
  checkIn: '14:00',
  checkOut: '11:00',
  houseRules: '',
  idRules: 'Every adult shows a government photo ID at check-in.',
  petsAllowed: false,
  cancellation: 'flexible',
  opens: '12:00',
  closes: '23:00',
  cuisines: '',
  dressCode: '',
});

export const emptyProperty = (id: string): Property => ({
  id,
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
  menu: [],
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
  ['amber-dining-room', 'Dining'],
  ['amber-terrace', 'Exterior'],
  ['amber-rooftop-lounge', 'Exterior'],
  ['amber-plated-duck', 'Food'],
  ['amber-chef-plating', 'Food'],
  ['photo-bar-lounge', 'Dining'],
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

  return [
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
      })),
      dining: { pricePerPerson: 2500, minimumSpend: 1500 },
      documents: filedDocuments('Marina Hospitality LLP', '10012345678901'),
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
        ['photo-bar-lounge', 'Dining'],
        ['strip-dine-3', 'Dining'],
        ['photo-plated-dish', 'Food'],
      ]),
      policies: { ...defaultPolicies(), opens: '08:00', closes: '20:00', cuisines: 'Café, Bakery' },
      menu: [
        { id: 'brew-m1', section: 'Coffee', name: 'Pour over', price: 220, veg: true },
        { id: 'brew-m2', section: 'Bakes', name: 'Cardamom bun', price: 140, veg: true },
        { id: 'brew-m3', section: 'Lunch', name: 'Roast chicken sandwich', price: 340, veg: false },
      ],
      dining: { pricePerPerson: 450, minimumSpend: 0 },
      documents: { ...filedDocuments('Brew and Bake', '1001234567890') },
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
        ['photo-dining-tables', 'Dining'],
        ['photo-atrium-dining', 'Dining'],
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
        },
        { id: 'spice-m2', section: 'Mains', name: 'Karimeen pollichathu', price: 620, veg: false },
        {
          id: 'spice-m3',
          section: 'Mains',
          name: 'Vegetable stew with appam',
          price: 340,
          veg: true,
        },
      ],
      dining: { pricePerPerson: 900, minimumSpend: 600 },
      documents: filedDocuments('Spice Route Foods', '10098765432109'),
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
  ];
};

const MEMBERS: Member[] = [
  ...['marina', 'courtyard', 'amber', 'villa', 'brew'].map((propertyId): Member => ({
    id: `m-anjali-${propertyId}`,
    propertyId,
    name: 'Anjali Nair',
    email: 'anjali@marina.example',
    role: 'owner',
    status: 'active',
  })),
  ...['marina', 'amber'].map((propertyId): Member => ({
    id: `m-rahul-${propertyId}`,
    propertyId,
    name: 'Rahul Das',
    email: 'rahul@marina.example',
    role: 'front-desk',
    status: 'active',
  })),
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

const GUESTS = [
  'Aditi Menon',
  'Rohan Iyer',
  'Aisha Khan',
  'Vikram Shah',
  'Neha Pillai',
  'Daniel George',
  'Priya Raman',
  'Arjun Rao',
  'Sara Thomas',
  'Karthik Varma',
  'Leela Joseph',
  'Imran Sheikh',
  'Divya Kurian',
  'Manoj Kumar',
  'Tara Bose',
  'Nikhil Jain',
];
const GROUPS: GuestGroup[] = ['Solo', 'Business', 'Group', 'Family'];

const buildBookings = (day: string, properties: Property[], tables: LayoutUnit[]): Booking[] => {
  const rnd = randomFrom(20261224);
  const pick = <T>(list: T[]): T => list[Math.floor(rnd() * list.length)];
  const out: Booking[] = [];
  let serial = 0;

  const base = (
    propertyId: string,
    kind: Booking['kind'],
    start: string,
    daysAhead: number,
  ): Booking => {
    serial++;
    const createdAt = `${addDays(start < day ? start : day, -daysAhead)}T05:${String(10 + (serial % 50))}:00.000Z`;
    return {
      id: `b${serial}`,
      code: `${kind === 'stay' ? 'HTL' : 'DIN'}${String(8834900 + serial * 37).slice(-7)}`,
      propertyId,
      kind,
      guestName: GUESTS[(serial * 7) % GUESTS.length],
      guestPhone: `+91 90000 1${String(1000 + serial).slice(-4)}`,
      group: pick(GROUPS),
      guests: 2,
      start,
      end: start,
      time: null,
      roomTypeId: null,
      units: 1,
      unitId: null,
      amount: 0,
      payment: 'at-property',
      paymentStatus: 'due',
      status: 'confirmed',
      createdAt,
      expiresAt: null,
      note: '',
      events: [{ at: createdAt, text: 'Booked in the Book Your Hour app' }],
      change: null,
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
      if (nightState(r, d, {}, out).free < units) return null;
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
    b.amount = r.basePrice * nights * units;
    b.payment = rnd() < 0.55 ? 'prepaid' : 'at-property';
    b.status = stayStatus(start, end);
    b.paymentStatus = b.payment === 'prepaid' || b.status === 'completed' ? 'paid' : 'due';
    if (b.status === 'no-show' && b.payment === 'at-property') b.paymentStatus = 'none';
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
      b.amount = TABLE_HOLD;
      b.payment = 'hold';
      b.paymentStatus = 'paid';
      if (offset < 0) b.status = rnd() < 0.08 ? 'no-show' : 'completed';
      if (offset >= 0 && rnd() < 0.05) {
        b.status = 'cancelled';
        b.paymentStatus = 'refunded';
        b.events.push({ at: b.createdAt, text: 'Cancelled by the guest' });
      }
      if (b.guests > 3 && offset === 0) b.note = 'Birthday dinner. A quiet corner would be lovely.';
      out.push(b);
    }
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
});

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
          reason: 'Chair repair',
        },
      ],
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
      'c4',
      'courtyard',
      guestOf((b) => b.propertyId === 'courtyard' && b.status === 'awaiting'),
      [['guest', hoursFromNow(-0.3), 'We are travelling with a small dog. Is that fine?']],
      1,
    ),
  ];
};

const buildReviews = (day: string): Review[] => {
  const rows: [string, string, GuestGroup, number, number, string, string?][] = [
    [
      'marina',
      'Aisha Khan',
      'Family',
      5,
      6,
      'The sea view from the balcony was stunning. The room was clean and quiet, and the bed was very comfortable.',
    ],
    [
      'marina',
      'Rohan Iyer',
      'Business',
      4,
      13,
      'Check-in was smooth and service was prompt. The breakfast selection could be a bit larger.',
      'Thank you, Rohan. We have added two more hot dishes at breakfast since your stay.',
    ],
    [
      'marina',
      'Leela Joseph',
      'Solo',
      5,
      21,
      'Felt safe and looked after. The front desk arranged a ferry trip for me.',
    ],
    [
      'marina',
      'Arjun Rao',
      'Business',
      3,
      30,
      'Good location, but the WiFi dropped during two calls.',
    ],
    [
      'marina',
      'Tara Bose',
      'Group',
      4,
      44,
      'Four rooms on one floor, as we asked. Pool gets busy after 5 PM.',
    ],
    [
      'courtyard',
      'Priya Raman',
      'Family',
      5,
      9,
      'Breakfast in the courtyard was the best part of our trip.',
    ],
    [
      'courtyard',
      'Nikhil Jain',
      'Solo',
      4,
      27,
      'Lovely old house. The attic room is warm in the afternoon.',
      'Thank you. We have now put a fan and blinds in the attic room.',
    ],
    [
      'amber',
      'Sara Thomas',
      'Group',
      5,
      4,
      'The pasta tasting menu was exceptional, and the service was attentive without feeling rushed.',
    ],
    [
      'amber',
      'Vikram Shah',
      'Business',
      4,
      11,
      'Polished service. There was a slightly long wait between courses.',
    ],
    [
      'amber',
      'Divya Kurian',
      'Family',
      5,
      19,
      'They split the portions for our children without being asked.',
      'It was a pleasure to have you all with us.',
    ],
    ['amber', 'Imran Sheikh', 'Solo', 4, 33, 'The wine bar on the second floor is great for one.'],
  ];
  return rows.map(([propertyId, guestName, group, rating, ago, text, reply], i) => ({
    id: `r${i}`,
    propertyId,
    guestName,
    group,
    rating,
    text,
    date: addDays(day, -ago),
    reply: reply ? { text: reply, at: `${addDays(day, -ago + 1)}T06:00:00.000Z` } : null,
  }));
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
    name: 'Weekday lunch',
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

/** Creates a fresh copy of the demo data, dated around today. */
export const buildSeed = (day = today()): DbState => {
  const properties = buildProperties(day);
  const views = buildViews(day);
  const bookings = buildBookings(day, properties, allUnits(views[0].draft));
  return {
    seededOn: day,
    properties,
    members: structuredClone(MEMBERS),
    bookings,
    rates: buildRates(day, properties),
    views,
    conversations: buildConversations(day, bookings),
    promotions: buildPromotions(day),
    reviews: buildReviews(day),
    calendarLinks: [
      {
        id: 'cal1',
        roomTypeId: 'court-garden',
        name: 'Airbnb',
        url: 'https://www.airbnb.co.in/calendar/ical/example.ics',
        lastSyncedAt: hoursFromNow(-2),
      },
    ],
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
  const shape: Record<string, { revenue: number; visits: number; volume: number }> = {
    marina: { revenue: 2_650_000, visits: 8200, volume: 372 },
    courtyard: { revenue: 118_000, visits: 940, volume: 49 },
    amber: { revenue: 1_480_000, visits: 6100, volume: 690 },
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
      volume: Math.round(base.volume * factor),
      capacity: capacityPerNight * nights,
    };
  });
};
