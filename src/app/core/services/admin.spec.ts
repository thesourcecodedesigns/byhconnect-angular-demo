import { TestBed } from '@angular/core/testing';

import { DEMO_ADMIN } from '../data/admin-seed';
import { MockStore } from '../data/mock-store';
import { keptInApp, moneyState } from '../data/money-state';
import type { VendorDetails } from '../models';
import { ActivityService } from './activity.service';
import { PayoutsService } from './payouts.service';
import { PropertiesService } from './properties.service';
import { SessionService } from './session.service';
import { UsersService } from './users.service';
import { VendorsService } from './vendors.service';

const NEW: VendorDetails = {
  businessName: 'Hill Inn',
  ownerName: 'Tara Jose',
  ownerEmail: 'Tara@hill.example',
  mobile: '+91 90000 00099',
  city: 'Munnar',
  kinds: ['stay'],
  note: '',
};
const TARA = 'tara@hill.example';

describe('super admin', () => {
  let session: SessionService;
  let vendors: VendorsService;
  let users: UsersService;
  let payouts: PayoutsService;
  let activity: ActivityService;
  let properties: PropertiesService;

  const admin = () => session.signInAdmin(DEMO_ADMIN.email, DEMO_ADMIN.password);

  beforeEach(() => {
    localStorage.clear();
    session = TestBed.inject(SessionService);
    vendors = TestBed.inject(VendorsService);
    users = TestBed.inject(UsersService);
    payouts = TestBed.inject(PayoutsService);
    activity = TestBed.inject(ActivityService);
    properties = TestBed.inject(PropertiesService);
    admin();
  });

  it('needs the right password, and records a wrong one', () => {
    session.signOut();
    expect(session.signInAdmin(DEMO_ADMIN.email, 'wrong')).not.toBeNull();
    expect(session.account()).toBeNull();
    expect(activity.all()[0]).toMatchObject({ failed: true, email: DEMO_ADMIN.email });
    expect(session.signInAdmin('anjali@marina.example', DEMO_ADMIN.password)).not.toBeNull();
    expect(session.signIn(DEMO_ADMIN.email)).not.toBeNull();
    expect(session.account()).toBeNull();
  });

  it('lets a new business sign in only after approval', () => {
    session.signOut();
    vendors.register(NEW);
    expect(session.signIn(TARA)).toContain('waiting for approval');
    expect(vendors.emailProblem(NEW.ownerEmail)).not.toBeNull();
    admin();
    const vendor = vendors.all().find((v) => v.ownerEmail === TARA)!;
    vendors.approve(vendor.id);
    session.signOut();
    expect(session.signIn(TARA)).toBeNull();
    const id = properties.create({
      type: 'Homestay',
      kind: 'stay',
      listingChoice: 'entire',
      externalLink: '',
    });
    expect(properties.byId(id)!.vendorId).toBe(vendor.id);
  });

  it('suspends live listings and brings only those back', () => {
    vendors.suspend('v-harbour', 'Checks');
    vendors.restore('v-harbour');
    expect(properties.byId('harbour')!.status).toBe('suspended');
    vendors.suspend('v-palm', 'Checks');
    expect(properties.byId('kovalam')!.status).toBe('suspended');
    vendors.restore('v-palm');
    expect(properties.byId('kovalam')!.status).toBe('live');
  });

  it('does not remove a vendor while bookings are open', () => {
    expect(vendors.remove('v-marina', 'Closing')).toBeGreaterThan(0);
    expect(vendors.byId('v-marina')!.status).toBe('active');
  });

  it('ends sign-in for a removed vendor until it is restored', () => {
    expect(vendors.remove('v-harbour', 'Closed')).toBe(0);
    session.signOut();
    expect(session.signIn('leena@guesthouse.example')).toContain('turned off');
    vendors.restore('v-harbour');
    expect(session.signIn('leena@guesthouse.example')).toBeNull();
  });

  it('switches a feature for one vendor only', () => {
    vendors.setFeature('v-marina', 'reviews', false);
    session.signOut();
    session.signIn('anjali@marina.example');
    expect(session.hasFeature('reviews')).toBe(false);
    session.signOut();
    session.signIn('suresh@kovalampalm.example');
    expect(session.hasFeature('reviews')).toBe(true);
  });

  it('protects the signed-in admin, business owners and the only owner of a property', () => {
    for (const email of [DEMO_ADMIN.email, 'anjali@marina.example']) {
      const user = users.byEmail(email)!;
      expect(users.removeProblem(user)).not.toBeNull();
      users.remove(user);
      expect(users.byEmail(email)).toBeDefined();
    }
    users.setOff(users.byEmail(DEMO_ADMIN.email)!, true);
    expect(session.isAdmin()).toBe(true);
  });

  it('stops a person whose sign-in is off', () => {
    users.setOff(users.byEmail('rahul@marina.example')!, true);
    session.signOut();
    expect(session.signIn('rahul@marina.example')).toContain('turned off');
  });

  it('pays out what is owed after commission and GST, once', () => {
    const line = payouts.balanceOf('marina')!;
    const owed = TestBed.inject(MockStore)
      .select('bookings')()
      .filter((b) => b.propertyId === 'marina' && moneyState(b) === 'owed')
      .reduce((sum, b) => sum + keptInApp(b), 0);
    const { paid, topUp, commission, gst } = line.sums.owed;
    expect(paid).toBe(owed);
    expect(commission).toBeGreaterThan(0);
    expect(line.toPay).toBe(paid + topUp - commission - gst);
    const before = payouts.totals();
    expect(payouts.record('marina', 'UTR1')!.amount).toBe(line.toPay);
    expect(payouts.record('marina', 'UTR2')).toBeNull();
    expect(payouts.totals().paidOut).toBe(before.paidOut + line.toPay);
    expect(payouts.totals().toPay).toBe(before.toPay - line.toPay);
    expect(payouts.totals().earned).toBe(before.earned);
  });

  it('matches every payout to its bookings', () => {
    const bookings = TestBed.inject(MockStore).select('bookings')();
    expect(payouts.payouts().length).toBeGreaterThan(0);
    for (const p of payouts.payouts()) {
      const covered = bookings.filter((b) => b.payoutId === p.id);
      expect(covered.length).toBe(p.bookings);
      expect(covered.reduce((sum, b) => sum + keptInApp(b), 0)).toBe(p.paid);
      expect(p.amount).toBe(p.paid + p.topUp - p.commission - p.gst - p.takenBack);
    }
  });
});
