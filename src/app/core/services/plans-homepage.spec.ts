import { TestBed } from '@angular/core/testing';

import { DEMO_ADMIN } from '../data/admin-seed';
import { tryCoupon } from '../data/homepage';
import { addDays, today } from '../dates';
import type { Coupon } from '../models';
import { AnnouncementsService } from './announcements.service';
import { HomepageService } from './homepage.service';
import { PlansService } from './plans.service';
import { SessionService } from './session.service';
import { VendorsService } from './vendors.service';

const SURESH = 'suresh@kovalampalm.example';
const MATHEW = 'mathew@cloudridge.example';

describe('vendor plans', () => {
  let session: SessionService;
  let plans: PlansService;
  let vendors: VendorsService;
  const admin = () => session.signInAdmin(DEMO_ADMIN.email, DEMO_ADMIN.password);
  const partner = (email: string) => {
    session.signOut();
    expect(session.signIn(email)).toBeNull();
  };

  beforeEach(() => {
    localStorage.clear();
    session = TestBed.inject(SessionService);
    plans = TestBed.inject(PlansService);
    vendors = TestBed.inject(VendorsService);
    admin();
  });

  it('switches on what the plan includes, and clears switches made by hand', () => {
    vendors.setFeature('v-palm', 'reviews', false);
    plans.assign('v-palm', 'growth');
    partner(SURESH);
    expect(session.hasFeature('promotions')).toBe(true);
    expect(session.hasFeature('reviews')).toBe(true);
    expect(session.hasFeature('events')).toBe(false);
    expect(TestBed.inject(AnnouncementsService).unread()[0].title).toContain('Growth');
  });

  it('keeps a switch made by hand when the plan itself changes', () => {
    const starter = plans.byId('starter')!;
    plans.save({ ...starter, features: ['messages', 'promotions'] });
    partner(SURESH);
    expect(session.hasFeature('promotions')).toBe(true);
    expect(session.hasFeature('reviews')).toBe(false);
    // Switched on by hand in the sample data.
    expect(session.hasFeature('performance')).toBe(true);
  });

  it('ends the exception when a switch goes back to the plan', () => {
    vendors.setFeature('v-palm', 'performance', false);
    expect(vendors.byId('v-palm')!.featureOverrides).toEqual({});
  });

  it('starts new vendors on the default plan', () => {
    plans.setDefault('growth');
    const id = vendors.add({
      businessName: 'Hill Inn',
      ownerName: 'Tara Jose',
      ownerEmail: 'tara@hill.example',
      mobile: '+91 90000 00099',
      city: 'Munnar',
      kinds: ['stay'],
      note: '',
    });
    expect(vendors.byId(id)!.planId).toBe('growth');
  });

  it('changes nothing for a request until it is approved', () => {
    plans.decline('v-highrange', 'Not now');
    partner(MATHEW);
    plans.request('premium');
    expect(session.hasFeature('ai-descriptions')).toBe(false);
    expect(plans.requests().map((v) => v.id)).toEqual(['v-highrange']);
    session.signOut();
    admin();
    plans.assign('v-highrange', 'premium');
    expect(plans.requests()).toEqual([]);
    partner(MATHEW);
    expect(session.hasFeature('ai-descriptions')).toBe(true);
  });

  it('lets only the owner of the business ask', () => {
    partner('rahul@marina.example');
    plans.request('starter');
    expect(vendors.byId('v-marina')!.planRequest).toBeNull();
  });

  it('keeps the default plan and plans in use', () => {
    for (const id of ['starter', 'growth']) {
      expect(plans.removeProblem(id)).not.toBeNull();
      plans.remove(id);
      expect(plans.byId(id)).toBeDefined();
    }
    plans.assign('v-marina', 'growth');
    plans.remove('premium');
    expect(plans.byId('premium')).toBeUndefined();
    expect(vendors.byId('v-highrange')!.planRequest).toBeNull();
  });

  it('refuses a plan with a bad price or a name already taken', () => {
    const plan = {
      id: '',
      name: 'Basic',
      summary: '',
      price: 100,
      features: ['messages' as const],
    };
    expect(plans.problem(plan)).toBeNull();
    expect(plans.problem({ ...plan, price: NaN })).not.toBeNull();
    expect(plans.problem({ ...plan, price: -1 })).not.toBeNull();
    expect(plans.problem({ ...plan, name: ' premium ' })).not.toBeNull();
    expect(plans.problem({ ...plan, features: [] })).not.toBeNull();
  });
});

