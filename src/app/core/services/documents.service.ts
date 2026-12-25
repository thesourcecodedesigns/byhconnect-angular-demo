import { Injectable, computed, inject } from '@angular/core';

import { locale } from '../language';
import { DOCUMENT_NAMES, type ExpiringDocument, expiringDocuments } from '../data/documents';
import { parseIsoDate } from '../dates';
import type { Property } from '../models';
import { AnnouncementsService } from './announcements.service';
import { PropertiesService } from './properties.service';
import { SettingsService } from './settings.service';

const dateText = new Intl.DateTimeFormat(locale(), {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

/** Licences and leases that run out, on listings that guests can book or that are suspended. */
@Injectable({ providedIn: 'root' })
export class DocumentsService {
  private readonly properties = inject(PropertiesService);
  private readonly settings = inject(SettingsService);
  private readonly announcements = inject(AnnouncementsService);

  /** The soonest first. Documents without a date come after those that have ended. */
  readonly all = computed(() => {
    const order = (d: ExpiringDocument) => d.days ?? -0.5;
    return this.properties
      .open()
      .filter((p) => p.status === 'live' || p.status === 'suspended')
      .flatMap((p) => this.of(p))
      .sort((a, b) => order(a) - order(b));
  });
  /** Ended, ending soon, or without a date. */
  readonly alerts = computed(() => this.all().filter((d) => d.state !== 'ok'));

  of(property: Property): ExpiringDocument[] {
    return expiringDocuments(property, this.settings.all().alertDays);
  }

  /** When the vendor was last reminded about this document, or null. */
  remindedAt(d: ExpiringDocument): string | null {
    return this.announcements.all().find((a) => a.documentKey === d.key)?.sentAt ?? null;
  }

  /** Sends the vendor a notice. Returns false when their team cannot read it. */
  remind(d: ExpiringDocument): boolean {
    const name = DOCUMENT_NAMES[d.type];
    const place = d.property.name;
    const date = d.expires && dateText.format(parseIsoDate(d.expires));
    const title = !date
      ? $localize`Add the end date of the ${d.type === 'fssai' ? name : $localize`lease`}:word: for ${place}:place:`
      : $localize`${name}:name: for ${place}:place: ${d.state === 'expired' ? $localize`ended` : $localize`ends`}:word: on ${date}:date:`;
    return !!this.announcements.send(
      {
        title,
        text: $localize`Open Properties, choose ${place}:place:, and go to the Documents step. Add the ${date ? $localize`renewed document and its new end date` : $localize`end date`}:word: there.`,
        important: true,
        documentKey: d.key,
      },
      { to: 'chosen', vendorIds: [d.property.vendorId] },
    );
  }
}
