import { DatePipe, DecimalPipe } from '@angular/common';
import { MatDialog } from '@angular/material/dialog';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';

import { openingProblem } from '../../core/data/availability';
import { hasStarted } from '../../core/data/event-rules';
import { MockStore } from '../../core/data/mock-store';
import { offerName, offerPrice } from '../../core/data/price';
import { shownRating } from '../../core/data/ratings';
import { isPlan, isSeated } from '../../core/data/reference.data';
import { spacesOf } from '../../core/data/spaces';
import { LANGUAGES } from '../../core/data/translations';
import { addDays, today } from '../../core/dates';
import type { Language, PropertyKind, RoomType } from '../../core/models';
import { BookingViewService } from '../../core/services/booking-view.service';
import { EventsService } from '../../core/services/events.service';
import { InterestService } from '../../core/services/interest.service';
import { PricingService } from '../../core/services/pricing.service';
import { PropertiesService } from '../../core/services/properties.service';
import { RatesService } from '../../core/services/rates.service';
import { SettingsService } from '../../core/services/settings.service';
import { TranslationsService } from '../../core/services/translations.service';
import { IconComponent } from '../../ui/icon.component';
import { InrPipe } from '../../ui/inr.pipe';
import { MapPinComponent } from '../../ui/map-pin.component';
import { ClockPipe } from '../../ui/time.pipe';
import { StayCheckoutComponent } from './stay-checkout.component';
import { TermPipe } from '../../ui/term.pipe';

