import { addDays } from '../dates';
import type { Announcement, Guest, GuestGroup, Review, SharedId } from '../models';
import { img } from './reference.data';

/** The guest behind every "Demo: book as a guest" button. */
export const DEMO_GUEST = {
  id: 'g-demo',
  name: 'Demo guest',
  phone: '+91 90000 00000',
};

/** The ID the demo guest has saved in the app, as a property sees it. */
export const DEMO_ID: SharedId = { type: 'Aadhaar card', last4: '8904', name: DEMO_GUEST.name };

const FIRST = [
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
].map((name) => name.split(' '));
const CITIES = ['Kochi', 'Bengaluru', 'Chennai', 'Mumbai', 'Thrissur', 'Hyderabad', 'Kozhikode'];
/** Every first name with this many last names. */
const ROUNDS = 7;

const at = (day: string, daysAgo: number, time: string): string =>
  `${addDays(day, -daysAgo)}T${time}:00.000Z`;

export const buildGuests = (day: string): Guest[] => {
  const make = (id: string, name: string, phone: string, city: string, joined: number): Guest => ({
    id,
    name,
    phone,
    email: `${name.toLowerCase().replace(' ', '.')}@guest.example`,
    city,
    joinedAt: at(day, joined, '07:15'),
    blocked: null,
    deletion: null,
    deletedAt: null,
  });
  const regulars = Array.from({ length: FIRST.length * ROUNDS }, (_, i) => {
    const first = FIRST[i % FIRST.length][0];
    const last = FIRST[(i + Math.floor(i / FIRST.length) * 3) % FIRST.length][1];
    const phone = `+91 90000 1${1000 + i}`;
    return make(
      `g-r${i}`,
      `${first} ${last}`,
      phone,
      CITIES[i % CITIES.length],
      90 + ((i * 53) % 400),
    );
  });
  return [
    ...regulars,
    make('g-absent', 'Rakesh Nambiar', '+91 90000 12001', 'Kochi', 140),
    make('g-rude', 'Suraj Nair', '+91 90000 12002', 'Kochi', 61),
    make('g-fake', 'Kiran Dev', '+91 90000 12003', 'Bengaluru', 9),
    {
      ...make('g-blocked', 'Zubin Rao', '+91 90000 12004', 'Mumbai', 210),
      blocked: {
        at: at(day, 26, '08:30'),
        by: 'Dev Kurup',
        reason: 'Abusive to staff or other guests',
      },
    },
    make(DEMO_GUEST.id, DEMO_GUEST.name, DEMO_GUEST.phone, 'Kochi', 1),
  ];
};

/** What some guests added to their review, by property and guest. */
const REVIEW_DETAILS: Record<string, Partial<Review>> = {
  'marina|Aisha Khan': {
    aspects: [
      { name: 'Cleanliness', stars: 5 },
      { name: 'Staff and service', stars: 5 },
      { name: 'Value for money', stars: 4 },
      { name: 'Accuracy of listing', stars: 5 },
    ],
    tags: ['Great location', 'Clean rooms'],
    photos: [img('gallery-suite-01'), img('photo-lounge-view')],
  },
  'marina|Rohan Iyer': {
    aspects: [
      { name: 'Cleanliness', stars: 5 },
      { name: 'Staff and service', stars: 5 },
      { name: 'Value for money', stars: 3 },
    ],
    tags: ['Friendly staff'],
  },
  'marina|Arjun Rao': {
    aspects: [
      { name: 'Cleanliness', stars: 4 },
      { name: 'Accuracy of listing', stars: 2 },
    ],
    tags: ['Great location'],
    hideName: false,
  },
  'courtyard|Priya Raman': {
    aspects: [
      { name: 'Cleanliness', stars: 5 },
      { name: 'Staff and service', stars: 5 },
    ],
    tags: ['Friendly staff', 'Value for money'],
    photos: [img('photo-courtyard')],
  },
  'amber|Sara Thomas': {
    aspects: [
      { name: 'Food', stars: 5 },
      { name: 'Service', stars: 5 },
      { name: 'Ambience', stars: 5 },
      { name: 'Value for money', stars: 4 },
    ],
    tags: ['Great food', 'Friendly staff'],
    photos: [img('amber-plated-duck'), img('amber-dining-room')],
  },
  'amber|Vikram Shah': {
    aspects: [
      { name: 'Food', stars: 5 },
      { name: 'Service', stars: 3 },
    ],
    hideName: false,
  },
  'amber-hall|Aisha Khan': {
    aspects: [
      { name: 'Cleanliness', stars: 5 },
      { name: 'Staff and service', stars: 5 },
      { name: 'Equipment and AV', stars: 4 },
    ],
    tags: ['Great location'],
    photos: [img('hall-banquet-screen')],
  },
};

