import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';

import type { ImportPart, ImportedListing, PropertyType } from '../../core/models';
import { SettingsService } from '../../core/services/settings.service';
import { IconComponent } from '../../ui/icon.component';
import { InrPipe } from '../../ui/inr.pipe';
import { ClockPipe } from '../../ui/time.pipe';
import { TermPipe } from '../../ui/term.pipe';

export interface ImportChoice {
  type: PropertyType;
  parts: ReadonlySet<ImportPart>;
}

const PARTS: { id: ImportPart; title: string }[] = [
  { id: 'about', title: $localize`Name and description` },
  { id: 'photos', title: $localize`Photos` },
  { id: 'location', title: $localize`Location` },
  { id: 'rooms', title: $localize`Rooms` },
  { id: 'prices', title: $localize`Prices` },
  { id: 'amenities', title: $localize`Amenities` },
  { id: 'policies', title: $localize`Rules` },
];

/** Shows what was fetched, so the partner can leave parts out before the listing is created. */
@Component({
  selector: 'app-import-check',
  imports: [
    TermPipe,
    ClockPipe,
    IconComponent,
    InrPipe,
    MatCheckboxModule,
    MatFormFieldModule,
    MatSelectModule,
  ],
  template: `
    <div class="page-head">
      <div>
        <h1 i18n>Check what we found</h1>
        <p i18n>Untick anything you do not want. You can change every detail in the next steps.</p>
      </div>
    </div>
    <p class="notice notice--wait">
      <app-icon name="info" />
      <span i18n
        >Demo: these are sample details. The app did not open the
        {{ listing().siteName }} page.</span
      >
    </p>
    <section class="panel panel--flush">
      <div class="part">
        <mat-form-field subscriptSizing="dynamic">
          <mat-label i18n>Type of place</mat-label>
          <mat-select [value]="type()" (valueChange)="type.set($event)">
            @for (t of types(); track t.type) {
              <mat-option [value]="t.type">{{ t.type | term }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
      </div>
      @for (p of parts; track p.id) {
        <div class="part" [class.off]="!on(p.id)">
          <mat-checkbox
            [checked]="on(p.id)"
            [disabled]="p.id === 'prices' && !on('rooms')"
            (change)="toggle(p.id, $event.checked)"
            ><strong>{{ p.title }}</strong></mat-checkbox
          >
          <div class="found">
            @switch (p.id) {
              @case ('about') {
                <p class="strong">{{ listing().name }}</p>
                <p>{{ listing().description }}</p>
              }
              @case ('photos') {
                <div class="photos">
                  @for (photo of listing().photos; track photo.id; let i = $index) {
                    <img [src]="photo.src" [alt]="texts.photo(photo.category | term, i + 1)" />
                  }
                </div>
              }
              @case ('location') {
                <p>{{ place() }}</p>
                @if (!listing().location.address) {
                  <p class="small muted" i18n>
                    {{ listing().siteName }} does not show the full address. Add it in the Location
                    step.
                  </p>
                }
              }
              @case ('rooms') {
                <ul>
                  @for (r of listing().roomTypes; track r.id) {
                    <li i18n>
                      {{ r.name }}{{ r.units > 1 ? texts.rooms(r.units) : '' }}. {{ r.beds }}, up to
                      {{ r.maxGuests }} guests
                    </li>
                  }
                </ul>
              }
              @case ('prices') {
                <ul>
                  @for (r of listing().roomTypes; track r.id) {
                    <li i18n>
                      {{ r.name }}: <span class="num">{{ r.basePrice | inr }}</span> a night{{
                        r.breakfastIncluded ? texts.withBreakfast : ''
                      }}
                    </li>
                  }
                </ul>
                <p class="small muted" i18n>
                  Prices on other sites change by date, so check these before you go live.
                </p>
              }
              @case ('amenities') {
                <p>{{ listing().amenities | term }}</p>
              }
              @case ('policies') {
                <p i18n>
                  Check-in from {{ listing().policies.checkIn | clock }}, check-out by
                  {{ listing().policies.checkOut | clock }}.
                  {{ listing().policies.petsAllowed ? texts.petsAllowed : texts.noPets }}
                  {{ listing().policies.houseRules }}
                </p>
              }
            }
          </div>
        </div>
      }
    </section>
    <p class="small muted" i18n>
      Guest reviews are never brought in. You add your contact numbers, documents and bank details
      yourself.
    </p>
    <mat-checkbox [checked]="mine()" (change)="mine.set($event.checked)" i18n
      >I manage this listing and may use its photos and text here</mat-checkbox
    >
    <div class="row">
      <button
        type="button"
        class="btn btn--accent"
        [disabled]="!mine() || !kept().size"
        (click)="use()"
        i18n
      >
        Use these details
      </button>
      <button type="button" class="btn btn--text" (click)="cancelled.emit()" i18n>
        Try another link
      </button>
    </div>
  `,
  styles: `
    :host {
      display: grid;
      gap: 1.25rem;
      grid-template-columns: minmax(0, 1fr);
    }
    .part {
      display: grid;
      gap: 0.25rem 1rem;
      padding: 0.875rem 1.25rem;
      border-top: 1px solid var(--byh-border-subtle);
      font-size: var(--byh-text-md);
    }
    .part:first-child {
      border-top: 0;
    }
    .off .found {
      opacity: 0.45;
    }
    .found {
      padding-left: 0.625rem;
    }
    .photos {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    img {
      width: 7rem;
      aspect-ratio: 4 / 3;
      object-fit: cover;
      border-radius: var(--byh-radius-sm);
    }
    @media (min-width: 48rem) {
      .part:not(:first-child) {
        grid-template-columns: 14rem minmax(0, 1fr);
      }
      .found {
        padding: 0.625rem 0;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImportCheckComponent {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    photo: (category: unknown, i: unknown) => $localize`${category}:category: photo ${i}:i:`,
    rooms: (units: unknown) => $localize`, ${units}:units: rooms`,
    withBreakfast: $localize`, with breakfast`,
    petsAllowed: $localize`Pets allowed.`,
    noPets: $localize`No pets.`,
  };

  readonly listing = input.required<ImportedListing>();
  readonly accepted = output<ImportChoice>();
  readonly cancelled = output<void>();

  private readonly settings = inject(SettingsService);
  protected readonly types = computed(() => this.settings.types().filter((t) => t.kind === 'stay'));
  protected readonly parts = PARTS;
  protected readonly type = linkedSignal(() => {
    const { type } = this.listing();
    return this.types().some((t) => t.type === type) ? type : this.types()[0].type;
  });
  protected readonly mine = signal(false);
  private readonly ticked = signal<ReadonlySet<ImportPart>>(new Set(PARTS.map((p) => p.id)));
  /** Prices belong to rooms, so leaving out the rooms leaves out the prices. */
  protected readonly kept = computed<ReadonlySet<ImportPart>>(() => {
    const kept = new Set(this.ticked());
    if (!kept.has('rooms')) kept.delete('prices');
    return kept;
  });
  protected readonly place = computed(() => {
    const l = this.listing().location;
    return [l.address, l.locality, l.city, l.pincode].filter(Boolean).join(', ');
  });

  protected on(part: ImportPart): boolean {
    return this.kept().has(part);
  }

  protected toggle(part: ImportPart, on: boolean): void {
    this.ticked.update((t) => {
      const next = new Set(t);
      if (on) next.add(part);
      else next.delete(part);
      return next;
    });
  }

  protected use(): void {
    this.accepted.emit({ type: this.type(), parts: this.kept() });
  }
}
