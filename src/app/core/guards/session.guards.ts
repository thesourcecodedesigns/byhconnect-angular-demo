import { Injector, inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';

import { featureName } from '../data/features';
import type { AccountKind, FeatureId } from '../models';
import { PropertiesService } from '../services/properties.service';
import { SessionService } from '../services/session.service';

/** Sends each person to their own area. */
export const homeGuard: CanActivateFn = () =>
  inject(Router).parseUrl(inject(SessionService).home());

export const signedOutGuard: CanActivateFn = () =>
  inject(SessionService).account() ? inject(Router).parseUrl('/') : true;

const only =
  (kind: AccountKind): CanActivateFn =>
  () => {
    const session = inject(SessionService);
    return session.account()?.kind === kind ? true : inject(Router).parseUrl(session.home());
  };

export const partnerGuard = only('partner');
export const staffGuard = only('staff');

export const adminGuard: CanActivateFn = () => {
  const session = inject(SessionService);
  if (session.isAdmin()) return true;
  return inject(Router).parseUrl(session.account() ? session.home() : '/admin/sign-in');
};

/** Pages the super admin can switch off for a vendor. */
export const featureGuard =
  (id: FeatureId): CanActivateFn =>
  async () => {
    if (inject(SessionService).hasFeature(id)) return true;
    const injector = inject(Injector);
    const today = inject(Router).parseUrl('/today');
    // Loaded only when needed, because messages bring in a large part of Angular Material.
    const { ToastService } = await import('../services/toast.service');
    injector
      .get(ToastService)
      .show(
        `${featureName(id)} is turned off for your account. Contact Book Your Hour to turn it on.`,
      );
    return today;
  };

/** Only the owner of an active business can add a property. */
export const newPropertyGuard: CanActivateFn = () =>
  inject(SessionService).vendorForNew() ? true : inject(Router).parseUrl('/properties');

/** Owners and managers only. Front desk staff go back to Today. */
export const managerGuard: CanActivateFn = () =>
  inject(SessionService).canManage() ? true : inject(Router).parseUrl('/today');

/** A listing opens only for the owners and managers of that property. */
export const listingGuard: CanActivateFn = (route) => {
  const id = route.paramMap.get('id') ?? '';
  const session = inject(SessionService);
  const role = session.roleAt(id);
  if (!inject(PropertiesService).byId(id) || (role !== 'owner' && role !== 'manager')) {
    return inject(Router).parseUrl('/properties');
  }
  session.openProperty(id);
  return true;
};
