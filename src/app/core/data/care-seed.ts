import { addDays } from '../dates';
import type {
  Booking,
  HelpArticle,
  HelpCentre,
  HelpTopic,
  LegalPage,
  LegalPageId,
  PaymentAttempt,
  Refund,
  RefundTrack,
  SupportTicket,
  TokenBatch,
  TokenMove,
} from '../models';
import { refundedInApp } from './money-state';
import { DEMO_GUEST } from './oversight-seed';
import { defaultTokenRules } from './tokens';

const at = (day: string, daysAgo: number, time: string): string =>
  `${addDays(day, -daysAgo)}T${time}:00.000Z`;

/** Statuses of a booking that was confirmed at some point and still counts. */
const EARNS: Booking['status'][] = ['confirmed', 'checked-in', 'completed', 'no-show'];

export const buildTokens = (
  day: string,
  bookings: Booking[],
): { tokenBatches: TokenBatch[]; tokenMoves: TokenMove[] } => {
  const { perBooking, validDays } = defaultTokenRules();
  const tokenBatches: TokenBatch[] = [];
  const tokenMoves: TokenMove[] = [];
  bookings.forEach((b, i) => {
    const booked = b.createdAt.slice(0, 10);
    if (b.price.tokens) {
      // Saved up over the bookings of an earlier year.
      const earnedOn = addDays(booked, -120);
      const id = `tb-old-${b.id}`;
      tokenBatches.push({
        id,
        guestId: b.guestId,
        bookingId: null,
        tokens: b.price.tokens,
        left: 0,
        earnedOn,
        lastDay: addDays(earnedOn, validDays),
        card: 'scratched',
      });
      tokenMoves.push({
        id: `tm-${b.id}`,
        guestId: b.guestId,
        bookingId: b.id,
        at: b.createdAt,
        kind: 'spent',
        tokens: b.price.tokens,
        text: $localize`Used on booking ${b.code}:code:`,
        from: [{ batchId: id, tokens: b.price.tokens }],
      });
    }
    if (EARNS.includes(b.status))
      tokenBatches.push({
        id: `tb-${b.id}`,
        guestId: b.guestId,
        bookingId: b.id,
        tokens: perBooking,
        left: perBooking,
        earnedOn: booked,
        lastDay: addDays(booked, validDays),
        card: i % 4 ? 'scratched' : 'new',
      });
  });
  tokenBatches.push(
    {
      id: 'tb-demo-1',
      guestId: DEMO_GUEST.id,
      bookingId: null,
      tokens: 40,
      left: 40,
      earnedOn: addDays(day, -345),
      lastDay: addDays(day, 20),
      card: 'scratched',
    },
    {
      id: 'tb-demo-2',
      guestId: DEMO_GUEST.id,
      bookingId: null,
      tokens: 100,
      left: 100,
      earnedOn: addDays(day, -60),
      lastDay: addDays(day, 305),
      card: 'scratched',
    },
  );
  return { tokenBatches, tokenMoves };
};

/** Follows the refunds of the sample bookings, at every stage a refund can be in. */
export const buildRefundTracks = (
  day: string,
  bookings: Booking[],
  refunds: Refund[],
): RefundTrack[] => {
  const newest = bookings
    .filter((b) => refundedInApp(b) > 0)
    .map((b) => {
      const record = refunds.find((r) => r.bookingId === b.id);
      return { b, startedAt: record?.at ?? b.createdAt, why: record?.reason ?? 'Cancelled' };
    })
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  return newest.map(({ b, startedAt, why }, i) => {
    const method = b.payMethod ?? 'UPI';
    const track: RefundTrack = {
      id: `rt-${b.id}`,
      bookingId: b.id,
      amount: refundedInApp(b),
      method,
      why,
      stage: 'reached',
      startedAt,
      sentAt: startedAt,
      steps: [{ at: startedAt, text: 'Refund started' }],
    };
    if (i === 0) return { ...track, stage: 'started', sentAt: null };
    track.steps.push({ at: startedAt, text: `Sent to the bank, by ${method}` });
    if (i === 1) {
      track.steps.push({ at: at(day, 0, '02:10'), text: 'The bank refused it: account closed' });
      return { ...track, stage: 'failed' };
    }
    // The bank has had one of these for longer than it should.
    const age = startedAt.slice(0, 10);
    if (i === newest.length - 1 || age >= addDays(day, -4)) return { ...track, stage: 'sent' };
    track.steps.push({
      at: `${addDays(age, 4)}T06:30:00.000Z`,
      text: 'The bank confirmed that the guest has it',
    });
    return track;
  });
};

