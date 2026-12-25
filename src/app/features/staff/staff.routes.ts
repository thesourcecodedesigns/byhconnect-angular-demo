import type { Routes } from '@angular/router';

import { reviewCrumbs } from '../../shell/crumbs';

/** The listing review screens, shown inside the admin area. */
export const reviewRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: $localize`Property reviews`,
    loadComponent: () => import('./review-queue.page').then((m) => m.ReviewQueuePage),
  },
  {
    path: 'properties/:id',
    title: $localize`Review a property`,
    data: { crumbs: reviewCrumbs },
    loadComponent: () => import('./review-detail.page').then((m) => m.ReviewDetailPage),
  },
];
