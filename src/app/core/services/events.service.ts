import { Injectable, computed, inject } from '@angular/core';

import {
  checkSeatMap,
  seatStatuses,
  seatsLabel,
  showLayout,
  soldSeats,
  ticketTotal,
  tierSales,
  tiersOf,
} from '../data/event-rules';
import { MAX_TICKETS } from '../data/reference.data';
import { type LayoutProblem, allUnits } from '../data/layout-checks';
import { guestProblem } from '../data/guests';
import { MockStore } from '../data/mock-store';
import { DEMO_GUEST } from '../data/oversight-seed';
import { emptyBooking } from '../data/seed.data';
import { isSpaceClosed, showSlot, slotsOverlap, spaceSlots, spacesOf } from '../data/spaces';
import { today } from '../dates';
import { newId } from '../ids';
import type { Booking, EventShow, Layout, SeatMap, VenueEvent } from '../models';
import { ActivityService } from './activity.service';
import { SessionService } from './session.service';

/** Seat maps, events and ticket sales of the hall that is open now. */
@Injectable({ providedIn: 'root' })
export class EventsService {
  private readonly store = inject(MockStore);
  private readonly session = inject(SessionService);
  private readonly activity = inject(ActivityService);
  private readonly allMaps = this.store.select('seatMaps');
  private readonly allEvents = this.store.select('events');
  private readonly allShows = this.store.select('shows');
  private readonly bookings = this.store.select('bookings');
  private readonly views = this.store.select('views');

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
  readonly spaces = computed(() =>
    spacesOf(this.views().find((v) => v.propertyId === this.propertyId())),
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
    return this.map(this.event(show.eventId)!.seatMapId)!;
  }

  layoutOf(show: EventShow): Layout {
    return showLayout(show, this.mapOf(show));
  }

  // Seat maps ------------------------------------------------------------

