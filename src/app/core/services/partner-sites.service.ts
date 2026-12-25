import { Injectable, computed, inject } from '@angular/core';

import { cleanDomain, siteFor } from '../data/listing-links';
import { MockStore } from '../data/mock-store';
import { newId } from '../ids';
import type { PartnerSite } from '../models';
import { ActivityService } from './activity.service';
import { SessionService } from './session.service';

/** The booking sites that partners may import listings from. */
@Injectable({ providedIn: 'root' })
export class PartnerSitesService {
  private readonly store = inject(MockStore);
  private readonly activity = inject(ActivityService);
  private readonly session = inject(SessionService);

  readonly all = this.store.select('partnerSites');
  readonly active = computed(() => this.all().filter((s) => s.active));

  /** Explains why a site cannot be added, or returns null when it can. */
  problem(name: string, domains: string[]): string | null {
    if (this.all().some((s) => s.name.toLowerCase() === name.trim().toLowerCase()))
      return $localize`${name.trim()}:name: is already on the list`;
    for (const d of domains) {
      const domain = cleanDomain(d);
      if (!domain) return $localize`“${d}:d:” is not a web address`;
      const taken =
        siteFor(new URL(`https://${domain}`), this.all()) ??
        this.all().find((s) => s.domains.some((own) => own.endsWith(`.${domain}`)));
      if (taken) return $localize`${domain}:domain: already belongs to ${taken.name}:name:`;
    }
    return domains.length ? null : $localize`Enter at least one web address`;
  }

  add(name: string, domains: string[]): void {
    const site: PartnerSite = {
      id: newId('site'),
      name: name.trim(),
      domains: [...new Set(domains.map((d) => cleanDomain(d)!))],
      active: true,
      addedAt: new Date().toISOString(),
      addedBy: this.session.account()?.name ?? $localize`Unknown`,
    };
    this.store.update('partnerSites', (list) => [...list, site]);
    this.activity.log('websites', $localize`Added the partner website ${site.name}:name:`);
  }

  setActive(id: string, active: boolean): void {
    this.store.update('partnerSites', (list) =>
      list.map((s) => (s.id === id ? { ...s, active } : s)),
    );
    this.activity.log(
      'websites',
      $localize`Turned importing from ${this.nameOf(id)}:id: ${active ? $localize`on` : $localize`off`}:word:`,
    );
  }

  /** Listings already imported from the site keep their details and link. */
  remove(id: string): void {
    this.activity.log('websites', $localize`Removed the partner website ${this.nameOf(id)}:id:`);
    this.store.update('partnerSites', (list) => list.filter((s) => s.id !== id));
  }

  private nameOf(id: string): string {
    return this.all().find((s) => s.id === id)?.name ?? '';
  }
}
