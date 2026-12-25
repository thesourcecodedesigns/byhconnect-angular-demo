import { TestBed } from '@angular/core/testing';

import { moneyState } from '../../features/payments/money-state';
import { voucherHtml } from '../../features/bookings/voucher';
import { MockStore } from '../data/mock-store';
import { addDays, today } from '../dates';
import type { Booking } from '../models';
import { BookingViewService } from './booking-view.service';
import { BookingsService } from './bookings.service';
import { PropertiesService } from './properties.service';
import { SessionService } from './session.service';

describe('partner services', () => {
  let store: MockStore;
  let bookings: BookingsService;
  let properties: PropertiesService;

  beforeEach(() => {
    localStorage.clear();
    const session = TestBed.inject(SessionService);
    session.signIn('anjali@marina.example');
    session.openProperty('marina');
    store = TestBed.inject(MockStore);
    bookings = TestBed.inject(BookingsService);
    properties = TestBed.inject(PropertiesService);
  });

  const edit = (id: string, patch: Partial<Booking>) =>
    store.update('bookings', (list) => list.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  const upcoming = () =>
    bookings.mine().find((b) => b.status === 'confirmed' && b.start > today())!;

  it('asks a prepaid guest to pay after a booking is accepted', () => {
    const { id } = upcoming();
    edit(id, { status: 'awaiting', payment: 'prepaid', paymentStatus: 'due' });
    bookings.accept(id);
    expect(bookings.byId(id)!.status).toBe('awaiting-payment');
    expect(bookings.byId(id)!.expiresAt).not.toBeNull();
    bookings.markPaid(id);
    expect(bookings.byId(id)).toMatchObject({
      status: 'confirmed',
      paymentStatus: 'paid',
      expiresAt: null,
    });
  });

  it('confirms at once when the guest pays at the property', () => {
    const { id } = upcoming();
    edit(id, { status: 'awaiting', payment: 'at-property', paymentStatus: 'due' });
    bookings.accept(id);
    expect(bookings.byId(id)!.status).toBe('confirmed');
  });

  it('refunds a paid booking when the partner cancels', () => {
    const { id } = upcoming();
    edit(id, { payment: 'prepaid', paymentStatus: 'paid' });
    bookings.cancel(id, 'Room not available');
    expect(moneyState(bookings.byId(id)!)).toBe('refunded');
  });

  it('refuses a change to full nights and to past dates', () => {
    const b = upcoming();
    expect(bookings.changeProblem(b, addDays(today(), -1), today(), null)).toContain(
      'today onwards',
    );
    expect(bookings.changeProblem({ ...b, units: 999 }, b.start, b.end, null)).toContain('is full');
    expect(bookings.changeProblem(b, b.start, b.end, null)).toBeNull();
  });

  it('counts the most rooms sold on one night', () => {
    const b = upcoming();
    expect(bookings.peakSold(b.roomTypeId!)).toBeGreaterThanOrEqual(b.units);
    expect(bookings.peakSold('nothing')).toBe(0);
  });

  it('holds a new name for review and changes the rest at once', () => {
    const p = properties.byId('marina')!;
    const sent = properties.saveStep('marina', 'basic', {
      name: 'New Marina',
      basic: { ...p.basic, description: 'Changed' },
    });
    expect(sent).toBe(true);
    expect(properties.byId('marina')).toMatchObject({
      name: p.name,
      pendingEdit: { name: 'New Marina' },
    });
    expect(properties.byId('marina')!.basic.description).toBe('Changed');
    properties.decideEdit('marina', true);
    expect(properties.byId('marina')).toMatchObject({ name: 'New Marina', pendingEdit: null });
  });

  it('drops the pending edit when the old name is put back', () => {
    const { name } = properties.byId('marina')!;
    properties.saveStep('marina', 'basic', { name: 'Other' });
    expect(properties.saveStep('marina', 'basic', { name })).toBe(false);
    expect(properties.byId('marina')!.pendingEdit).toBeNull();
  });

  it('keeps a suggested description away from guests until it is saved', () => {
    const before = properties.byId('marina')!.basic;
    properties.setDescriptionDraft('marina', {
      text: 'Suggested',
      style: 'short',
      variant: 0,
      edited: false,
    });
    expect(properties.byId('marina')!.basic).toEqual(before);
    properties.saveStep('marina', 'basic', { basic: before });
    expect(properties.byId('marina')!.basic.description).toBe(before.description);
    expect(properties.byId('marina')!.descriptionDraft?.text).toBe('Suggested');
  });

  it('publishes a table plan as a new version', () => {
    const views = TestBed.inject(BookingViewService);
    const before = views.forProperty('amber')!.versions[0].number;
    const draft = structuredClone(views.forProperty('amber')!.draft);
    draft.floors[0].height += 2;
    views.saveDraft('amber', draft);
    views.publish('amber');
    const after = views.forProperty('amber')!.versions[0];
    expect(after.number).toBe(before + 1);
    expect(after.layout.floors[0].height).toBe(draft.floors[0].height);
  });

  it('escapes names in the voucher', () => {
    const html = voucherHtml(
      { ...upcoming(), guestName: '<img src=x>' },
      'Room',
      properties.byId('marina')!,
    );
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img');
  });
});
