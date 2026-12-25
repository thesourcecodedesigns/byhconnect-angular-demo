import { addDays } from '../dates';
import type {
  ActivityEntry,
  ActivityType,
  Booking,
  Member,
  Payout,
  User,
  Vendor,
  VendorDetails,
} from '../models';
import { moneyState, paidInApp } from './money-state';

/** One-click accounts on the partner sign-in screen. */
export const DEMO_ACCOUNTS = [
  {
    email: 'anjali@marina.example',
    name: 'Anjali Nair',
    summary: 'Owner of a hotel, a homestay, two restaurants and a hall',
  },
  {
    email: 'rahul@marina.example',
    name: 'Rahul Das',
    summary: 'Front desk at a hotel, a restaurant and a hall',
  },
  {
    email: 'meera@bookyourhour.example',
    name: 'Meera Thomas',
    summary: 'Book Your Hour staff',
  },
];

/** Shown on the super admin sign-in screen. The demo has no real passwords. */
export const DEMO_ADMIN = { email: 'admin@bookyourhour.example', password: 'demo-admin' };

/** Properties not listed here belong to Marina Hospitality. */
export const VENDOR_OF: Record<string, string> = {
  slate: 'v-slate',
  spice: 'v-spice',
  kovalam: 'v-palm',
  harbour: 'v-harbour',
};

const OWNERS: [string, string, string, string][] = [
  ['slate', 'Neha Pillai', 'neha@slate.example', '+91 90000 00006'],
  ['spice', 'Thomas Kurian', 'thomas@spiceroute.example', '+91 90000 00007'],
  ['kovalam', 'Suresh Menon', 'suresh@kovalampalm.example', '+91 90000 00008'],
  ['harbour', 'Leena George', 'leena@guesthouse.example', '+91 90000 00009'],
];

export const OTHER_OWNERS: Member[] = OWNERS.map(([propertyId, name, email]) => ({
  id: `m-owner-${propertyId}`,
  propertyId,
  name,
  email,
  role: 'owner',
  status: 'active',
}));

const at = (day: string, daysAgo: number, time: string): string =>
  `${addDays(day, -daysAgo)}T${time}:00.000Z`;

export const buildVendors = (day: string): Vendor[] => {
  const make = (
    id: string,
    daysAgo: number,
    details: Omit<VendorDetails, 'note'>,
    patch: Partial<Vendor> = {},
  ): Vendor => ({
    id,
    note: '',
    status: 'active',
    registeredAt: at(day, daysAgo, '05:40'),
    reason: '',
    featuresOff: [],
    ...details,
    ...patch,
  });
  const owner = (i: number) => ({
    ownerName: OWNERS[i][1],
    ownerEmail: OWNERS[i][2],
    mobile: OWNERS[i][3],
  });
  return [
    make('v-marina', 220, {
      businessName: 'Marina Hospitality LLP',
      ownerName: 'Anjali Nair',
      ownerEmail: 'anjali@marina.example',
      mobile: '+91 90000 00001',
      city: 'Kochi',
      kinds: ['stay', 'restaurant', 'hall'],
    }),
    make(
      'v-palm',
      306,
      {
        businessName: 'Palm Resorts',
        ...owner(2),
        city: 'Trivandrum',
        kinds: ['stay'],
      },
      { featuresOff: ['promotions', 'ai-descriptions'] },
    ),
    make('v-harbour', 64, {
      businessName: 'Harbour View',
      ...owner(3),
      city: 'Kochi',
      kinds: ['stay'],
    }),
    make('v-spice', 6, {
      businessName: 'Spice Route Foods',
      ...owner(1),
      city: 'Kochi',
      kinds: ['restaurant'],
    }),
    make('v-slate', 4, {
      businessName: 'Slate Stays Pvt Ltd',
      ...owner(0),
      city: 'Kochi',
      kinds: ['stay'],
    }),
    make(
      'v-backwater',
      2,
      {
        businessName: 'Backwater Bliss Houseboats',
        ownerName: 'Vinod Kumar',
        ownerEmail: 'vinod@backwaterbliss.example',
        mobile: '+91 90000 00021',
        city: 'Alappuzha',
        kinds: ['stay'],
      },
      { status: 'pending', note: 'Three houseboats, each with two bedrooms.' },
    ),
    make(
      'v-malabar',
      1,
      {
        businessName: 'Malabar Grand Convention Centre',
        ownerName: 'Fathima Rasheed',
        ownerEmail: 'fathima@malabargrand.example',
        mobile: '+91 90000 00022',
        city: 'Kozhikode',
        kinds: ['hall', 'restaurant'],
      },
      { status: 'pending', note: 'Two halls and a restaurant in the same building.' },
    ),
    make(
      'v-monsoon',
      1,
      {
        businessName: 'Café Monsoon',
        ownerName: 'Arjun Shenoy',
        ownerEmail: 'arjun@cafemonsoon.example',
        mobile: '+91 90000 00023',
        city: 'Thrissur',
        kinds: ['restaurant'],
      },
      { status: 'pending' },
    ),
    make(
      'v-quick',
      12,
      {
        businessName: 'Quick Rooms',
        ownerName: 'Ravi Pai',
        ownerEmail: 'ravi@quickrooms.example',
        mobile: '+91 90000 00024',
        city: 'Kochi',
        kinds: ['stay'],
      },
      { status: 'declined', reason: 'The mobile number could not be reached after three calls.' },
    ),
  ];
};

