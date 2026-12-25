import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';

import type { PartnerSite } from '../../core/models';
import { PartnerSitesService } from '../../core/services/partner-sites.service';
import { PropertiesService } from '../../core/services/properties.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../ui/confirm.service';
import { IconComponent } from '../../ui/icon.component';

/** Where the super admin decides which booking sites vendors can import listings from. */
@Component({
  selector: 'app-partner-sites-page',
  imports: [DatePipe, IconComponent, MatFormFieldModule, MatInputModule, MatSlideToggleModule],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1 i18n>Partner websites</h1>
          <p i18n>
            Vendors can import a listing by pasting its link from any site switched on here.
          </p>
        </div>
        @if (!adding() && canChange()) {
          <button type="button" class="btn btn--accent" (click)="open()" i18n>
            <app-icon name="plus" />Add a website
          </button>
        }
      </div>

      @if (adding()) {
        <form class="panel" (submit)="$event.preventDefault(); add()">
          <h2 i18n>Add a website</h2>
          <div class="form-grid">
            <mat-form-field>
              <mat-label i18n>Name</mat-label>
              <input
                matInput
                maxlength="40"
                autocomplete="off"
                [value]="name()"
                (input)="name.set($any($event.target).value); problem.set('')"
              />
            </mat-form-field>
            <mat-form-field>
              <mat-label i18n>Web addresses</mat-label>
              <input
                matInput
                autocomplete="off"
                spellcheck="false"
                placeholder="agoda.com"
                i18n-placeholder
                [value]="domains()"
                (input)="domains.set($any($event.target).value); problem.set('')"
              />
              <mat-hint i18n>Separate more than one with commas</mat-hint>
            </mat-form-field>
          </div>
          <div aria-live="polite">
            @if (problem()) {
              <p class="notice notice--bad"><app-icon name="circle-alert" />{{ problem() }}</p>
            }
          </div>
          <div class="row">
            <button type="submit" class="btn" [disabled]="!name().trim() || !domains().trim()" i18n>
              Add website
            </button>
            <button type="button" class="btn btn--text" (click)="adding.set(false)" i18n>
              Close
            </button>
          </div>
        </form>
      }

      <section class="panel panel--flush">
        <ul class="list">
          @for (r of rows(); track r.site.id) {
            <li>
              <div class="grow">
                <strong>{{ r.site.name }}</strong>
                <p class="small muted">{{ r.site.domains.join(', ') }}</p>
                <p class="small muted" i18n>
                  {{ r.count }} {{ r.count === 1 ? texts.listing : texts.listings }} imported. Added
                  {{ r.site.addedAt | date: 'd MMM y' }} by {{ r.site.addedBy }}.
                </p>
              </div>
              <mat-slide-toggle
                [checked]="r.site.active"
                [disabled]="!canChange()"
                [aria-label]="texts.importFrom(r.site.name)"
                (change)="setActive(r.site, $event.checked)"
                >{{ r.site.active ? texts.onText : texts.off }}</mat-slide-toggle
              >
              @if (canChange()) {
                <button
                  type="button"
                  class="btn btn--danger btn--sm"
                  [attr.aria-label]="texts.remove(r.site.name)"
                  (click)="remove(r.site, r.count)"
                  i18n
                >
                  Remove
                </button>
              }
            </li>
          } @empty {
            <li class="empty" i18n>
              No websites yet. Vendors add every listing by hand until you add one.
            </li>
          }
        </ul>
      </section>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PartnerSitesPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    listing: $localize`listing`,
    listings: $localize`listings`,
    importFrom: (name: unknown) => $localize`Import from ${name}:name:`,
    onText: $localize`On`,
    off: $localize`Off`,
    remove: (name: unknown) => $localize`Remove ${name}:name:`,
  };

  private readonly service = inject(PartnerSitesService);
  private readonly session = inject(SessionService);
  protected readonly canChange = computed(() => this.session.can('websites'));
  private readonly properties = inject(PropertiesService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  protected readonly adding = signal(false);
  protected readonly name = signal('');
  protected readonly domains = signal('');
  protected readonly problem = signal('');
  protected readonly rows = computed(() =>
    this.service.all().map((site) => ({
      site,
      count: this.properties.all().filter((p) => p.importedFrom?.siteName === site.name).length,
    })),
  );

  protected open(): void {
    this.name.set('');
    this.domains.set('');
    this.problem.set('');
    this.adding.set(true);
  }

  protected add(): void {
    const domains = this.domains()
      .split(/[\s,]+/)
      .filter(Boolean);
    const problem = this.service.problem(this.name(), domains);
    if (problem) {
      this.problem.set(problem);
      return;
    }
    this.service.add(this.name(), domains);
    this.adding.set(false);
    this.toast.show($localize`Vendors can now import from ${this.name().trim()}:name:`);
  }

  protected setActive(site: PartnerSite, active: boolean): void {
    this.service.setActive(site.id, active);
    this.toast.show(
      $localize`Importing from ${site.name}:name: is ${active ? $localize`on` : $localize`off`}:word:`,
    );
  }

  protected async remove(site: PartnerSite, count: number): Promise<void> {
    const ok = await this.confirm.ask({
      title: $localize`Remove ${site.name}:name:?`,
      body: $localize`Vendors can no longer import from it.${count ? $localize` Listings already imported stay as they are.` : ''}:word:`,
      action: $localize`Remove website`,
      danger: true,
    });
    if (!ok) return;
    this.service.remove(site.id);
    this.toast.show($localize`${site.name}:name: is removed`);
  }
}
