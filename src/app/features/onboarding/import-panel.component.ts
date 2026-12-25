import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  output,
  signal,
} from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';

import { locale } from '../../core/language';
import { parseListingLink } from '../../core/data/listing-links';
import type { ImportedListing, Property } from '../../core/models';
import { ListingImportService } from '../../core/services/listing-import.service';
import { PartnerSitesService } from '../../core/services/partner-sites.service';
import { IconComponent } from '../../ui/icon.component';

/** Takes the link of a listing on another booking site and fetches its details. */
@Component({
  selector: 'app-import-panel',
  imports: [IconComponent, MatFormFieldModule, MatInputModule, RouterLink],
  template: `
    <form class="panel" (submit)="$event.preventDefault(); fetch()">
      <div>
        <h2 i18n>Already on another booking site?</h2>
        <p class="muted" i18n>Paste the link to your listing and we fill in the details for you.</p>
      </div>
      <div class="link-row">
        <mat-form-field subscriptSizing="dynamic">
          <mat-label i18n>Link to your listing</mat-label>
          <input
            matInput
            type="text"
            inputmode="url"
            autocomplete="off"
            spellcheck="false"
            [value]="link()"
            [disabled]="busy()"
            (input)="edit($any($event.target).value)"
          />
        </mat-form-field>
        <button type="submit" class="btn btn--accent" [disabled]="busy() || !link().trim()">
          <app-icon name="download" />{{ busy() ? texts.fetching : texts.fetchDetails }}
        </button>
      </div>
      <p class="small muted" i18n>Works with {{ siteNames() }}.</p>
      <div aria-live="polite">
        @if (busy(); as site) {
          <p class="notice" i18n><app-icon name="clock" />Reading your {{ site }} listing...</p>
        } @else if (problem()) {
          <div class="notice notice--wait">
            <app-icon name="triangle-alert" />
            <div class="stack">
              <p>{{ problem() }}</p>
              <div class="row">
                @if (existing(); as p) {
                  <a
                    class="btn btn--outline btn--sm"
                    [routerLink]="['/properties', p.id, 'listing', 'basic']"
                    i18n
                    >Open {{ p.name || texts.theListing }}</a
                  >
                } @else if (canKeep()) {
                  <button type="button" class="btn btn--outline btn--sm" (click)="keep()" i18n>
                    Add the details by hand
                  </button>
                }
              </div>
            </div>
          </div>
        }
      </div>
    </form>
  `,
  styles: `
    .link-row {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      align-items: center;
    }
    mat-form-field {
      flex: 1 1 18rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImportPanelComponent {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    fetching: $localize`Fetching...`,
    fetchDetails: $localize`Fetch details`,
    theListing: $localize`the listing`,
  };

  private readonly importer = inject(ListingImportService);
  private readonly sites = inject(PartnerSitesService);
  private readonly destroyRef = inject(DestroyRef);

  readonly fetched = output<ImportedListing>();
  /** The partner goes on by hand. The link is kept so staff can check against it. */
  readonly byHand = output<string>();

  protected readonly link = signal('');
  /** The name of the site being read. */
  protected readonly busy = signal<string | null>(null);
  protected readonly problem = signal('');
  protected readonly existing = signal<Property | null>(null);
  protected readonly canKeep = computed(() => !!parseListingLink(this.link()));
  protected readonly siteNames = computed(() =>
    new Intl.ListFormat(locale(), { type: 'conjunction' }).format(
      this.sites.active().map((s) => s.name),
    ),
  );

  protected edit(link: string): void {
    this.link.set(link);
    this.problem.set('');
    this.existing.set(null);
  }

  protected keep(): void {
    this.byHand.emit(parseListingLink(this.link())!.href);
  }

  protected async fetch(): Promise<void> {
    if (this.busy() || !this.link().trim()) return;
    this.edit(this.link());
    const check = this.importer.check(this.link());
    if (!check.ok) {
      this.problem.set(check.reason);
      this.existing.set(check.existing ?? null);
      return;
    }
    this.busy.set(check.site.name);
    try {
      const listing = await this.importer.fetch(check.url, check.site);
      if (!this.destroyRef.destroyed) this.fetched.emit(listing);
    } catch {
      this.problem.set(
        $localize`We could not read that ${check.site.name}:name: page. Check that the listing is public, or add the details by hand.`,
      );
    } finally {
      this.busy.set(null);
    }
  }
}
