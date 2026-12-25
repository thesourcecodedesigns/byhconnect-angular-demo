import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';

import { hasStarted } from '../../core/data/event-rules';
import { MockStore } from '../../core/data/mock-store';
import { shownRating } from '../../core/data/ratings';
import { spacesOf } from '../../core/data/spaces';
import { today } from '../../core/dates';
import { BookingViewService } from '../../core/services/booking-view.service';
import { EventsService } from '../../core/services/events.service';
import { PropertiesService } from '../../core/services/properties.service';
import { RatesService } from '../../core/services/rates.service';
import { SettingsService } from '../../core/services/settings.service';
import { IconComponent } from '../../ui/icon.component';
import { InrPipe } from '../../ui/inr.pipe';
import { ClockPipe } from '../../ui/time.pipe';

/** The listing as guests see it, at phone size. */
@Component({
  selector: 'app-preview-page',
  imports: [
    ClockPipe,
    DatePipe,
    DecimalPipe,
    IconComponent,
    InrPipe,
    MatFormFieldModule,
    MatInputModule,
    RouterLink,
  ],
  templateUrl: './preview.page.html',
  styleUrl: './preview.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PreviewPage {
  readonly id = input.required<string>();
  private readonly properties = inject(PropertiesService);
  private readonly settings = inject(SettingsService);
  private readonly reviews = inject(MockStore).select('reviews');
  private readonly rates = inject(RatesService);
  private readonly views = inject(BookingViewService);

  protected readonly day = today();
  protected readonly date = signal(this.day);
  protected readonly property = computed(() => this.properties.byId(this.id())!);
  protected readonly rooms = computed(() =>
    this.property().roomTypes.map((r) => ({ ...r, night: this.rates.night(r, this.date()) })),
  );
  private readonly events = inject(EventsService);

  protected readonly spaces = computed(() => {
    const view = this.views.forProperty(this.id());
    return spacesOf(view).map((s) => ({ ...s, rate: view?.dayRates[s.unitId] ?? 0 }));
  });
  /** The next shows with tickets on sale. The route guard has already opened this property. */
  private readonly onSale = computed(() =>
    this.events
      .shows()
      .filter((s) => s.status === 'on-sale' && s.date >= this.day && !hasStarted(s)),
  );
  protected readonly shows = computed(() =>
    this.onSale()
      .slice(0, 3)
      .map((s) => ({
        ...s,
        title: this.events.event(s.eventId)!.title,
        price: Math.min(...this.events.sales(s).tiers.map((t) => t.price)),
      })),
  );
  /** Each movie with its next show, soonest first. */
  protected readonly movies = computed(() =>
    [...new Set(this.onSale().map((s) => s.eventId))].map((id) => {
      const shows = this.onSale().filter((s) => s.eventId === id);
      return {
        ...this.events.event(id)!,
        next: shows[0],
        price: Math.min(...shows.flatMap((s) => Object.values(s.prices))),
      };
    }),
  );
  protected readonly policy = computed(() => {
    return this.settings.policyOf(this.property()).text;
  });
  protected readonly rating = computed(() => shownRating(this.property(), this.reviews()));
  protected readonly menu = computed(() => {
    const sections = new Map<string, ReturnType<typeof this.property>['menu']>();
    for (const m of this.property().menu)
      sections.set(m.section, [...(sections.get(m.section) ?? []), m]);
    return [...sections].map(([name, items]) => ({ name, items }));
  });
}
