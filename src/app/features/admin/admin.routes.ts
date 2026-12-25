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
        title: 'Overview',
        loadComponent: () => import('./overview.page').then((m) => m.OverviewPage),
      },
      {
        path: 'registrations',
        title: 'New registrations',
        canActivate: [areaGuard('vendors')],
        loadComponent: () => import('./registrations.page').then((m) => m.RegistrationsPage),
      },
      {
        path: 'vendors',
        title: 'Vendors',
        canActivate: [areaGuard('vendors')],
        loadComponent: () => import('./vendors.page').then((m) => m.VendorsPage),
      },
      {
        path: 'vendors/new',
        title: 'Add a vendor',
        canActivate: [areaGuard('vendors', 'change')],
        loadComponent: () => import('./vendor-new.page').then((m) => m.VendorNewPage),
      },
      {
        path: 'vendors/:id',
        title: 'Vendor',
        data: { crumbs: vendorCrumbs },
        canActivate: [areaGuard('vendors')],
        loadComponent: () => import('./vendor.page').then((m) => m.VendorPage),
      },
      { path: 'listings', canActivate: [areaGuard('listings')], children: reviewRoutes },
      {
        path: 'partner-sites',
        title: 'Partner websites',
        canActivate: [areaGuard('websites')],
        loadComponent: () =>
          import('../partner-sites/partner-sites.page').then((m) => m.PartnerSitesPage),
      },
      {
        path: 'payments',
        title: 'Payments',
        canActivate: [areaGuard('payments')],
        loadComponent: () => import('./admin-payments.page').then((m) => m.AdminPaymentsPage),
      },
      {
        path: 'bookings',
        title: 'All bookings',
        canActivate: [areaGuard('bookings')],
        loadComponent: () => import('./admin-bookings.page').then((m) => m.AdminBookingsPage),
      },
      {
        path: 'bookings/:id',
        title: 'Booking',
        data: { crumbs: adminBookingCrumbs },
        canActivate: [areaGuard('bookings')],
        loadComponent: () => import('./admin-booking.page').then((m) => m.AdminBookingPage),
      },
      {
        path: 'disputes',
        title: 'Refunds and disputes',
        canActivate: [areaGuard('disputes')],
        loadComponent: () => import('./disputes.page').then((m) => m.DisputesPage),
      },
      {
        path: 'disputes/:id',
        title: 'Case',
        data: { crumbs: disputeCrumbs },
        canActivate: [areaGuard('disputes')],
        loadComponent: () => import('./dispute.page').then((m) => m.DisputePage),
      },
      {
        path: 'reviews',
        title: 'Guest reviews',
        canActivate: [areaGuard('reviews')],
        loadComponent: () => import('./admin-reviews.page').then((m) => m.AdminReviewsPage),
      },
      {
        path: 'guests',
        title: 'Guests',
        canActivate: [areaGuard('guests')],
        loadComponent: () => import('./guests.page').then((m) => m.GuestsPage),
      },
      {
        path: 'guests/:id',
        title: 'Guest',
        data: { crumbs: guestCrumbs },
        canActivate: [areaGuard('guests')],
        loadComponent: () => import('./guest.page').then((m) => m.GuestPage),
      },
      {
        path: 'documents',
        title: 'Document expiry',
        canActivate: [areaGuard('documents')],
        loadComponent: () => import('./documents.page').then((m) => m.DocumentsPage),
      },
      {
        path: 'announcements',
        title: 'Announcements',
        canActivate: [areaGuard('announcements')],
        loadComponent: () => import('./announcements.page').then((m) => m.AnnouncementsPage),
      },
      {
        path: 'account-requests',
        title: 'Account requests',
        canActivate: [areaGuard('guests')],
        loadComponent: () => import('./account-requests.page').then((m) => m.AccountRequestsPage),
      },
      {
        path: 'tickets',
        title: 'Support tickets',
        canActivate: [areaGuard('support')],
        loadComponent: () => import('./tickets.page').then((m) => m.TicketsPage),
      },
      {
        path: 'tickets/:id',
        title: 'Ticket',
        data: { crumbs: ticketCrumbs },
        canActivate: [areaGuard('support')],
        loadComponent: () => import('./ticket.page').then((m) => m.TicketPage),
      },
      {
        path: 'tokens',
        title: 'Tokens and scratch cards',
        canActivate: [areaGuard('tokens')],
        loadComponent: () => import('./tokens.page').then((m) => m.TokensPage),
      },
      {
        path: 'notifications',
        title: 'Guest notifications',
        canActivate: [areaGuard('notifications')],
        loadComponent: () => import('./notifications.page').then((m) => m.NotificationsPage),
      },
      {
        path: 'help',
        title: 'Help and legal pages',
        canActivate: [areaGuard('help')],
        loadComponent: () => import('./help.page').then((m) => m.HelpPage),
      },
      {
        path: 'translations',
        title: 'Translations',
        canActivate: [areaGuard('translations')],
        loadComponent: () => import('./translations.page').then((m) => m.TranslationsPage),
      },
      {
        path: 'settings',
        title: 'App settings',
        canActivate: [areaGuard('settings')],
        loadComponent: () => import('./settings.page').then((m) => m.SettingsPage),
      },
      {
        path: 'theme',
        title: 'Theme',
        canActivate: [areaGuard('settings')],
        loadComponent: () => import('./theme.page').then((m) => m.ThemePage),
      },
      {
        path: 'plans',
        title: 'Vendor plans',
        canActivate: [areaGuard('plans')],
        loadComponent: () => import('./plans.page').then((m) => m.PlansPage),
      },
      {
        path: 'homepage',
        title: 'Homepage and coupons',
        canActivate: [areaGuard('homepage')],
        loadComponent: () => import('./homepage.page').then((m) => m.HomepagePage),
      },
      {
        path: 'commission',
        title: 'Commission and tax',
        canActivate: [areaGuard('commission')],
        loadComponent: () => import('./commission.page').then((m) => m.CommissionPage),
      },
      {
        path: 'reports',
        title: 'Reports',
        canActivate: [areaGuard('reports')],
        loadComponent: () => import('./reports.page').then((m) => m.ReportsPage),
      },
      {
        path: 'access',
        title: 'Staff permissions',
        canActivate: [superAdminGuard],
        loadComponent: () => import('./access.page').then((m) => m.AccessPage),
      },
      {
        path: 'users',
        title: 'Users',
        canActivate: [areaGuard('users')],
        loadComponent: () => import('./users.page').then((m) => m.UsersPage),
      },
      {
        path: 'users/:email',
        title: 'User',
        data: { crumbs: userCrumbs },
        canActivate: [areaGuard('users')],
        loadComponent: () => import('./user.page').then((m) => m.UserPage),
      },
      {
        path: 'activity',
        title: 'Activity log',
        canActivate: [areaGuard('activity')],
        loadComponent: () => import('./activity.page').then((m) => m.ActivityPage),
      },
      {
        path: 'account',
        title: 'My account',
        loadComponent: () => import('./account.page').then((m) => m.AccountPage),
      },
    ],
  },
];