export const buildReviews = (day: string, guests: Guest[]): Review[] => {
  const rows: [string, string, GuestGroup, number, number, string, string?, Partial<Review>?][] = [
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
    [
      'amber-hall',
      'Aisha Khan',
      'Family',
      5,
      8,
      'The hall was beautifully set up for our anniversary dinner, and the layout worked perfectly for 80 guests.',
    ],
    [
      'amber-hall',
      'Rohan Iyer',
      'Business',
      4,
      23,
      'Great for corporate events. The stage was ready on time and the team helped with catering and seating.',
      'Thank you, Rohan. We hope to host your next team day too.',
    ],
    ['amber', 'Imran Sheikh', 'Solo', 4, 33, 'The wine bar on the second floor is great for one.'],
    [
      'amber',
      'Suraj Nair',
      'Group',
      1,
      2,
      'The waiter is an idiot and the owner is a crook. Someone should teach these people a lesson.',
      undefined,
      {
        report: {
          at: at(day, 1, '08:10'),
          by: 'Anjali Nair',
          reason: 'Abusive or hateful language',
          keptAt: null,
        },
      },
    ],
    [
      'highrange',
      'Kiran Dev',
      'Solo',
      1,
      3,
      'Do not stay here. Book the place next door and use my code KIRAN20 for 20% off.',
      undefined,
      {
        report: {
          at: at(day, 2, '09:45'),
          by: 'Mathew Philip',
          reason: 'Spam or advertising',
          keptAt: null,
        },
      },
    ],
    [
      'beypore',
      'Kiran Dev',
      'Solo',
      1,
      3,
      'Do not stay here. Book the place next door and use my code KIRAN20 for 20% off.',
    ],
    [
      'marina-cinemas',
      'Manoj Kumar',
      'Family',
      5,
      2,
      'Picked our seats in the app and walked straight in. The recliners are worth it.',
    ],
    ['kayal-seminars', 'Manoj Kumar', 'Business', 4, 6, 'Clear sound and a good view from row F.'],
    [
      'periyar-stadium',
      'Manoj Kumar',
      'Group',
      5,
      8,
      'Our gate was on the ticket, so we were in our seats in ten minutes. Great view from Stand E.',
    ],
    ['kovalam', 'Manoj Kumar', 'Family', 4, 5, 'Big rooms and a short walk to the beach.'],
    [
      'kovalam',
      'Zubin Rao',
      'Solo',
      1,
      28,
      'The manager’s home address is on my page. Go and tell him what you think of him.',
      undefined,
      {
        hidden: { at: at(day, 26, '08:25'), by: 'Dev Kurup', reason: 'Shares private details' },
      },
    ],
  ];
  return rows.map(([propertyId, guestName, group, rating, ago, text, reply, more], i) => ({
    id: `r${i}`,
    propertyId,
    guestId: guests.find((g) => g.name === guestName)!.id,
    guestName,
    group,
    rating,
    aspects: [],
    tags: [],
    photos: [],
    hideName: true,
    text,
    date: addDays(day, -ago),
    reply: reply ? { text: reply, at: `${addDays(day, -ago + 1)}T06:00:00.000Z` } : null,
    report: null,
    hidden: null,
    ...REVIEW_DETAILS[`${propertyId}|${guestName}`],
    ...more,
  }));
};

/** Vendors that were active when the sample notices went out. */
const VENDORS = [
  'v-marina',
  'v-palm',
  'v-highrange',
  'v-beypore',
  'v-lakeside',
  'v-harbour',
  'v-spice',
  'v-slate',
];

/** Newest first. */
export const buildAnnouncements = (day: string): Announcement[] => {
  const read = (email: string, vendorId: string, daysAgo: number) => ({
    email,
    vendorId,
    at: at(day, daysAgo, '04:20'),
  });
  return [
    {
      id: 'n-3',
      title: 'Check your rates for the busy season',
      text: 'Bookings are picking up. Please check your prices, and close any dates you cannot take, before the weekend.',
      important: true,
      audience: 'All vendors',
      vendorIds: VENDORS,
      sentAt: at(day, 1, '05:30'),
      sentBy: 'Dev Kurup',
      readBy: [
        read('neha@slate.example', 'v-slate', 1),
        read('hari@lakesidecruises.example', 'v-lakeside', 1),
      ],
    },
    {
      id: 'n-2',
      title: 'New photo advice for houseboats',
      text: 'Guests look at the bedroom and the deck first. Add at least two daytime photos of each.',
      important: false,
      audience: '1 chosen vendor',
      vendorIds: ['v-lakeside'],
      sentAt: at(day, 8, '06:10'),
      sentBy: 'Dev Kurup',
      readBy: [read('hari@lakesidecruises.example', 'v-lakeside', 7)],
    },
    {
      id: 'n-1',
      title: 'Payments page is easier to read',
      text: 'The Payments page now shows commission and GST for every booking, and what you will be paid.',
      important: false,
      audience: 'All vendors',
      vendorIds: VENDORS.slice(0, 6),
      sentAt: at(day, 15, '06:00'),
      sentBy: 'Dev Kurup',
      readBy: [
        read('anjali@marina.example', 'v-marina', 14),
        read('suresh@kovalampalm.example', 'v-palm', 13),
        read('mathew@cloudridge.example', 'v-highrange', 14),
        read('ayesha@beyporebay.example', 'v-beypore', 12),
      ],
    },
  ];
};
