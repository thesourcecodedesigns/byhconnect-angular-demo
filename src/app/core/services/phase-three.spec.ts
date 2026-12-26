import { TestBed } from '@angular/core/testing';

import { fillIn, noticeProblem } from '../data/guest-notices';
import { MockStore } from '../data/mock-store';
import { keptInApp, moneyState } from '../data/money-state';
import { DELETED_NAME } from '../data/privacy';
import { totalOf } from '../data/price';
import { isLate, workingDays } from '../data/refund-steps';
import { takeTokens, usableBatches } from '../data/tokens';
import { addDays, today } from '../dates';
import type { Booking, RefundTrack, TokenBatch } from '../models';
import { BookingsService } from './bookings.service';
import { GuestChangesService } from './guest-changes.service';
import { HelpService } from './help.service';
import { NotificationsService } from './notifications.service';
import { PaymentAttemptsService } from './payment-attempts.service';
import { PrivacyService } from './privacy.service';
import { RefundTracksService } from './refund-tracks.service';
import { SessionService } from './session.service';
import { SupportService } from './support.service';
import { TokensService } from './tokens.service';

const setup = (email = 'anjali@marina.example') => {
  const store = TestBed.inject(MockStore);
  store.reset();
  const session = TestBed.inject(SessionService);
  session.signIn(email);
  if (email.startsWith('anjali')) session.openProperty('marina');
  const bookings = TestBed.inject(BookingsService);
  const find = (test: (b: Booking) => boolean) => store.select('bookings')().find(test)!;
  const edit = (id: string, part: Partial<Booking>) =>
    store.update('bookings', (list) => list.map((b) => (b.id === id ? { ...b, ...part } : b)));
  const sent = (event: string) =>
    store
      .select('sentNotices')()
      .filter((n) => n.event === event);
  return { store, session, bookings, find, edit, sent };
};

const upcomingStay = (b: Booking) =>
  b.propertyId === 'marina' &&
  b.kind === 'stay' &&
  b.status === 'confirmed' &&
  b.payment === 'prepaid' &&
  b.start > today() &&
  !b.extend;

const batch = (id: string, left: number, lastDay: string): TokenBatch => ({
  id,
  guestId: 'g',
  bookingId: null,
  tokens: left,
  left,
  earnedOn: today(),
  lastDay,
  card: 'scratched',
});

describe('guest changes', () => {
  it('puts a new booking in place of the old one, and moves the money', () => {
    const { bookings, find } = setup();
    const changes = TestBed.inject(GuestChangesService);
    const old = find(upcomingStay);
    // Far enough ahead that nothing else is booked.
    const start = addDays(today(), 200);
    const to = { start, end: addDays(start, 1), time: null, guests: old.guests };
    const { difference } = changes.editQuote(old, to);
    const result = changes.edit(old.id, to);
    if ('problem' in result) throw new Error(result.problem);
    const next = bookings.byId(result.bookingId)!;
    const gone = bookings.byId(old.id)!;

    expect(next).toMatchObject({ status: 'confirmed', replaces: old.id, start });
    expect(gone).toMatchObject({ status: 'cancelled', replacedBy: next.id });
    expect(moneyState(gone)).toBeNull();
    expect(keptInApp(next)).toBe(keptInApp(old) + difference);
    const tracks = TestBed.inject(RefundTracksService);
    expect(tracks.ofBooking(gone.id)).toEqual([]);
    expect(tracks.ofBooking(next.id).map((r) => r.amount)).toEqual(
      difference < 0 ? [-difference] : [],
    );
  });

  it('refuses the same visit, too many guests and tickets', () => {
    const { find } = setup();
    const changes = TestBed.inject(GuestChangesService);
    const b = find(upcomingStay);
    const same = { start: b.start, end: b.end, time: b.time, guests: b.guests };
    expect(changes.editProblem(b, same)).toContain('another');
    expect(changes.editProblem(b, { ...same, guests: 500 })).toContain('up to');
    expect(changes.canEdit({ ...b, kind: 'ticket' })).toBe(false);
  });

  it('makes a stay longer only when the property accepts', () => {
    const { store, bookings, find, sent } = setup();
    const changes = TestBed.inject(GuestChangesService);
    const b = find(upcomingStay);
    // Everyone else leaves, so that there is room.
    store.update('bookings', (list) => list.filter((x) => x.id === b.id || x.start < b.start));
    const end = addDays(b.end, 1);
    expect(changes.askLonger(b.id, { end, hours: null })).toBeNull();
    expect(bookings.byId(b.id)!.end).toBe(b.end);
    const { extra } = bookings.byId(b.id)!.extend!;
    expect(extra).toBeGreaterThan(0);

    // The guest paid in the app, so the extra is paid there before the stay gets longer.
    expect(changes.acceptLonger(b.id)).toBeNull();
    expect(bookings.byId(b.id)).toMatchObject({ end: b.end, amount: b.amount });
    expect(changes.waiting()).not.toContainEqual(expect.objectContaining({ id: b.id }));
    expect(changes.payLonger(b.id)).toBeNull();
    const longer = bookings.byId(b.id)!;
    expect(longer).toMatchObject({ end, extend: null, amount: b.amount + extra });
    expect(totalOf(longer.price)).toBe(longer.amount);
    expect(sent('extension-answered')).toHaveLength(1);
  });

  it('leaves the booking as it is when the property says no', () => {
    const { bookings } = setup();
    const changes = TestBed.inject(GuestChangesService);
    const [b] = changes.waiting();
    changes.declineLonger(b.id, 'We are full');
    expect(bookings.byId(b.id)).toMatchObject({ end: b.end, amount: b.amount, extend: null });
    expect(changes.waiting()).not.toContainEqual(expect.objectContaining({ id: b.id }));
  });
});

