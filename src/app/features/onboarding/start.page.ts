import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import type { TypeOption } from '../../core/data/reference.data';
import { importedDetails } from '../../core/data/imported-details';
import type { ImportedListing, ListingChoice, PropertyKind } from '../../core/models';
import { PartnerSitesService } from '../../core/services/partner-sites.service';
import { PropertiesService } from '../../core/services/properties.service';
import { SettingsService } from '../../core/services/settings.service';
import { IconComponent } from '../../ui/icon.component';
import { type ImportChoice, ImportCheckComponent } from './import-check.component';
import { ImportPanelComponent } from './import-panel.component';
import { TermPipe } from '../../ui/term.pipe';

const HEADINGS: { kind: PropertyKind; title: string }[] = [
  { kind: 'stay', title: $localize`Places to stay` },
  { kind: 'restaurant', title: $localize`Places to eat and drink` },
  { kind: 'hall', title: $localize`Halls and meeting venues` },
  { kind: 'cinema', title: $localize`Movie theatres` },
  { kind: 'seminar', title: $localize`Seminar halls` },
  { kind: 'stadium', title: $localize`Stadiums` },
];

type Question = 'type' | 'space' | 'rooms' | 'check';

/** The questions before the eight listing steps. Only stays other than hotels answer more than the first; the rest skip the ones that do not apply. */
@Component({
  selector: 'app-start-page',
  imports: [TermPipe, IconComponent, ImportCheckComponent, ImportPanelComponent],
  templateUrl: './start.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StartPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    whatDoYouWant: $localize`What do you want to list?`,
    orStartFreshWhat: $localize`Or start fresh: what do you want to list?`,
  };

  private readonly properties = inject(PropertiesService);
  protected readonly sites = inject(PartnerSitesService);
  private readonly router = inject(Router);

  private readonly settings = inject(SettingsService);

  /** The types on offer, without the headings that have none. */
  protected readonly groups = computed(() =>
    HEADINGS.map(({ kind, title }) => ({
      title,
      types: this.settings.types().filter((t) => t.kind === kind),
    })).filter((g) => g.types.length),
  );
  /** Links from other sites bring in stays only. */
  protected readonly canImport = computed(
    () => this.sites.active().length > 0 && this.settings.types().some((t) => t.kind === 'stay'),
  );

  private readonly trail = signal<Question[]>(['type']);
  protected readonly question = computed(() => this.trail().at(-1)!);
  protected readonly canGoBack = computed(() => this.trail().length > 1);
  protected readonly type = signal<TypeOption | null>(null);
  /** A listing page we could not import from, kept for staff to check. */
  protected readonly link = signal('');
  protected readonly listing = signal<ImportedListing | null>(null);

  protected chooseType(t: TypeOption): void {
    this.type.set(t);
    if (t.kind !== 'stay') this.create(null);
    else if (t.type === 'Hotel') this.create('grouped');
    else this.go('space');
  }

  protected chooseSpace(entire: boolean): void {
    if (entire) this.create('entire');
    else this.go('rooms');
  }

  protected back(): void {
    this.trail.update((t) => t.slice(0, -1));
  }

  protected review(listing: ImportedListing): void {
    this.listing.set(listing);
    this.go('check');
  }

  protected useImport({ type, parts }: ImportChoice): void {
    const listing = this.listing()!;
    this.open(
      this.properties.create({
        type,
        kind: 'stay',
        // Hotels are always sold by category.
        listingChoice: type === 'Hotel' ? 'grouped' : listing.listingChoice,
        externalLink: listing.link,
        details: importedDetails(listing, parts, new Date().toISOString()),
      }),
    );
  }

  protected create(listingChoice: ListingChoice | null): void {
    const { type, kind } = this.type()!;
    this.open(this.properties.create({ type, kind, listingChoice, externalLink: this.link() }));
  }

  private open(id: string): void {
    void this.router.navigate(['/properties', id, 'listing', 'basic']);
  }

  private go(q: Question): void {
    this.trail.update((t) => [...t, q]);
  }
}
