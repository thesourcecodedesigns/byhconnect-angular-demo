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
    title: 'Sign in',
    canActivate: [signedOutGuard],
    loadComponent: () => import('./features/sign-in/sign-in.page').then((m) => m.SignInPage),
  },
  {
    path: 'register',
    title: 'Register your business',
    canActivate: [signedOutGuard],
    loadComponent: () => import('./features/register/register.page').then((m) => m.RegisterPage),
  },
  {
    path: 'admin/sign-in',
    title: 'Super admin sign-in',
    canActivate: [signedOutGuard],
    loadComponent: () =>
      import('./features/admin/admin-sign-in.page').then((m) => m.AdminSignInPage),
  },
  // Shows the layout library by itself, without an account.
  {
    path: 'layout-demo',
    title: 'Layout library demo',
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
        title: 'Today',
        loadComponent: () => import('./features/today/today.page').then((m) => m.TodayPage),
      },
      {
        path: 'bookings',
        title: 'Bookings',
        loadComponent: () =>
          import('./features/bookings/bookings.page').then((m) => m.BookingsPage),
      },
      {
        path: 'bookings/:id',
        title: 'Booking',
        data: { crumbs: bookingCrumbs },
        loadComponent: () =>
          import('./features/bookings/booking-detail.page').then((m) => m.BookingDetailPage),
      },
      {
        path: 'check-in',
        title: 'Check-in',
        loadComponent: () => import('./features/bookings/check-in.page').then((m) => m.CheckInPage),
      },
      {
        path: 'messages',
        title: 'Messages',
        canActivate: [featureGuard('messages')],
        loadComponent: () =>
          import('./features/messages/messages.page').then((m) => m.MessagesPage),
      },
      {
        path: 'notices',
        title: 'Notices',
        loadComponent: () => import('./features/notices/notices.page').then((m) => m.NoticesPage),
      },
      {
        path: 'rates',
        title: 'Rates and availability',
        canActivate: [managerGuard],
        loadComponent: () => import('./features/calendar/rates.page').then((m) => m.RatesPage),
      },
      {
        path: 'calendar-sync',
        title: 'Calendar sync',
        canActivate: [featureGuard('calendar-sync'), managerGuard],
        loadComponent: () =>
          import('./features/calendar/calendar-sync.page').then((m) => m.CalendarSyncPage),
      },
      {
        path: 'booking-view',
        title: 'Booking view',
        loadComponent: () =>
          import('./features/booking-view/booking-view.page').then((m) => m.BookingViewPage),
      },
      {
        path: 'space-calendar',
        title: 'Space calendar',
        loadComponent: () =>
          import('./features/spaces/space-calendar.page').then((m) => m.SpaceCalendarPage),
      },
      {
        path: 'showtimes',
        title: 'Showtimes',
        loadComponent: () =>
          import('./features/events/showtimes.page').then((m) => m.ShowtimesPage),
      },
      {
        path: 'events',
        title: titleFor(
          'Events and tickets',
          'Movies and screens',
          'Seminars and tickets',
          'Matches and stands',
        ),
        canActivate: [featureGuard('events')],
        loadComponent: () => import('./features/events/events.page').then((m) => m.EventsPage),
      },
      {
        path: 'events/new',
        title: titleFor('New event', 'Add a movie', 'New seminar', 'New match'),
        canActivate: [featureGuard('events'), managerGuard],
        loadComponent: () =>
          import('./features/events/event-form.page').then((m) => m.EventFormPage),
      },
      {
        path: 'events/seat-maps/new',
        title: titleFor('New seat map', 'New screen', 'New room', 'New ground'),
        canActivate: [featureGuard('events'), managerGuard],
        loadComponent: () =>
          import('./features/events/seat-map-start.page').then((m) => m.SeatMapStartPage),
      },
      {
        path: 'events/seat-maps/:id',
        title: titleFor('Seat map', 'Screen', 'Room', 'Ground'),
        data: { crumbs: seatMapCrumbs },
        canActivate: [featureGuard('events'), managerGuard],
        loadComponent: () => import('./features/events/seat-map.page').then((m) => m.SeatMapPage),
      },
      {
        path: 'events/:id',
        title: titleFor('Event', 'Movie', 'Seminar', 'Match'),
        data: { crumbs: eventCrumbs },
        canActivate: [featureGuard('events')],
        loadComponent: () =>
          import('./features/events/event-detail.page').then((m) => m.EventDetailPage),
      },
      {
        path: 'events/:id/edit',
        title: titleFor('Edit event', 'Edit movie', 'Edit seminar', 'Edit match'),
        data: { crumbs: eventEditCrumbs },
        canActivate: [featureGuard('events'), managerGuard],
        loadComponent: () =>
          import('./features/events/event-form.page').then((m) => m.EventFormPage),
      },
      {
        path: 'drinks',
        title: 'Drinks menu',
        canActivate: [featureGuard('events'), managerGuard],
        loadComponent: () => import('./features/events/drinks.page').then((m) => m.DrinksPage),
      },
      {
        path: 'promotions',
        title: 'Promotions',
        canActivate: [featureGuard('promotions'), managerGuard],
        loadComponent: () =>
          import('./features/promotions/promotions.page').then((m) => m.PromotionsPage),
      },
      {
        path: 'payments',
        title: 'Payments',
        canActivate: [managerGuard],
        loadComponent: () =>
          import('./features/payments/payments.page').then((m) => m.PaymentsPage),
      },
      {
        path: 'reviews',
        title: 'Reviews',
        canActivate: [featureGuard('reviews')],
        loadComponent: () => import('./features/reviews/reviews.page').then((m) => m.ReviewsPage),
      },
      {
        path: 'performance',
        title: 'Performance',
        canActivate: [featureGuard('performance'), managerGuard],
        loadComponent: () =>
          import('./features/performance/performance.page').then((m) => m.PerformancePage),
      },
      {
        path: 'team',
        title: 'Team',
        canActivate: [managerGuard],
        loadComponent: () => import('./features/team/team.page').then((m) => m.TeamPage),
      },
      {
        path: 'plan',
        title: 'Plan',
        canActivate: [managerGuard],
        loadComponent: () => import('./features/plan/plan.page').then((m) => m.PlanPage),
      },
      {
        path: 'properties',
        title: 'Properties',
        loadComponent: () =>
          import('./features/properties/properties.page').then((m) => m.PropertiesPage),
      },
      {
        path: 'properties/new',
        title: 'Add a property',
        canActivate: [newPropertyGuard],
        loadComponent: () => import('./features/onboarding/start.page').then((m) => m.StartPage),
      },
      {
        path: 'properties/:id/preview',
        title: 'Guest preview',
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
        title: 'Listing',
        data: { crumbs: listingCrumbs },
        canActivate: [listingGuard],
        loadComponent: () =>
          import('./features/onboarding/listing.page').then((m) => m.ListingPage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