describe('when a booking is confirmed', () => {
  it('sends the welcome note, a scratch card and a message, once', () => {
    const { store, find, sent } = setup();
    const waiting = find((b) => b.status === 'awaiting-payment');
    const chats = () =>
      store
        .select('conversations')()
        .filter((c) => c.bookingId === waiting.id)
        .flatMap((c) => c.messages);
    const note = store
      .select('properties')()
      .find((p) => p.id === waiting.propertyId)!.welcomeNote;
    const attempts = TestBed.inject(PaymentAttemptsService);
    attempts.pay(waiting.id);
    attempts.pay(waiting.id);

    expect(find((b) => b.id === waiting.id).status).toBe('confirmed');
    expect(chats().filter((m) => m.text === note.trim())).toHaveLength(1);
    const cards = TestBed.inject(TokensService).cards(waiting.guestId);
    expect(cards.filter((c) => c.bookingId === waiting.id)).toHaveLength(1);
    expect(sent('booking-confirmed')).toHaveLength(1);
  });
});

describe('payments', () => {
  it('confirms on a late yes, and sends money back when the booking has ended', () => {
    const first = setup();
    const attempts = TestBed.inject(PaymentAttemptsService);
    const [a] = attempts.pending();
    attempts.answer(a.id, true);
    expect(first.find((b) => b.id === a.bookingId).status).toBe('confirmed');

    first.store.reset();
    const [again] = attempts.pending();
    first.edit(again.bookingId, { status: 'expired' });
    attempts.answer(again.id, true);
    expect(first.find((b) => b.id === again.bookingId).status).toBe('expired');
    expect(attempts.ofBooking(again.bookingId)[0].status).toBe('sent-back');
    expect(TestBed.inject(RefundTracksService).ofBooking(again.bookingId)).toHaveLength(1);
  });

  it('follows a refund to the end, also when the bank refuses it first', () => {
    const { bookings, find, sent } = setup();
    const tracks = TestBed.inject(RefundTracksService);
    const b = find(upcomingStay);
    bookings.cancel(b.id, 'Water leak');
    const [r] = tracks.ofBooking(b.id);
    const stage = () => tracks.ofBooking(b.id)[0].stage;
    expect(r).toMatchObject({ stage: 'started', amount: keptInApp(b) });

    tracks.arrive(r.id);
    expect(stage()).toBe('started');
    tracks.send(r.id);
    tracks.refuse(r.id, 'account closed');
    expect(tracks.toCheck().map((x) => x.id)).toContain(r.id);
    tracks.retry(r.id, 'Bank transfer');
    tracks.arrive(r.id);
    expect(stage()).toBe('reached');
    expect(tracks.ofBooking(b.id)[0].steps).toHaveLength(5);
    expect(sent('refund-reached')).toHaveLength(1);
  });

  it('counts working days, and calls a refund late after seven', () => {
    // 2026-12-25 is a Friday.
    expect(workingDays('2026-12-25', '2026-12-28')).toBe(1);
    expect(workingDays('2026-12-25', '2027-01-05')).toBe(7);
    const r = { stage: 'sent', sentAt: '2026-12-25T06:00:00.000Z' } as RefundTrack;
    expect(isLate(r, '2027-01-05')).toBe(false);
    expect(isLate(r, '2027-01-06')).toBe(true);
  });
});

