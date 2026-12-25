import { Injectable, computed, inject } from '@angular/core';

import { couponState, showState } from '../data/homepage';
import { BANNER_IMAGES } from '../data/homepage-seed';
import { MockStore } from '../data/mock-store';
import { offerPrice, promotionOn } from '../data/price';
import { shownRating } from '../data/ratings';
import { isSeated } from '../data/reference.data';
import { addDays, today } from '../dates';
import { newId } from '../ids';
import type { Banner, Coupon, FeaturedListing, Property, Schedule } from '../models';
import { ActivityService } from './activity.service';

const move = <T extends { id: string }>(list: T[], id: string, by: 1 | -1): T[] => {
  const from = list.findIndex((x) => x.id === id);
  const to = from + by;
  if (from < 0 || to < 0 || to >= list.length) return list;
  const out = [...list];
  [out[from], out[to]] = [out[to], out[from]];
  return out;
};

const datesProblem = (s: Schedule): string | null =>
  !s.from
    ? 'Choose the first day.'
    : s.to && s.to < s.from
      ? 'The last day must be on or after the first day.'
      : null;

const whole = (n: number, least: number): boolean => Number.isInteger(n) && n >= least;

/** What the guest app shows on its homepage, and the codes that work in every booking. */
@Injectable({ providedIn: 'root' })
export class HomepageService {
  private readonly store = inject(MockStore);
  private readonly activity = inject(ActivityService);
  private readonly homepage = this.store.select('homepage');
  private readonly properties = this.store.select('properties');
  private readonly reviews = this.store.select('reviews');
  private readonly views = this.store.select('views');
  private readonly seatMaps = this.store.select('seatMaps');
  private readonly promotions = this.store.select('promotions');

  readonly banners = computed(() => this.homepage().banners);
  readonly featured = computed(() => this.homepage().featured);
  readonly coupons = this.store.select('coupons');

  readonly liveListings = computed(() =>
    this.properties()
      .filter((p) => p.status === 'live')
      .sort((a, b) => a.name.localeCompare(b.name)),
  );

  listing(id: string): Property | undefined {
    return this.properties().find((p) => p.id === id);
  }

  /** Everything a guest sees on the homepage on one day, in order. */
  shownOn(day: string) {
    return {
      banners: this.banners().filter(
        (b) => showState(b, day) === 'running' && !this.targetProblem(b, day),
      ),
      coupons: this.coupons().filter((c) => c.onHomepage && couponState(c, day) === 'running'),
      listings: this.featured()
        .filter((f) => showState(f, day) === 'running')
        .map((f) => this.listing(f.propertyId))
        .filter((p) => p?.status === 'live')
        .map((p) => ({
          property: p!,
          rating: shownRating(p!, this.reviews()).rating,
          price: this.priceFrom(p!),
        })),
    };
  }

  // Banners -----------------------------------------------------------

  /** Why guests do not see a banner that is otherwise running: what it opens is not available. */
  targetProblem(b: Banner, day: string): string | null {
    const t = b.target;
    if (t.to === 'listing')
      return this.listing(t.propertyId)?.status === 'live' ? null : 'its listing is offline';
    if (t.to === 'coupon') {
      const coupon = this.coupons().find((c) => c.id === t.couponId);
      return coupon && couponState(coupon, day) === 'running' ? null : 'its coupon is not running';
    }
    return null;
  }

  newBanner(): Banner {
    const from = today();
    return {
      id: '',
      title: '',
      text: '',
      image: BANNER_IMAGES[0].src,
      target: { to: 'none' },
      from,
      to: addDays(from, 30),
      paused: false,
    };
  }

  bannerProblem(b: Banner): string | null {
    if (!b.title.trim()) return 'Give the banner a title.';
    if (b.target.to === 'listing' && !b.target.propertyId)
      return 'Choose the listing that the banner opens.';
    if (b.target.to === 'coupon' && !b.target.couponId)
      return 'Choose the coupon that the banner shows.';
    return datesProblem(b);
  }

  /** Adds the banner at the end when it has no id. */
  saveBanner(b: Banner): void {
    if (this.bannerProblem(b)) return;
    const banner = { ...b, title: b.title.trim(), text: b.text.trim() };
    this.changeBanners((list) =>
      b.id
        ? list.map((x) => (x.id === b.id ? banner : x))
        : [...list, { ...banner, id: newId('bn') }],
    );
    this.log(`${b.id ? 'Changed' : 'Added'} the banner “${banner.title}”`);
  }

  pauseBanner(b: Banner, paused: boolean): void {
    this.changeBanners((list) => list.map((x) => (x.id === b.id ? { ...x, paused } : x)));
    this.log(`${paused ? 'Paused' : 'Resumed'} the banner “${b.title}”`);
  }

  moveBanner(id: string, by: 1 | -1): void {
    this.changeBanners((list) => move(list, id, by));
  }

  removeBanner(b: Banner): void {
    this.changeBanners((list) => list.filter((x) => x.id !== b.id));
    this.log(`Deleted the banner “${b.title}”`);
  }

  // Featured listings -------------------------------------------------

  featureProblem(f: Omit<FeaturedListing, 'id'>): string | null {
    if (this.listing(f.propertyId)?.status !== 'live') return 'Choose a live listing.';
    if (this.featured().some((x) => x.propertyId === f.propertyId))
      return 'This listing is already on the list.';
    return datesProblem(f);
  }

