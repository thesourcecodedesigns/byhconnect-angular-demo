import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';

import { countOf } from '../../../core/data/app-settings';
import type { City } from '../../../core/models';
import { SessionService } from '../../../core/services/session.service';
import { SettingsService } from '../../../core/services/settings.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmService } from '../../../ui/confirm.service';
import { IconComponent } from '../../../ui/icon.component';
import { MapPinComponent } from '../../../ui/map-pin.component';

/** Where a map opens while a new city has no place yet. */
const KERALA = { lat: 10.3, lng: 76.4 };

@Component({
  selector: 'app-city-settings',
  imports: [
    IconComponent,
    MapPinComponent,
    MatFormFieldModule,
    MatInputModule,
    MatSlideToggleModule,
  ],
  template: `
    @if (draft(); as d) {
      <form class="panel" (submit)="$event.preventDefault(); save()">
        <h2>{{ d.id ? texts.editCity : texts.newCity }}</h2>
        <div class="form-grid">
          <mat-form-field>
            <mat-label i18n>Name</mat-label>
            <input
              matInput
              maxlength="40"
              autocomplete="off"
              [value]="d.name"
              (input)="patch({ name: $any($event.target).value })"
            />
          </mat-form-field>
          <mat-form-field>
            <mat-label i18n>State</mat-label>
            <input
              matInput
              maxlength="40"
              autocomplete="off"
              [value]="d.state"
              (input)="patch({ state: $any($event.target).value })"
            />
          </mat-form-field>
        </div>
        <p class="small muted" i18n>
          Click the map to put the pin on the city. New listings there start from it.
        </p>
        <app-map-pin
          label="Map with the city"
          i18n-label
          [lat]="d.lat || start.lat"
          [lng]="d.lng || start.lng"
          [zoom]="d.id ? 11 : 7"
          (moved)="patch($event)"
        />
        <div class="form-grid">
          <mat-form-field>
            <mat-label i18n>Latitude</mat-label>
            <input
              matInput
              type="number"
              step="any"
              [value]="d.lat || ''"
              (change)="patch({ lat: +$any($event.target).value })"
            />
          </mat-form-field>
          <mat-form-field>
            <mat-label i18n>Longitude</mat-label>
            <input
              matInput
              type="number"
              step="any"
              [value]="d.lng || ''"
              (change)="patch({ lng: +$any($event.target).value })"
            />
          </mat-form-field>
        </div>
        @if (d.id && used(d)) {
          <p class="small muted" i18n>
            A new name also changes the address of {{ count(used(d), texts.listing) }}.
          </p>
        }
        @if (problem()) {
          <p class="notice notice--bad" role="alert">
            <app-icon name="circle-alert" /><span>{{ problem() }}</span>
          </p>
        }
        <div class="row">
          <button type="submit" class="btn">{{ d.id ? texts.saveCity : texts.addCity }}</button>
          <button type="button" class="btn btn--text" (click)="draft.set(null)" i18n>Cancel</button>
        </div>
      </form>
    }
    <section class="panel panel--flush">
      <div class="panel-head">
        <div>
          <h2 i18n>Cities</h2>
          <p class="small muted" i18n>Where vendors can list a property.</p>
        </div>
        @if (canChange() && !draft()) {
          <button type="button" class="btn btn--outline btn--sm" (click)="edit(null)" i18n>
            <app-icon name="plus" [size]="16" />Add a city
          </button>
        }
      </div>
      <ul class="list">
        @for (c of rows(); track c.id) {
          <li>
            <app-icon name="map-pin" />
            <div class="grow">
              <strong>{{ c.name }}</strong>
              <p class="small muted">{{ c.state }}. {{ count(used(c), texts.listing) }}</p>
            </div>
            <mat-slide-toggle
              [checked]="c.on"
              [disabled]="!canChange()"
              [aria-label]="texts.offerToVendors(c.name)"
              (change)="setOn(c, $event.checked); $event.source.checked = isOn(c.id)"
              >{{ c.on ? texts.onText : texts.off }}</mat-slide-toggle
            >
            @if (canChange()) {
              <div class="row">
                <button type="button" class="btn btn--text btn--sm" (click)="edit(c)" i18n>
                  Edit<span class="sr-only"> {{ c.name }}</span>
                </button>
                <button type="button" class="btn btn--danger btn--sm" (click)="remove(c)" i18n>
                  Delete<span class="sr-only"> {{ c.name }}</span>
                </button>
              </div>
            }
          </li>
        }
      </ul>
    </section>
    <p class="small muted" i18n>
      Switching a city off stops vendors choosing it for a listing. Listings already there do not
      change. A city can be deleted only when no listing uses it.
    </p>
  `,
  styles: `
    :host {
      display: grid;
      gap: 1.5rem;
      grid-template-columns: minmax(0, 1fr);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CitySettingsComponent {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    editCity: $localize`Edit city`,
    newCity: $localize`New city`,
    listing: $localize`listing`,
    saveCity: $localize`Save city`,
    addCity: $localize`Add city`,
    offerToVendors: (name: unknown) => $localize`Offer ${name}:name: to vendors`,
    onText: $localize`On`,
    off: $localize`Off`,
  };

  private readonly service = inject(SettingsService);
  private readonly session = inject(SessionService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  protected readonly start = KERALA;
  protected readonly canChange = computed(() => this.session.can('settings'));
  protected readonly count = countOf;
  protected readonly rows = computed(() =>
    [...this.service.all().cities].sort((a, b) => a.name.localeCompare(b.name)),
  );
  protected readonly draft = signal<City | null>(null);
  protected readonly problem = signal<string | null>(null);

  protected used(c: City): number {
    // The draft may already have a new name, so look the saved one up.
    const saved = this.service.all().cities.find((x) => x.id === c.id);
    return saved ? this.service.listingsInCity(saved.name) : 0;
  }

  protected isOn(id: string): boolean {
    return !!this.service.cities().find((c) => c.id === id);
  }

  protected edit(c: City | null): void {
    this.problem.set(null);
    this.draft.set(c ?? this.service.newCity());
  }

  protected patch(change: Partial<City>): void {
    this.problem.set(null);
    this.draft.update((d) => d && { ...d, ...change });
  }

  protected save(): void {
    const d = this.draft()!;
    this.problem.set(this.service.saveCity(d));
    if (this.problem()) return;
    this.draft.set(null);
    this.toast.show(
      d.id
        ? $localize`${d.name.trim()}:name: is saved`
        : $localize`Vendors can now list in ${d.name.trim()}:name:`,
    );
  }

  protected setOn(c: City, on: boolean): void {
    this.toast.show(
      this.service.setCityOn(c.id, on) ??
        $localize`Vendors ${on ? $localize`can` : $localize`can no longer`}:word: choose ${c.name}:name:`,
    );
  }

  protected async remove(c: City): Promise<void> {
    const inUse = this.service.cityInUse(c);
    if (inUse) {
      this.toast.show($localize`${c.name}:name: cannot be deleted. ${inUse}:inUse:`);
      return;
    }
    const ok = await this.confirm.ask({
      title: $localize`Delete ${c.name}:name:?`,
      body: $localize`No listing uses it. Its popular areas leave the homepage too.`,
      action: $localize`Delete city`,
      danger: true,
    });
    if (!ok) return;
    this.toast.show(this.service.removeCity(c) ?? $localize`${c.name}:name: is deleted`);
    if (this.draft()?.id === c.id) this.draft.set(null);
  }
}