  createMap(name: string, spaceId: string, layout: Layout): string {
    const id = newId('map');
    const map: SeatMap = {
      id,
      propertyId: this.propertyId(),
      name,
      spaceId,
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

  /** A map with tickets on sale stays in its space, because those shows have booked it. */
  mapSpaceFixed(mapId: string): boolean {
    return this.shows().some(
      (s) => s.status === 'on-sale' && s.date >= today() && this.mapOf(s).id === mapId,
    );
  }

  setMapSpace(id: string, spaceId: string): void {
    if (!this.mapSpaceFixed(id)) this.changeMap(id, (m) => ({ ...m, spaceId }));
  }

  mapProblems(map: SeatMap): LayoutProblem[] {
    return checkSeatMap(
      map.draft,
      this.spaces().find((s) => s.unitId === map.spaceId),
    );
  }

  mapChanged(map: SeatMap): boolean {
    return JSON.stringify(map.draft) !== JSON.stringify(map.versions[0]?.layout);
  }

  publishMap(id: string): number {
    const number = (this.map(id)?.versions[0]?.number ?? 0) + 1;
    this.changeMap(id, (m) => ({
      ...m,
      versions: [
        {
          number,
          layout: structuredClone(m.draft),
          publishedAt: new Date().toISOString(),
          publishedBy: this.session.account()?.name ?? 'Unknown',
        },
        ...m.versions,
      ],
    }));
    return number;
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
      if (clash) return `With this running time, a show clashes with ${clash}.`;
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
    if (show.date < today()) return 'This date has passed.';
    if (this.session.property()?.status !== 'live')
      return 'Your listing must be live before tickets go on sale.';
    const map = this.mapOf(show);
    if (!map.versions.length) return `Publish the seat map “${map.name}” first.`;
    const unpriced = tiersOf(this.layoutOf(show)).find((t) => !(show.prices[t.id] > 0));
    if (unpriced) return `Set a price for ${unpriced.label}.`;
    const space = this.spaces().find((s) => s.unitId === map.spaceId);
    if (!space) return 'The space for this seat map is no longer on your space plan.';
    const view = this.views().find((v) => v.propertyId === this.propertyId());
    if (view && isSpaceClosed(view, map.spaceId, show.date))
      return `${space.label} is closed on this date.`;
    const clash = this.clash(show, this.event(show.eventId)!);
    return clash ? `${space.label} is already in use then: ${clash}.` : null;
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
    this.logShow(show, 'Put on sale');
    return null;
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
    const me = this.session.account()?.name ?? 'Unknown';
    const at = new Date().toISOString();
    this.store.update('bookings', (list) =>
      list.map((b) =>
        orders.has(b.id)
          ? {
              ...b,
              status: 'cancelled',
              paymentStatus: 'refunded',
              events: [...b.events, { at, text: `Show cancelled by ${me}: ${reason}` }],
            }
          : b,
      ),
    );
    this.logShow(this.show(id)!, 'Cancelled');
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

  statuses(show: EventShow) {
    return seatStatuses(show, this.bookings());
  }

  orderFor(showId: string, seatId: string): Booking | undefined {
    return soldSeats(showId, this.bookings()).get(seatId);
  }

  sales(show: EventShow) {
    const tiers = tierSales(show, this.mapOf(show), this.bookings());
    const sum = (pick: (t: (typeof tiers)[number]) => number) =>
      tiers.reduce((n, t) => n + pick(t), 0);
    const orders = this.bookings().filter((b) => b.showId === show.id);
    const kept = orders.filter((b) => b.paymentStatus === 'paid');
    return {
      tiers,
      seats: sum((t) => t.seats),
      sold: sum((t) => t.sold),
      held: sum((t) => t.held),
      takings: kept.reduce((n, b) => n + b.amount, 0),
      admitted: orders
        .filter((b) => b.status === 'checked-in' || b.status === 'completed')
        .reduce((n, b) => n + b.guests, 0),
    };
  }

  /**
   * Demo only: a guest buys seats in the Book Your Hour app. All the seats are sold or none are.
   * The real rule belongs in the database, as a unique index on show and seat.
   */
  buy(
    showId: string,
    seatIds: string[],
    guestName = 'Demo guest',
  ): { bookingId: string } | { problem: string } {
    const blocked = guestProblem(this.store.select('guests')(), DEMO_GUEST.id);
    if (blocked) return { problem: blocked };
    const show = this.show(showId);
    if (!show || show.status !== 'on-sale') return { problem: 'Tickets are not on sale.' };
    if (show.date < today()) return { problem: 'This show has passed.' };
    const wanted = [...new Set(seatIds)];
    if (!wanted.length || wanted.length > MAX_TICKETS)
      return { problem: `Choose 1 to ${MAX_TICKETS} seats.` };
    const layout = this.layoutOf(show);
    const seats = allUnits(layout).filter((u) => wanted.includes(u.unitId));
    if (seats.length !== wanted.length) return { problem: 'One of these seats does not exist.' };
    const statuses = this.statuses(show);
    const gone = seats.filter((u) => statuses[u.unitId]).map((u) => u.label);
    if (gone.length)
      return {
        problem: `${gone.join(', ')} ${gone.length === 1 ? 'has' : 'have'} just been taken. Nothing was charged.`,
      };
    const id = newId('b');
    const booking: Booking = {
      ...emptyBooking(id, this.propertyId(), 'ticket', show.date),
      guestName,
      guests: wanted.length,
      time: show.time,
      showId,
      seatIds: wanted,
      amount: ticketTotal(layout, show, wanted),
      payment: 'prepaid',
      paymentStatus: 'paid',
    };
    this.store.update('bookings', (list) => [...list, booking]);
    return { bookingId: id };
  }

  seatsText(show: EventShow, seatIds: string[]): string {
    return seatsLabel(this.layoutOf(show), seatIds);
  }

  /** What already uses the show's space at that time, or null. */
  private clash(show: EventShow, event: VenueEvent): string | null {
    const slot = showSlot(show, event);
    const spaceId = this.map(event.seatMapId)!.spaceId;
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
    this.activity.logFor(this.propertyId(), 'selling', `${verb}: ${title} at {name}`);
  }

  private changeMap(id: string, fn: (m: SeatMap) => SeatMap): void {
    this.store.update('seatMaps', (list) => list.map((m) => (m.id === id ? fn(m) : m)));
  }

  private changeShow(id: string, fn: (s: EventShow) => EventShow): void {
    this.store.update('shows', (list) => list.map((s) => (s.id === id ? fn(s) : s)));
  }
}
