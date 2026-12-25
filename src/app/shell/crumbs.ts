import type { Params } from '@angular/router';

import { term } from '../core/data/terms';
import type { MockStore } from '../core/data/mock-store';
import type { Property } from '../core/models';
import type { Crumb, CrumbTrail } from './breadcrumbs.service';

/** Ends a trail with the name of the open record. */
const under =
  (list: Crumb, name: (params: Params, store: MockStore) => string | undefined): CrumbTrail =>
  (params, store) => {
    const label = name(params, store);
    return label ? [list, { label }] : null;
  };

const propertyName = (p?: Property): string | undefined =>
  p && (p.name || $localize`Untitled ${term(p.type).toLowerCase()}:type:`);
const property = (params: Params, store: MockStore): string | undefined =>
  propertyName(
    store
      .select('properties')()
      .find((p) => p.id === params['id']),
  );
const booking = (params: Params, store: MockStore): string | undefined =>
  store
    .select('bookings')()
    .find((b) => b.id === params['id'])?.code;
const event = (params: Params, store: MockStore) =>
  store
    .select('events')()
    .find((e) => e.id === params['id']);

/** The list has another name for each kind of venue, as in the menu. */
const eventsList = (store: MockStore, propertyId?: string): Crumb => {
  const kind = store
    .select('properties')()
    .find((p) => p.id === propertyId)?.kind;
  const label =
    kind === 'cinema'
      ? $localize`Movies and screens`
      : kind === 'seminar'
        ? $localize`Seminars and tickets`
        : kind === 'stadium'
          ? $localize`Matches and stands`
          : $localize`Events and tickets`;
  return { label, link: '/events' };
};
const PROPERTIES: Crumb = { label: $localize`Properties`, link: '/properties' };

export const bookingCrumbs = under({ label: $localize`Bookings`, link: '/bookings' }, booking);
export const eventCrumbs: CrumbTrail = (params, store) => {
  const e = event(params, store);
  return e ? [eventsList(store, e.propertyId), { label: e.title }] : null;
};
export const seatMapCrumbs: CrumbTrail = (params, store) => {
  const map = store
    .select('seatMaps')()
    .find((m) => m.id === params['id']);
  return map ? [eventsList(store, map.propertyId), { label: map.name }] : null;
};
export const eventEditCrumbs: CrumbTrail = (params, store) => {
  const e = event(params, store);
  return e
    ? [
        eventsList(store, e.propertyId),
        { label: e.title, link: `/events/${e.id}` },
        { label: $localize`Edit` },
      ]
    : null;
};

/** A listing has no page of its own, so its name is not a link. */
const listing =
  (page: string): CrumbTrail =>
  (params, store) => {
    const label = property(params, store);
    return label ? [PROPERTIES, { label }, { label: page }] : null;
  };
export const listingCrumbs = listing($localize`Listing`);
export const previewCrumbs = listing($localize`Guest preview`);

// Admin area ------------------------------------------------------------

export const vendorCrumbs: CrumbTrail = (params, store) => {
  const vendor = store
    .select('vendors')()
    .find((v) => v.id === params['id']);
  if (!vendor) return null;
  const joined = vendor.status !== 'pending' && vendor.status !== 'declined';
  return [
    joined
      ? { label: $localize`Vendors`, link: '/admin/vendors' }
      : { label: $localize`New registrations`, link: '/admin/registrations' },
    { label: vendor.businessName },
  ];
};
export const reviewCrumbs = under(
  { label: $localize`Listing reviews`, link: '/admin/listings' },
  property,
);
export const adminBookingCrumbs = under(
  { label: $localize`All bookings`, link: '/admin/bookings' },
  booking,
);
export const disputeCrumbs = under(
  { label: $localize`Refunds & disputes`, link: '/admin/disputes' },
  (params, store) => {
    const code = store
      .select('disputes')()
      .find((d) => d.id === params['id'])?.code;
    return code && $localize`Case ${code}:code:`;
  },
);
export const ticketCrumbs = under(
  { label: $localize`Support tickets`, link: '/admin/tickets' },
  (params, store) => {
    const code = store
      .select('tickets')()
      .find((t) => t.id === params['id'])?.code;
    return code && $localize`Ticket ${code}:code:`;
  },
);
export const guestCrumbs = under(
  { label: $localize`Guests`, link: '/admin/guests' },
  (params, store) =>
    store
      .select('guests')()
      .find((g) => g.id === params['id'])?.name,
);
export const userCrumbs = under(
  { label: $localize`Users`, link: '/admin/users' },
  (params, store) =>
    store
      .select('users')()
      .find((u) => u.email === params['email'])?.name,
);
