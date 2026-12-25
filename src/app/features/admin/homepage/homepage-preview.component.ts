import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { conditionText, discountText } from '../../../core/data/homepage';
import { HOME_TABS } from '../../../core/data/search-rules';
import { today } from '../../../core/dates';
import type { HomeTab } from '../../../core/models';
import { HomepageService } from '../../../core/services/homepage.service';
import { IconComponent } from '../../../ui/icon.component';
import { InrPipe } from '../../../ui/inr.pipe';
import { TermPipe } from '../../../ui/term.pipe';

/** The homepage of the guest app on a chosen day, at phone size. */
@Component({
  selector: 'app-homepage-preview',
  imports: [TermPipe, DecimalPipe, IconComponent, InrPipe, MatFormFieldModule, MatInputModule],
  template: `
    <h2 i18n>What guests see</h2>
    <mat-form-field>
      <mat-label i18n>On this day</mat-label>
      <input
        matInput
        type="date"
        [value]="date()"
        (change)="date.set($any($event.target).value || day)"
      />
    </mat-form-field>
    <article class="phone">
      <p class="brand" i18n>Book Your Hour</p>
      <div class="row tabs" role="group" aria-label="Tab in the app" i18n-aria-label>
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
      <p class="search small muted" i18n>
        <app-icon name="search" [size]="16" />Search a city or area
      </p>
      @if (tiles().length) {
        <ul class="tiles">
          @for (t of tiles(); track t.id) {
            <li><app-icon [name]="t.icon" />{{ t.label }}</li>
          }
        </ul>
      }
      @if (shown().banners.length) {
        <div class="strip" tabindex="0" role="group" aria-label="Banners" i18n-aria-label>
          @for (b of shown().banners; track b.id) {
            <div class="banner" [class.only]="shown().banners.length === 1">
              <img [src]="b.image" alt="" />
              <strong>{{ b.title }}</strong>
              @if (b.text) {
                <p class="small muted">{{ b.text }}</p>
              }
            </div>
          }
        </div>
      }
      @if (shown().coupons.length) {
        <h3 i18n>Offers</h3>
        <ul class="offers">
          @for (c of shown().coupons; track c.id) {
            <li>
              <span class="small muted">{{ c.title }}</span>
              <strong>{{ discount(c) }}</strong>
              <span class="small muted">{{ condition(c) }}</span>
              <span class="code">{{ c.code }}</span>
            </li>
          }
        </ul>
      }
      @if (shown().listings.length) {
        <h3 i18n>Featured</h3>
        <ul class="places">
          @for (x of shown().listings; track x.property.id) {
            <li>
              @if (x.property.photos[0]; as cover) {
                <img [src]="cover.src" alt="" />
              }
              <div>
                <strong>{{ x.property.name }}</strong>
                <p class="small muted">
                  {{ x.property.type | term }}, {{ x.property.location.city }}
                </p>
                <p class="small row">
                  @if (x.rating) {
                    <span class="rating"
                      ><app-icon name="star" [size]="14" />{{ x.rating | number: '1.1-1' }}</span
                    >
                  }
                  @if (x.price; as p) {
                    <span
                      ><strong class="num">{{ p.amount | inr }}</strong> {{ p.per }}</span
                    >
                  }
                </p>
              </div>
            </li>
          }
        </ul>
      }
      @if (shown().areas.length) {
        <h3 i18n>Popular areas</h3>
        <p class="row areas">
          @for (a of shown().areas; track a.id) {
            <span class="tag">{{ a.area }}, {{ a.city }}</span>
          }
        </p>
      }
      @if (!shown().banners.length && !shown().coupons.length && !shown().listings.length) {
        <p class="empty" i18n>Nothing is set to show on this day.</p>
      }
    </article>
  `,
  styles: `
    :host {
      display: grid;
      gap: 0.75rem;
      grid-template-columns: minmax(0, 1fr);
    }
    .phone {
      width: min(100%, 24rem);
      display: grid;
      gap: 0.75rem;
      grid-template-columns: minmax(0, 1fr);
      padding: 1rem 0 1.25rem;
      border: 1px solid var(--byh-border-cream);
      border-radius: 1.75rem;
      background: var(--byh-bg-surface);
      overflow: hidden;
    }
    .brand,
    .tabs,
    .tiles,
    .areas,
    h3,
    .offers,
    .places {
      padding-inline: 1rem;
    }
    .brand {
      font-family: var(--byh-font-serif);
      font-size: var(--byh-text-xl);
      font-weight: 700;
    }
    h3 {
      margin-top: 0.25rem;
    }
    .search {
      display: flex;
      gap: 0.5rem;
      align-items: center;
      margin-inline: 1rem;
      padding: 0.625rem 0.875rem;
      border: 1px solid var(--byh-border-control);
      border-radius: var(--byh-radius-md);
    }
    .tiles {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 0.75rem 0.5rem;
      font-size: var(--byh-text-xs);
      text-align: center;
    }
    .tiles li {
      display: grid;
      justify-items: center;
      align-content: start;
      gap: 0.25rem;
    }
    .strip {
      display: flex;
      gap: 0.75rem;
      padding-inline: 1rem;
      overflow-x: auto;
      scroll-snap-type: x mandatory;
      scroll-padding: 1rem;
    }
    .banner {
      flex: 0 0 88%;
      scroll-snap-align: start;
    }
    .banner.only {
      flex-basis: 100%;
    }
    .banner img {
      width: 100%;
      margin-bottom: 0.5rem;
      aspect-ratio: 16 / 9;
      object-fit: cover;
      border-radius: var(--byh-radius-md);
    }
    .offers,
    .places {
      display: grid;
      gap: 0.75rem;
    }
    .offers li {
      display: grid;
      padding: 0.75rem 1rem;
      border: 1px dashed var(--byh-border-control);
      border-radius: var(--byh-radius-md);
      background: var(--byh-bg-cream-subtle);
    }
    .code {
      justify-self: start;
      margin-top: 0.375rem;
      font-size: var(--byh-text-sm);
      font-weight: 700;
      letter-spacing: 0.04em;
    }
    .places li {
      display: grid;
      grid-template-columns: 6rem minmax(0, 1fr);
      gap: 0.75rem;
      align-items: center;
    }
    .places img {
      width: 6rem;
      height: 5rem;
      object-fit: cover;
      border-radius: var(--byh-radius-sm);
    }
    .rating {
      display: inline-flex;
      align-items: center;
      gap: 0.25rem;
      font-weight: 600;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomepagePreviewComponent {
  private readonly service = inject(HomepageService);
  protected readonly day = today();
  protected readonly date = signal(this.day);
  protected readonly discount = discountText;
  protected readonly condition = conditionText;
  protected readonly tabs = HOME_TABS;
  protected readonly tab = signal<HomeTab>('stay');
  protected readonly tiles = computed(() => this.shown().tiles.filter((t) => t.tab === this.tab()));
  protected readonly shown = computed(() => this.service.shownOn(this.date()));
}