export const buildUsers = (day: string): User[] => {
  const make = (
    name: string,
    email: string,
    mobile: string,
    addedDaysAgo: number,
    lastDaysAgo: number | null,
    patch: Partial<User> = {},
  ): User => ({
    email,
    name,
    mobile,
    kind: 'partner',
    status: lastDaysAgo === null ? 'invited' : 'active',
    addedAt: at(day, addedDaysAgo, '05:40'),
    lastSignInAt: lastDaysAgo === null ? null : at(day, lastDaysAgo, '03:50'),
    ...patch,
  });
  return [
    make('Dev Kurup', DEMO_ADMIN.email, '+91 90000 00030', 330, 1, { kind: 'admin' }),
    make('Meera Thomas', 'meera@bookyourhour.example', '+91 90000 00031', 320, 1, {
      kind: 'staff',
    }),
    make('Arun Varma', 'arun@bookyourhour.example', '+91 90000 00032', 120, 48, {
      kind: 'staff',
      status: 'off',
    }),
    make('Anjali Nair', 'anjali@marina.example', '+91 90000 00001', 220, 1),
    make('Rahul Das', 'rahul@marina.example', '+91 90000 00011', 190, 1),
    make('Farah Ali', 'farah@marina.example', '+91 90000 00012', 160, 3),
    make('Joseph Mathew', 'joseph@amber.example', '', 5, null),
    ...OWNERS.map(([, name, email, mobile], i) =>
      make(name, email, mobile, [4, 6, 306, 64][i], [1, 2, 5, 9][i]),
    ),
  ];
};

export const buildActivity = (day: string): ActivityEntry[] => {
  const people = new Map(buildUsers(day).map((u) => [u.email.split('@')[0], u]));
  const device = 'Chrome on Windows';
  const rows: [number, string, string, ActivityType, string, string?, Partial<ActivityEntry>?][] = [
    [1, '10:20', 'meera', 'listings', 'Asked for changes to Brew & Bake', 'v-marina'],
    [1, '08:00', 'suresh', 'listings', 'Sent a new name for Kovalam Palm Resort', 'v-palm'],
    [1, '04:45', 'neha', 'listings', 'Sent Slate House for review', 'v-slate'],
    [1, '04:40', 'neha', 'sign-in', 'Signed in', 'v-slate', { device: 'Safari on iOS' }],
    [1, '04:10', 'meera', 'sign-in', 'Signed in', undefined, { device }],
    [1, '03:52', 'rahul', 'sign-in', 'Signed in', 'v-marina', { device: 'Chrome on Android' }],
    [1, '03:50', 'admin', 'sign-in', 'Signed in', undefined, { device }],
    [1, '03:49', 'admin', 'sign-in', 'Wrong password', undefined, { device, failed: true }],
    [2, '11:15', 'thomas', 'listings', 'Sent Spice Route Kitchen for review', 'v-spice'],
    [2, '11:02', 'thomas', 'sign-in', 'Signed in', 'v-spice', { device: 'Firefox on Windows' }],
    [3, '06:10', 'anjali', 'listings', 'Sent Brew & Bake for review', 'v-marina'],
    [4, '06:05', 'admin', 'vendors', 'Approved Slate Stays Pvt Ltd', 'v-slate'],
    [5, '07:30', 'anjali', 'users', 'Invited Joseph Mathew to The Amber Table', 'v-marina'],
    [6, '12:00', 'meera', 'listings', 'Suspended Harbour View Guest House', 'v-harbour'],
    [6, '09:20', 'admin', 'vendors', 'Approved Spice Route Foods', 'v-spice'],
    [6, '09:05', 'admin', 'payments', 'Recorded payouts to 3 properties'],
    [6, '09:00', 'admin', 'sign-in', 'Signed in', undefined, { device: 'Safari on iOS' }],
    [11, '06:30', 'admin', 'vendors', 'Declined Quick Rooms', 'v-quick'],
    [11, '06:20', 'admin', 'sign-in', 'Signed in', undefined, { device }],
    [20, '10:00', 'admin', 'features', 'Turned off Promotions for Palm Resorts', 'v-palm'],
    [20, '09:59', 'admin', 'features', 'Turned off AI descriptions for Palm Resorts', 'v-palm'],
    [48, '05:30', 'admin', 'users', 'Turned off sign-in for Arun Varma'],
  ];
  return rows.map(([daysAgo, time, who, type, text, vendorId, more], i) => {
    const { email, name, kind } = people.get(who)!;
    return {
      id: `a-${i}`,
      at: at(day, daysAgo, time),
      type,
      text,
      email,
      name,
      kind,
      vendorId: vendorId ?? null,
      ...more,
    };
  });
};

/** Pays out visits that ended over a week ago, and marks the bookings as paid out. */
export const buildPayouts = (day: string, bookings: Booking[]): Payout[] =>
  ['marina', 'amber', 'kovalam'].flatMap((propertyId, i) => {
    const covered = bookings.filter(
      (b) => b.propertyId === propertyId && b.end < addDays(day, -7) && moneyState(b) === 'owed',
    );
    if (!covered.length) return [];
    const id = `po-${propertyId}`;
    for (const b of covered) b.payoutId = id;
    return [
      {
        id,
        propertyId,
        vendorId: VENDOR_OF[propertyId] ?? 'v-marina',
        amount: covered.reduce((sum, b) => sum + paidInApp(b), 0),
        bookings: covered.length,
        reference: `DEMO00${4417 + i * 13}`,
        paidAt: at(day, 6, `09:0${i + 1}`),
        paidBy: 'Dev Kurup',
      },
    ];
  });