/** One payment that failed, one the bank has not answered, and one that failed and then worked. */
export const buildAttempts = (day: string, bookings: Booking[]): PaymentAttempt[] => {
  const out: PaymentAttempt[] = [];
  const add = (b: Booking | undefined, rest: Omit<PaymentAttempt, 'id' | 'bookingId' | 'amount'>) =>
    b && out.push({ id: `pa-${out.length + 1}`, bookingId: b.id, amount: b.amount, ...rest });
  const soon = new Date(Date.now() - 20 * 60_000).toISOString();
  const [failed, pending] = bookings.filter((b) => b.status === 'awaiting-payment');
  add(pending, {
    method: 'UPI',
    at: soon,
    status: 'pending',
    reason: 'The guest’s bank has not answered yet',
  });
  add(failed, {
    method: 'Card',
    at: soon,
    status: 'failed',
    reason: 'The bank declined the card',
  });
  const paid = bookings
    .filter((b) => b.kind === 'stay' && b.payment === 'prepaid' && b.paymentStatus === 'paid')
    .slice(-3);
  for (const [i, b] of paid.entries()) {
    const created = new Date(b.createdAt).getTime();
    add(b, {
      method: 'UPI',
      at: new Date(created - 4 * 60_000).toISOString(),
      status: 'failed',
      reason: ['The guest closed the UPI app', 'Not enough money in the account', 'Wrong UPI PIN'][
        i
      ],
    });
    add(b, { method: b.payMethod ?? 'UPI', at: b.createdAt, status: 'paid', reason: '' });
  }
  return out.sort((a, b) => b.at.localeCompare(a.at));
};

export const buildTickets = (day: string, bookings: Booking[]): SupportTicket[] => {
  const MEERA = { by: 'Meera Thomas', email: 'meera@bookyourhour.example' };
  const of = (test: (b: Booking) => boolean) => bookings.find(test)!;
  const make = (
    n: number,
    b: Booking,
    daysAgo: number,
    rest: Pick<SupportTicket, 'topic' | 'title'> & Partial<SupportTicket>,
    question: string,
    answer?: string,
  ): SupportTicket => ({
    id: `t-${n}`,
    code: `T${1040 + n}`,
    guestId: b.guestId,
    bookingId: b.id,
    status: 'open',
    openedAt: at(day, daysAgo, '06:20'),
    owner: null,
    notes: [],
    ...rest,
    messages: [
      { at: at(day, daysAgo, '06:20'), from: 'guest', by: b.guestName, text: question },
      ...(answer
        ? [{ at: at(day, daysAgo - 1, '05:10'), from: 'us' as const, by: MEERA.by, text: answer }]
        : []),
    ],
  });
  const stay = of((b) => b.propertyId === 'marina' && b.start > day && b.status === 'confirmed');
  const table = of((b) => b.propertyId === 'amber' && b.status === 'cancelled');
  const past = of((b) => b.propertyId === 'marina' && b.status === 'completed');
  const seat = of((b) => b.kind === 'ticket' && b.start > day);
  return [
    make(
      1,
      past,
      6,
      { topic: 'Payments', title: 'I need a GST invoice', status: 'resolved', owner: MEERA.email },
      'My company needs an invoice with our GST number for this stay.',
      'The hotel issues the GST invoice. We have asked them to email it to you today.',
    ),
    make(
      2,
      table,
      3,
      {
        topic: 'Cancellations & refunds',
        title: 'Where is my refund?',
        status: 'in-progress',
        owner: MEERA.email,
        notes: [
          { at: at(day, 2, '05:20'), by: MEERA.by, text: 'Check the refund with the bank first.' },
        ],
      },
      'I cancelled my table and the ₹200 is not back yet.',
      'We are checking this with the bank and will write to you here.',
    ),
    {
      ...make(
        3,
        stay,
        1,
        { topic: 'Account & profile', title: 'Change my mobile number' },
        'I have a new number. How do I move my account to it?',
      ),
      bookingId: null,
    },
    make(
      4,
      seat,
      1,
      { topic: 'Bookings', title: 'The QR code does not open' },
      'My ticket shows a blank square where the code should be.',
    ),
  ];
};

const TOPICS: HelpTopic[] = [
  {
    id: 'bookings',
    name: 'Bookings',
    groups: ['Making a booking', 'Managing your booking', 'Issues with your booking'],
  },
  {
    id: 'cancellations',
    name: 'Cancellations & refunds',
    groups: ['Cancelling', 'Refunds', 'Alternatives to cancelling'],
  },
  {
    id: 'payments',
    name: 'Payments',
    groups: ['Making a payment', 'Payment issues', 'Saved methods & coupons'],
  },
  {
    id: 'account',
    name: 'Account & profile',
    groups: ['Account settings', 'Privacy & security', 'Notifications'],
  },
];

