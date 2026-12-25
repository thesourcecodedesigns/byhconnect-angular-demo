import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';

import { SessionService } from '../../core/services/session.service';
import { IconComponent } from '../../ui/icon.component';
import { BannerSettingsComponent } from './homepage/banner-settings.component';
import { CouponSettingsComponent } from './homepage/coupon-settings.component';
import { FeaturedSettingsComponent } from './homepage/featured-settings.component';
import { TagSettingsComponent } from './homepage/tag-settings.component';
import { TileSettingsComponent } from './homepage/tile-settings.component';
import { HomepagePreviewComponent } from './homepage/homepage-preview.component';

type Tab = 'banners' | 'featured' | 'coupons' | 'tiles' | 'search';

/** What guests see first in the app, next to a preview of it. */
@Component({
  selector: 'app-homepage-page',
  imports: [
    BannerSettingsComponent,
    CouponSettingsComponent,
    FeaturedSettingsComponent,
    HomepagePreviewComponent,
    IconComponent,
    TagSettingsComponent,
    TileSettingsComponent,
  ],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1 i18n>Homepage and coupons</h1>
          <p i18n>What guests see first in the Book Your Hour app, and the codes they can use.</p>
        </div>
      </div>
      <div class="row" role="group" aria-label="Parts of the homepage" i18n-aria-label>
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
      @if (!session.can('homepage')) {
        <p class="notice">
          <app-icon name="lock" /><span i18n>You can see the homepage but not change it.</span>
        </p>
      }
      <div class="cols-main">
        @switch (tab()) {
          @case ('banners') {
            <app-banner-settings />
          }
          @case ('featured') {
            <app-featured-settings />
          }
          @case ('coupons') {
            <app-coupon-settings />
          }
          @case ('tiles') {
            <app-tile-settings />
          }
          @case ('search') {
            <app-tag-settings />
          }
        }
        <app-homepage-preview />
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomepagePage {
  protected readonly session = inject(SessionService);
  protected readonly tab = signal<Tab>('banners');
  protected readonly tabs: { id: Tab; label: string }[] = [
    { id: 'banners', label: $localize`Banners` },
    { id: 'featured', label: $localize`Featured listings` },
    { id: 'coupons', label: $localize`Coupons` },
    { id: 'tiles', label: $localize`Category tiles` },
    { id: 'search', label: $localize`Search tags and areas` },
  ];
}
