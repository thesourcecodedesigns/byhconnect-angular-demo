import { Injectable, computed, inject } from '@angular/core';

import { cleanDomain, siteFor } from '../data/listing-links';
import { MockStore } from '../data/mock-store';
import { newId } from '../ids';
import type { PartnerSite } from '../models';
import { SessionService } from './session.service';

/** The booking sites that partners may import listings from. */
@Injectable({ providedIn: 'root' })
export class PartnerSitesService {
  private readonly store = inject(MockStore);
  private readonly session = inject(SessionService);

  readonly all = this.store.select('partnerSites');
  readonly active = computed(() => this.all().filter((s) => s.active));

  /** Explains why a site cannot be added, or returns null when it can. */
  problem(name: string, domains: string[]): string | null {
    if (this.all().some((s) => s.name.toLowerCase() === name.trim().toLowerCase()))
      return `${name.trim()} is already on the list`;
    for (const d of domains) {
      const domain = cleanDomain(d);
      if (!domain) return `“${d}” is not a web address`;
      const taken =
        siteFor(new URL(`https://${domain}`), this.all()) ??
        this.all().find((s) => s.domains.some((own) => own.endsWith(`.${domain}`)));
      if (taken) return `${domain} already belongs to ${taken.name}`;
    }
    return domains.length ? null : 'Enter at least one web address';
  }

  add(name: string, domains: string[]): void {
    const site: PartnerSite = {
      id: newId('site'),
      name: name.trim(),
      domains: [...new Set(domains.map((d) => cleanDomain(d)!))],
      active: true,
      addedAt: new Date().toISOString(),
      addedBy: this.session.account()?.name ?? 'Unknown',
    };
    this.store.update('partnerSites', (list) => [...list, site]);
  }

  setActive(id: string, active: boolean): void {
    this.store.update('partnerSites', (list) =>
      list.map((s) => (s.id === id ? { ...s, active } : s)),
    );
  }

  /** Listings already imported from the site keep their details and link. */
  remove(id: string): void {
    this.store.update('partnerSites', (list) => list.filter((s) => s.id !== id));
  }
}
