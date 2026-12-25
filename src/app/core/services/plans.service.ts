import { Injectable, computed, inject } from '@angular/core';

import { MockStore } from '../data/mock-store';
import { planOf } from '../data/plans';
import type { Vendor, VendorPlan } from '../models';
import { newId } from '../ids';
import { inr } from '../../ui/inr.pipe';
import { ActivityService } from './activity.service';
import { AnnouncementsService } from './announcements.service';
import { SessionService } from './session.service';

export type PlanDraft = Pick<VendorPlan, 'id' | 'name' | 'summary' | 'price' | 'features'>;

const HIGHEST_PRICE = 100_000;

/** The tiers vendors pay for. The demo switches features and collects no fee. */
@Injectable({ providedIn: 'root' })
export class PlansService {
  private readonly store = inject(MockStore);
  private readonly session = inject(SessionService);
  private readonly activity = inject(ActivityService);
  private readonly announcements = inject(AnnouncementsService);
  private readonly vendors = this.store.select('vendors');

  readonly all = this.store.select('plans');

  /** Vendors who asked for another plan, oldest first. */
  readonly requests = computed(() =>
    this.vendors()
      .filter((v) => v.planRequest && v.status === 'active')
      .sort((a, b) => a.planRequest!.at.localeCompare(b.planRequest!.at)),
  );

  /** What active vendors pay in a month at today's prices, before GST. */
  readonly monthly = computed(() =>
    this.vendors()
      .filter((v) => v.status === 'active')
      .reduce((sum, v) => sum + this.of(v).price, 0),
  );

  byId(id: string): VendorPlan | undefined {
    return this.all().find((p) => p.id === id);
  }

  of(v: Vendor): VendorPlan {
    return planOf(v, this.all());
  }

  /** Active and suspended vendors on a plan. */
  vendorsOn(planId: string): Vendor[] {
    return this.vendors().filter(
      (v) => v.planId === planId && (v.status === 'active' || v.status === 'suspended'),
    );
  }

  problem(d: PlanDraft): string | null {
    const name = d.name.trim().toLowerCase();
    if (!name) return $localize`Give the plan a name.`;
    if (this.all().some((p) => p.id !== d.id && p.name.toLowerCase() === name))
      return $localize`Another plan has this name.`;
    if (!Number.isInteger(d.price) || d.price < 0 || d.price > HIGHEST_PRICE)
      return $localize`Enter a price from 0 to ${inr(HIGHEST_PRICE)}:amount:, in whole rupees.`;
    return d.features.length ? null : $localize`Choose at least one feature.`;
  }

  /** Adds a plan when the id is empty. A change reaches every vendor on the plan at once. */
  save(d: PlanDraft): void {
    if (this.problem(d)) return;
    const plan = { ...d, name: d.name.trim(), summary: d.summary.trim() };
    if (d.id) {
      this.store.update('plans', (list) =>
        list.map((p) => (p.id === d.id ? { ...p, ...plan } : p)),
      );
      this.activity.log('plans', $localize`Changed the ${plan.name}:name: plan`);
    } else {
      this.store.update('plans', (list) => [
        ...list,
        { ...plan, id: newId('plan'), isDefault: false },
      ]);
      this.activity.log(
        'plans',
        $localize`Added the ${plan.name}:name: plan at ${inr(plan.price)}:amount: a month`,
      );
    }
  }

  setDefault(id: string): void {
    this.store.update('plans', (list) => list.map((p) => ({ ...p, isDefault: p.id === id })));
    this.activity.log(
      'plans',
      $localize`New vendors now start on the ${this.byId(id)!.name}:name: plan`,
    );
  }

  /** Why a plan has to stay, or null when it can go. Closed accounts fall back to the default plan. */
  removeProblem(id: string): string | null {
    if (this.byId(id)?.isDefault) return $localize`New vendors start on this plan.`;
    return this.vendorsOn(id).length ? $localize`Move its vendors to another plan first.` : null;
  }

  remove(id: string): void {
    const plan = this.byId(id);
    if (!plan || this.removeProblem(id)) return;
    this.store.update('plans', (list) => list.filter((p) => p.id !== id));
    this.store.update('vendors', (list) =>
      list.map((v) => (v.planRequest?.planId === id ? { ...v, planRequest: null } : v)),
    );
    this.activity.log('plans', $localize`Removed the ${plan.name}:name: plan`);
  }

  /** Moves a vendor. Its features follow the new plan, and switches made by hand are cleared. */
  assign(vendorId: string, planId: string): void {
    const plan = this.byId(planId);
    if (!plan) return;
    this.change(vendorId, (v) => ({
      ...v,
      planId,
      planSince: new Date().toISOString(),
      featureOverrides: {},
      planRequest: null,
    }));
    const name = this.vendors().find((v) => v.id === vendorId)?.businessName;
    this.activity.log(
      'plans',
      $localize`Moved ${name}:name: to the ${plan.name}:name2: plan`,
      vendorId,
    );
    this.tell(
      vendorId,
      $localize`You are now on the ${plan.name}:name: plan`,
      $localize`Your features have changed to match. Open Plan in the menu to see what is included.`,
    );
  }

  /** Asked by the owner of the business. Nothing changes until Book Your Hour agrees. */
  request(planId: string): void {
    const vendor = this.session.vendor();
    const user = this.session.account();
    const plan = this.byId(planId);
    if (!plan || !vendor || vendor.planId === planId || !this.mayRequest()) return;
    this.change(vendor.id, (v) => ({
      ...v,
      planRequest: { planId, at: new Date().toISOString(), by: user!.name },
    }));
    this.activity.log(
      'plans',
      $localize`Asked to move ${vendor.businessName}:businessName: to the ${plan.name}:name: plan`,
      vendor.id,
    );
  }

  withdrawRequest(): void {
    const vendor = this.session.vendor();
    if (!vendor?.planRequest || !this.mayRequest()) return;
    this.change(vendor.id, (v) => ({ ...v, planRequest: null }));
    this.activity.log(
      'plans',
      $localize`Withdrew the plan request of ${vendor.businessName}:businessName:`,
      vendor.id,
    );
  }

  /** Only the person who owns the business, while it is active. */
  mayRequest(): boolean {
    const vendor = this.session.vendor();
    return vendor?.status === 'active' && vendor.ownerEmail === this.session.account()?.email;
  }

  decline(vendorId: string, reason: string): void {
    const vendor = this.vendors().find((v) => v.id === vendorId);
    const plan = vendor?.planRequest && this.byId(vendor.planRequest.planId);
    if (!vendor || !plan) return;
    this.change(vendorId, (v) => ({ ...v, planRequest: null }));
    this.activity.log(
      'plans',
      $localize`Declined the ${plan.name}:name: plan for ${vendor.businessName}:businessName:: ${reason}:reason:`,
      vendorId,
    );
    this.tell(
      vendorId,
      $localize`Your request for the ${plan.name}:name: plan was declined`,
      reason,
    );
  }

  private tell(vendorId: string, title: string, text: string): void {
    this.announcements.send(
      { title, text, important: false },
      { to: 'chosen', vendorIds: [vendorId] },
    );
  }

  private change(id: string, fn: (v: Vendor) => Vendor): void {
    this.store.update('vendors', (list) => list.map((v) => (v.id === id ? fn(v) : v)));
  }
}