  addFeatured(f: Omit<FeaturedListing, 'id'>): void {
    if (this.featureProblem(f)) return;
    this.changeFeatured((list) => [...list, { ...f, id: newId('ft') }]);
    this.activity.logFor(f.propertyId, 'homepage', 'Featured {name} on the homepage');
  }

  moveFeatured(id: string, by: 1 | -1): void {
    this.changeFeatured((list) => move(list, id, by));
  }

  removeFeatured(f: FeaturedListing): void {
    this.changeFeatured((list) => list.filter((x) => x.id !== f.id));
    this.activity.logFor(f.propertyId, 'homepage', 'Took {name} off the homepage');
  }

  // Coupons -----------------------------------------------------------

  newCoupon(): Coupon {
    const from = today();
    return {
      id: '',
      code: '',
      title: '',
      type: 'percent',
      value: 10,
      maxDiscount: 500,
      minSpend: 0,
      kinds: [],
      from,
      to: addDays(from, 30),
      totalUses: null,
      usesPerGuest: 1,
      onHomepage: false,
      paused: false,
      used: 0,
      given: 0,
    };
  }

  couponProblem(c: Coupon): string | null {
    const code = c.code.trim().toUpperCase();
    if (!/^[A-Z0-9]{4,20}$/.test(code)) return 'Enter a code of 4 to 20 letters and numbers.';
    if (this.coupons().some((x) => x.id !== c.id && x.code === code))
      return 'Another coupon has this code.';
    if (!c.title.trim()) return 'Give the coupon a title.';
    if (!whole(c.value, 1)) return 'Enter the discount as a whole number.';
    if (c.type === 'percent' && c.value > 90) return 'The discount can be 90% at most.';
    if (c.type === 'percent' && c.maxDiscount !== null && !whole(c.maxDiscount, 1))
      return 'Enter the most it can take off, in whole rupees, or leave it empty.';
    if (!whole(c.minSpend, 0)) return 'Enter the smallest booking in whole rupees, or 0.';
    if (!whole(c.usesPerGuest, 1)) return 'Each guest needs at least one use.';
    if (c.totalUses !== null && !whole(c.totalUses, Math.max(1, c.used)))
      return c.used
        ? `It has been used ${c.used} times already, so the limit cannot be lower.`
        : 'Enter the total uses as a whole number, or leave it empty.';
    return datesProblem(c);
  }

  /** A code that guests have used cannot change. Everything else applies to new bookings. */
  saveCoupon(c: Coupon): void {
    if (this.couponProblem(c)) return;
    const old = this.coupons().find((x) => x.id === c.id);
    const coupon: Coupon = {
      ...c,
      code: old?.used ? old.code : c.code.trim().toUpperCase(),
      title: c.title.trim(),
      maxDiscount: c.type === 'percent' ? c.maxDiscount : null,
      used: old?.used ?? 0,
      given: old?.given ?? 0,
    };
    this.store.update('coupons', (list) =>
      old
        ? list.map((x) => (x.id === c.id ? coupon : x))
        : [{ ...coupon, id: newId('cp') }, ...list],
    );
    this.log(`${old ? 'Changed' : 'Created'} the coupon ${coupon.code}`);
  }

  pauseCoupon(c: Coupon, paused: boolean): void {
    this.store.update('coupons', (list) => list.map((x) => (x.id === c.id ? { ...x, paused } : x)));
    this.log(`${paused ? 'Paused' : 'Resumed'} the coupon ${c.code}`);
  }

  /** Only a coupon nobody has used. The others stay for the records and can be paused. */
  removeCoupon(c: Coupon): void {
    if (c.used) return;
    this.store.update('coupons', (list) => list.filter((x) => x.id !== c.id));
    this.log(`Deleted the coupon ${c.code}`);
  }

  /** The lowest usual price, or null when none is set yet. */
  private priceFrom(p: Property): { amount: number; per: string } | null {
    const [list, per] =
      p.kind === 'stay'
        ? [p.roomTypes.map((r) => r.basePrice), 'a night']
        : p.kind === 'restaurant'
          ? [[p.dining.pricePerPerson], 'a person']
          : isSeated(p.kind)
            ? [
                this.seatMaps()
                  .filter((m) => m.propertyId === p.id)
                  .flatMap((m) => Object.values(m.prices ?? {})),
                'a ticket',
              ]
            : [
                Object.values(this.views().find((v) => v.propertyId === p.id)?.dayRates ?? {}),
                'a day',
              ];
    const prices = list.filter((n) => n > 0);
    // Today's offer, as on the listing. For a restaurant this is a guide price and stays as it is.
    const offer = p.kind === 'restaurant' ? null : promotionOn(this.promotions(), p.id, today());
    return prices.length ? { amount: offerPrice(Math.min(...prices), offer), per } : null;
  }

  private changeBanners(fn: (list: Banner[]) => Banner[]): void {
    this.store.update('homepage', (h) => ({ ...h, banners: fn(h.banners) }));
  }

  private changeFeatured(fn: (list: FeaturedListing[]) => FeaturedListing[]): void {
    this.store.update('homepage', (h) => ({ ...h, featured: fn(h.featured) }));
  }

  private log(text: string): void {
    this.activity.log('homepage', text);
  }
}
