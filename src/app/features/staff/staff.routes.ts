import type { Routes } from '@angular/router';

/** The listing review screens, shown inside the admin area. */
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
