import { Injectable, computed, inject } from '@angular/core';
import {
  ALL_IN_SERVICE,
  LayoutCategories,
  type LayoutProblem,
  type OutOfService,
  allUnits,
  outOfServiceIds,
  tiersOf,
} from '@byh/layout';

import {
  availability,
  checkSeatMap,
  spaceProblems,
  hasStarted,
  mapIdOf,
  maxTickets,
  seatStatuses,
  seatsLabel,
  showLayout,
  soldSeats,
  ticketTotal,
  tierSales,
} from '../data/event-rules';
import { vendorPrice } from '../data/price';
import { ROOM_WORDS, isSeated } from '../data/reference.data';
import { seatCategory } from '../data/layout-category';
import { drinksOfShow, drinksTotal, pickDrinks } from '../data/drinks';
import { openingProblem } from '../data/availability';
import { type ShowtimePlan, datesOfRun, doorsOpen, planShowtimes } from '../data/showtimes';
import { guestProblem } from '../data/guests';
import { isUnitOut, isUpcoming, mapOutOfService } from '../data/out-of-service';
import { MockStore } from '../data/mock-store';
import { DEMO_GUEST } from '../data/oversight-seed';
import { emptyBooking } from '../data/seed.data';
import { isSpaceClosed, showSlot, slotsOverlap, spaceSlots, spacesOf } from '../data/spaces';
import { today } from '../dates';
import { newId } from '../ids';
import type {
  Booking,
  EventShow,
  Layout,
  LayoutUnit,
  MovieFormat,
  SeatMap,
  VenueEvent,
} from '../models';
import { ActivityService } from './activity.service';
import { BookingUpdatesService } from './booking-updates.service';
import { PricingService, type Quote } from './pricing.service';
import { SessionService } from './session.service';
import { SettingsService } from './settings.service';

export interface MovieRun {
  eventId: string;
  seatMapId: string;
  format: MovieFormat;
  language: string;
  from: string;
  to: string;
  times: string[];
  prices: Record<string, number>;
}

/** Seat maps, events and ticket sales of the hall, cinema, seminar hall or stadium that is open now. */
@Injectable({ providedIn: 'root' })
export class EventsService {
  private readonly store = inject(MockStore);
  private readonly session = inject(SessionService);
  private readonly activity = inject(ActivityService);
  private readonly updates = inject(BookingUpdatesService);
  private readonly pricing = inject(PricingService);
  private readonly settings = inject(SettingsService);
  private readonly categories = inject(LayoutCategories);
  private readonly properties = this.store.select('properties');
  private readonly allMaps = this.store.select('seatMaps');
  private readonly allEvents = this.store.select('events');
  private readonly allShows = this.store.select('shows');
  private readonly bookings = this.store.select('bookings');
  private readonly views = this.store.select('views');
  private readonly drinks = this.store.select('drinks');

  private readonly propertyId = computed(() => this.session.property()?.id ?? '');

  readonly maps = computed(() => this.allMaps().filter((m) => m.propertyId === this.propertyId()));
  readonly events = computed(() =>
    this.allEvents().filter((e) => e.propertyId === this.propertyId()),
  );
  /** Shows of this property, earliest first. */
  readonly shows = computed(() => {
    const ids = new Set(this.events().map((e) => e.id));
    return this.allShows()
      .filter((s) => ids.has(s.eventId))
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  });
  /** Sells numbered seats only. Each seat map is then a screen or a room of its own. */
  readonly seated = computed(() => isSeated(this.session.property()?.kind));
  readonly isCinema = computed(() => this.session.property()?.kind === 'cinema');
  readonly isStadium = computed(() => this.session.property()?.kind === 'stadium');
  /** The layout library's category for the seat maps here. */
  readonly category = computed(() => seatCategory(this.session.property()?.kind));
  /** What the rooms with seats are called here. */
  readonly roomWord = computed(() => {
    const kind = this.session.property()?.kind;
    return isSeated(kind)
      ? ROOM_WORDS[kind]
      : { one: $localize`seat map`, many: $localize`seat maps` };
  });
  readonly maxTickets = computed(() =>
    maxTickets(this.session.property()?.kind, this.settings.tickets()),
  );
  readonly spaces = computed(() =>
    this.seated()
      ? this.maps().map(
          (m) => ({ unitId: m.spaceId, label: m.name, seats: Infinity }) as LayoutUnit,
        )
      : spacesOf(this.views().find((v) => v.propertyId === this.propertyId())),
  );

