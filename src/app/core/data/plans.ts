import type { FeatureId, Vendor, VendorPlan } from '../models';
import { FEATURES } from './features';

/** Sample plans. The real names, prices and contents are still to be decided. */
export const buildPlans = (): VendorPlan[] => [
  {
    id: 'starter',
    name: $localize`Starter`,
    summary: $localize`Take bookings and talk to guests.`,
    price: 0,
    features: ['messages', 'calendar-sync', 'reviews'],
    isDefault: true,
  },
  {
    id: 'growth',
    name: $localize`Growth`,
    summary: $localize`Run offers and see what works.`,
    price: 999,
    features: ['messages', 'calendar-sync', 'reviews', 'promotions', 'performance'],
    isDefault: false,
  },
  {
    id: 'premium',
    name: $localize`Premium`,
    summary: $localize`Everything, with ticketed events and AI descriptions.`,
    price: 2499,
    features: FEATURES.map((f) => f.id),
    isDefault: false,
  },
];

export const defaultPlan = (plans: VendorPlan[]): VendorPlan =>
  plans.find((p) => p.isDefault) ?? plans[0];

/** Vendors whose account was closed when their plan was removed come back on the default plan. */
export const planOf = (v: Vendor, plans: VendorPlan[]): VendorPlan =>
  plans.find((p) => p.id === v.planId) ?? defaultPlan(plans);

export const isFeatureOn = (v: Vendor, plans: VendorPlan[], id: FeatureId): boolean =>
  v.featureOverrides[id] ?? planOf(v, plans).features.includes(id);

/** True when the switch differs from the plan. */
export const isByHand = (v: Vendor, plans: VendorPlan[], id: FeatureId): boolean =>
  isFeatureOn(v, plans, id) !== planOf(v, plans).features.includes(id);

/** What moving to a plan switches on and off for this vendor. */
export const planChange = (
  v: Vendor,
  plans: VendorPlan[],
  next: VendorPlan,
): { on: FeatureId[]; off: FeatureId[] } => {
  const ids = FEATURES.map((f) => f.id);
  return {
    on: ids.filter((id) => next.features.includes(id) && !isFeatureOn(v, plans, id)),
    off: ids.filter((id) => !next.features.includes(id) && isFeatureOn(v, plans, id)),
  };
};
