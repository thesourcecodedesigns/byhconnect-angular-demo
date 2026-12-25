import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';

import { PropertiesService } from '../services/properties.service';
import { SessionService } from '../services/session.service';

/** Sends each person to their own area: partners to `/today`, staff to `/staff`. */
export const homeGuard: CanActivateFn = () => {
  const session = inject(SessionService);
  const router = inject(Router);
  if (!session.account()) return router.parseUrl('/sign-in');
  return router.parseUrl(session.isStaff() ? '/staff' : '/today');
};

export const signedOutGuard: CanActivateFn = () => {
  const session = inject(SessionService);
  return session.account() ? inject(Router).parseUrl('/') : true;
};

export const partnerGuard: CanActivateFn = () => {
  const session = inject(SessionService);
  const router = inject(Router);
  if (!session.account()) return router.parseUrl('/sign-in');
  return session.isStaff() ? router.parseUrl('/staff') : true;
};

export const staffGuard: CanActivateFn = () => {
  const session = inject(SessionService);
  const router = inject(Router);
  if (!session.account()) return router.parseUrl('/sign-in');
  return session.isStaff() ? true : router.parseUrl('/today');
};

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