  map(id: string): SeatMap | undefined {
    return this.maps().find((m) => m.id === id);
  }

  event(id: string): VenueEvent | undefined {
    return this.events().find((e) => e.id === id);
  }

  show(id: string): EventShow | undefined {
    return this.shows().find((s) => s.id === id);
  }

  showsOf(eventId: string): EventShow[] {
    return this.shows().filter((s) => s.eventId === eventId);
  }

  mapOf(show: EventShow): SeatMap {
    return this.map(mapIdOf(show, this.event(show.eventId)!))!;
  }

  layoutOf(show: EventShow): Layout {
    return showLayout(show, this.mapOf(show));
  }

  // Seat maps ------------------------------------------------------------

  /** Leave out the space for a screen, a seminar room or a cricket ground. */
  createMap(name: string, spaceId: string | null, layout: Layout): string {
    const id = newId('map');
    const map: SeatMap = {
      id,
      propertyId: this.propertyId(),
      name,
      spaceId: spaceId ?? id,
      draft: layout,
      draftSavedAt: new Date().toISOString(),
      versions: [],
    };
    this.store.update('seatMaps', (list) => [...list, map]);
    return id;
  }

  saveMapDraft(id: string, draft: Layout): void {
    this.changeMap(id, (m) => ({ ...m, draft, draftSavedAt: new Date().toISOString() }));
  }

  renameMap(id: string, name: string): void {
    this.changeMap(id, (m) => ({ ...m, name }));
  }

  /** The usual price of a tier. Shows that exist already keep theirs. */
  setMapPrice(id: string, tierId: string, price: number): void {
    this.changeMap(id, (m) => ({ ...m, prices: { ...m.prices, [tierId]: price } }));
  }

  /** A map with tickets on sale stays in its space, because those shows have booked it. */
  mapSpaceFixed(mapId: string): boolean {
    return this.shows().some(
      (s) => s.status === 'on-sale' && s.date >= today() && this.mapOf(s).id === mapId,
    );
  }

  setMapSpace(id: string, spaceId: string): void {
    if (!this.mapSpaceFixed(id)) this.changeMap(id, (m) => ({ ...m, spaceId }));
  }

  /** What keeps a seat map from being published. */
  mapProblems(map: SeatMap): LayoutProblem[] {
    const kind = this.properties().find((p) => p.id === map.propertyId)?.kind;
    const limits = this.categories.get(seatCategory(kind))?.limits;
    return checkSeatMap(map.draft, this.spaceOfMap(map), limits);
  }

  /** The problems with the space the seats are in. The editor finds the others itself. */
  mapSpaceProblems(map: SeatMap): LayoutProblem[] {
    return spaceProblems(map.draft, this.spaceOfMap(map));
  }

  /** A screen or a seminar room is its own space and has no limit of its own. */
  private spaceOfMap(map: SeatMap): LayoutUnit | undefined {
    return map.spaceId === map.id
      ? ({ label: map.name, seats: Infinity } as LayoutUnit)
      : this.spaces().find((s) => s.unitId === map.spaceId);
  }

  /** Counts at once for every show from today on. Tickets already sold are not cancelled. */
  setOutOfService(mapId: string, outOfService: OutOfService): void {
    this.changeMap(mapId, (m) => ({ ...m, outOfService }));
    this.activity.logFor(
      this.propertyId(),
      'selling',
      $localize`Changed which seats are out of service at {name}`,
    );
  }

