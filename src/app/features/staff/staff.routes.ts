import type { Routes } from '@angular/router';

import { StaffShellComponent } from './staff-shell.component';

/** The review screens. Staff and the super admin each show them inside their own frame. */
export const reviewRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Property reviews',
    loadComponent: () => import('./review-queue.page').then((m) => m.ReviewQueuePage),
  },
  {
    path: 'properties/:id',
    title: 'Review a property',
    loadComponent: () => import('./review-detail.page').then((m) => m.ReviewDetailPage),
  },
];

export const staffRoutes: Routes = [
  { path: '', component: StaffShellComponent, children: reviewRoutes },
];
