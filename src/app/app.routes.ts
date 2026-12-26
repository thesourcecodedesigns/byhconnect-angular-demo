import { inject } from '@angular/core';
import type { ResolveFn, Routes } from '@angular/router';

import {
  adminGuard,
  featureGuard,
  homeGuard,
  listingGuard,
  managerGuard,
  newPropertyGuard,
  partnerGuard,
  signedOutGuard,
} from './core/guards/session.guards';
import { isSeated } from './core/data/reference.data';
import { SessionService } from './core/services/session.service';
import {
  bookingCrumbs,
  eventCrumbs,
  eventEditCrumbs,
  listingCrumbs,
  previewCrumbs,
  seatMapCrumbs,
} from './shell/crumbs';

/** Halls, cinemas, seminar halls and stadiums share pages that go by different names. */
const titleFor =
  (hall: string, cinema: string, seminar: string, stadium: string): ResolveFn<string> =>
  () => {
    const kind = inject(SessionService).property()?.kind;
    return isSeated(kind) ? { cinema, seminar, stadium }[kind] : hall;
  };

export const routes: Routes = [
  { path: '', pathMatch: 'full', canActivate: [homeGuard], children: [] },
  {
    path: 'sign-in',
    title: $localize`Sign in`,
    canActivate: [signedOutGuard],
    loadComponent: () => import('./features/sign-in/sign-in.page').then((m) => m.SignInPage),
  },
  {
    path: 'register',
    title: $localize`Register your business`,
    canActivate: [signedOutGuard],
    loadComponent: () => import('./features/register/register.page').then((m) => m.RegisterPage),
  },
  {
    path: 'admin/sign-in',
    title: $localize`Super admin sign-in`,
    canActivate: [signedOutGuard],
    loadComponent: () =>
      import('./features/admin/admin-sign-in.page').then((m) => m.AdminSignInPage),
  },
  // Shows the layout library by itself, without an account.
  {
    path: 'layout-demo',
    title: $localize`Layout library demo`,
    loadComponent: () =>
      import('./features/layout-demo/layout-demo.page').then((m) => m.LayoutDemoPage),
  },
  {
    path: 'admin',
    canActivate: [adminGuard],
    loadChildren: () => import('./features/admin/admin.routes').then((m) => m.adminRoutes),
  },
  // Staff had their own area before they got permissions. Old links still work.
  { path: 'staff', redirectTo: 'admin/listings' },
  {
    path: '',
    canActivate: [partnerGuard],
    loadComponent: () =>
      import('./shell/partner-shell.component').then((m) => m.PartnerShellComponent),
    children: [
      {
        path: 'today',
        title: $localize`Today`,
        loadComponent: () => import('./features/today/today.page').then((m) => m.TodayPage),
      },
      {
        path: 'bookings',
        title: $localize`Bookings`,
        loadComponent: () =>
          import('./features/bookings/bookings.page').then((m) => m.BookingsPage),
      },
      {
        path: 'bookings/:id',
        title: $localize`Booking`,
        data: { crumbs: bookingCrumbs },
        loadComponent: () =>
          import('./features/bookings/booking-detail.page').then((m) => m.BookingDetailPage),
      },
      {
        path: 'check-in',
        title: $localize`Check-in`,
        loadComponent: () => import('./features/bookings/check-in.page').then((m) => m.CheckInPage),
      },
      {
        path: 'messages',
        title: $localize`Messages`,
        canActivate: [featureGuard('messages')],
        loadComponent: () =>
          import('./features/messages/messages.page').then((m) => m.MessagesPage),
      },
      {
        path: 'notices',
        title: $localize`Notices`,
        loadComponent: () => import('./features/notices/notices.page').then((m) => m.NoticesPage),
      },
      {
        path: 'rates',
        title: $localize`Rates and availability`,
        canActivate: [managerGuard],
        loadComponent: () => import('./features/calendar/rates.page').then((m) => m.RatesPage),
      },
      {
        path: 'calendar-sync',
        title: $localize`Calendar sync`,
        canActivate: [featureGuard('calendar-sync'), managerGuard],
        loadComponent: () =>
          import('./features/calendar/calendar-sync.page').then((m) => m.CalendarSyncPage),
      },
      {
        path: 'booking-view',
        title: $localize`Booking view`,
        loadComponent: () =>
          import('./features/booking-view/booking-view.page').then((m) => m.BookingViewPage),
      },
      {
        path: 'space-calendar',
        title: $localize`Space calendar`,
        loadComponent: () =>
          import('./features/spaces/space-calendar.page').then((m) => m.SpaceCalendarPage),
      },
      {
        path: 'showtimes',
        title: $localize`Showtimes`,
        loadComponent: () =>
          import('./features/events/showtimes.page').then((m) => m.ShowtimesPage),
      },
      {
        path: 'events',
        title: titleFor(
          $localize`Events and tickets`,
          $localize`Movies and screens`,
          $localize`Seminars and tickets`,
          $localize`Matches and stands`,
        ),
        canActivate: [featureGuard('events')],
        loadComponent: () => import('./features/events/events.page').then((m) => m.EventsPage),
      },
      {
        path: 'events/new',
        title: titleFor(
          $localize`New event`,
          $localize`Add a movie`,
          $localize`New seminar`,
          $localize`New match`,
        ),
        canActivate: [featureGuard('events'), managerGuard],
        loadComponent: () =>
          import('./features/events/event-form.page').then((m) => m.EventFormPage),
      },
      {
        path: 'events/seat-maps/new',
        title: titleFor(
          $localize`New seat map`,
          $localize`New screen`,
          $localize`New room`,
          $localize`New ground`,
        ),
        canActivate: [featureGuard('events'), managerGuard],
        loadComponent: () =>
          import('./features/events/seat-map-start.page').then((m) => m.SeatMapStartPage),
      },
      {
        path: 'events/seat-maps/:id',
        title: titleFor($localize`Seat map`, $localize`Screen`, $localize`Room`, $localize`Ground`),
        data: { crumbs: seatMapCrumbs },
        canActivate: [featureGuard('events'), managerGuard],
        loadComponent: () => import('./features/events/seat-map.page').then((m) => m.SeatMapPage),
      },
      {
        path: 'events/:id',
        title: titleFor($localize`Event`, $localize`Movie`, $localize`Seminar`, $localize`Match`),
        data: { crumbs: eventCrumbs },
        canActivate: [featureGuard('events')],
        loadComponent: () =>
          import('./features/events/event-detail.page').then((m) => m.EventDetailPage),
      },
      {
        path: 'events/:id/edit',
        title: titleFor(
          $localize`Edit event`,
          $localize`Edit movie`,
          $localize`Edit seminar`,
          $localize`Edit match`,
        ),
        data: { crumbs: eventEditCrumbs },
        canActivate: [featureGuard('events'), managerGuard],
        loadComponent: () =>
          import('./features/events/event-form.page').then((m) => m.EventFormPage),
      },
      {
        path: 'drinks',
        title: $localize`Drinks menu`,
        canActivate: [featureGuard('events'), managerGuard],
        loadComponent: () => import('./features/events/drinks.page').then((m) => m.DrinksPage),
      },
      {
        path: 'rules',
        title: $localize`Prices and rules`,
        canActivate: [managerGuard],
        loadComponent: () => import('./features/rules/rules.page').then((m) => m.RulesPage),
      },
      {
        path: 'promotions',
        title: $localize`Promotions`,
        canActivate: [featureGuard('promotions'), managerGuard],
        loadComponent: () =>
          import('./features/promotions/promotions.page').then((m) => m.PromotionsPage),
      },
      {
        path: 'payments',
        title: $localize`Payments`,
        canActivate: [managerGuard],
        loadComponent: () =>
          import('./features/payments/payments.page').then((m) => m.PaymentsPage),
      },
      {
        path: 'reviews',
        title: $localize`Reviews`,
        canActivate: [featureGuard('reviews')],
        loadComponent: () => import('./features/reviews/reviews.page').then((m) => m.ReviewsPage),
      },
      {
        path: 'performance',
        title: $localize`Performance`,
        canActivate: [featureGuard('performance'), managerGuard],
        loadComponent: () =>
          import('./features/performance/performance.page').then((m) => m.PerformancePage),
      },
      {
        path: 'team',
        title: $localize`Team`,
        canActivate: [managerGuard],
        loadComponent: () => import('./features/team/team.page').then((m) => m.TeamPage),
      },
      {
        path: 'plan',
        title: $localize`Plan`,
        canActivate: [managerGuard],
        loadComponent: () => import('./features/plan/plan.page').then((m) => m.PlanPage),
      },
      {
        path: 'properties',
        title: $localize`Properties`,
        loadComponent: () =>
          import('./features/properties/properties.page').then((m) => m.PropertiesPage),
      },
      {
        path: 'properties/new',
        title: $localize`Add a property`,
        canActivate: [newPropertyGuard],
        loadComponent: () => import('./features/onboarding/start.page').then((m) => m.StartPage),
      },
      {
        path: 'properties/:id/preview',
        title: $localize`Guest preview`,
        data: { crumbs: previewCrumbs },
        canActivate: [listingGuard],
        loadComponent: () =>
          import('./features/properties/preview.page').then((m) => m.PreviewPage),
      },
      {
        path: 'properties/:id/listing',
        pathMatch: 'full',
        redirectTo: 'properties/:id/listing/basic',
      },
      {
        path: 'properties/:id/listing/:step',
        title: $localize`Listing`,
        data: { crumbs: listingCrumbs },
        canActivate: [listingGuard],
        loadComponent: () =>
          import('./features/onboarding/listing.page').then((m) => m.ListingPage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