  /** Upcoming orders with a seat that is out of service, earliest first. */
  outOrders(mapId: string): Booking[] {
    const shows = this.shows().filter((s) => s.date >= today() && this.mapOf(s).id === mapId);
    return shows.flatMap((show) => {
      const out = outOfServiceIds(this.layoutOf(show), this.outOfService(show));
      return this.bookings().filter(
        (b) =>
          b.showId === show.id && isUpcoming(b, today()) && b.seatIds.some((id) => out.has(id)),
      );
    });
  }

  /** What is broken now does not change the record of a show that is over. */
  outOfService(show: EventShow): OutOfService {
    return show.date < today()
      ? ALL_IN_SERVICE
      : mapOutOfService(
          this.mapOf(show),
          this.views().find((v) => v.propertyId === this.propertyId()),
        );
  }

  mapChanged(map: SeatMap): boolean {
    return JSON.stringify(map.draft) !== JSON.stringify(map.versions[0]?.layout);
  }

  publishMap(id: string): number {
    const number = (this.allMaps().find((m) => m.id === id)?.versions[0]?.number ?? 0) + 1;
    this.changeMap(id, (m) => ({
      ...m,
      versions: [
        {
          number,
          layout: structuredClone(m.draft),
          publishedAt: new Date().toISOString(),
          publishedBy: this.session.account()?.name ?? $localize`Unknown`,
        },
        ...m.versions,
      ],
    }));
    return number;
  }

  /** When staff approve a listing, the seats they checked go live with it. */
  publishNew(propertyId: string): void {
    for (const m of this.allMaps())
      if (m.propertyId === propertyId && !m.versions.length) this.publishMap(m.id);
  }

  // Events and shows -----------------------------------------------------

  createEvent(event: Omit<VenueEvent, 'id' | 'propertyId'>): string {
    const id = newId('ev');
    this.store.update('events', (list) => [
      ...list,
      { ...event, id, propertyId: this.propertyId() },
    ]);
    return id;
  }