describe('tokens', () => {
  it('uses the tokens that end first, and skips those that ended', () => {
    const list = [
      batch('late', 50, addDays(today(), 90)),
      batch('soon', 30, addDays(today(), 5)),
      batch('gone', 99, addDays(today(), -1)),
    ];
    const usable = usableBatches(list, today());
    expect(takeTokens(usable, 40)).toEqual([
      { batchId: 'soon', tokens: 30 },
      { batchId: 'late', tokens: 10 },
    ]);
  });

  it('counts a card only after it is scratched, and takes it back on cancelling', () => {
    const { bookings, find } = setup();
    const tokens = TestBed.inject(TokensService);
    const { id: waiting, guestId } = find((b) => b.status === 'awaiting-payment');
    TestBed.inject(PaymentAttemptsService).pay(waiting);
    const before = tokens.wallet(guestId).balance;
    const card = tokens.cards(guestId).find((c) => c.bookingId === waiting)!;
    tokens.scratch(card.id);
    tokens.scratch(card.id);
    expect(tokens.wallet(guestId).balance).toBe(before + tokens.rules().perBooking);
    bookings.cancel(waiting, 'Closed');
    expect(tokens.wallet(guestId).balance).toBe(before);
  });

  it('checks the rules, and never lets a balance fall below zero', () => {
    const { store } = setup('admin@bookyourhour.example');
    const tokens = TestBed.inject(TokensService);
    expect(tokens.setRules({ ...tokens.rules(), value: 0 })).toContain('value');
    expect(tokens.setRules({ ...tokens.rules(), on: false })).toBeNull();
    const { guestId, balance } = tokens.wallets()[0];
    expect(tokens.usable(guestId)).toBe(0);
    expect(tokens.adjust(guestId, 25, '')).toContain('reason');
    expect(tokens.adjust(guestId, 25, 'Sorry for the wait')).toBeNull();
    expect(tokens.adjust(guestId, -(balance + 26), 'Mistake')).toContain('only');
    expect(tokens.adjust(guestId, -(balance + 25), 'Mistake')).toBeNull();
    expect(tokens.wallet(guestId).balance).toBe(0);
    expect(
      store
        .select('activity')()
        .some((a) => a.type === 'tokens'),
    ).toBe(true);
  });
});

describe('support and help', () => {
  it('takes a ticket from open to resolved, and opens it again when the guest writes', () => {
    const { store, sent } = setup('admin@bookyourhour.example');
    const support = TestBed.inject(SupportService);
    const guestId = store.select('guests')()[0].id;
    const id = support.create({
      guestId,
      bookingId: null,
      topic: 'Payments',
      title: 'Where is my receipt?',
      text: 'I cannot find it.',
    });
    expect(support.byId(id)!.status).toBe('open');
    support.reply(id, 'It is in your email.');
    expect(support.byId(id)).toMatchObject({ status: 'in-progress' });
    expect(support.toAnswer().map((t) => t.id)).not.toContain(id);
    expect(sent('ticket-answered')).toHaveLength(1);
    support.resolve(id);
    support.reply(id, 'Too late');
    expect(support.byId(id)!.messages).toHaveLength(2);
    support.guestWrites(id, 'Still nothing.');
    expect(support.toAnswer().map((t) => t.id)).toContain(id);
  });

  it('clears the votes when an answer changes, and keeps a topic that is in use', () => {
    setup('admin@bookyourhour.example');
    const help = TestBed.inject(HelpService);
    const a = help.articles().find((x) => x.yes + x.no > 0)!;
    expect(help.saveArticle({ ...a, answer: ' ' })).not.toBeNull();
    expect(help.saveArticle({ ...a, answer: 'A better answer.' })).toBeNull();
    expect(help.articles().find((x) => x.id === a.id)).toMatchObject({ yes: 0, no: 0 });
    const topic = help.topics().find((t) => help.count(t.id))!;
    expect(help.removeTopic(topic)).not.toBeNull();
  });

  it('publishes a legal page only with new text and a note, and keeps the old version', () => {
    setup('admin@bookyourhour.example');
    const help = TestBed.inject(HelpService);
    const page = () => help.pages().find((p) => p.id === 'terms')!;
    const { versions } = page();
    expect(help.publish('terms', 'Nothing')).not.toBeNull();
    help.saveDraft('terms', 'New terms');
    expect(help.publish('terms', ' ')).not.toBeNull();
    expect(help.publish('terms', 'Shorter')).toBeNull();
    expect(page().versions).toHaveLength(versions.length + 1);
    expect(page().versions.at(-1)!.text).toBe('New terms');
    expect(page().versions[0]).toEqual(versions[0]);
  });
});