describe('homepage', () => {
  let home: HomepageService;
  const day = today();

  beforeEach(() => {
    localStorage.clear();
    TestBed.inject(SessionService).signInAdmin(DEMO_ADMIN.email, DEMO_ADMIN.password);
    home = TestBed.inject(HomepageService);
  });

  const names = (on: string) => home.shownOn(on).listings.map((l) => l.property.id);
  const code = (c: string) => home.coupons().find((x) => x.code === c)!;

  it('shows live listings in order, on their days only', () => {
    expect(names(day)).toEqual(['marina', 'kovalam', 'amber']);
    expect(names(addDays(day, 6))).toEqual(['marina', 'kovalam', 'amber', 'highrange']);
    home.moveFeatured('ft-kovalam', -1);
    expect(names(day)).toEqual(['kovalam', 'marina', 'amber']);
    TestBed.inject(VendorsService).suspend('v-palm', 'Checks');
    expect(names(day)).toEqual(['marina', 'amber']);
    expect(home.featureProblem({ propertyId: 'harbour', from: day, to: '' })).not.toBeNull();
    expect(home.featureProblem({ propertyId: 'marina', from: day, to: '' })).not.toBeNull();
  });

  it('hides a banner while its coupon does not work', () => {
    const ids = () => home.shownOn(day).banners.map((b) => b.id);
    expect(ids()).toEqual(['bn-welcome', 'bn-halls', 'bn-movies']);
    home.pauseCoupon(code('WELCOME15'), true);
    expect(ids()).toEqual(['bn-halls', 'bn-movies']);
  });

  it('works out the discount, and says why a code is refused', () => {
    const order = { kind: 'stay' as const, amount: 4000, day, usedByGuest: 0 };
    const welcome = code('WELCOME15');
    expect(tryCoupon(welcome, order)).toEqual({ off: 600 });
    expect(tryCoupon(welcome, { ...order, amount: 9000 })).toEqual({ off: 750 });
    for (const bad of [{ amount: 1999 }, { kind: 'hall' as const }, { usedByGuest: 1 }])
      expect(tryCoupon(welcome, { ...order, ...bad })).toHaveProperty('problem');
    expect(tryCoupon(code('MONSOON10'), order)).toHaveProperty('problem');
    // A fixed amount never makes the price negative.
    expect(tryCoupon(code('SORRY500'), { ...order, amount: 200 })).toEqual({ off: 200 });
    const full: Coupon = { ...welcome, totalUses: 38 };
    expect(tryCoupon(full, order)).toHaveProperty('problem');
  });

  it('creates coupons with their own code, and never changes a used code', () => {
    const fresh = { ...home.newCoupon(), code: 'summer20', title: 'Summer', value: 20 };
    expect(home.couponProblem({ ...fresh, code: 'welcome15' })).not.toBeNull();
    expect(home.couponProblem({ ...fresh, value: 95 })).not.toBeNull();
    expect(home.couponProblem({ ...fresh, to: addDays(day, -1) })).not.toBeNull();
    home.saveCoupon(fresh);
    expect(code('SUMMER20')).toMatchObject({ value: 20, used: 0 });
    const used = code('WELCOME15');
    home.saveCoupon({ ...used, code: 'OTHER', value: 12 });
    expect(code('WELCOME15')).toMatchObject({ id: used.id, value: 12, used: 38 });
    home.removeCoupon(used);
    expect(code('WELCOME15')).toBeDefined();
    home.removeCoupon(code('SUMMER20'));
    expect(code('SUMMER20')).toBeUndefined();
  });
});