  /** The seat map stays fixed, because shows may already be on sale with it. */
  saveEvent(id: string, patch: Partial<Omit<VenueEvent, 'id' | 'propertyId' | 'seatMapId'>>): void {
    this.store.update('events', (list) => list.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  }

  /** Why the running time cannot change to this, or null when it can. */
  durationProblem(eventId: string, durationMinutes: number): string | null {
    const event = { ...this.event(eventId)!, durationMinutes };
    for (const show of this.showsOf(eventId)) {
      if (show.status !== 'on-sale' || show.date < today()) continue;
      const clash = this.clash(show, event);
      if (clash) return $localize`With this running time, a show clashes with ${clash}:clash:.`;
    }
    return null;
  }

  addShow(show: Omit<EventShow, 'id' | 'status' | 'mapVersion' | 'heldSeats'>): string {
    const id = newId('show');
    this.store.update('shows', (list) => [
      ...list,
      { ...show, id, status: 'draft', mapVersion: null, heldSeats: [] },
    ]);
    return id;
  }

  removeDraftShow(id: string): void {
    this.store.update('shows', (list) => list.filter((s) => s.id !== id || s.status !== 'draft'));
  }

  /** New prices apply to new tickets. Tickets already sold keep their price. */
  setPrice(showId: string, tierId: string, price: number): void {
    this.changeShow(showId, (s) => ({ ...s, prices: { ...s.prices, [tierId]: price } }));
  }

  /** Why tickets cannot go on sale, or null when they can. */
  saleProblem(show: EventShow): string | null {
    if (show.date < today()) return $localize`This date has passed.`;
    const early = openingProblem(this.session.property()!, show.date);
    if (early) return early;
    if (this.session.property()?.status !== 'live')
      return $localize`Your listing must be live before tickets go on sale.`;
    const map = this.mapOf(show);
    if (!map.versions.length)
      return $localize`Publish the ${this.seated() ? $localize`seats of` : $localize`seat map`}:word: “${map.name}:name:” first.`;
    const unpriced = tiersOf(this.layoutOf(show)).find((t) => !(show.prices[t.id] > 0));
    if (unpriced) return $localize`Set a price for ${unpriced.label}:label:.`;
    const space = this.spaces().find((s) => s.unitId === map.spaceId);
    if (!space) return $localize`The space for this seat map is no longer on your space plan.`;
    if (hasStarted(show)) return $localize`This show has started.`;
    const view = this.views().find((v) => v.propertyId === this.propertyId());
    if (isUnitOut(view, map.spaceId)) return $localize`${space.label}:label: is out of service.`;
    if (
      view &&
      isSpaceClosed(view, map.spaceId, show.date, showSlot(show, this.event(show.eventId)!))
    )
      return $localize`${space.label}:label: is closed at that time.`;
    const clash = this.clash(show, this.event(show.eventId)!);
    return clash ? $localize`${space.label}:label: is already in use then: ${clash}:clash:.` : null;
  }

  /** Puts tickets on sale and fixes the seat map version. Returns the reason when it cannot. */
  putOnSale(id: string): string | null {
    const show = this.show(id)!;
    const problem = this.saleProblem(show);
    if (problem) return problem;
    const map = this.mapOf(show);
    const seats = new Set(allUnits(map.versions[0].layout).map((u) => u.unitId));
    this.changeShow(id, (s) => ({
      ...s,
      status: 'on-sale',
      mapVersion: map.versions[0].number,
      heldSeats: s.heldSeats.filter((seat) => seats.has(seat)),
    }));
    this.logShow(show, $localize`Put on sale`);
    return null;
  }

  // Movies --------------------------------------------------------------

  /** Which showtimes of a run fit on the screen, before any of them is added. */
  planRun(run: MovieRun): ShowtimePlan {
    const minutes = this.event(run.eventId)?.durationMinutes ?? 0;
    return planShowtimes(datesOfRun(run.from, run.to), run.times, minutes, (date) =>
      this.shows()
        .filter(
          (s) =>
            s.date === date &&
            s.status !== 'cancelled' &&
            mapIdOf(s, this.event(s.eventId)!) === run.seatMapId,
        )
        .map((s) => {
          const event = this.event(s.eventId)!;
          return { ...showSlot(s, event), label: event.title };
        }),
    );
  }

  /** True when shows on this screen can go on sale as soon as they are added. */
  readyToSell(run: Pick<MovieRun, 'seatMapId' | 'prices'>): boolean {
    const layout = this.map(run.seatMapId)?.versions[0]?.layout;
    return (
      this.session.property()?.status === 'live' &&
      !!layout &&
      tiersOf(layout).every((t) => run.prices[t.id] > 0)
    );
  }

  /** Adds every showtime that fits. They go on sale at once when they can, else they wait as drafts. */
  addRun(run: MovieRun): { added: number; onSale: boolean } {
    const { add } = this.planRun(run);
    const onSale = this.readyToSell(run);
    const mapVersion = onSale ? this.map(run.seatMapId)!.versions[0].number : null;
    const shows = add.map(({ date, time }): EventShow => ({
      id: newId('show'),
      eventId: run.eventId,
      seatMapId: run.seatMapId,
      format: run.format,
      language: run.language,
      date,
      time,
      gatesOpen: doorsOpen(time),
      status: onSale ? 'on-sale' : 'draft',
      mapVersion,
      prices: { ...run.prices },
      heldSeats: [],
    }));
    if (shows.length) {
      this.store.update('shows', (list) => [...list, ...shows]);
      const title = this.event(run.eventId)!.title;
      this.activity.logFor(
        this.propertyId(),
        'selling',
        $localize`Added ${shows.length}:count: ${shows.length === 1 ? $localize`showtime` : $localize`showtimes`}:word: of ${title}:title: at {name}`,
      );
    }
    return { added: shows.length, onSale };
  }

  /** What a guest sees on a showtime: plenty of seats, few, or none. */
  availability(show: EventShow) {
    const { seats, sold, held, out } = this.sales(show);
    return availability(seats, sold + held + out);
  }

  /** Orders that a cancelled show would refund. */
  openOrders(showId: string): Booking[] {
    return this.bookings().filter(
      (b) => b.showId === showId && ['confirmed', 'checked-in'].includes(b.status),
    );
  }

  /** Cancels a show and refunds every open order in full. */
  cancelShow(id: string, reason: string): void {
    const orders = new Set(this.openOrders(id).map((b) => b.id));
    const me = this.session.account()?.name ?? $localize`Unknown`;
    const at = new Date().toISOString();
    this.updates.save((list) =>
      list.map((b) =>
        orders.has(b.id)
          ? {
              ...b,
              status: 'cancelled',
              paymentStatus: 'refunded',
              cancelled: { by: me, reason: $localize`Show cancelled: ${reason}:reason:` },
              events: [
                ...b.events,
                { at, text: $localize`Show cancelled by ${me}:me:: ${reason}:reason:` },
              ],
            }
          : b,
      ),
    );
    this.logShow(this.show(id)!, $localize`Cancelled`);
    this.changeShow(id, (s) => ({ ...s, status: 'cancelled' }));
  }

  /** Keeps a free seat off sale, or puts it back. Sold seats do not change. */
  toggleHeld(showId: string, seatId: string): void {
    if (soldSeats(showId, this.bookings()).has(seatId)) return;
    this.changeShow(showId, (s) => ({
      ...s,
      heldSeats: s.heldSeats.includes(seatId)
        ? s.heldSeats.filter((x) => x !== seatId)
        : [...s.heldSeats, seatId],
    }));
  }

  /** Keeps every free seat of a stand off sale, or puts them all back. */
  holdStand(showId: string, standId: string, hold: boolean): void {
    const show = this.show(showId)!;
    const stand = this.layoutOf(show).floors.find((f) => f.id === standId);
    const sold = soldSeats(showId, this.bookings());
    const out = outOfServiceIds(this.layoutOf(show), this.outOfService(show));
    const seats = new Set(
      stand?.units.map((u) => u.unitId).filter((id) => !sold.has(id) && !(hold && out.has(id))),
    );
    this.changeShow(showId, (s) => {
      const others = s.heldSeats.filter((id) => !seats.has(id));
      return { ...s, heldSeats: hold ? [...others, ...seats] : others };
    });
  }

  statuses(show: EventShow) {
    return seatStatuses(show, this.bookings());
  }

  orderFor(showId: string, seatId: string): Booking | undefined {
    return soldSeats(showId, this.bookings()).get(seatId);
  }

  sales(show: EventShow) {
    const tiers = tierSales(show, this.mapOf(show), this.bookings(), this.outOfService(show));
    const sum = (pick: (t: (typeof tiers)[number]) => number) =>
      tiers.reduce((n, t) => n + pick(t), 0);
    const orders = this.bookings().filter((b) => b.showId === show.id);
    const kept = orders.filter((b) => b.paymentStatus === 'paid');
    return {
      tiers,
      seats: sum((t) => t.seats),
      sold: sum((t) => t.sold),
      held: sum((t) => t.held),
      out: sum((t) => t.out),
      takings: kept.reduce((n, b) => n + vendorPrice(b.price), 0),
      drinkMoney: kept.reduce((n, b) => n + b.price.drinks, 0),
      drinks: drinksOfShow(show.id, this.bookings()),
      left: orders.filter((b) => b.status === 'completed').reduce((n, b) => n + b.guests, 0),
      admitted: orders
        .filter((b) => b.status === 'checked-in' || b.status === 'completed')
        .reduce((n, b) => n + b.guests, 0),
    };
  }

  /** The drinks guests can order at this property. */
  readonly menu = computed(() =>
    this.drinks().filter((d) => d.propertyId === this.propertyId() && d.on),
  );

  /**
   * What these seats cost with tax, and with the offer that runs on the day of the show.
   * `drinks` holds how many of each drink, by ID.
   */
  quote(
    show: EventShow,
    seatIds: string[],
    drinks: Record<string, number> = {},
    tokens = 0,
  ): Quote {
    const order = pickDrinks(this.menu(), drinks);
    return this.pricing.quote({
      propertyId: this.propertyId(),
      guestId: DEMO_GUEST.id,
      kind: 'ticket',
      start: show.date,
      day: today(),
      base: ticketTotal(this.layoutOf(show), show, seatIds),
      drinks: 'drinks' in order ? drinksTotal(order.drinks) : 0,
      tokens,
    });
  }

  /**
   * Demo only: a guest buys seats in the Book Your Hour app. All the seats are sold or none are.
   * The real rule belongs in the database, as a unique index on show and seat.
   */
  buy(
    showId: string,
    seatIds: string[],
    guestName = $localize`Demo guest`,
    drinks: Record<string, number> = {},
    tokens = 0,
  ): { bookingId: string } | { problem: string } {
    const blocked = guestProblem(this.store.select('guests')(), DEMO_GUEST.id);
    if (blocked) return { problem: blocked };
    const show = this.show(showId);
    if (!show || show.status !== 'on-sale') return { problem: $localize`Tickets are not on sale.` };
    if (show.date < today()) return { problem: $localize`This show has passed.` };
    if (hasStarted(show)) return { problem: $localize`This show has started.` };
    const wanted = [...new Set(seatIds)];
    if (!wanted.length || wanted.length > this.maxTickets())
      return { problem: $localize`Choose 1 to ${this.maxTickets()}:maxTickets: seats.` };
    const layout = this.layoutOf(show);
    const seats = allUnits(layout).filter((u) => wanted.includes(u.unitId));
    if (seats.length !== wanted.length)
      return { problem: $localize`One of these seats does not exist.` };
    const out = outOfServiceIds(layout, this.outOfService(show));
    const broken = seats.filter((u) => out.has(u.unitId)).map((u) => u.label);
    if (broken.length)
      return {
        problem: $localize`${broken.join(', ')}:broken: ${broken.length === 1 ? $localize`is` : $localize`are`}:word: out of service. Nothing was charged.`,
      };
    const statuses = this.statuses(show);
    const gone = seats.filter((u) => statuses[u.unitId]).map((u) => u.label);
    if (gone.length)
      return {
        problem: $localize`${gone.join(', ')}:gone: ${gone.length === 1 ? $localize`has` : $localize`have`}:word: just been taken. Nothing was charged.`,
      };
    const order = pickDrinks(this.menu(), drinks);
    if ('problem' in order) return order;
    const id = newId('b');
    const quote = this.quote(show, wanted, drinks, tokens);
    const booking: Booking = {
      ...emptyBooking(id, this.propertyId(), 'ticket', show.date),
      guestName,
      guests: wanted.length,
      time: show.time,
      showId,
      seatIds: wanted,
      drinks: order.drinks,
      amount: quote.total,
      price: quote.parts,
      payment: 'prepaid',
      payMethod: 'UPI',
      paymentStatus: 'paid',
    };
    this.pricing.save(booking);
    return { bookingId: id };
  }

  seatsText(show: EventShow, seatIds: string[]): string {
    return seatsLabel(this.layoutOf(show), seatIds);
  }

  /** What already uses the show's space at that time, or null. */
  private clash(show: EventShow, event: VenueEvent): string | null {
    const slot = showSlot(show, event);
    const spaceId = this.map(mapIdOf(show, event))!.spaceId;
    const other = spaceSlots(spaceId, show.date, {
      bookings: this.bookings(),
      shows: this.allShows(),
      events: this.allEvents(),
      seatMaps: this.allMaps(),
    }).find((s) => s.showId !== show.id && slotsOverlap(s, slot));
    return other?.label ?? null;
  }

  private logShow(show: EventShow, verb: string): void {
    const title = this.event(show.eventId)!.title;
    this.activity.logFor(
      this.propertyId(),
      'selling',
      $localize`${verb}:verb:: ${title}:title: at {name}`,
    );
  }

  private changeMap(id: string, fn: (m: SeatMap) => SeatMap): void {
    this.store.update('seatMaps', (list) => list.map((m) => (m.id === id ? fn(m) : m)));
  }

  private changeShow(id: string, fn: (s: EventShow) => EventShow): void {
    this.store.update('shows', (list) => list.map((s) => (s.id === id ? fn(s) : s)));
  }
}
