import { TestBed } from '@angular/core/testing';

import { DEMO_ADMIN } from '../data/admin-seed';
import { expiringDocuments, expiryText } from '../data/documents';
import { MockStore } from '../data/mock-store';
import { DEMO_GUEST } from '../data/oversight-seed';
import { shownRating } from '../data/ratings';
import { addDays, today } from '../dates';
import { ActivityService } from './activity.service';
import { AnnouncementsService } from './announcements.service';
import { BookingsService } from './bookings.service';
import { DocumentsService } from './documents.service';
import { EngagementService } from './engagement.service';
import { GuestsService } from './guests.service';
import { PropertiesService } from './properties.service';
import { ReviewsService } from './reviews.service';
import { SessionService } from './session.service';
import { SettingsService } from './settings.service';
import { type SpaceRequest, SpacesService } from './spaces.service';

const ANJALI = 'anjali@marina.example';

describe('super admin oversight', () => {
  let store: MockStore;
  let session: SessionService;
  let activity: ActivityService;
  let properties: PropertiesService;

  const admin = () => session.signInAdmin(DEMO_ADMIN.email, DEMO_ADMIN.password);
  const partner = (email: string, propertyId: string) => {
    session.signIn(email);
    session.openProperty(propertyId);
  };

  beforeEach(() => {
    localStorage.clear();
    store = TestBed.inject(MockStore);
    session = TestBed.inject(SessionService);
    activity = TestBed.inject(ActivityService);
    properties = TestBed.inject(PropertiesService);
    admin();
  });

  describe('guests', () => {
    let guests: GuestsService;
    beforeEach(() => (guests = TestBed.inject(GuestsService)));

    it('gives every booking and review a guest account', () => {
      const ids = new Set(guests.all().map((g) => g.id));
      expect(ids.size).toBe(guests.all().length);
      expect(
        store
          .select('bookings')()
          .filter((b) => !ids.has(b.guestId)),
      ).toEqual([]);
      expect(
        store
          .select('reviews')()
          .filter((r) => !ids.has(r.guestId)),
      ).toEqual([]);
    });

    it('lists guests with warning signs until they are blocked', () => {
      const ids = () => guests.toCheck().map((r) => r.guest.id);
      expect(ids()).toEqual(expect.arrayContaining(['g-absent', 'g-rude', 'g-fake']));
      expect(ids()).not.toContain('g-blocked');
      guests.block('g-absent', 'Keeps missing bookings');
      expect(ids()).not.toContain('g-absent');
      expect(activity.all()[0].text).toContain('Rakesh Nambiar: Keeps missing bookings');
    });

    it('stops new bookings by a blocked guest and keeps the ones already made', () => {
      const spaces = TestBed.inject(SpacesService);
      const hall = properties.all().find((p) => p.kind === 'hall')!;
      const request: SpaceRequest = {
        propertyId: hall.id,
        spaceId: `${hall.id}-main-hall`,
        date: addDays(today(), 200),
        time: '10:00',
        duration: '4-hours',
        guests: 20,
      };
      const before = store.select('bookings')().length;
      guests.block(DEMO_GUEST.id, 'Suspected fraud');
      expect(spaces.book(request)).toEqual({ problem: expect.stringContaining('blocked') });
      expect(store.select('bookings')().length).toBe(before);
      guests.unblock(DEMO_GUEST.id);
      expect(spaces.book(request)).toHaveProperty('bookingId');
    });
  });

  describe('settings', () => {
    let settings: SettingsService;
    beforeEach(() => (settings = TestBed.inject(SettingsService)));

    it('starts with the ₹200 hold and the 2-hour limits', () => {
      expect(settings.all()).toMatchObject({ tableHold: 200, acceptHours: 2, payHours: 2 });
    });

    it('refuses limits out of range and records the ones it saves', () => {
      expect(settings.limitProblem('tableHold', 0)).not.toBeNull();
      expect(settings.limitProblem('acceptHours', 1.5)).not.toBeNull();
      expect(settings.limitProblem('acceptHours', NaN)).not.toBeNull();
      settings.setLimits({ tableHold: 300, acceptHours: 0, payHours: 2, alertDays: 30 });
      expect(settings.all()).toMatchObject({ tableHold: 300, acceptHours: 2 });
      expect(activity.all()[0].text).toBe('Set the table hold to ₹300');
    });

    it('gives the guest the new time to pay', () => {
      const bookings = TestBed.inject(BookingsService);
      const waiting = store
        .select('bookings')()
        .find((b) => b.status === 'awaiting' && b.payment === 'prepaid')!;
      settings.setLimits({ tableHold: 200, acceptHours: 2, payHours: 5, alertDays: 30 });
      partner(ANJALI, waiting.propertyId);
      bookings.accept(waiting.id);
      const after = store
        .select('bookings')()
        .find((b) => b.id === waiting.id)!;
      const hours = (Date.parse(after.expiresAt!) - Date.now()) / 3_600_000;
      expect(hours).toBeCloseTo(5, 1);
    });

    it('keeps the policy a booking was made with', () => {
      const booking = store
        .select('bookings')()
        .find(
          (b) =>
            b.kind === 'stay' &&
            properties.byId(b.propertyId)?.policies.cancellation === 'flexible' &&
            b.createdAt < new Date().toISOString(),
        )!;
      const property = properties.byId(booking.propertyId)!;
      const old = settings.policyOf(property).text;
      const flexible = settings.policies().find((p) => p.id === 'flexible')!;
      expect(settings.savePolicy({ ...flexible, stayHours: 96 })).toBeNull();
      expect(settings.policyOf(property).text).toContain('4 days');
      expect(settings.policyOf(property, booking).text).toBe(old);
    });

    it('checks a policy, and always leaves one to choose', () => {
      const [first] = settings.policies();
      expect(settings.savePolicy({ ...settings.newPolicy(), name: 'strict' })).toContain('already');
      expect(settings.policyProblem({ ...first, hallDays: 5, hallHalfDays: 5 })).not.toBeNull();
      expect(settings.firstPolicy()).toBe('standard');
      expect(settings.setPolicyOn('standard', false)).toBeNull();
      expect(settings.setPolicyOn('flexible', false)).toBeNull();
      expect(settings.firstPolicy()).toBe('moderate');
      expect(settings.setPolicyOn('moderate', false)).toBeNull();
      expect(settings.setPolicyOn('strict', false)).not.toBeNull();
    });

    it('leaves a removed amenity on the listings that show it', () => {
      const p = properties.all().find((x) => x.kind === 'stay' && x.amenities.length)!;
      const [name] = p.amenities;
      settings.removeAmenity('stay', name);
      expect(settings.offered('stay')).not.toContain(name);
      expect(properties.byId(p.id)!.amenities).toContain(name);
      expect(settings.addAmenity('stay', settings.all().amenities.stay[0].group, name)).toBeNull();
      expect(settings.amenityProblem('stay', name.toUpperCase())).not.toBeNull();
    });

    it('deletes only a category that no listing uses', () => {
      expect(settings.addType('stay', 'Hostel', '')).toBeNull();
      expect(settings.addType('hall', ' hostel ', '')).toContain('already');
      expect(settings.types().map((t) => t.type)).toContain('Hostel');
      expect(settings.removeType('Hotel')).toContain('listing');
      expect(settings.all().types.map((t) => t.type)).toContain('Hotel');
      settings.removeType('Hostel');
      expect(settings.all().types.map((t) => t.type)).not.toContain('Hostel');
    });
  });

  describe('documents', () => {
    const restaurant = (fssaiExpires: string) => {
      const p = properties.all().find((x) => x.kind === 'restaurant')!;
      return { ...p, documents: { ...p.documents, fssaiExpires, leased: false } };
    };
    const state = (date: string) => expiringDocuments(restaurant(date), 30)[0];

    it('warns from the first alert day, and calls the last valid day today', () => {
      expect(state(addDays(today(), 31)).state).toBe('ok');
      expect(state(addDays(today(), 30)).state).toBe('soon');
      expect(expiryText(state(today()))).toBe('ends today');
      expect(state(today()).state).toBe('soon');
      expect(state(addDays(today(), -1)).state).toBe('expired');
      expect(state('').state).toBe('missing');
    });

    it('asks for a lease only when the property is rented', () => {
      const p = restaurant(addDays(today(), 90));
      expect(expiringDocuments(p, 30).map((d) => d.type)).toEqual(['fssai']);
      p.documents.leased = true;
      expect(expiringDocuments(p, 30).map((d) => d.type)).toEqual(['fssai', 'lease']);
    });

    it('reminds the vendor with a notice about that document', () => {
      const documents = TestBed.inject(DocumentsService);
      const [first] = documents.alerts();
      expect(documents.remindedAt(first)).toBeNull();
      expect(documents.remind(first)).toBe(true);
      expect(documents.remindedAt(first)).not.toBeNull();
      const [notice] = TestBed.inject(AnnouncementsService).all();
      expect(notice).toMatchObject({ important: true, vendorIds: [first.property.vendorId] });
    });
  });

  describe('reviews', () => {
    let reviews: ReviewsService;
    beforeEach(() => (reviews = TestBed.inject(ReviewsService)));
    const find = (id: string) => reviews.all().find((r) => r.review.id === id)!.review;

    it('leaves a hidden review out of the rating, and puts it back', () => {
      const { review, property } = reviews.reported()[0];
      const rating = () => shownRating(property, store.select('reviews')());
      const before = rating();
      reviews.hide(review.id, 'Spam or advertising');
      expect(rating().count).toBe(before.count - 1);
      expect(rating().rating ?? 5).toBeGreaterThanOrEqual(before.rating!);
      reviews.restore(review.id);
      expect(rating()).toEqual(before);
      expect(reviews.reported().map((r) => r.review.id)).not.toContain(review.id);
    });

    it('takes one report from a vendor for each review', () => {
      const { id } = store
        .select('reviews')()
        .find((r) => r.propertyId === 'marina' && !r.report)!;
      partner(ANJALI, 'marina');
      const vendor = TestBed.inject(EngagementService);
      vendor.reportReview(id, 'Fake or paid for');
      expect(reviews.reported().map((r) => r.review.id)).toContain(id);
      admin();
      reviews.keep(id);
      partner(ANJALI, 'marina');
      vendor.reportReview(id, 'Spam or advertising');
      expect(find(id).report!.reason).toBe('Fake or paid for');
      expect(reviews.reported().map((r) => r.review.id)).not.toContain(id);
    });
  });

  describe('announcements', () => {
    let notices: AnnouncementsService;
    const TEXT = { title: 'Hello', text: 'A notice', important: false };
    beforeEach(() => (notices = TestBed.inject(AnnouncementsService)));

    it('goes to all, one kind or the chosen vendors, but not to those who cannot sign in', () => {
      const all = notices.send(TEXT, { to: 'all' });
      expect(all).toBe(notices.reachable().length);
      expect(all).toBeLessThan(store.select('vendors')().length);
      const halls = notices.recipients({ to: 'kind', kind: 'hall' });
      expect(halls.length).toBeGreaterThan(0);
      expect(halls.every((v) => v.kinds.includes('hall'))).toBe(true);
      expect(notices.send(TEXT, { to: 'chosen', vendorIds: ['v-palm'] })).toBe(1);
      expect(notices.send({ ...TEXT, title: ' ' }, { to: 'all' })).toBe(0);
      expect(notices.send(TEXT, { to: 'chosen', vendorIds: [] })).toBe(0);
    });

    it('is read by each person, and counted once for each vendor', () => {
      notices.send(TEXT, { to: 'chosen', vendorIds: ['v-marina'] });
      const [{ id }] = notices.all();
      const sent = () => notices.all().find((a) => a.id === id)!;
      partner(ANJALI, 'marina');
      expect(notices.unread().map((a) => a.id)).toContain(id);
      notices.markRead(id);
      notices.markRead(id);
      expect(notices.unread().map((a) => a.id)).not.toContain(id);
      expect(sent().readBy).toHaveLength(1);
      partner('rahul@marina.example', 'marina');
      expect(notices.unread().map((a) => a.id)).toContain(id);
      notices.markRead(id);
      expect(notices.readCount(sent())).toBe(1);
      partner('suresh@kovalampalm.example', 'kovalam');
      expect(notices.mine().map((a) => a.id)).not.toContain(id);
    });

    it('disappears for vendors when it is withdrawn', () => {
      notices.send(TEXT, { to: 'all' });
      notices.withdraw(notices.all()[0].id);
      partner(ANJALI, 'marina');
      expect(notices.mine().some((a) => a.title === TEXT.title)).toBe(false);
    });
  });
});
