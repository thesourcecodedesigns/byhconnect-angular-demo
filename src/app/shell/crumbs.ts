import type { Params } from '@angular/router';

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
  p && (p.name || `Untitled ${p.type.toLowerCase()}`);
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
const event = (params: Params, store: MockStore): string | undefined =>
  store
    .select('events')()
    .find((e) => e.id === params['id'])?.title;

const EVENTS: Crumb = { label: 'Events and tickets', link: '/events' };
const PROPERTIES: Crumb = { label: 'Properties', link: '/properties' };

export const bookingCrumbs = under({ label: 'Bookings', link: '/bookings' }, booking);
export const eventCrumbs = under(EVENTS, event);
export const seatMapCrumbs = under(
  EVENTS,
  (params, store) =>
    store
      .select('seatMaps')()
      .find((m) => m.id === params['id'])?.name,
);
export const eventEditCrumbs: CrumbTrail = (params, store) => {
  const label = event(params, store);
  return label ? [EVENTS, { label, link: `/events/${params['id']}` }, { label: 'Edit' }] : null;
};

/** A listing has no page of its own, so its name is not a link. */
const listing =
  (page: string): CrumbTrail =>
  (params, store) => {
    const label = property(params, store);
    return label ? [PROPERTIES, { label }, { label: page }] : null;
  };
export const listingCrumbs = listing('Listing');
export const previewCrumbs = listing('Guest preview');

// Admin area ------------------------------------------------------------

export const vendorCrumbs: CrumbTrail = (params, store) => {
  const vendor = store
    .select('vendors')()
    .find((v) => v.id === params['id']);
  if (!vendor) return null;
  const joined = vendor.status !== 'pending' && vendor.status !== 'declined';
  return [
    joined
      ? { label: 'Vendors', link: '/admin/vendors' }
      : { label: 'New registrations', link: '/admin/registrations' },
    { label: vendor.businessName },
  ];
};
export const reviewCrumbs = under({ label: 'Listing reviews', link: '/admin/listings' }, property);
export const adminBookingCrumbs = under(
  { label: 'All bookings', link: '/admin/bookings' },
  booking,
);
export const disputeCrumbs = under(
  { label: 'Refunds & disputes', link: '/admin/disputes' },
  (params, store) => {
    const code = store
      .select('disputes')()
      .find((d) => d.id === params['id'])?.code;
    return code && `Case ${code}`;
  },
);
export const guestCrumbs = under(
  { label: 'Guests', link: '/admin/guests' },
  (params, store) =>
    store
      .select('guests')()
      .find((g) => g.id === params['id'])?.name,
);
export const userCrumbs = under(
  { label: 'Users', link: '/admin/users' },
  (params, store) =>
    store
      .select('users')()
      .find((u) => u.email === params['email'])?.name,
);