/** Topic, group, question, answer, yes votes, no votes, and whether it is asked often. */
const ANSWERS: [string, number, string, string, number, number, boolean?][] = [
  [
    'bookings',
    0,
    'How do I know that my booking is confirmed?',
    'You see a confirmation with a booking code and a QR code. You can open both at any time under My bookings.',
    214,
    11,
    true,
  ],
  [
    'bookings',
    1,
    'Can I change the date of my booking?',
    'Yes, for rooms, tables and halls. Open the booking and choose Modify. A new booking takes the place of the old one, and what you paid moves with it. Tickets for events and movies cannot be changed.',
    168,
    24,
    true,
  ],
  [
    'bookings',
    1,
    'Can I stay longer?',
    'Open the booking and choose Extend. The property answers your request, and nothing changes until it accepts.',
    47,
    6,
  ],
  [
    'bookings',
    2,
    'The property cannot find my booking',
    'Show the QR code or the booking code from My bookings. If the property still cannot find it, call us from Help and support.',
    39,
    31,
  ],
  [
    'cancellations',
    0,
    'How do I cancel a booking?',
    'Open the booking and choose Cancel booking. You see what you get back before you confirm.',
    251,
    18,
    true,
  ],
  [
    'cancellations',
    1,
    'When do I get my refund?',
    'Refunds go back to the way you paid. Banks usually take 5 to 7 working days. Open the booking to see where the refund is.',
    187,
    96,
    true,
  ],
  [
    'cancellations',
    2,
    'Can I move my booking instead?',
    'Yes. Choose Modify and pick another date. You pay or get back only the difference.',
    58,
    9,
  ],
  [
    'payments',
    0,
    'Which ways can I pay?',
    'UPI, debit and credit cards, and net banking. Some hotels also let you pay when you arrive.',
    142,
    7,
  ],
  [
    'payments',
    1,
    'Money left my account, but I have no booking',
    'Your bank may not have answered us yet. If the booking is not confirmed, the money goes back to you. Contact us if you do not see it within 7 working days.',
    66,
    52,
  ],
  [
    'payments',
    2,
    'How do tokens work?',
    'Each confirmed booking gives you a scratch card with tokens. Use them on a later booking that you pay for in the app. The app shows how many you need and when they end.',
    121,
    14,
    true,
  ],
  [
    'account',
    0,
    'How do I change my mobile number?',
    'Your account belongs to your mobile number. Contact us to move it to a new one.',
    33,
    28,
  ],
  [
    'account',
    1,
    'Who sees my ID?',
    'A property sees the type of ID, its last 4 digits and the name on it, and only if you share it. The photo stays on your phone.',
    74,
    5,
  ],
  [
    'account',
    1,
    'How do I delete my account?',
    'Ask for it in your profile. We remove your name, mobile number and email once your open bookings and refunds are finished.',
    29,
    8,
  ],
];

export const buildHelp = (day: string): HelpCentre => ({
  topics: structuredClone(TOPICS),
  articles: ANSWERS.map(([topicId, group, question, answer, yes, no, frequent], i): HelpArticle => {
    const topic = TOPICS.find((t) => t.id === topicId)!;
    return {
      id: `h-${i + 1}`,
      topicId,
      group: topic.groups[group],
      question,
      answer,
      on: true,
      frequent: !!frequent,
      yes,
      no,
      updatedAt: at(day, 20 + i, '05:00'),
      updatedBy: 'Dev Kurup',
    };
  }),
  // Made up, as in the guest app.
  contact: {
    phone: '+91 80 4123 4567',
    phoneHours: 'Available 24/7',
    email: 'support@bookyourhour.example',
    emailReply: 'Response within 24 hours',
  },
});

const LEGAL_TEXT: Record<LegalPageId, string> = {
  terms: `Sample text for the demo. Replace it with wording from your lawyer.

# Booking
You book with the property. Book Your Hour passes on your booking and your payment.

# Cancelling
Each booking shows what you get back on each date before you pay.

# Tokens
Tokens can be used only in the app. They are never paid out as cash.`,
  privacy: `Sample text for the demo. Replace it with wording from your lawyer.

# What we keep
Your name, mobile number, email and bookings.

# What a property sees
Your name, mobile number and booking. If you share an ID, it sees the type, the last 4 digits and the name.

# Deleting your account
Ask for it in your profile. We keep the amounts of past bookings for our accounts, without your name.`,
  about: `Book Your Hour lets you book rooms, tables, halls, movies and events in one app.

# Contact
Call or write to us from Help and support.`,
};

export const buildLegal = (day: string): LegalPage[] =>
  (Object.keys(LEGAL_TEXT) as LegalPageId[]).map((id) => ({
    id,
    versions: [
      { at: at(day, 200, '05:00'), by: 'Dev Kurup', note: 'First version', text: LEGAL_TEXT[id] },
    ],
    draft: null,
  }));
