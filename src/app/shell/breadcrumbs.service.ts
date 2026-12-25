import { Injectable, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { type ActivatedRouteSnapshot, NavigationEnd, type Params, Router } from '@angular/router';
import { filter, map } from 'rxjs';

import { MockStore } from '../core/data/mock-store';

export interface Crumb {
  label: string;
  /** Left out when the crumb has no page of its own. */
  link?: string;
}

/**
 * The trail to a detail page, from its list to the page itself, set as `data: { crumbs }` on the
 * route. Return null when the record does not exist, to fall back to the route's title.
 */
export type CrumbTrail = (params: Params, store: MockStore) => Crumb[] | null;

/** Where the person is, worked out from the menu and the open route. */
@Injectable({ providedIn: 'root' })
export class BreadcrumbsService {
  private readonly router = inject(Router);
  private readonly store = inject(MockStore);
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  /** `menu` holds the menu's pages, and its first one is the home page. */
  trail(menu: () => Crumb[]) {
    return computed<Crumb[]>(() => {
      const [path] = this.url().split(/[?#]/);
      const [home, ...pages] = menu();
      if (path === home.link) return [home];

      let leaf: ActivatedRouteSnapshot = this.router.routerState.snapshot.root;
      while (leaf.firstChild) leaf = leaf.firstChild;
      const own = (leaf.data['crumbs'] as CrumbTrail | undefined)?.(leaf.params, this.store);
      if (own) return [home, ...own];

      const parent = pages.find((p) => path === p.link || path.startsWith(`${p.link}/`));
      const here: Crumb[] = path === parent?.link || !leaf.title ? [] : [{ label: leaf.title }];
      return [home, ...(parent ? [parent] : []), ...here];
    });
  }
}