/** The listing as guests see it, at phone size. */
@Component({
  selector: 'app-preview-page',
  imports: [
    TermPipe,
    ClockPipe,
    DatePipe,
    DecimalPipe,
    IconComponent,
    InrPipe,
    MapPinComponent,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    RouterLink,
  ],
  templateUrl: './preview.page.html',
  styleUrl: './preview.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PreviewPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    whatGuestsSeeNow: $localize`What guests see now in the Book Your Hour app.`,
    whatGuestsWillSee: $localize`What guests will see once the listing is approved.`,
    yourProperty: $localize`Your property`,
    area: $localize`Area`,
    city: $localize`City`,
    onTheFoodBill: $localize`, on the food bill`,
    description: $localize`description`,
    yourDescriptionAppearsHere: $localize`Your description appears here.`,
    breakfastIncluded: $localize`, breakfast included`,
    weWillTellYou: $localize`We will tell you when it is free`,
    demoTellMeWhen: $localize`Demo: tell me when it is free`,
    vegetarian: $localize`, vegetarian`,
    nonVegetarian: $localize`, non-vegetarian`,
    upcomingShows: $localize`Upcoming shows`,
    seminars: $localize`seminars`,
    matches: $localize`matches`,
    vegetarian2: $localize`Vegetarian`,
    nonVegetarian2: $localize`Non-vegetarian`,
    houseRules: $localize`House rules`,
    rules: $localize`Rules`,
    rules2: $localize`rules`,
    mapWith: (p: unknown) => $localize`Map with ${p}:p:`,
    yourProperty2: $localize`your property`,
    directions: $localize`directions`,
  };

  readonly id = input.required<string>();
  private readonly properties = inject(PropertiesService);
  private readonly settings = inject(SettingsService);
  private readonly reviews = inject(MockStore).select('reviews');
  private readonly rates = inject(RatesService);
  private readonly views = inject(BookingViewService);

  private readonly pricing = inject(PricingService);
  private readonly dialog = inject(MatDialog);
  private readonly translations = inject(TranslationsService);
  protected readonly interest = inject(InterestService);

  protected readonly languages = LANGUAGES;
  protected readonly language = signal<Language | 'en'>('en');
  protected readonly languageName = computed(
    () => LANGUAGES.find((l) => l.id === this.language())?.name,
  );

  protected readonly day = today();
  private readonly chosen = signal('');
  /** The first date guests can book. */
  protected readonly from = computed(() => {
    const { opensOn } = this.property();
    return opensOn > this.day ? opensOn : this.day;
  });
  protected readonly date = computed(() =>
    this.chosen() > this.from() ? this.chosen() : this.from(),
  );
  protected readonly opensLater = computed(() => openingProblem(this.property(), this.day));
  /** The offer guests see for the chosen date. Places without a date picker show today's. */
  protected readonly offer = computed(() => this.pricing.promotion(this.id(), this.date()));
  protected readonly taxNote = computed(() => {
    const rules = this.settings.prices();
    const rate = {
      stay: rules.stayTax,
      hall: rules.spaceTax,
      cinema: rules.ticketTax,
      seminar: rules.ticketTax,
      stadium: rules.ticketTax,
      restaurant: 0,
    }[this.property().kind];
    return rate ? $localize`Prices are before ${rate}:rate:% tax.` : '';
  });
  protected readonly offerName = offerName;
  protected readonly seated = computed(() => isSeated(this.property().kind));
  protected readonly showsTitle: Partial<Record<PropertyKind, string>> = {
    seminar: $localize`Upcoming seminars`,
    stadium: $localize`Upcoming matches`,
  };
  /** Short facts guests can look for. */
  protected readonly tags = computed(() => {
    const { kind, policies } = this.property();
    const stay = kind === 'stay';
    return [
      (stay || kind === 'restaurant') && policies.coupleFriendly && $localize`Couple friendly`,
      stay && policies.petsAllowed && $localize`Pets allowed`,
      stay && policies.payment !== 'now' && $localize`Pay at the property`,
      stay && policies.payment !== 'now' && $localize`No prepayment needed`,
      stay &&
        policies.payment !== 'property' &&
        $localize`Pay now and save ${this.settings.prices().payNowOff}:payNowOff:%`,
    ].filter((t): t is string => !!t);
  });
  protected readonly property = computed(() => this.properties.byId(this.id())!);
  /** Room plans are shown with their room. */
  protected readonly gallery = computed(() => this.property().photos.filter((x) => !isPlan(x)));
  protected readonly next = computed(() => addDays(this.date(), 1));
  protected readonly catering = computed(() => this.property().catering.filter((m) => m.on));
  protected readonly rooms = computed(() =>
    this.property().roomTypes.map((room) => {
      const night = this.rates.night(room, this.date());
      const photos = this.property().photos.filter((x) => x.roomTypeId === room.id);
      return {
        ...room,
        room,
        night,
        photos,
        details: photos.length + room.bedroom.length + room.bathroom.length + room.amenities.length,
        now: offerPrice(night.price, this.offer()),
      };
    }),
  );
  private readonly events = inject(EventsService);

  protected readonly spaces = computed(() => {
    const view = this.views.forProperty(this.id());
    return spacesOf(view).map((s) => {
      const rate = view?.dayRates[s.unitId] ?? 0;
      return { ...s, rate, now: offerPrice(rate, this.offer()) };
    });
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
        price: this.ticketPrice(
          s.date,
          this.events.sales(s).tiers.map((t) => t.price),
        ),
      })),
  );
  /** Each movie with its next show, soonest first. */
  protected readonly movies = computed(() =>
    [...new Set(this.onSale().map((s) => s.eventId))].map((id) => {
      const shows = this.onSale().filter((s) => s.eventId === id);
      return {
        ...this.events.event(id)!,
        next: shows[0],
        price: Math.min(...shows.map((s) => this.ticketPrice(s.date, Object.values(s.prices)))),
      };
    }),
  );
  protected readonly policy = computed(() => {
    return this.settings.policyOf(this.property()).text;
  });
  protected readonly rating = computed(() => shownRating(this.property(), this.reviews()));
  protected readonly menu = computed(() => {
    const sections = new Map<string, ReturnType<typeof this.property>['menu']>();
    for (const m of this.property().menu.filter((x) => x.on))
      sections.set(m.section, [...(sections.get(m.section) ?? []), m]);
    return [...sections].map(([name, items]) => ({ name, items }));
  });

  /** A text of the listing in the chosen language. */
  protected read(part: string, english: string): string {
    return this.translations.read(`property/${this.id()}/${part}`, this.language(), english);
  }

  protected setDate(value: string): void {
    this.chosen.set(value);
  }

  protected checkout(room: RoomType): void {
    const property = this.property();
    this.dialog.open(StayCheckoutComponent, {
      data: {
        property,
        room,
        date: this.date(),
        from: this.from(),
        canBook: property.status === 'live',
      },
      width: '28rem',
    });
  }

  /** The lowest price of a show, with the offer that runs on its day. */
  private ticketPrice(date: string, prices: number[]): number {
    return offerPrice(Math.min(...prices), this.pricing.promotion(this.id(), date));
  }
}
