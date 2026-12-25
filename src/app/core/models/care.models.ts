import type { AppPayMethod } from './pricing.models';

// Tokens ----------------------------------------------------------------

/** The super admin can change these. A batch already earned keeps its end date. */
export interface TokenRules {
  on: boolean;
  /** Tokens on the scratch card of each confirmed booking. */
  perBooking: number;
  /** Rupees one token takes off. */
  value: number;
  /** Tokens can be used from this balance. */
  minBalance: number;
  maxPerOrder: number;
  validDays: number;
}

/** Tokens earned together. They run out together too. */
export interface TokenBatch {
  id: string;
  guestId: string;
  /** Null for tokens that Book Your Hour added by hand. */
  bookingId: string | null;
  tokens: number;
  left: number;
  /** The first and the last local date they can be used. */
  earnedOn: string;
  lastDay: string;
  /** Tokens count once the guest has scratched the card. A void card gives nothing. */
  card: 'new' | 'scratched' | 'void';
}

export type TokenMoveKind = 'spent' | 'returned' | 'taken-back' | 'removed';

/** Tokens leaving or coming back. What was earned is in the batches. */
export interface TokenMove {
  id: string;
  guestId: string;
  bookingId: string | null;
  at: string;
  kind: TokenMoveKind;
  tokens: number;
  text: string;
  /** Which batches they came from, so that returned tokens keep their end date. */
  from: { batchId: string; tokens: number }[];
}

// Payments and refunds --------------------------------------------------

export type AttemptStatus = 'pending' | 'failed' | 'paid' | 'sent-back';

/** One time a guest tried to pay in the app. */
export interface PaymentAttempt {
  id: string;
  bookingId: string;
  amount: number;
  method: AppPayMethod;
  at: string;
  status: AttemptStatus;
  /** Why it failed, or what it waits for. */
  reason: string;
}

export type RefundStage = 'started' | 'sent' | 'reached' | 'failed';

/** Money on its way back to a guest. */
export interface RefundTrack {
  id: string;
  bookingId: string;
  amount: number;
  method: AppPayMethod | 'Bank transfer';
  why: string;
  stage: RefundStage;
  startedAt: string;
  /** When the bank last took it on. */
  sentAt: string | null;
  steps: { at: string; text: string }[];
}

// Support ---------------------------------------------------------------

export type TicketStatus = 'open' | 'in-progress' | 'resolved';

export interface SupportTicket {
  id: string;
  /** The number people quote, for example "T1042". */
  code: string;
  guestId: string;
  bookingId: string | null;
  topic: string;
  title: string;
  status: TicketStatus;
  openedAt: string;
  /** The email of the person who looks after it. */
  owner: string | null;
  /** What the guest sees in the app. */
  messages: { at: string; from: 'guest' | 'us'; by: string; text: string }[];
  /** Seen by Book Your Hour only. */
  notes: { at: string; by: string; text: string }[];
}

// Help centre and legal pages -------------------------------------------

export interface HelpTopic {
  id: string;
  name: string;
  /** Headings that group the answers of this topic. */
  groups: string[];
}

export interface HelpArticle {
  id: string;
  topicId: string;
  group: string;
  question: string;
  answer: string;
  on: boolean;
  /** Listed under "Frequently asked" on the first help screen. */
  frequent: boolean;
  /** Answers to "Was this helpful?". */
  yes: number;
  no: number;
  updatedAt: string;
  updatedBy: string;
}

export interface SupportContact {
  phone: string;
  phoneHours: string;
  email: string;
  emailReply: string;
}

export interface HelpCentre {
  topics: HelpTopic[];
  articles: HelpArticle[];
  contact: SupportContact;
}

export type LegalPageId = 'terms' | 'privacy' | 'about';

/** Versions are only ever added, the newest last, so it is known what guests agreed to. */
export interface LegalPage {
  id: LegalPageId;
  versions: { at: string; by: string; note: string; text: string }[];
  /** Not seen by guests until it is published. */
  draft: string | null;
}

// Guest notifications ---------------------------------------------------

export type NoticeEventId =
  | 'booking-confirmed'
  | 'request-accepted'
  | 'request-closed'
  | 'payment-failed'
  | 'change-proposed'
  | 'booking-changed'
  | 'extension-answered'
  | 'booking-cancelled'
  | 'refund-sent'
  | 'refund-reached'
  | 'visit-finished'
  | 'ticket-answered'
  | 'day-before'
  | 'tokens-ending';

export type NoticeChannel = 'push' | 'sms' | 'email';

export interface NoticeRule {
  id: NoticeEventId;
  channels: Record<NoticeChannel, boolean>;
  title: string;
  /** Words in braces are filled in when it is sent, for example {property}. */
  text: string;
}

/** One message to one guest. The demo only lists it. */
export interface SentNotice {
  id: string;
  event: NoticeEventId;
  guestId: string;
  channels: NoticeChannel[];
  title: string;
  text: string;
  at: string;
}
