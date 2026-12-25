import { TestBed } from '@angular/core/testing';

import { toCsv } from '../../ui/save-file';
import { DEMO_ADMIN } from '../data/admin-seed';
import { PRESETS } from '../data/access';
import { split } from '../data/fees';
import { moneyState, paidInApp, refundable } from '../data/money-state';
import { vendorPrice } from '../data/price';
import { addDays, today } from '../dates';
import type { Booking } from '../models';
import { AdminBookingsService } from './admin-bookings.service';
import { DisputesService } from './disputes.service';
import { FeesService } from './fees.service';
import { PayoutsService } from './payouts.service';
import { ReportsService } from './reports.service';
import { SessionService } from './session.service';
import { UsersService } from './users.service';

describe('commission, bookings, disputes, permissions and reports', () => {
  let session: SessionService;
  let service: AdminBookingsService;
  let disputes: DisputesService;
  let fees: FeesService;
  let payouts: PayoutsService;
  let users: UsersService;

  const get = (id: string): Booking => service.byId(id)!.booking;
  const find = (test: (b: Booking) => boolean): Booking =>
    service.all().find((r) => test(r.booking))!.booking;
  const details = (b: Booking) => ({
    guestName: b.guestName,
    guestPhone: b.guestPhone,
    guests: b.guests,
    start: b.start,
    end: b.end,
    time: b.time,
  });

  beforeEach(() => {
    localStorage.clear();
    session = TestBed.inject(SessionService);
    service = TestBed.inject(AdminBookingsService);
    disputes = TestBed.inject(DisputesService);
    fees = TestBed.inject(FeesService);
    payouts = TestBed.inject(PayoutsService);
    users = TestBed.inject(UsersService);
    session.signInAdmin(DEMO_ADMIN.email, DEMO_ADMIN.password);
  });

  it('shares a payment in whole rupees that add up', () => {
    expect(split(10_000, 10, 18)).toEqual({
      paid: 10_000,
      topUp: 0,
      commission: 1000,
      gst: 180,
      net: 8820,
    });
    for (const paid of [1, 199, 7777]) {
      const s = split(paid, 12.5, 18);
      expect(s.commission + s.gst + s.net).toBe(paid);
    }
  });

  it('applies a new rate only to bookings made after it', () => {
    const old = find((b) => b.propertyId === 'marina' && moneyState(b) === 'owed');
    const before = payouts.totals();
    vi.useFakeTimers({ now: Date.now() + 1000, toFake: ['Date'] });
    try {
      fees.setDefault(20);
      fees.setVendor('v-marina', 15);
      expect(payouts.totals()).toEqual(before);
      const fresh = { ...old, createdAt: new Date().toISOString() };
      const { topUp, commission } = fees.split('v-marina', fresh);
      // Commission is not taken from tax.
      const withTax = vendorPrice(old.price) + old.price.tax;
      const beforeTax = (paidInApp(old) + topUp) * (vendorPrice(old.price) / withTax);
      expect(commission).toBe(Math.round(beforeTax * 0.15));
      expect(fees.rate('v-beypore')).toBe(20);
      vi.setSystemTime(Date.now() + 1000);
      fees.setVendor('v-marina', null);
      expect(fees.rate('v-marina')).toBe(20);
    } finally {
      vi.useRealTimers();
    }
  });

  it('rejects a rate outside 0 to 50', () => {
    for (const rate of [-1, 51, NaN]) {
      expect(fees.problem(rate)).not.toBeNull();
      fees.setDefault(rate);
    }
    expect(fees.defaultRate()).toBe(10);
  });

  it('refunds in parts, never more than was paid', () => {
    const b = find((x) => x.propertyId === 'marina' && moneyState(x) === 'owed');
    const most = refundable(b);
    expect(service.refund(b.id, most + 1, 'x')).not.toBeNull();
    expect(service.refund(b.id, 0, 'x')).not.toBeNull();
    expect(service.refund(b.id, 1.5, 'x')).not.toBeNull();
    expect(service.refund(b.id, 100, 'x')).toBeNull();
    expect(moneyState(get(b.id))).toBe('owed');
    expect(service.refund(b.id, most - 100, 'x')).toBeNull();
    expect(moneyState(get(b.id))).toBe('refunded');
    expect(service.refund(b.id, 1, 'x')).not.toBeNull();
  });

  it('takes a refund back from the next payout when the vendor already has the money', () => {
    const b = find((x) => x.propertyId === 'kovalam' && !!x.payoutId && refundable(x) > 0);
    const before = payouts.balanceOf('kovalam')!;
    const share = fees.split('v-palm', b);
    service.refund(b.id, refundable(b), 'x');
    const after = payouts.balanceOf('kovalam')!;
    expect(after.takeBack).toBe(share.net);
    expect(after.toPay).toBe(before.toPay - share.net);
    expect(after.paidOut).toBe(before.paidOut);
    if (after.toPay <= 0) {
      expect(payouts.record('kovalam', 'UTR')).toBeNull();
      return;
    }
    const payout = payouts.record('kovalam', 'UTR')!;
    expect(payout.takenBack).toBe(share.net);
    const line = payouts.balanceOf('kovalam')!;
    expect(line.toPay).toBe(0);
    // Everything sent equals the vendor's share of everything kept.
    expect(line.paidOut).toBe(line.sums['paid-out'].net);
  });

  it('cancels with part of the money kept for the vendor', () => {
    const b = find((x) => x.kind === 'space' && x.status === 'confirmed' && refundable(x) > 2);
    const half = Math.round(refundable(b) / 2);
    expect(service.cancel(b.id, half, 'Event called off')).toBeNull();
    const after = get(b.id);
    expect(after).toMatchObject({ status: 'cancelled', refunded: half, paymentStatus: 'paid' });
    expect(moneyState(after)).toBe('owed');
    expect(service.cancel(b.id, 0, 'again')).not.toBeNull();
  });

  it('cancels an unpaid booking without a refund', () => {
    const b = find((x) => x.status === 'confirmed' && x.payment === 'at-property');
    expect(service.cancel(b.id, 100, 'x')).not.toBeNull();
    expect(get(b.id).status).toBe('confirmed');
    expect(service.cancel(b.id, 0, 'x')).toBeNull();
    expect(moneyState(get(b.id))).toBeNull();
  });

  it('corrects a booking and checks the new details first', () => {
    const b = find((x) => x.kind === 'stay' && x.status === 'confirmed' && x.start > today());
    const c = details(b);
    expect(service.correct(b.id, { ...c, guestName: ' ' })).not.toBeNull();
    expect(service.correct(b.id, { ...c, guests: 99 })).toContain('holds up to');
    expect(service.correct(b.id, { ...c, start: addDays(today(), -3) })).not.toBeNull();
    expect(service.correct(b.id, { ...c, guestName: ' Asha Rao ' })).toBeNull();
    expect(get(b.id).guestName).toBe('Asha Rao');
    expect(get(b.id).events.at(-1)!.text).toContain('Dev Kurup corrected the name');
    const start = addDays(today(), 90);
    expect(
      service.correct(b.id, { ...details(get(b.id)), start, end: addDays(start, 1) }),
    ).toBeNull();
    expect(get(b.id)).toMatchObject({ start, amount: b.amount });
  });

  it('keeps the dates of a finished visit', () => {
    const b = find((x) => x.kind === 'stay' && x.status === 'completed');
    const c = { ...details(b), start: addDays(today(), 5), end: addDays(today(), 6) };
    expect(service.correct(b.id, c)).not.toBeNull();
    expect(service.correct(b.id, { ...details(b), guestPhone: '+91 98765 43210' })).toBeNull();
  });

  it('has sample cases that can all be settled', () => {
    const open = disputes.open();
    expect(open.length).toBeGreaterThanOrEqual(4);
    for (const d of open) {
      const b = get(d.bookingId);
      expect(d.asked).toBeLessThanOrEqual(refundable(b));
      expect(disputes.settle(d.id, d.asked, 'Agreed')).toBeNull();
      expect(get(d.bookingId).refunded).toBe(b.refunded + d.asked);
      expect(disputes.settle(d.id, 0, 'Again')).not.toBeNull();
    }
    expect(disputes.open()).toEqual([]);
  });

  it('leaves a case open when its refund is not possible', () => {
    const d = disputes.open().find((x) => x.asked > 0)!;
    expect(disputes.settle(d.id, 9_999_999, 'x')).not.toBeNull();
    expect(disputes.byId(d.id)!.outcome).toBeNull();
  });

  it('lets a super admin decide what staff can do, and staff cannot raise themselves', () => {
    const meera = () => users.byEmail('meera@bookyourhour.example')!;
    users.setAccess(meera(), { ...PRESETS[2].access, users: 'change' });
    session.signOut();
    session.signIn(meera().email);
    expect(session.can('payments')).toBe(true);
    expect(session.can('commission', 'see')).toBe(true);
    expect(session.can('commission')).toBe(false);
    expect(session.can('listings', 'see')).toBe(false);
    const before = meera().access;
    users.setAccess(meera(), { vendors: 'change' });
    expect(meera().access).toEqual(before);
    users.setKind(users.byEmail('arun@bookyourhour.example')!, 'admin');
    expect(users.byEmail('arun@bookyourhour.example')!.kind).toBe('staff');
    users.remove(users.byEmail('arun@bookyourhour.example')!);
    expect(users.byEmail('arun@bookyourhour.example')).toBeDefined();
    users.setOff(users.byEmail('rahul@marina.example')!, true);
    expect(users.byEmail('rahul@marina.example')!.status).toBe('off');
  });

  it('gives partners no admin access', () => {
    session.signOut();
    session.signIn('anjali@marina.example');
    expect(session.can('bookings', 'see')).toBe(false);
  });

  it('reports this month from the same bookings as payments', () => {
    const reports = TestBed.inject(ReportsService);
    const rows = reports.rows().filter((r) => r.month === reports.thisMonth);
    const first = service
      .all()
      .find(
        ({ booking: b }) =>
          b.start >= reports.thisMonth && b.start <= today() && moneyState(b) === 'held',
      );
    if (first) {
      service.refund(first.booking.id, 50, 'x');
      const now = reports.rows().filter((r) => r.month === reports.thisMonth);
      const sum = (list: typeof rows) => list.reduce((n, r) => n + r.paid, 0);
      expect(sum(now)).toBe(sum(rows) - 50);
    }
    expect(new Set(reports.rows().map((r) => r.city)).size).toBeGreaterThanOrEqual(4);
  });

  it('writes a safe spreadsheet', () => {
    const csv = toCsv([['=1+1', 'a "b", c', -5]]);
    expect(csv).toBe(`\uFEFF'=1+1,"a ""b"", c",-5\r\n`);
  });
});
