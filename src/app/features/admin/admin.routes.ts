import type { Routes } from '@angular/router';

import { areaGuard, superAdminGuard } from '../../core/guards/session.guards';
import {
  adminBookingCrumbs,
  disputeCrumbs,
  guestCrumbs,
  ticketCrumbs,
  userCrumbs,
  vendorCrumbs,
} from '../../shell/crumbs';
import { reviewRoutes } from '../staff/staff.routes';
import { AdminShellComponent } from './admin-shell.component';

export const adminRoutes: Routes = [
  {
    path: '',
    component: AdminShellComponent,
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: $localize`Overview`,
        loadComponent: () => import('./overview.page').then((m) => m.OverviewPage),
      },
      {
        path: 'registrations',
        title: $localize`New registrations`,
        canActivate: [areaGuard('vendors')],
        loadComponent: () => import('./registrations.page').then((m) => m.RegistrationsPage),
      },
      {
        path: 'vendors',
        title: $localize`Vendors`,
        canActivate: [areaGuard('vendors')],
        loadComponent: () => import('./vendors.page').then((m) => m.VendorsPage),
      },
      {
        path: 'vendors/new',
        title: $localize`Add a vendor`,
        canActivate: [areaGuard('vendors', 'change')],
        loadComponent: () => import('./vendor-new.page').then((m) => m.VendorNewPage),
      },
      {
        path: 'vendors/:id',
        title: $localize`Vendor`,
        data: { crumbs: vendorCrumbs },
        canActivate: [areaGuard('vendors')],
        loadComponent: () => import('./vendor.page').then((m) => m.VendorPage),
      },
      { path: 'listings', canActivate: [areaGuard('listings')], children: reviewRoutes },
      {
        path: 'partner-sites',
        title: $localize`Partner websites`,
        canActivate: [areaGuard('websites')],
        loadComponent: () =>
          import('../partner-sites/partner-sites.page').then((m) => m.PartnerSitesPage),
      },
      {
        path: 'payments',
        title: $localize`Payments`,
        canActivate: [areaGuard('payments')],
        loadComponent: () => import('./admin-payments.page').then((m) => m.AdminPaymentsPage),
      },
      {
        path: 'bookings',
        title: $localize`All bookings`,
        canActivate: [areaGuard('bookings')],
        loadComponent: () => import('./admin-bookings.page').then((m) => m.AdminBookingsPage),
      },
      {
        path: 'bookings/:id',
        title: $localize`Booking`,
        data: { crumbs: adminBookingCrumbs },
        canActivate: [areaGuard('bookings')],
        loadComponent: () => import('./admin-booking.page').then((m) => m.AdminBookingPage),
      },
      {
        path: 'disputes',
        title: $localize`Refunds and disputes`,
        canActivate: [areaGuard('disputes')],
        loadComponent: () => import('./disputes.page').then((m) => m.DisputesPage),
      },
      {
        path: 'disputes/:id',
        title: $localize`Case`,
        data: { crumbs: disputeCrumbs },
        canActivate: [areaGuard('disputes')],
        loadComponent: () => import('./dispute.page').then((m) => m.DisputePage),
      },
      {
        path: 'reviews',
        title: $localize`Guest reviews`,
        canActivate: [areaGuard('reviews')],
        loadComponent: () => import('./admin-reviews.page').then((m) => m.AdminReviewsPage),
      },
      {
        path: 'guests',
        title: $localize`Guests`,
        canActivate: [areaGuard('guests')],
        loadComponent: () => import('./guests.page').then((m) => m.GuestsPage),
      },
      {
        path: 'guests/:id',
        title: $localize`Guest`,
        data: { crumbs: guestCrumbs },
        canActivate: [areaGuard('guests')],
        loadComponent: () => import('./guest.page').then((m) => m.GuestPage),
      },
      {
        path: 'documents',
        title: $localize`Document expiry`,
        canActivate: [areaGuard('documents')],
        loadComponent: () => import('./documents.page').then((m) => m.DocumentsPage),
      },
      {
        path: 'announcements',
        title: $localize`Announcements`,
        canActivate: [areaGuard('announcements')],
        loadComponent: () => import('./announcements.page').then((m) => m.AnnouncementsPage),
      },
      {
        path: 'account-requests',
        title: $localize`Account requests`,
        canActivate: [areaGuard('guests')],
        loadComponent: () => import('./account-requests.page').then((m) => m.AccountRequestsPage),
      },
      {
        path: 'tickets',
        title: $localize`Support tickets`,
        canActivate: [areaGuard('support')],
        loadComponent: () => import('./tickets.page').then((m) => m.TicketsPage),
      },
      {
        path: 'tickets/:id',
        title: $localize`Ticket`,
        data: { crumbs: ticketCrumbs },
        canActivate: [areaGuard('support')],
        loadComponent: () => import('./ticket.page').then((m) => m.TicketPage),
      },
      {
        path: 'tokens',
        title: $localize`Tokens and scratch cards`,
        canActivate: [areaGuard('tokens')],
        loadComponent: () => import('./tokens.page').then((m) => m.TokensPage),
      },
      {
        path: 'notifications',
        title: $localize`Guest notifications`,
        canActivate: [areaGuard('notifications')],
        loadComponent: () => import('./notifications.page').then((m) => m.NotificationsPage),
      },
      {
        path: 'help',
        title: $localize`Help and legal pages`,
        canActivate: [areaGuard('help')],
        loadComponent: () => import('./help.page').then((m) => m.HelpPage),
      },
      {
        path: 'translations',
        title: $localize`Translations`,
        canActivate: [areaGuard('translations')],
        loadComponent: () => import('./translations.page').then((m) => m.TranslationsPage),
      },
      {
        path: 'settings',
        title: $localize`App settings`,
        canActivate: [areaGuard('settings')],
        loadComponent: () => import('./settings.page').then((m) => m.SettingsPage),
      },
      {
        path: 'theme',
        title: $localize`Theme`,
        canActivate: [areaGuard('settings')],
        loadComponent: () => import('./theme.page').then((m) => m.ThemePage),
      },
      {
        path: 'plans',
        title: $localize`Vendor plans`,
        canActivate: [areaGuard('plans')],
        loadComponent: () => import('./plans.page').then((m) => m.PlansPage),
      },
      {
        path: 'homepage',
        title: $localize`Homepage and coupons`,
        canActivate: [areaGuard('homepage')],
        loadComponent: () => import('./homepage.page').then((m) => m.HomepagePage),
      },
      {
        path: 'commission',
        title: $localize`Commission and tax`,
        canActivate: [areaGuard('commission')],
        loadComponent: () => import('./commission.page').then((m) => m.CommissionPage),
      },
      {
        path: 'reports',
        title: $localize`Reports`,
        canActivate: [areaGuard('reports')],
        loadComponent: () => import('./reports.page').then((m) => m.ReportsPage),
      },
      {
        path: 'access',
        title: $localize`Staff permissions`,
        canActivate: [superAdminGuard],
        loadComponent: () => import('./access.page').then((m) => m.AccessPage),
      },
      {
        path: 'users',
        title: $localize`Users`,
        canActivate: [areaGuard('users')],
        loadComponent: () => import('./users.page').then((m) => m.UsersPage),
      },
      {
        path: 'users/:email',
        title: $localize`User`,
        data: { crumbs: userCrumbs },
        canActivate: [areaGuard('users')],
        loadComponent: () => import('./user.page').then((m) => m.UserPage),
      },
      {
        path: 'activity',
        title: $localize`Activity log`,
        canActivate: [areaGuard('activity')],
        loadComponent: () => import('./activity.page').then((m) => m.ActivityPage),
      },
      {
        path: 'account',
        title: $localize`My account`,
        loadComponent: () => import('./account.page').then((m) => m.AccountPage),
      },
    ],
  },
];