describe('guest notifications', () => {
  it('refuses unknown words, and switching off what guests rely on', () => {
    setup('admin@bookyourhour.example');
    const notices = TestBed.inject(NotificationsService);
    const rule = notices.rules().find((r) => r.id === 'booking-cancelled')!;
    const off = { push: false, sms: false, email: false };
    expect(noticeProblem({ ...rule, channels: off })).toContain('at least one');
    expect(noticeProblem({ ...rule, text: 'Hello {tokens}' })).toContain('{tokens}');
    expect(noticeProblem({ ...rule, text: 'Hello {property' })).toContain('brace');
    expect(fillIn('{property}: {code}', { property: 'Marina', code: 'A1' })).toBe('Marina: A1');
  });

  it('sends nothing for an event that is switched off', () => {
    const { store, find, sent } = setup();
    store.update('noticeRules', (list) =>
      list.map((r) =>
        r.id === 'booking-confirmed'
          ? { ...r, channels: { push: false, sms: false, email: false } }
          : r,
      ),
    );
    TestBed.inject(PaymentAttemptsService).pay(find((b) => b.status === 'awaiting-payment').id);
    expect(sent('booking-confirmed')).toHaveLength(0);
  });
});

describe('guest accounts', () => {
  it('deletes only on request and when nothing is open, and keeps the amounts', () => {
    const { store, find } = setup('admin@bookyourhour.example');
    const privacy = TestBed.inject(PrivacyService);
    const done = find((b) => b.status === 'completed');
    store.update('bookings', () => [done]);
    for (const key of ['tickets', 'refundTracks', 'disputes'] as const) store.update(key, () => []);
    store.update('guests', (list) => list.map((g) => ({ ...g, deletion: null })));
    const guest = () =>
      store
        .select('guests')()
        .find((g) => g.id === done.guestId)!;
    const { name } = guest();
    expect(privacy.remove(done.guestId)).toContain('not asked');
    privacy.ask(done.guestId);
    expect(privacy.remove(done.guestId)).toBeNull();
    expect(guest()).toMatchObject({ name: DELETED_NAME, phone: '', email: '' });
    const after = find((b) => b.id === done.id);
    expect(after).toMatchObject({ guestName: DELETED_NAME, guestPhone: '', amount: done.amount });
    const left = store
      .select('activity')()
      .filter((a) => a.text.includes(name));
    expect(left).toEqual([]);
  });

  it('waits while the guest has an open booking', () => {
    const { find } = setup('admin@bookyourhour.example');
    const privacy = TestBed.inject(PrivacyService);
    const { guestId } = find((b) => b.status === 'confirmed');
    privacy.ask(guestId);
    expect(privacy.remove(guestId)).toContain('open booking');
  });

  it('removes shared IDs of older visits when the limit gets shorter', () => {
    setup('admin@bookyourhour.example');
    const privacy = TestBed.inject(PrivacyService);
    const before = privacy.idsKept();
    const would = privacy.wouldRemove(1);
    expect(privacy.setIdDays(0)).toBe(0);
    expect(privacy.setIdDays(1)).toBe(would);
    expect(privacy.idsKept()).toBe(before - would);
  });
});
