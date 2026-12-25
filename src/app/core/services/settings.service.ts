import { Injectable, computed, inject } from '@angular/core';

import { policyAt, policyText } from '../data/app-settings';
import { ticketRules } from '../data/event-rules';
import { MockStore } from '../data/mock-store';
import { isSeated } from '../data/reference.data';
import { newId } from '../ids';
import type {
  AmenityGroup,
  AppSettings,
  Booking,
  CancellationPolicy,
  Property,
  PropertyKind,
  TypeSetting,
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
  tableHold: (n) => `the table hold to ₹${n}`,
  acceptHours: (n) => `the time to accept to ${n} h`,
  payHours: (n) => `the time to pay to ${n} h`,
  alertDays: (n) => `document alerts to ${n} days before`,
};

const KIND_ICONS: Record<PropertyKind, TypeSetting['icon']> = {
  stay: 'house',
  restaurant: 'utensils',
  hall: 'landmark',
  cinema: 'clapperboard',
  seminar: 'graduation-cap',
};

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
  /** What a vendor can choose for a new property. */
  readonly types = computed(() => this.all().types.filter((t) => t.on));

  // Limits ------------------------------------------------------------

  limitProblem(key: keyof Limits, value: number): string | null {
    const [min, max] = LIMIT_RANGES[key];
    return whole(value, min, max) ? null : `Enter a whole number from ${min} to ${max}.`;
  }

  /** Applies from now on. Bookings already made keep their hold and their deadline. */
  setLimits(next: Limits): void {
    const now = this.all();
    const keys = (Object.keys(LIMIT_RANGES) as (keyof Limits)[]).filter(
      (k) => next[k] !== now[k] && !this.limitProblem(k, next[k]),
    );
    if (!keys.length) return;
    this.change(Object.fromEntries(keys.map((k) => [k, next[k]])));
    this.log(`Set ${keys.map((k) => LIMIT_TEXT[k](next[k])).join(', ')}`);
  }

  // Cancellation policies ---------------------------------------------

  /** The policy of a property, or the one a booking was made under. */
  policyOf(property: Property, booking?: Booking): { name: string; text: string } {
    if (isSeated(property.kind)) return { name: 'Ticket rules', text: ticketRules(property.kind) };
    const { policyVersions, tableHold } = this.all();
    const policy = policyAt(policyVersions, property.policies.cancellation, booking?.createdAt);
    const hold = booking?.payment === 'hold' ? booking.amount : tableHold;
    return { name: policy.name, text: policyText(policy, property.kind, hold) };
  }

  policyProblem(p: CancellationPolicy): string | null {
    if (!p.name.trim()) return 'Enter a name.';
    if (this.policies().some((x) => x.id !== p.id && same(x.name, p.name)))
      return 'Another policy already has this name.';
    if (!whole(p.stayHours, 1, 2160) || !whole(p.tableHours, 1, 2160))
      return 'Enter whole hours from 1 to 2160 (90 days).';
    if (!whole(p.hallDays, 2, 365) || !whole(p.hallHalfDays, 1, 364))
      return 'Enter whole days, up to 365.';
    if (p.hallHalfDays >= p.hallDays)
      return 'For halls, the half refund must end closer to the event than the full refund.';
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
    this.log(`${exists ? 'Changed' : 'Added'} the ${policy.name} cancellation policy`);
    return null;
  }

  /** Returns the reason when the last policy would be switched off. */
  setPolicyOn(id: string, on: boolean): string | null {
    if (!on && this.policies().filter((p) => p.on && p.id !== id).length === 0)
      return 'Vendors need at least one policy to choose from.';
    this.savePolicies(this.policies().map((p) => (p.id === id ? { ...p, on } : p)));
    const name = this.policies().find((p) => p.id === id)!.name;
    this.log(`Switched the ${name} cancellation policy ${on ? 'on' : 'off'}`);
    return null;
  }

  /** The policy a new listing starts with. */
  firstPolicy(): string {
    const on = this.policies().filter((p) => p.on);
    return (on.find((p) => p.id === 'flexible') ?? on[0]).id;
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
    if (!name.trim()) return 'Enter a name.';
    const taken = this.offered(kind).find((a) => same(a, name));
    return taken ? `${taken} is already on the list.` : null;
  }

  addAmenity(kind: PropertyKind, group: string, name: string): string | null {
    const problem = this.amenityProblem(kind, name);
    if (problem) return problem;
    this.changeAmenities(kind, (g) =>
      g.group === group ? { ...g, items: [...g.items, name.trim()] } : g,
    );
    this.log(`Added the amenity ${name.trim()}`);
    return null;
  }

  /** Listings that already show it keep it until the vendor unticks it. */
  removeAmenity(kind: PropertyKind, name: string): void {
    this.changeAmenities(kind, (g) => ({ ...g, items: g.items.filter((a) => a !== name) }));
    this.log(`Removed the amenity ${name}`);
  }

  listingsWithAmenity(kind: PropertyKind, name: string): number {
    return this.properties().filter((p) => p.kind === kind && p.amenities.includes(name)).length;
  }

  // Property types ----------------------------------------------------

  typeProblem(name: string): string | null {
    if (!name.trim()) return 'Enter a name.';
    const taken = this.all().types.find((t) => same(t.type, name));
    return taken ? `${taken.type} is already on the list.` : null;
  }

  addType(kind: PropertyKind, name: string, hint: string): string | null {
    const problem = this.typeProblem(name);
    if (problem) return problem;
    const type = name.trim();
    this.change({
      types: [
        ...this.all().types,
        { type, kind, icon: KIND_ICONS[kind], hint: hint.trim(), on: true, custom: true },
      ],
    });
    this.log(`Added the property type ${type}`);
    return null;
  }

  /** Returns the reason when no type would be left. */
  setTypeOn(type: string, on: boolean): string | null {
    if (!on && !this.types().some((t) => t.type !== type))
      return 'Vendors need at least one type to choose from.';
    this.change({ types: this.all().types.map((t) => (t.type === type ? { ...t, on } : t)) });
    this.log(`Switched the property type ${type} ${on ? 'on' : 'off'}`);
    return null;
  }

  listingsOfType(type: string): number {
    return this.properties().filter((p) => p.type === type).length;
  }

  /** Only a type added here that no listing uses. */
  canRemoveType(t: TypeSetting): boolean {
    return !!t.custom && !this.listingsOfType(t.type) && this.types().some((x) => x !== t);
  }

  removeType(type: string): void {
    const t = this.all().types.find((x) => x.type === type);
    if (!t || !this.canRemoveType(t)) return;
    this.change({ types: this.all().types.filter((x) => x !== t) });
    this.log(`Removed the property type ${type}`);
  }

  newPolicy(): CancellationPolicy {
    return {
      id: newId('cp'),
      name: '',
      on: true,
      stayHours: 48,
      stayCharge: 'one-night',
      tableHours: 6,
      hallDays: 21,
      hallHalfDays: 10,
    };
  }

  private savePolicies(policies: CancellationPolicy[]): void {
    const by = this.session.account()?.name ?? 'Unknown';
    this.change({
      policyVersions: [
        ...this.all().policyVersions,
        { from: new Date().toISOString(), by, policies },
      ],
    });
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
