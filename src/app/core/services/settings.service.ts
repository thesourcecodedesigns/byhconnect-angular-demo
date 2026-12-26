import { Injectable, computed, inject } from '@angular/core';

import { term } from '../data/terms';
import { countOf, policyAt, policyText, versionAt } from '../data/app-settings';
import { type CancelStep, cancelSteps } from '../data/cancellation';
import { ticketRules } from '../data/event-rules';
import { MockStore } from '../data/mock-store';
import { isSeated } from '../data/reference.data';
import { rulesMoment, rulesOf, tableHold } from '../data/vendor-rules';
import { newId } from '../ids';
import type {
  AmenityGroup,
  AppSettings,
  Booking,
  CancellationPolicy,
  City,
  SearchRule,
  PriceRules,
  Property,
  PropertyKind,
  TicketRules,
  TypeSetting,
  VendorRules,
} from '../models';
import { ActivityService } from './activity.service';
import { SessionService } from './session.service';

export type Limits = Pick<AppSettings, 'tableHold' | 'acceptHours' | 'payHours' | 'alertDays'>;

/** The smallest and largest value of each limit. */
export const LIMIT_RANGES: Record<keyof Limits, [number, number]> = {
  tableHold: [1, 10_000],
  acceptHours: [1, 72],
  payHours: [1, 72],
  alertDays: [1, 180],
};

const LIMIT_TEXT: Record<keyof Limits, (n: number) => string> = {
  tableHold: (n) => $localize`the table hold to ₹${n}:count:`,
  acceptHours: (n) => $localize`the time to accept to ${n}:count: h`,
  payHours: (n) => $localize`the time to pay to ${n}:count: h`,
  alertDays: (n) => $localize`document alerts to ${n}:count: days before`,
};

const KIND_ICONS: Record<PropertyKind, TypeSetting['icon']> = {
  stay: 'house',
  restaurant: 'utensils',
  hall: 'landmark',
  cinema: 'clapperboard',
  seminar: 'graduation-cap',
  stadium: 'trophy',
};

const now = (): string => new Date().toISOString();
const whole = (n: number, min: number, max: number): boolean =>
  Number.isInteger(n) && n >= min && n <= max;
