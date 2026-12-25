import type { NoticeChannel, NoticeEventId, NoticeRule } from '../models';

/** Words in braces, and what stands in for them in the preview. */
export const PLACEHOLDERS = {
  guest: 'Aditi Menon',
  property: 'The Marina Hotel',
  code: 'HTL8834937',
  visit: '27 Dec to 29 Dec',
  amount: '₹4,200',
  answer: 'accepted',
  tokens: '40',
} as const;
export type Placeholder = keyof typeof PLACEHOLDERS;

export interface NoticeEvent {
  name: string;
  when: string;
  words: Placeholder[];
  /** Guests rely on this one, so at least one channel stays on. */
  needed?: boolean;
  /** Sent by a clock on the server, so the demo never sends it. */
  timed?: boolean;
}

const VISIT: Placeholder[] = ['guest', 'property', 'code', 'visit'];

export const NOTICE_EVENTS: Record<NoticeEventId, NoticeEvent> = {
  'booking-confirmed': {
    name: $localize`Booking confirmed`,
    when: $localize`As soon as a booking is confirmed`,
    words: [...VISIT, 'amount'],
    needed: true,
  },
  'request-accepted': {
    name: $localize`Request accepted`,
    when: $localize`When the property accepts and the guest has to pay`,
    words: [...VISIT, 'amount'],
    needed: true,
  },
  'request-closed': {
    name: $localize`Request declined or expired`,
    when: $localize`When a request ends without a booking`,
    words: VISIT,
    needed: true,
  },
  'payment-failed': {
    name: $localize`Payment failed`,
    when: $localize`When the bank refuses a payment`,
    words: [...VISIT, 'amount'],
  },
  'change-proposed': {
    name: $localize`Property proposes a change`,
    when: $localize`When the property asks for another date or time`,
    words: VISIT,
  },
  'booking-changed': {
    name: $localize`Booking changed`,
    when: $localize`After the date, time or number of guests changes`,
    words: VISIT,
  },
  'extension-answered': {
    name: $localize`Answer to a longer stay`,
    when: $localize`When the property answers a request to extend`,
    words: [...VISIT, 'answer'],
  },
  'booking-cancelled': {
    name: $localize`Booking cancelled`,
    when: $localize`When anyone cancels a booking or a show`,
    words: VISIT,
    needed: true,
  },
  'refund-sent': {
    name: $localize`Refund on its way`,
    when: $localize`When a refund goes to the bank`,
    words: [...VISIT, 'amount'],
    needed: true,
  },
  'refund-reached': {
    name: $localize`Refund arrived`,
    when: $localize`When the bank confirms that the guest has the money`,
    words: [...VISIT, 'amount'],
  },
  'visit-finished': {
    name: $localize`Ask for a review`,
    when: $localize`When a visit ends`,
    words: VISIT,
  },
  'ticket-answered': {
    name: $localize`Support ticket answered`,
    when: $localize`When Book Your Hour replies to a ticket`,
    words: ['guest', 'code'],
  },
  'day-before': {
    name: $localize`Reminder`,
    when: $localize`The day before a visit`,
    words: VISIT,
    timed: true,
  },
  'tokens-ending': {
    name: $localize`Tokens about to end`,
    when: $localize`14 days before tokens run out`,
    words: ['guest', 'tokens'],
    timed: true,
  },
};

export const NOTICE_IDS = Object.keys(NOTICE_EVENTS) as NoticeEventId[];

export const CHANNELS: { id: NoticeChannel; name: string }[] = [
  { id: 'push', name: $localize`Push` },
  { id: 'sms', name: 'SMS' },
  { id: 'email', name: $localize`Email` },
];

/** Puts the values in. A word without a value is left out. */
export const fillIn = (text: string, words: Partial<Record<Placeholder, string>>): string =>
  text.replace(/\{(\w+)\}/g, (_, key: Placeholder) => words[key] ?? '').replace(/ {2,}/g, ' ');

/** Why this rule cannot be saved, or null when it can. */
export const noticeProblem = (r: NoticeRule): string | null => {
  const event = NOTICE_EVENTS[r.id];
  if (event.needed && !Object.values(r.channels).some(Boolean))
    return $localize`Guests rely on this one. Keep at least one way to send it.`;
  if (!r.title.trim()) return $localize`Write a title.`;
  if (!r.text.trim()) return $localize`Write the message.`;
  const used = [...`${r.title} ${r.text}`.matchAll(/\{([^}]*)\}/g)].map((m) => m[1]);
  const wrong = used.find((w) => !event.words.includes(w as Placeholder));
  if (wrong !== undefined)
    return $localize`{${wrong}:wrong:} cannot be filled in for this message.`;
  return /[{}]/.test(`${r.title} ${r.text}`.replace(/\{[^{}]*\}/g, ''))
    ? $localize`A brace is missing. Write words to fill in like {property}.`
    : null;
};

const rule = (id: NoticeEventId, on: NoticeChannel[], title: string, text: string): NoticeRule => ({
  id,
  channels: { push: on.includes('push'), sms: on.includes('sms'), email: on.includes('email') },
  title,
  text,
});

export const defaultNotices = (): NoticeRule[] => [
  rule(
    'booking-confirmed',
    ['push', 'sms', 'email'],
    'Your booking is confirmed',
    '{property}, {visit}. Your booking code is {code}.',
  ),
  rule(
    'request-accepted',
    ['push', 'sms'],
    '{property} said yes',
    'Pay {amount} in the app to confirm {visit}.',
  ),
  rule(
    'request-closed',
    ['push', 'email'],
    'Your request did not go through',
    '{property} could not take your booking for {visit}. Nothing was charged.',
  ),
  rule(
    'payment-failed',
    ['push'],
    'Your payment did not go through',
    'We could not take {amount} for {property}. Try again in the app.',
  ),
  rule(
    'change-proposed',
    ['push', 'sms'],
    '{property} asks to change your booking',
    'Open booking {code} to agree or to keep it as it is.',
  ),
  rule(
    'booking-changed',
    ['push', 'email'],
    'Your booking has changed',
    '{property}, now {visit}. Your booking code is {code}.',
  ),
  rule(
    'extension-answered',
    ['push', 'sms'],
    'Your request to stay longer was {answer}',
    '{property}, {visit}, booking {code}.',
  ),
  rule(
    'booking-cancelled',
    ['push', 'sms', 'email'],
    'Your booking is cancelled',
    '{property}, {visit}, booking {code}. Any refund is shown in the app.',
  ),
  rule(
    'refund-sent',
    ['push', 'email'],
    'Your refund is on its way',
    '{amount} for booking {code}. Banks usually take 5 to 7 working days.',
  ),
  rule(
    'refund-reached',
    ['push'],
    'Your refund has arrived',
    '{amount} for booking {code} is back in your account.',
  ),
  rule(
    'visit-finished',
    ['push'],
    'How was {property}?',
    'Tell other guests about your visit. It takes a minute.',
  ),
  rule(
    'ticket-answered',
    ['push', 'email'],
    'We answered your question',
    'Open ticket {code} under Help and support to read it.',
  ),
  rule(
    'day-before',
    ['push', 'sms'],
    'See you tomorrow',
    '{property}, {visit}. Show code {code} when you arrive.',
  ),
  rule(
    'tokens-ending',
    ['push'],
    'Use your tokens soon',
    '{tokens} of your tokens end in 14 days.',
  ),
];
