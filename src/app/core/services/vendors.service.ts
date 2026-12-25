import { Injectable, inject } from '@angular/core';

import { addActivity } from '../data/activity';
import { featureName } from '../data/features';
import { MockStore } from '../data/mock-store';
import { defaultPlan, isFeatureOn, planOf } from '../data/plans';
import { today } from '../dates';
import { newId } from '../ids';
import type { Booking, FeatureId, Property, Vendor, VendorDetails } from '../models';
import { ActivityService } from './activity.service';
import { UsersService } from './users.service';

const OPEN: Booking['status'][] = ['awaiting', 'awaiting-payment', 'confirmed', 'checked-in'];

@Injectable({ providedIn: 'root' })
export class VendorsService {
  private readonly store = inject(MockStore);
  private readonly users = inject(UsersService);
  private readonly activity = inject(ActivityService);
  private readonly properties = this.store.select('properties');
  private readonly bookings = this.store.select('bookings');
  private readonly plans = this.store.select('plans');

  readonly all = this.store.select('vendors');

  byId(id: string): Vendor | undefined {
    return this.all().find((v) => v.id === id);
  }

  propertiesOf(id: string): Property[] {
    return this.properties().filter((p) => p.vendorId === id);
  }

  /** Bookings the vendor still has to look after. */
  openBookings(id: string): number {
    const ids = new Set(this.propertiesOf(id).map((p) => p.id));
    return this.bookings().filter(
      (b) => ids.has(b.propertyId) && OPEN.includes(b.status) && b.end >= today(),
    ).length;
  }

  /** Why this email cannot start a new business, or null when it can. */
  emailProblem(email: string): string | null {
    const wanted = email.trim().toLowerCase();
    if (this.users.byEmail(wanted)) return $localize`This email already has an account`;
    return this.all().some((v) => v.ownerEmail === wanted && v.status === 'pending')
      ? $localize`This email is already waiting for approval`
      : null;
  }

  /** Sent from the public registration page. Nobody is signed in yet. */
  register(details: VendorDetails): void {
    const vendor = this.create(details, 'pending');
    addActivity(this.store, {
      type: 'vendors',
      text: $localize`Registered ${vendor.businessName}:businessName:`,
      email: vendor.ownerEmail,
      name: vendor.ownerName,
      kind: 'visitor',
      vendorId: vendor.id,
    });
  }

  /** Added by the super admin, so it needs no approval. */
  add(details: VendorDetails): string {
    const vendor = this.create(details, 'active');
    this.users.ensure(vendor.ownerName, vendor.ownerEmail, vendor.mobile);
    this.activity.log('vendors', $localize`Added ${vendor.businessName}:businessName:`, vendor.id);
    return vendor.id;
  }

  saveDetails(id: string, details: VendorDetails): void {
    // The email is how the owner signs in, so it stays as it is.
    this.change(id, (v) => ({ ...v, ...details, ownerEmail: v.ownerEmail }));
    this.users.setContact(this.byId(id)!.ownerEmail, details.ownerName, details.mobile);
    this.activity.log(
      'vendors',
      $localize`Changed the details of ${details.businessName}:businessName:`,
      id,
    );
  }

  approve(id: string): void {
    this.change(id, (v) => ({ ...v, status: 'active', reason: '' }));
    const v = this.byId(id)!;
    this.users.ensure(v.ownerName, v.ownerEmail, v.mobile);
    this.activity.log('vendors', $localize`Approved ${v.businessName}:businessName:`, id);
  }

  decline(id: string, reason: string): void {
    this.change(id, (v) => ({ ...v, status: 'declined', reason }));
    this.activity.log(
      'vendors',
      $localize`Declined ${this.byId(id)!.businessName}:businessName:: ${reason}:reason:`,
      id,
    );
  }

  /** Takes live listings offline. The team can still sign in to look after open bookings. */
  suspend(id: string, reason: string): void {
    this.change(id, (v) => ({ ...v, status: 'suspended', reason }));
    this.hideListings(id);
    this.activity.log(
      'vendors',
      $localize`Suspended ${this.byId(id)!.businessName}:businessName:: ${reason}:reason:`,
      id,
    );
  }

  /** Closes the account. Returns the number of open bookings when they are in the way. */
  remove(id: string, reason: string): number {
    const open = this.openBookings(id);
    if (open) return open;
    this.change(id, (v) => ({ ...v, status: 'removed', reason }));
    this.hideListings(id);
    this.activity.log(
      'vendors',
      $localize`Removed ${this.byId(id)!.businessName}:businessName:: ${reason}:reason:`,
      id,
    );
    return 0;
  }

  /** Undoes a suspension or a removal. Only listings that went offline with the vendor return. */
  restore(id: string): void {
    this.change(id, (v) => ({ ...v, status: 'active', reason: '' }));
    this.changeListings(id, (p) =>
      p.heldWithVendor
        ? this.withEvent({ ...p, status: 'live', heldWithVendor: false }, $localize`Live again`)
        : p,
    );
    this.activity.log(
      'vendors',
      $localize`Reactivated ${this.byId(id)!.businessName}:businessName:`,
      id,
    );
  }

  hasFeature(v: Vendor, feature: FeatureId): boolean {
    return isFeatureOn(v, this.plans(), feature);
  }

  /** Switches a feature by hand. Going back to what the plan says ends the exception. */
  setFeature(id: string, feature: FeatureId, on: boolean): void {
    this.change(id, (v) => {
      const { [feature]: _, ...others } = v.featureOverrides;
      const inPlan = planOf(v, this.plans()).features.includes(feature);
      return { ...v, featureOverrides: on === inPlan ? others : { ...others, [feature]: on } };
    });
    this.activity.log(
      'features',
      $localize`Turned ${on ? $localize`on` : $localize`off`}:word: ${featureName(feature)}:feature: for ${this.byId(id)!.businessName}:businessName:`,
      id,
    );
  }

  private create(details: VendorDetails, status: Vendor['status']): Vendor {
    const vendor: Vendor = {
      ...details,
      ownerEmail: details.ownerEmail.trim().toLowerCase(),
      id: newId('v'),
      status,
      registeredAt: new Date().toISOString(),
      reason: '',
      planId: defaultPlan(this.plans()).id,
      planSince: new Date().toISOString(),
      featureOverrides: {},
      planRequest: null,
    };
    this.store.update('vendors', (list) => [...list, vendor]);
    return vendor;
  }

  private hideListings(id: string): void {
    this.changeListings(id, (p) =>
      p.status === 'live'
        ? this.withEvent(
            { ...p, status: 'suspended', heldWithVendor: true },
            $localize`Offline with the vendor account`,
          )
        : p,
    );
  }

  private withEvent(p: Property, text: string): Property {
    return { ...p, events: [...p.events, { at: new Date().toISOString(), text }] };
  }

  private changeListings(id: string, fn: (p: Property) => Property): void {
    this.store.update('properties', (list) => list.map((p) => (p.vendorId === id ? fn(p) : p)));
  }

  private change(id: string, fn: (v: Vendor) => Vendor): void {
    this.store.update('vendors', (list) => list.map((v) => (v.id === id ? fn(v) : v)));
  }
}