const same = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The rules the super admin sets for the whole app. */
@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly store = inject(MockStore);
  private readonly activity = inject(ActivityService);
  private readonly session = inject(SessionService);
  private readonly properties = this.store.select('properties');

  readonly all = this.store.select('settings');
  readonly policies = computed(() => this.all().policyVersions.at(-1)!.policies);
  /** The price rules for bookings made now. */
  readonly prices = computed(() => this.all().priceVersions.at(-1)!.rules);
  /** The ticket rules for orders made now. */
  readonly tickets = computed(() => this.all().policyVersions.at(-1)!.tickets);
  /** What a vendor can choose for a new property. */
  readonly types = computed(() => this.all().types.filter((t) => t.on));
  /** Cities a vendor can choose for a listing. */
  readonly cities = computed(() => this.all().cities.filter((c) => c.on));

  // Limits ------------------------------------------------------------

  limitProblem(key: keyof Limits, value: number): string | null {
    const [min, max] = LIMIT_RANGES[key];
    return whole(value, min, max)
      ? null
      : $localize`Enter a whole number from ${min}:min: to ${max}:max:.`;
  }

  /** Applies from now on. Bookings already made keep their hold and their deadline. */
  setLimits(next: Limits): void {
    const now = this.all();
    const keys = (Object.keys(LIMIT_RANGES) as (keyof Limits)[]).filter(
      (k) => next[k] !== now[k] && !this.limitProblem(k, next[k]),
    );
    if (!keys.length) return;
    this.change(Object.fromEntries(keys.map((k) => [k, next[k]])));
    this.log($localize`Set ${keys.map((k) => LIMIT_TEXT[k](next[k])).join(', ')}:keys:`);
  }

  // Prices and taxes --------------------------------------------------

  priceProblem(r: PriceRules): string | null {
    const percent = (n: number, max: number) =>
      Number.isFinite(n) && n >= 0 && n <= max && Number.isInteger(n * 100);
    if (![r.stayTax, r.spaceTax, r.ticketTax].every((n) => percent(n, 40)))
      return $localize`Enter each tax as a percentage from 0 to 40.`;
    if (!percent(r.payNowOff, 50)) return $localize`Enter the pay-now discount from 0 to 50%.`;
    const [short, half, full] = [
      r.durations['4-hours'],
      r.durations['half-day'],
      r.durations['full-day'],
    ];
    if (![short, half, full].every((d) => whole(d.hours, 1, 24)))
      return $localize`Enter the hours of each hall booking as whole hours from 1 to 24.`;
    if (!(short.hours < half.hours && half.hours < full.hours))
      return $localize`Each hall booking must be longer than the one before it.`;
    if (![short, half, full].every((d) => whole(d.percent, 1, 100)))
      return $localize`Enter the share of the day rate from 1 to 100%.`;
    if (short.percent > half.percent || half.percent > full.percent)
      return $localize`A longer hall booking cannot cost less than a shorter one.`;
    return whole(r.advanceStep, 1, 10_000)
      ? null
      : $localize`Round the hall advance up to a whole amount from ₹1 to ₹10,000.`;
  }

  /** Applies to new bookings. A booking already made keeps its price. */
  savePrices(rules: PriceRules): string | null {
    const problem = this.priceProblem(rules);
    if (problem) return problem;
    if (JSON.stringify(rules) === JSON.stringify(this.prices())) return null;
    this.change({
      priceVersions: [...this.all().priceVersions, { from: now(), by: this.me(), rules }],
    });
    this.log(
      $localize`Changed the price rules: room tax ${rules.stayTax}:stayTax:%, hall tax ${rules.spaceTax}:spaceTax:%, ticket GST ${rules.ticketTax}:ticketTax:%, pay-now discount ${rules.payNowOff}:payNowOff:%`,
    );
    return null;
  }

  // Tickets -----------------------------------------------------------

  ticketProblem(t: TicketRules): string | null {
    if (!whole(t.movieHours, 1, 168))
      return $localize`For movies, enter whole hours from 1 to 168.`;
    if (!whole(t.fullDays, 2, 90) || !whole(t.halfDays, 1, 89))
      return $localize`For events, enter whole days up to 90.`;
    if (t.halfDays >= t.fullDays)
      return $localize`The half refund must end closer to the show than the full refund.`;
    return Object.values(t.maxSeats).every((n) => whole(n, 1, 20))
      ? null
      : $localize`Enter 1 to 20 seats for one order.`;
  }

  /** The refund steps apply to orders made from now on. */
  saveTickets(tickets: TicketRules): string | null {
    const problem = this.ticketProblem(tickets);
    if (problem) return problem;
    if (JSON.stringify(tickets) === JSON.stringify(this.tickets())) return null;
    this.savePolicies(this.policies(), tickets);
    this.log(
      $localize`Changed the ticket rules: movies ${countOf(tickets.movieHours, $localize`hour`)}:movieHours:, events ${countOf(tickets.fullDays, $localize`day`)}:fullDays: and ${countOf(tickets.halfDays, $localize`day`)}:halfDays: before`,
    );
    return null;
  }

  // Vendor rules ------------------------------------------------------

  /** The vendor's own prices and rules, or those a booking was made under. */
  rules(property: Pick<Property, 'ruleVersions'> | undefined, booking?: Booking): VendorRules {
    return rulesOf(property, this.all(), booking && rulesMoment(booking));
  }

  /** How long each hall booking lasts, now or when a booking was made. */
  hallLengths(booking?: Booking): PriceRules['durations'] {
    return versionAt(this.all().priceVersions, booking && rulesMoment(booking)).rules.durations;
  }

  // Cancellation policies ---------------------------------------------

  /** The policy of a property, or the one a booking was made under. */
  policyOf(property: Property, booking?: Booking): { name: string; text: string } {
    const { policyVersions } = this.all();
    const { tickets } = versionAt(policyVersions, booking?.createdAt);
    if (isSeated(property.kind) || booking?.kind === 'ticket')
      return { name: $localize`Ticket rules`, text: ticketRules(property.kind, tickets) };
    const policy = policyAt(policyVersions, property.policies.cancellation, booking?.createdAt);
    const rules = this.rules(property, booking);
    const hold = booking ? (booking.payment === 'hold' ? booking.amount : 0) : tableHold(rules);
    const advance = booking ? booking.payment === 'advance' : rules.hallAdvance.enabled;
    return {
      name: term(policy.name),
      text: policyText(policy, property.kind, hold, tickets, advance),
    };
  }

  /** What cancelling costs the guest, step by step, under the terms the booking was made with. */
  cancelSteps(property: Property, booking: Booking): CancelStep[] {
    const { policyVersions } = this.all();
    return cancelSteps(
      booking,
      property,
      policyAt(policyVersions, property.policies.cancellation, booking.createdAt),
      versionAt(policyVersions, booking.createdAt).tickets,
    );
  }

  policyProblem(p: CancellationPolicy): string | null {
    if (!p.name.trim()) return $localize`Enter a name.`;
    if (this.policies().some((x) => x.id !== p.id && same(x.name, p.name)))
      return $localize`Another policy already has this name.`;
    if (!whole(p.stayHours, 1, 2160) || !whole(p.tableHours, 1, 2160))
      return $localize`Enter whole hours from 1 to 2160 (90 days).`;
    if (!whole(p.stayHalfHours, 0, 2160) || !whole(p.tableHalfHours, 0, 2160))
      return $localize`Enter whole hours for the half step, or 0 to leave it out.`;
    if (p.stayHalfHours >= p.stayHours)
      return $localize`For stays, the half charge must end closer to check-in than the free time.`;
    if (!whole(p.tableLateHours, 1, 2160) || p.tableLateHours > p.tableHours)
      return $localize`For tables, the time for late bookings cannot be longer than the normal one.`;
    if (p.tableHalfHours >= p.tableLateHours)
      return $localize`For tables, the half refund must end closer to the booking than the full refund.`;
    if (!whole(p.hallDays, 2, 365) || !whole(p.hallHalfDays, 1, 364))
      return $localize`Enter whole days, up to 365.`;
    if (p.hallHalfDays >= p.hallDays)
      return $localize`For halls, the half refund must end closer to the event than the full refund.`;
    return null;
  }

  savePolicy(p: CancellationPolicy): string | null {
    const problem = this.policyProblem(p);
    if (problem) return problem;
    const policy = { ...p, name: p.name.trim() };
    const exists = this.policies().some((x) => x.id === p.id);
    this.savePolicies(
      exists
        ? this.policies().map((x) => (x.id === p.id ? policy : x))
        : [...this.policies(), policy],
    );
    this.log(
      $localize`${exists ? $localize`Changed` : $localize`Added`}:word: the ${policy.name}:name: cancellation policy`,
    );
    return null;
  }

  /** Returns the reason when the last policy would be switched off. */
  setPolicyOn(id: string, on: boolean): string | null {
    if (!on && this.policies().filter((p) => p.on && p.id !== id).length === 0)
      return $localize`Vendors need at least one policy to choose from.`;
    this.savePolicies(this.policies().map((p) => (p.id === id ? { ...p, on } : p)));
    const name = this.policies().find((p) => p.id === id)!.name;
    this.log(
      $localize`Switched the ${name}:name: cancellation policy ${on ? $localize`on` : $localize`off`}:word:`,
    );
    return null;
  }

  /** The policy a new listing starts with. */
  firstPolicy(): string {
    const on = this.policies().filter((p) => p.on);
    return (on.find((p) => p.id === 'standard') ?? on[0]).id;
  }

  listingsWithPolicy(id: string): number {
    return this.properties().filter((p) => !isSeated(p.kind) && p.policies.cancellation === id)
      .length;
  }

  // Amenities ---------------------------------------------------------

  /** Every amenity a vendor of this kind can tick. */
  offered(kind: PropertyKind): string[] {
    return this.all().amenities[kind].flatMap((g) => g.items);
  }

  amenityProblem(kind: PropertyKind, name: string): string | null {
    if (!name.trim()) return $localize`Enter a name.`;
    const taken = this.offered(kind).find((a) => same(a, name));
    return taken ? $localize`${taken}:taken: is already on the list.` : null;
  }

  addAmenity(kind: PropertyKind, group: string, name: string): string | null {
    const problem = this.amenityProblem(kind, name);
    if (problem) return problem;
    this.changeAmenities(kind, (g) =>
      g.group === group ? { ...g, items: [...g.items, name.trim()] } : g,
    );
    this.log($localize`Added the amenity ${name.trim()}:name:`);
    return null;
  }

  /** Listings that already show it keep it until the vendor unticks it. */
  removeAmenity(kind: PropertyKind, name: string): void {
    this.changeAmenities(kind, (g) => ({ ...g, items: g.items.filter((a) => a !== name) }));
    this.log($localize`Removed the amenity ${name}:name:`);
  }

  listingsWithAmenity(kind: PropertyKind, name: string): number {
    return this.properties().filter((p) => p.kind === kind && p.amenities.includes(name)).length;
  }

  // Property categories ----------------------------------------------------

  typeProblem(name: string, except?: string): string | null {
    if (!name.trim()) return $localize`Enter a name.`;
    const taken = this.all().types.find((t) => t.type !== except && same(t.type, name));
    return taken ? $localize`${term(taken.type)}:type: is already on the list.` : null;
  }

  addType(kind: PropertyKind, name: string, hint: string): string | null {
    const problem = this.typeProblem(name);
    if (problem) return problem;
    const type = name.trim();
    this.change({
      types: [
        ...this.all().types,
        { type, kind, icon: KIND_ICONS[kind], hint: hint.trim(), on: true },
      ],
    });
    this.log($localize`Added the property category ${type}:type:`);
    return null;
  }

  /** A new name reaches every listing and every search tile and tag of the category at once. */
  editType(old: string, name: string, hint: string): string | null {
    const problem = this.typeProblem(name, old);
    if (problem) return problem;
    const type = name.trim();
    this.change({
      types: this.all().types.map((t) => (t.type === old ? { ...t, type, hint: hint.trim() } : t)),
    });
    if (type !== old) {
      const follow = <T extends { rule: SearchRule }>(t: T): T =>
        t.rule.by === 'type' && t.rule.value === old
          ? { ...t, rule: { ...t.rule, value: type } }
          : t;
      this.store.update('properties', (list) =>
        list.map((p) => (p.type === old ? { ...p, type } : p)),
      );
      this.store.update('homepage', (h) => ({
        ...h,
        tiles: h.tiles.map(follow),
        tags: h.tags.map(follow),
      }));
    }
    this.log(
      type === old
        ? $localize`Changed the property category ${type}:type:`
        : $localize`Renamed the property category ${old}:old: to ${type}:type:`,
    );
    return null;
  }

  /** Returns the reason when no type would be left. */
  setTypeOn(type: string, on: boolean): string | null {
    if (!on && !this.types().some((t) => t.type !== type))
      return $localize`Vendors need at least one category to choose from.`;
    this.change({ types: this.all().types.map((t) => (t.type === type ? { ...t, on } : t)) });
    this.log(
      $localize`Switched the property category ${type}:type: ${on ? $localize`on` : $localize`off`}:word:`,
    );
    return null;
  }

  listingsOfType(type: string): number {
    return this.properties().filter((p) => p.type === type).length;
  }

  /** Why a category has to stay, or null when it can be deleted. */
  typeInUse(type: string): string | null {
    const used = this.listingsOfType(type);
    if (used)
      return $localize`${countOf(used, $localize`listing`)}:used: ${used === 1 ? $localize`uses` : $localize`use`}:word: it.`;
    return this.types().some((t) => t.type !== type)
      ? null
      : $localize`Vendors need at least one category to choose from.`;
  }

  removeType(type: string): string | null {
    const problem = this.typeInUse(type);
    if (problem) return problem;
    this.change({ types: this.all().types.filter((t) => t.type !== type) });
    this.log($localize`Deleted the property category ${type}:type:`);
    return null;
  }

  // Cities ------------------------------------------------------------

  newCity(): City {
    return { id: '', name: '', state: $localize`Kerala`, lat: 0, lng: 0, on: true };
  }

  cityProblem(c: City): string | null {
    if (!c.name.trim()) return $localize`Enter the name of the city.`;
    if (!c.state.trim()) return $localize`Enter the state.`;
    const taken = this.all().cities.find((x) => x.id !== c.id && same(x.name, c.name));
    if (taken) return $localize`${taken.name}:name: is already on the list.`;
    if (!Number.isFinite(c.lat) || !Number.isFinite(c.lng) || (!c.lat && !c.lng))
      return $localize`Put the pin on the city.`;
    return Math.abs(c.lat) > 90 || Math.abs(c.lng) > 180
      ? $localize`Latitude goes from -90 to 90, and longitude from -180 to 180.`
      : null;
  }

  /** Adds the city when it has no id. A new name reaches the address of every listing there. */
  saveCity(c: City): string | null {
    const problem = this.cityProblem(c);
    if (problem) return problem;
    const old = this.all().cities.find((x) => x.id === c.id);
    const city = { ...c, name: c.name.trim(), state: c.state.trim() };
    this.change({
      cities: old
        ? this.all().cities.map((x) => (x.id === c.id ? city : x))
        : [...this.all().cities, { ...city, id: newId('city') }],
    });
    if (old && old.name !== city.name) {
      const rename = <T extends { city: string }>(x: T): T =>
        x.city === old.name ? { ...x, city: city.name } : x;
      this.store.update('properties', (list) =>
        list.map((p) => ({
          ...p,
          location: rename(p.location),
          pendingEdit: p.pendingEdit?.location
            ? { ...p.pendingEdit, location: rename(p.pendingEdit.location) }
            : p.pendingEdit,
        })),
      );
      this.store.update('homepage', (h) => ({ ...h, areas: h.areas.map(rename) }));
    }
    this.log(
      $localize`${old ? $localize`Changed` : $localize`Added`}:word: the city ${city.name}:name:`,
    );
    return null;
  }

  /** Returns the reason when no city would be left. */
  setCityOn(id: string, on: boolean): string | null {
    if (!on && !this.all().cities.some((c) => c.on && c.id !== id))
      return $localize`Vendors need at least one city to choose from.`;
    this.change({ cities: this.all().cities.map((c) => (c.id === id ? { ...c, on } : c)) });
    const name = this.all().cities.find((c) => c.id === id)!.name;
    this.log(
      $localize`Switched the city ${name}:name: ${on ? $localize`on` : $localize`off`}:word:`,
    );
    return null;
  }

  /** Counts drafts too, and addresses that wait for approval. */
  listingsInCity(name: string): number {
    return this.properties().filter(
      (p) => p.location.city === name || p.pendingEdit?.location?.city === name,
    ).length;
  }

  /** Why a city has to stay, or null when it can be deleted. */
  cityInUse(c: City): string | null {
    const used = this.listingsInCity(c.name);
    if (used)
      return $localize`${countOf(used, $localize`listing`)}:used: ${used === 1 ? $localize`is` : $localize`are`}:word: there.`;
    return this.all().cities.some((x) => x.on && x.id !== c.id)
      ? null
      : $localize`Vendors need at least one city to choose from.`;
  }

  /** Its popular areas on the homepage go with it, because they would find nothing. */
  removeCity(c: City): string | null {
    const problem = this.cityInUse(c);
    if (problem) return problem;
    this.change({ cities: this.all().cities.filter((x) => x.id !== c.id) });
    this.store.update('homepage', (h) => ({
      ...h,
      areas: h.areas.filter((a) => a.city !== c.name),
    }));
    this.log($localize`Deleted the city ${c.name}:name:`);
    return null;
  }

  newPolicy(): CancellationPolicy {
    return {
      id: newId('cp'),
      name: '',
      on: true,
      stayHours: 48,
      stayHalfHours: 24,
      stayCharge: 'full',
      tableHours: 48,
      tableLateHours: 4,
      tableHalfHours: 2,
      hallDays: 21,
      hallHalfDays: 10,
    };
  }

  private savePolicies(policies: CancellationPolicy[], tickets = this.tickets()): void {
    this.change({
      policyVersions: [
        ...this.all().policyVersions,
        { from: now(), by: this.me(), policies, tickets },
      ],
    });
  }

  private me(): string {
    return this.session.account()?.name ?? $localize`Unknown`;
  }

  private changeAmenities(kind: PropertyKind, fn: (g: AmenityGroup) => AmenityGroup): void {
    const { amenities } = this.all();
    this.change({ amenities: { ...amenities, [kind]: amenities[kind].map(fn) } });
  }

  private change(patch: Partial<AppSettings>): void {
    this.store.update('settings', (s) => ({ ...s, ...patch }));
  }

  private log(text: string): void {
    this.activity.log('settings', text);
  }
}
