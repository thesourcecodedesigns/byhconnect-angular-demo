import { Injectable, inject } from '@angular/core';

import { listingKey, parseListingLink, siteFor } from '../data/listing-links';
import { sampleListing, toPhotos, toRoomType } from '../data/sample-listings';
import { newId } from '../ids';
import type { ImportedListing, PartnerSite, Property } from '../models';
import { PartnerSitesService } from './partner-sites.service';
import { SessionService } from './session.service';
import { SettingsService } from './settings.service';

export type LinkCheck =
  { ok: true; url: URL; site: PartnerSite } | { ok: false; reason: string; existing?: Property };

const FETCH_MS = 1200;

/**
 * Fills in a listing from its page on another booking site.
 * The demo never contacts that site: `fetch` returns made-up details. The real app must do this on
 * the server, and only for domains on the partner sites list.
 */
@Injectable({ providedIn: 'root' })
export class ListingImportService {
  private readonly sites = inject(PartnerSitesService);
  private readonly settings = inject(SettingsService);
  private readonly session = inject(SessionService);

  check(text: string): LinkCheck {
    const url = parseListingLink(text);
    if (!url)
      return { ok: false, reason: $localize`That is not a web link. Copy it from your browser.` };
    const site = siteFor(url, this.sites.all());
    if (!site)
      return {
        ok: false,
        reason: $localize`We cannot import from ${url.hostname.replace(/^www\./, '')}:www: yet.`,
      };
    if (!site.active)
      return {
        ok: false,
        reason: $localize`Importing from ${site.name}:name: is switched off at the moment.`,
      };
    if (url.pathname === '/' && !url.search)
      return {
        ok: false,
        reason: $localize`This is the ${site.name}:name: home page. Open your own listing and copy its link.`,
      };
    const key = listingKey(url, site);
    const existing = this.session.myProperties().find((p) => {
      const own = parseListingLink(p.externalLink);
      return own && listingKey(own, siteFor(own, this.sites.all())) === key;
    });
    if (existing)
      return { ok: false, reason: $localize`You have already added this listing.`, existing };
    return { ok: true, url, site };
  }

  /** Rejects when the page cannot be read. In the demo, a link containing "private" does that. */
  async fetch(url: URL, site: PartnerSite): Promise<ImportedListing> {
    await new Promise((done) => setTimeout(done, FETCH_MS));
    if (/private/i.test(url.pathname)) throw new Error($localize`The page could not be read`);
    const { rooms, images, ...details } = structuredClone(
      sampleListing(listingKey(url, site), site.id),
    );
    const offered = this.settings.offered('stay');
    return {
      ...details,
      amenities: details.amenities.filter((a) => offered.includes(a)),
      siteName: site.name,
      link: url.href,
      roomTypes: rooms.map((r) => toRoomType(newId('room'), r)),
      photos: toPhotos(images, () => newId('photo')),
    };
  }
}
