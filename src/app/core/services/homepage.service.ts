import { Injectable, computed, inject } from '@angular/core';

import { couponState, showState } from '../data/homepage';
import { BANNER_IMAGES } from '../data/homepage-seed';
import { MockStore } from '../data/mock-store';
import { offerPrice, promotionOn } from '../data/price';
import { shownRating } from '../data/ratings';
import { isSeated } from '../data/reference.data';
import { addDays, today } from '../dates';
import { newId } from '../ids';
import { TILES_PER_TAB, matchesRule, ruleInfo } from '../data/search-rules';
import type {
  Banner,
  CategoryTile,
  Coupon,
  FeaturedListing,
  PopularArea,
  Property,
  PropertyKind,
  QuickTag,
  Schedule,
  SearchRule,
} from '../models';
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
    ? $localize`Choose the first day.`
    : s.to && s.to < s.from
      ? $localize`The last day must be on or after the first day.`
      : null;

const same = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

export type SearchList = 'tiles' | 'tags' | 'areas';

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
      tiles: this.tiles().filter((t) => t.on),
      areas: this.areas().filter((a) => a.on && this.inArea(a)),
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

  // Tiles, quick tags and popular areas -------------------------------

  readonly tiles = computed(() => this.homepage().tiles);
  readonly tags = computed(() => this.homepage().tags);
  readonly areas = computed(() => this.homepage().areas);

  /** How many live listings a guest finds. A tag works in every tab, so it has no kind. */
  found(rule: SearchRule, kind: PropertyKind | null): number {
    return this.liveListings().filter(
      (p) =>
        (!kind || p.kind === kind) &&
        matchesRule(rule, p, {
          rating: shownRating(p, this.reviews()).rating,
          offer: !!promotionOn(this.promotions(), p.id, today()),
        }),
    ).length;
  }

  inArea(a: Pick<PopularArea, 'area' | 'city'>): number {
    return this.liveListings().filter(
      (p) => same(p.location.locality, a.area) && p.location.city === a.city,
    ).length;
  }

  private ruleProblem(rule: SearchRule): string | null {
    return ruleInfo(rule.by).value && !rule.value ? $localize`Choose what it should find.` : null;
  }

  tileProblem(t: CategoryTile): string | null {
    if (!t.label.trim()) return $localize`Give the tile a name.`;
    const others = this.tiles().filter((x) => x.tab === t.tab && x.id !== t.id);
    if (others.some((x) => same(x.label, t.label)))
      return $localize`This tab already has that name.`;
    if (t.on && others.filter((x) => x.on).length >= TILES_PER_TAB)
      return $localize`Guests see ${TILES_PER_TAB}:TILES_PER_TAB: tiles under each tab. Switch another one off first.`;
    return this.ruleProblem(t.rule);
  }

  /** Adds the tile at the end when it has no id. */
  saveTile(t: CategoryTile): string | null {
    const problem = this.tileProblem(t);
    if (problem) return problem;
    this.changeList('tiles', { ...t, label: t.label.trim() }, 'tile');
    this.log(
      $localize`${t.id ? $localize`Changed` : $localize`Added`}:word: the search tile “${t.label.trim()}:label:”`,
    );
    return null;
  }

  tagProblem(t: QuickTag): string | null {
    if (!t.label.trim()) return $localize`Give the tag a name.`;
    if (this.tags().some((x) => x.id !== t.id && same(x.label, t.label)))
      return $localize`Another tag has that name.`;
    return this.ruleProblem(t.rule);
  }

  saveTag(t: QuickTag): string | null {
    const problem = this.tagProblem(t);
    if (problem) return problem;
    this.changeList('tags', { ...t, label: t.label.trim() }, 'tag');
    this.log(
      $localize`${t.id ? $localize`Changed` : $localize`Added`}:word: the quick tag “${t.label.trim()}:label:”`,
    );
    return null;
  }

  areaProblem(a: PopularArea): string | null {
    if (!a.area.trim() || !a.city) return $localize`Enter the area and choose its city.`;
    return this.areas().some((x) => x.id !== a.id && x.city === a.city && same(x.area, a.area))
      ? $localize`This area is already on the list.`
      : null;
  }

  saveArea(a: PopularArea): string | null {
    const problem = this.areaProblem(a);
    if (problem) return problem;
    this.changeList('areas', { ...a, area: a.area.trim() }, 'area');
    this.log(
      $localize`${a.id ? $localize`Changed` : $localize`Added`}:word: the popular area ${a.area.trim()}:area:, ${a.city}:city:`,
    );
    return null;
  }

  /** Tiles move only among the tiles of their own tab. */
  moveIn(list: SearchList, id: string, by: 1 | -1): void {
    this.store.update('homepage', (h) => {
      if (list !== 'tiles') return { ...h, [list]: move<{ id: string }>(h[list], id, by) };
      const tab = h.tiles.find((t) => t.id === id)?.tab;
      const own = move(
        h.tiles.filter((t) => t.tab === tab),
        id,
        by,
      );
      return { ...h, tiles: [...h.tiles.filter((t) => t.tab !== tab), ...own] };
    });
  }

  removeFrom(list: SearchList, id: string, name: string): void {
    this.store.update('homepage', (h) => ({
      ...h,
      [list]: (h[list] as { id: string }[]).filter((x) => x.id !== id),
    }));
    this.log($localize`Deleted “${name}:name:” from the app’s search`);
  }

  private changeList<T extends { id: string }>(list: SearchList, item: T, prefix: string): void {
    this.store.update('homepage', (h) => {
      const all = h[list] as unknown as T[];
      return {
        ...h,
        [list]: item.id
          ? all.map((x) => (x.id === item.id ? item : x))
          : [...all, { ...item, id: newId(prefix) }],
      };
    });
  }

  // Banners -----------------------------------------------------------

  /** Why guests do not see a banner that is otherwise running: what it opens is not available. */
  targetProblem(b: Banner, day: string): string | null {
    const t = b.target;
    if (t.to === 'listing')
      return this.listing(t.propertyId)?.status === 'live'
        ? null
        : $localize`its listing is offline`;
    if (t.to === 'coupon') {
      const coupon = this.coupons().find((c) => c.id === t.couponId);
      return coupon && couponState(coupon, day) === 'running'
        ? null
        : $localize`its coupon is not running`;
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
    if (!b.title.trim()) return $localize`Give the banner a title.`;
    if (b.target.to === 'listing' && !b.target.propertyId)
      return $localize`Choose the listing that the banner opens.`;
    if (b.target.to === 'coupon' && !b.target.couponId)
      return $localize`Choose the coupon that the banner shows.`;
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
    this.log(
      $localize`${b.id ? $localize`Changed` : $localize`Added`}:word: the banner “${banner.title}:title:”`,
    );
  }

  pauseBanner(b: Banner, paused: boolean): void {
    this.changeBanners((list) => list.map((x) => (x.id === b.id ? { ...x, paused } : x)));
    this.log(
      $localize`${paused ? $localize`Paused` : $localize`Resumed`}:word: the banner “${b.title}:title:”`,
    );
  }

  moveBanner(id: string, by: 1 | -1): void {
    this.changeBanners((list) => move(list, id, by));
  }

  removeBanner(b: Banner): void {
    this.changeBanners((list) => list.filter((x) => x.id !== b.id));
    this.log($localize`Deleted the banner “${b.title}:title:”`);
  }

  // Featured listings -------------------------------------------------

  featureProblem(f: Omit<FeaturedListing, 'id'>): string | null {
    if (this.listing(f.propertyId)?.status !== 'live') return $localize`Choose a live listing.`;
    if (this.featured().some((x) => x.propertyId === f.propertyId))
      return $localize`This listing is already on the list.`;
    return datesProblem(f);
  }

  addFeatured(f: Omit<FeaturedListing, 'id'>): void {
    if (this.featureProblem(f)) return;
    this.changeFeatured((list) => [...list, { ...f, id: newId('ft') }]);
    this.activity.logFor(f.propertyId, 'homepage', $localize`Featured {name} on the homepage`);
  }

  moveFeatured(id: string, by: 1 | -1): void {
    this.changeFeatured((list) => move(list, id, by));
  }

  removeFeatured(f: FeaturedListing): void {
    this.changeFeatured((list) => list.filter((x) => x.id !== f.id));
    this.activity.logFor(f.propertyId, 'homepage', $localize`Took {name} off the homepage`);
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
    if (!/^[A-Z0-9]{4,20}$/.test(code))
      return $localize`Enter a code of 4 to 20 letters and numbers.`;
    if (this.coupons().some((x) => x.id !== c.id && x.code === code))
      return $localize`Another coupon has this code.`;
    if (!c.title.trim()) return $localize`Give the coupon a title.`;
    if (!whole(c.value, 1)) return $localize`Enter the discount as a whole number.`;
    if (c.type === 'percent' && c.value > 90) return $localize`The discount can be 90% at most.`;
    if (c.type === 'percent' && c.maxDiscount !== null && !whole(c.maxDiscount, 1))
      return $localize`Enter the most it can take off, in whole rupees, or leave it empty.`;
    if (!whole(c.minSpend, 0)) return $localize`Enter the smallest booking in whole rupees, or 0.`;
    if (!whole(c.usesPerGuest, 1)) return $localize`Each guest needs at least one use.`;
    if (c.totalUses !== null && !whole(c.totalUses, Math.max(1, c.used)))
      return c.used
        ? $localize`It has been used ${c.used}:used: times already, so the limit cannot be lower.`
        : $localize`Enter the total uses as a whole number, or leave it empty.`;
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
    this.log(
      $localize`${old ? $localize`Changed` : $localize`Created`}:word: the coupon ${coupon.code}:code:`,
    );
  }

  pauseCoupon(c: Coupon, paused: boolean): void {
    this.store.update('coupons', (list) => list.map((x) => (x.id === c.id ? { ...x, paused } : x)));
    this.log(
      $localize`${paused ? $localize`Paused` : $localize`Resumed`}:word: the coupon ${c.code}:code:`,
    );
  }

  /** Only a coupon nobody has used. The others stay for the records and can be paused. */
  removeCoupon(c: Coupon): void {
    if (c.used) return;
    this.store.update('coupons', (list) => list.filter((x) => x.id !== c.id));
    this.log($localize`Deleted the coupon ${c.code}:code:`);
  }

  /** The lowest usual price, or null when none is set yet. */
  private priceFrom(p: Property): { amount: number; per: string } | null {
    const [list, per] =
      p.kind === 'stay'
        ? [p.roomTypes.map((r) => r.basePrice), $localize`a night`]
        : p.kind === 'restaurant'
          ? [[p.dining.pricePerPerson], $localize`a person`]
          : isSeated(p.kind)
            ? [
                this.seatMaps()
                  .filter((m) => m.propertyId === p.id)
                  .flatMap((m) => Object.values(m.prices ?? {})),
                $localize`a ticket`,
              ]
            : [
                Object.values(this.views().find((v) => v.propertyId === p.id)?.dayRates ?? {}),
                $localize`a day`,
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
