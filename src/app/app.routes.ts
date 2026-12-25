import type { Routes } from '@angular/router';

import {
  homeGuard,
  listingGuard,
  managerGuard,
  partnerGuard,
  signedOutGuard,
  staffGuard,
} from './core/guards/session.guards';

export const routes: Routes = [
  { path: '', pathMatch: 'full', canActivate: [homeGuard], children: [] },
  {
    path: 'sign-in',
    title: 'Sign in',
    canActivate: [signedOutGuard],
    loadComponent: () => import('./features/sign-in/sign-in.page').then((m) => m.SignInPage),
  },
  {
    path: 'staff',
    canActivate: [staffGuard],
    loadChildren: () => import('./features/staff/staff.routes').then((m) => m.staffRoutes),
  },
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
        loadComponent: () =>
          import('./features/messages/messages.page').then((m) => m.MessagesPage),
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
        canActivate: [managerGuard],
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
        path: 'events',
        title: 'Events and tickets',
        loadComponent: () => import('./features/events/events.page').then((m) => m.EventsPage),
      },
      {
        path: 'events/new',
        title: 'New event',
        canActivate: [managerGuard],
        loadComponent: () =>
          import('./features/events/event-form.page').then((m) => m.EventFormPage),
      },
      {
        path: 'events/seat-maps/new',
        title: 'New seat map',
        canActivate: [managerGuard],
        loadComponent: () =>
          import('./features/events/seat-map-start.page').then((m) => m.SeatMapStartPage),
      },
      {
        path: 'events/seat-maps/:id',
        title: 'Seat map',
        canActivate: [managerGuard],
        loadComponent: () => import('./features/events/seat-map.page').then((m) => m.SeatMapPage),
      },
      {
        path: 'events/:id',
        title: 'Event',
        loadComponent: () =>
          import('./features/events/event-detail.page').then((m) => m.EventDetailPage),
      },
      {
        path: 'events/:id/edit',
        title: 'Edit event',
        canActivate: [managerGuard],
        loadComponent: () =>
          import('./features/events/event-form.page').then((m) => m.EventFormPage),
      },
      {
        path: 'promotions',
        title: 'Promotions',
        canActivate: [managerGuard],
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
        loadComponent: () => import('./features/reviews/reviews.page').then((m) => m.ReviewsPage),
      },
      {
        path: 'performance',
        title: 'Performance',
        canActivate: [managerGuard],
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
        path: 'properties',
        title: 'Properties',
        loadComponent: () =>
          import('./features/properties/properties.page').then((m) => m.PropertiesPage),
      },
      {
        path: 'properties/new',
        title: 'Add a property',
        loadComponent: () => import('./features/onboarding/start.page').then((m) => m.StartPage),
      },
      {
        path: 'properties/:id/preview',
        title: 'Guest preview',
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
        canActivate: [listingGuard],
        loadComponent: () =>
          import('./features/onboarding/listing.page').then((m) => m.ListingPage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
