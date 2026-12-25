import { Injector, inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';

import { featureName } from '../data/features';
import type { AccessLevel, AccountKind, AreaId, FeatureId } from '../models';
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

/** The admin area. Each page then checks its own access. */
export const adminGuard: CanActivateFn = () => {
  const session = inject(SessionService);
  if (session.isPlatform()) return true;
  return inject(Router).parseUrl(session.account() ? session.home() : '/admin/sign-in');
};

/** Pages of the admin area that staff open only when a super admin lets them. */
export const areaGuard =
  (area: AreaId, level: AccessLevel = 'see'): CanActivateFn =>
  () =>
    inject(SessionService).can(area, level) ? true : inject(Router).parseUrl('/admin');

export const superAdminGuard: CanActivateFn = () =>
  inject(SessionService).isAdmin() ? true : inject(Router).parseUrl('/admin');

/** Pages the super admin can switch off for a vendor. */
export const featureGuard =
  (id: FeatureId): CanActivateFn =>
  async () => {
    const session = inject(SessionService);
    if (session.hasFeature(id)) return true;
    const injector = inject(Injector);
    const today = inject(Router).parseUrl('/today');
    // Loaded only when needed, because messages bring in a large part of Angular Material.
    const { ToastService } = await import('../services/toast.service');
    injector
      .get(ToastService)
      .show(
        session.vendor()?.featureOverrides[id] === false
          ? $localize`${featureName(id)}:id: is turned off for your account. Contact Book Your Hour to turn it on.`
          : $localize`${featureName(id)}:id: is not part of your plan. The business owner can ask for another plan.`,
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
