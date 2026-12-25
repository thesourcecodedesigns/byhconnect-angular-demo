import { addDays } from '../dates';
import type {
  ActivityEntry,
  ActivityType,
  Booking,
  Dispute,
  FeeRule,
  Member,
  Payout,
  Refund,
  User,
  Vendor,
  VendorDetails,
} from '../models';
import { type Split, addSplits, split, splitBooking } from './fees';
import { moneyState, refundable } from './money-state';

/** One-click accounts on the partner sign-in screen. */
export const DEMO_ACCOUNTS = [
  {
    email: 'anjali@marina.example',
    name: 'Anjali Nair',
    summary: $localize`Owner of a hotel, a homestay, two restaurants, a hall, a cinema, a seminar hall and a stadium`,
  },
  {
    email: 'rahul@marina.example',
    name: 'Rahul Das',
    summary: $localize`Front desk at a hotel, a restaurant, a hall, a cinema, a seminar hall and a stadium`,
  },
  {
    email: 'meera@bookyourhour.example',
    name: 'Meera Thomas',
    summary: $localize`Book Your Hour staff: listings, bookings and disputes`,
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
  highrange: 'v-highrange',
  beypore: 'v-beypore',
  lakeside: 'v-lakeside',
};

const OWNERS: [string, string, string, string][] = [
  ['slate', 'Neha Pillai', 'neha@slate.example', '+91 90000 00006'],
  ['spice', 'Thomas Kurian', 'thomas@spiceroute.example', '+91 90000 00007'],
  ['kovalam', 'Suresh Menon', 'suresh@kovalampalm.example', '+91 90000 00008'],
  ['harbour', 'Leena George', 'leena@guesthouse.example', '+91 90000 00009'],
  ['highrange', 'Mathew Philip', 'mathew@cloudridge.example', '+91 90000 00041'],
  ['beypore', 'Ayesha Beevi', 'ayesha@beyporebay.example', '+91 90000 00042'],
  ['lakeside', 'Hari Prasad', 'hari@lakesidecruises.example', '+91 90000 00043'],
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
    planId: 'growth',
    planSince: at(day, daysAgo, '05:40'),
    featureOverrides: {},
    planRequest: null,
    ...details,
    ...patch,
  });
  const owner = (i: number) => ({
    ownerName: OWNERS[i][1],
    ownerEmail: OWNERS[i][2],
    mobile: OWNERS[i][3],
  });
  const NEW_VENDOR: Partial<Vendor> = { status: 'pending', planId: 'starter' };
  return [
    make(
      'v-marina',
      220,
      {
        businessName: 'Marina Hospitality LLP',
        ownerName: 'Anjali Nair',
        ownerEmail: 'anjali@marina.example',
        mobile: '+91 90000 00001',
        city: 'Kochi',
        kinds: ['stay', 'restaurant', 'hall', 'cinema', 'seminar', 'stadium'],
      },
      { planId: 'premium' },
    ),
    make(
      'v-palm',
      306,
      {
        businessName: 'Palm Resorts',
        ...owner(2),
        city: 'Trivandrum',
        kinds: ['stay'],
      },
      {
        planId: 'starter',
        planSince: at(day, 20, '09:59'),
        featureOverrides: { performance: true },
      },
    ),
    make(
      'v-highrange',
      160,
      {
        businessName: 'Highrange Stays',
        ...owner(4),
        city: 'Munnar',
        kinds: ['stay'],
      },
      { planRequest: { planId: 'premium', at: at(day, 1, '06:15'), by: OWNERS[4][1] } },
    ),
    make('v-beypore', 128, {
      businessName: 'Beypore Bay Hotels',
      ...owner(5),
      city: 'Kozhikode',
      kinds: ['stay'],
    }),
    make('v-lakeside', 95, {
      businessName: 'Lakeside Cruises',
      ...owner(6),
      city: 'Alappuzha',
      kinds: ['stay'],
    }),
    make(
      'v-harbour',
      64,
      {
        businessName: 'Harbour View',
        ...owner(3),
        city: 'Kochi',
        kinds: ['stay'],
      },
      { planId: 'starter' },
    ),
    make('v-spice', 6, {
      businessName: 'Spice Route Foods',
      ...owner(1),
      city: 'Kochi',
      kinds: ['restaurant'],
    }),
    make(
      'v-slate',
      4,
      {
        businessName: 'Slate Stays Pvt Ltd',
        ...owner(0),
        city: 'Kochi',
        kinds: ['stay'],
      },
      { planId: 'starter' },
    ),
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
      { ...NEW_VENDOR, note: 'Three houseboats, each with two bedrooms.' },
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
      { ...NEW_VENDOR, note: 'Two halls and a restaurant in the same building.' },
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
      NEW_VENDOR,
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
      {
        ...NEW_VENDOR,
        status: 'declined',
        reason: 'The mobile number could not be reached after three calls.',
      },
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
      access: {
        listings: 'change',
        vendors: 'see',
        bookings: 'change',
        disputes: 'change',
        reviews: 'change',
        guests: 'change',
        documents: 'change',
        support: 'change',
        help: 'change',
        tokens: 'see',
      },
    }),
    make('Arun Varma', 'arun@bookyourhour.example', '+91 90000 00032', 120, 48, {
      kind: 'staff',
      status: 'off',
      access: { payments: 'change', commission: 'see', reports: 'see' },
    }),
    make('Anjali Nair', 'anjali@marina.example', '+91 90000 00001', 220, 1),
    make('Rahul Das', 'rahul@marina.example', '+91 90000 00011', 190, 1),
    make('Farah Ali', 'farah@marina.example', '+91 90000 00012', 160, 3),
    make('Joseph Mathew', 'joseph@amber.example', '', 5, null),
    ...OWNERS.map(([, name, email, mobile], i) =>
      make(name, email, mobile, [4, 6, 306, 64, 160, 128, 95][i], [1, 2, 5, 9, 2, 3, 1][i]),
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
    [6, '09:05', 'admin', 'payments', 'Recorded payouts to 4 properties'],
    [6, '09:00', 'admin', 'sign-in', 'Signed in', undefined, { device: 'Safari on iOS' }],
    [11, '06:30', 'admin', 'vendors', 'Declined Quick Rooms', 'v-quick'],
    [11, '06:20', 'admin', 'sign-in', 'Signed in', undefined, { device }],
    [26, '08:30', 'admin', 'guests', 'Blocked guest Zubin Rao: Abusive to staff or other guests'],
    [
      26,
      '08:25',
      'admin',
      'reviews',
      'Hid the review by Zubin Rao of Kovalam Palm Resort: Shares private details',
      'v-palm',
    ],
    [
      1,
      '05:30',
      'admin',
      'announcements',
      'Sent “Check your rates for the busy season” to 8 vendors',
    ],
    [30, '06:00', 'admin', 'commission', 'Set the commission of Palm Resorts to 12%', 'v-palm'],
    [
      1,
      '06:15',
      'mathew',
      'plans',
      'Asked to move Highrange Stays to the Premium plan',
      'v-highrange',
    ],
    [20, '10:00', 'admin', 'features', 'Turned on Performance for Palm Resorts', 'v-palm'],
    [20, '09:59', 'admin', 'plans', 'Moved Palm Resorts to the Starter plan', 'v-palm'],
    [48, '05:30', 'admin', 'users', 'Turned off sign-in for Arun Varma'],
  ];
  const entries = rows.map(([daysAgo, time, who, type, text, vendorId, more], i) => {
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
  return entries.sort((a, b) => b.at.localeCompare(a.at));
};

/** Sample rates. The real commission is still to be decided. */
export const buildFees = (day: string): FeeRule[] => [
  { id: 'fee-default', scope: 'default', rate: 10, from: at(day, 400, '05:00'), by: 'Dev Kurup' },
  { id: 'fee-gst', scope: 'gst', rate: 18, from: at(day, 400, '05:00'), by: 'Dev Kurup' },
  { id: 'fee-palm', scope: 'v-palm', rate: 12, from: at(day, 30, '06:00'), by: 'Dev Kurup' },
];

/** Cases about real sample bookings. One was settled with a refund before the last payouts. */
export const buildDisputes = (
  day: string,
  bookings: Booking[],
): { disputes: Dispute[]; refunds: Refund[] } => {
  const disputes: Dispute[] = [];
  const refunds: Refund[] = [];
  const old = addDays(day, -7);
  const add = (
    booking: Booking | undefined,
    daysAgo: number,
    more: Pick<Dispute, 'from' | 'topic' | 'text'> & Partial<Dispute>,
  ): Booking | undefined => {
    // A booking has one case at most, and some samples may not exist on every date.
    if (!booking || disputes.some((d) => d.bookingId === booking.id)) return undefined;
    disputes.push({
      id: `d-${disputes.length + 1}`,
      code: `C${1041 + disputes.length}`,
      bookingId: booking.id,
      propertyId: booking.propertyId,
      vendorId: VENDOR_OF[booking.propertyId] ?? 'v-marina',
      asked: 0,
      openedAt: at(day, daysAgo, '06:40'),
      notes: [],
      outcome: null,
      ...more,
    });
    return booking;
  };
  /** The latest visit that had ended this many days ago, so no case is older than its visit. */
  const find = (propertyId: string, daysAgo: number, test: (b: Booking) => boolean) =>
    bookings
      .filter((b) => b.propertyId === propertyId && b.end <= addDays(day, -daysAgo) && test(b))
      .at(-1);

  const settled = add(
    find('marina', 10, (b) => b.status === 'completed' && refundable(b) > 5000),
    9,
    {
      from: 'guest',
      topic: 'Problem at the property',
      text: 'There was no hot water on the first morning.',
      asked: 1500,
      outcome: {
        at: at(day, 8, '07:20'),
        by: 'Meera Thomas',
        refund: 1000,
        text: 'The hotel confirmed the fault. A part refund was agreed with both sides.',
      },
    },
  );
  if (settled) {
    settled.refunded = 1000;
    settled.events.push({
      at: at(day, 8, '07:20'),
      text: '₹1,000 refunded by Meera Thomas: no hot water',
    });
    refunds.push({
      id: 'rf-1',
      bookingId: settled.id,
      propertyId: 'marina',
      vendorId: 'v-marina',
      amount: 1000,
      reason: 'No hot water',
      at: at(day, 8, '07:20'),
      by: 'Meera Thomas',
      takeBack: 0,
      takenBackIn: null,
    });
  }

  const cooling = find(
    'marina',
    2,
    (b) => b.end >= old && b.status === 'completed' && refundable(b) > 5000,
  );
  add(cooling, 2, {
    from: 'guest',
    topic: 'Problem at the property',
    text: 'The air conditioning stopped on the first night and nobody could repair it. We were not offered another room.',
    asked: Math.round(refundable(cooling ?? bookings[0]) / 2),
    notes: [
      {
        at: at(day, 1, '09:10'),
        by: 'Meera Thomas',
        text: 'Called the hotel. The duty manager confirmed the fault and says the hotel was full.',
      },
    ],
  });
  const resort = find(
    'kovalam',
    3,
    (b) => b.end < old && b.status === 'completed' && refundable(b) > 0,
  );
  add(resort, 3, {
    from: 'guest',
    topic: 'Problem at the property',
    text: 'The pool was closed for the whole stay, but the listing still shows it as open.',
    asked: refundable(resort ?? bookings[0]),
  });
  add(
    find('amber', 2, (b) => b.status === 'no-show'),
    1,
    {
      from: 'guest',
      topic: 'Marked as a no-show',
      text: 'We were ten minutes late and the table had been given away. We want the ₹200 back.',
      asked: 200,
    },
  );
  const event = bookings.find(
    (b) => b.kind === 'space' && b.start > addDays(day, 7) && b.status === 'confirmed',
  );
  add(event, 1, {
    from: 'guest',
    topic: 'Refund request',
    text: 'Our event is called off because of a family emergency. Please cancel it and return the advance.',
    asked: refundable(event ?? bookings[0]),
  });
  add(
    find('highrange', 4, (b) => b.status === 'completed'),
    4,
    {
      from: 'vendor',
      topic: 'Guest behaviour',
      text: 'The guests broke a glass door and left without paying for it. The repair cost ₹6,500.',
    },
  );
  return { disputes: disputes.reverse(), refunds };
};

/** Pays out visits that ended over a week ago, and marks the bookings as paid out. */
export const buildPayouts = (day: string, bookings: Booking[], fees: FeeRule[]): Payout[] =>
  ['marina', 'amber', 'kovalam', 'highrange'].flatMap((propertyId, i) => {
    const vendorId = VENDOR_OF[propertyId] ?? 'v-marina';
    const covered = bookings.filter(
      (b) => b.propertyId === propertyId && b.end < addDays(day, -7) && moneyState(b) === 'owed',
    );
    if (!covered.length) return [];
    const id = `po-${propertyId}`;
    for (const b of covered) b.payoutId = id;
    const { net, ...sums } = covered
      .map((b) => splitBooking(fees, vendorId, b))
      .reduce<Split>(addSplits, split(0, 0, 0));
    return [
      {
        id,
        propertyId,
        vendorId,
        amount: net,
        ...sums,
        takenBack: 0,
        bookings: covered.length,
        reference: `DEMO00${4417 + i * 13}`,
        paidAt: at(day, 6, `09:0${i + 1}`),
        paidBy: 'Dev Kurup',
      },
    ];
  });
