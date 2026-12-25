import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';

import { SessionService } from '../../core/services/session.service';
import { IconComponent } from '../../ui/icon.component';
import { AmenitySettingsComponent } from './settings/amenity-settings.component';
import { CitySettingsComponent } from './settings/city-settings.component';
import { LimitSettingsComponent } from './settings/limit-settings.component';
import { PolicySettingsComponent } from './settings/policy-settings.component';
import { PriceSettingsComponent } from './settings/price-settings.component';
import { TicketSettingsComponent } from './settings/ticket-settings.component';
import { TypeSettingsComponent } from './settings/type-settings.component';

type Tab = 'limits' | 'prices' | 'policies' | 'amenities' | 'types' | 'cities';

/** The rules and lists that apply to every vendor. */
@Component({
  selector: 'app-settings-page',
  imports: [
    AmenitySettingsComponent,
    CitySettingsComponent,
    IconComponent,
    LimitSettingsComponent,
    PolicySettingsComponent,
    PriceSettingsComponent,
    TicketSettingsComponent,
    TypeSettingsComponent,
  ],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1 i18n>App settings</h1>
          <p i18n>Rules and lists that apply to every vendor.</p>
        </div>
      </div>
      <div class="row" role="group" aria-label="Settings" i18n-aria-label>
        @for (t of tabs; track t.id) {
          <button
            type="button"
            class="chip"
            [attr.aria-pressed]="tab() === t.id"
            (click)="tab.set(t.id)"
          >
            {{ t.label }}
          </button>
        }
      </div>
      @if (!session.can('settings')) {
        <p class="notice">
          <app-icon name="lock" /><span i18n>You can see these settings but not change them.</span>
        </p>
      }
      @switch (tab()) {
        @case ('limits') {
          <app-limit-settings />
        }
        @case ('prices') {
          <app-price-settings />
        }
        @case ('policies') {
          <app-policy-settings />
          <app-ticket-settings />
        }
        @case ('amenities') {
          <app-amenity-settings />
        }
        @case ('types') {
          <app-type-settings />
        }
        @case ('cities') {
          <app-city-settings />
        }
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsPage {
  protected readonly session = inject(SessionService);
  protected readonly tab = signal<Tab>('limits');
  protected readonly tabs: { id: Tab; label: string }[] = [
    { id: 'limits', label: $localize`Amounts and time limits` },
    { id: 'prices', label: $localize`Prices and taxes` },
    { id: 'policies', label: $localize`Cancellation and tickets` },
    { id: 'amenities', label: $localize`Amenities` },
    { id: 'types', label: $localize`Property categories` },
    { id: 'cities', label: $localize`Cities` },
  ];
}
