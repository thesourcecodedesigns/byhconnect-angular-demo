import type { Routes } from '@angular/router';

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
        loadComponent: () => import('./registrations.page').then((m) => m.RegistrationsPage),
      },
      {
        path: 'vendors',
        title: 'Vendors',
        loadComponent: () => import('./vendors.page').then((m) => m.VendorsPage),
      },
      {
        path: 'vendors/new',
        title: 'Add a vendor',
        loadComponent: () => import('./vendor-new.page').then((m) => m.VendorNewPage),
      },
      {
        path: 'vendors/:id',
        title: 'Vendor',
        loadComponent: () => import('./vendor.page').then((m) => m.VendorPage),
      },
      { path: 'listings', children: reviewRoutes },
      {
        path: 'partner-sites',
        title: 'Partner websites',
        loadComponent: () =>
          import('../partner-sites/partner-sites.page').then((m) => m.PartnerSitesPage),
      },
      {
        path: 'payments',
        title: 'Payments',
        loadComponent: () => import('./admin-payments.page').then((m) => m.AdminPaymentsPage),
      },
      {
        path: 'users',
        title: 'Users',
        loadComponent: () => import('./users.page').then((m) => m.UsersPage),
      },
      {
        path: 'users/:email',
        title: 'User',
        loadComponent: () => import('./user.page').then((m) => m.UserPage),
      },
      {
        path: 'activity',
        title: 'Activity log',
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
