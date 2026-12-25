import { Injectable, computed, inject } from '@angular/core';
import {
  LayoutCategories,
  type LayoutProblem,
  type OutOfService,
  allUnits,
  sectionKey,
  tiersOf,
} from '@byh/layout';

import { mapIdOf } from '../data/event-rules';
import { bookingProblems, checkPlan } from '../data/layout-checks';
import { planCategory } from '../data/layout-category';
import { isUnitOut, isUpcoming } from '../data/out-of-service';
import { MockStore } from '../data/mock-store';
import { newId } from '../ids';
import { today } from '../dates';
import { closedThen, closureCovers, holdsStock, visitSlot } from '../data/availability';
import type { Booking, BookingView, Layout, UnitClosure, ViewOptions } from '../models';
import { ActivityService } from './activity.service';
import { SessionService } from './session.service';

@Injectable({ providedIn: 'root' })
export class BookingViewService {
  private readonly store = inject(MockStore);
  private readonly session = inject(SessionService);
  private readonly activity = inject(ActivityService);
  private readonly categories = inject(LayoutCategories);
  private readonly views = this.store.select('views');
  private readonly bookings = this.store.select('bookings');
  private readonly seatMaps = this.store.select('seatMaps');
  private readonly shows = this.store.select('shows');
  private readonly events = this.store.select('events');

  readonly current = computed(() => this.forProperty(this.session.property()?.id ?? ''));

  forProperty(propertyId: string): BookingView | null {
    return this.views().find((v) => v.propertyId === propertyId) ?? null;
  }

  /** Tables or spaces drawn so far. For a cinema or seminar hall, the screens or rooms with seats. */
  unitCount(propertyId: string): number {
    const view = this.forProperty(propertyId);
    return view ? allUnits(view.draft).length : this.seatRooms(propertyId).length;
  }

  /** Screens and seminar rooms. A hall has seat maps too, but it also has a space plan. */
  private seatRooms(propertyId: string) {
    return this.seatMaps().filter(
      (m) => m.propertyId === propertyId && allUnits(m.draft).length > 0,
    );
  }

  /** Spaces without a day rate, or screens with a seat type without a price. 0 for a restaurant. */
  unpriced(propertyId: string): number {
    const view = this.forProperty(propertyId);
    if (!view)
      return this.seatRooms(propertyId).filter((m) =>
        tiersOf(m.draft).some((t) => !(m.prices?.[t.id]! > 0)),
      ).length;
    if (view.draft.viewType !== 'spacePlan') return 0;
    return allUnits(view.draft).filter((u) => !(view.dayRates[u.unitId] > 0)).length;
  }

  setDayRate(propertyId: string, spaceId: string, rate: number): void {
    this.change(propertyId, (v) => ({ ...v, dayRates: { ...v.dayRates, [spaceId]: rate } }));
  }

  create(propertyId: string, layout: Layout): void {
    const view: BookingView = {
      propertyId,
      options: {
        firstSlot: '12:00',
        lastSlot: '22:00',
        visitMinutes: 120,
        minParty: 1,
        maxParty: 8,
        filters: ['section', 'size', 'number'],
      },
      draft: layout,
      draftSavedAt: new Date().toISOString(),
      versions: [],
      closures: [],
      dayRates: {},
    };
    this.store.update('views', (list) => [
      ...list.filter((v) => v.propertyId !== propertyId),
      view,
    ]);
  }

  saveDraft(propertyId: string, draft: Layout): void {
    this.change(propertyId, (v) => ({ ...v, draft, draftSavedAt: new Date().toISOString() }));
  }

  saveOptions(propertyId: string, options: ViewOptions): void {
    this.change(propertyId, (v) => ({ ...v, options }));
  }

  /** What keeps a draft from going live. */
  problems(view: BookingView, draft: Layout): LayoutProblem[] {
    const limits = this.categories.get(planCategory(draft.viewType))?.limits;
    return [
      ...checkPlan(draft, view.versions[0]?.layout ?? null, this.bookingsOf(view), today(), limits),
      ...this.spaceProblems(view, draft),
    ];
  }

  /** The problems that are not in the drawing itself: bookings, rates and shows. */
  saleProblems(view: BookingView, draft: Layout): LayoutProblem[] {
    return [
      ...bookingProblems(draft, view.versions[0]?.layout ?? null, this.bookingsOf(view), today()),
      ...this.spaceProblems(view, draft),
    ];
  }

  private bookingsOf(view: BookingView): Booking[] {
    return this.bookings().filter((b) => b.propertyId === view.propertyId);
  }

  /** A space needs a rate, and must stay on the plan while a show has tickets on sale there. */
  private spaceProblems(view: BookingView, draft: Layout): LayoutProblem[] {
    const out: LayoutProblem[] = [];
    if (draft.viewType !== 'spacePlan') return out;
    for (const f of draft.floors)
      for (const u of f.units)
        if (!(view.dayRates[u.unitId] > 0))
          out.push({
            floorId: f.id,
            itemId: u.unitId,
            message: $localize`${u.label}:label: has no day rate. Set it under Space rates.`,
          });
    const drawn = new Set(allUnits(draft).map((u) => u.unitId));
    for (const show of this.shows()) {
      if (show.status !== 'on-sale' || show.date < today()) continue;
      const event = this.events().find((e) => e.id === show.eventId);
      const map = this.seatMaps().find((m) => m.id === event?.seatMapId);
      if (event && map?.propertyId === view.propertyId && !drawn.has(map.spaceId))
        out.push({
          floorId: draft.floors[0]?.id ?? '',
          itemId: null,
          message: $localize`${event.title}:title: has tickets on sale in a space you removed. Put the space back.`,
        });
    }
    return out;
  }

  /** Creates a new version. Earlier versions never change. */
  publish(propertyId: string): number {
    const number = (this.forProperty(propertyId)?.versions[0]?.number ?? 0) + 1;
    this.change(propertyId, (v) => ({
      ...v,
      versions: [
        {
          number,
          layout: structuredClone(v.draft),
          publishedAt: new Date().toISOString(),
          publishedBy: this.session.account()?.name ?? $localize`Unknown`,
        },
        ...v.versions,
      ],
    }));
    this.activity.logFor(propertyId, 'selling', $localize`Published a new plan for {name}`);
    return number;
  }

  /** Why a closure cannot be saved, or null when it can. */
  closureProblem(c: Omit<UnitClosure, 'id'>): string | null {
    if (c.target !== 'all' && !c.targetId) return $localize`Choose what to close.`;
    if (!c.from || c.to < c.from) return $localize`The last day must be on or after the first day.`;
    if (c.hours && (!c.hours.from || !c.hours.to || c.hours.to <= c.hours.from))
      return $localize`The end time must be after the start time.`;
    return c.reason.trim() ? null : $localize`Write the reason for your team.`;
  }

  /** Bookings already made for the time of a closure. Closing does not cancel them. */
  bookedDuring(propertyId: string, c: Omit<UnitClosure, 'id'>): Booking[] {
    const view = this.forProperty(propertyId);
    if (!view) return [];
    const layout = view.versions[0]?.layout ?? view.draft;
    const units = new Set(
      layout.floors.flatMap((f) =>
        f.units
          .filter((u) => closureCovers(c, u.unitId, sectionKey(f.id, u.sectionId)))
          .map((u) => u.unitId),
      ),
    );
    return this.bookings().filter(
      (b) =>
        b.propertyId === propertyId &&
        b.start >= today() &&
        !!b.time &&
        !!b.unitId &&
        units.has(b.unitId) &&
        holdsStock(b) &&
        b.status !== 'completed' &&
        closedThen(
          c,
          b.start,
          visitSlot(b.time, b.hours ? b.hours * 60 : view.options.visitMinutes),
        ),
    );
  }

  close(propertyId: string, closure: Omit<UnitClosure, 'id'>): void {
    this.change(propertyId, (v) => ({
      ...v,
      closures: [...v.closures, { ...closure, id: newId('closure') }],
    }));
  }

  reopen(propertyId: string, closureId: string): void {
    this.change(propertyId, (v) => ({
      ...v,
      closures: v.closures.filter((c) => c.id !== closureId),
    }));
  }

  /** Counts at once. Bookings already made are not cancelled. */
  setOutOfService(propertyId: string, outOfService: OutOfService): void {
    this.change(propertyId, (v) => ({ ...v, outOfService }));
    this.activity.logFor(
      propertyId,
      'selling',
      $localize`Changed what is out of service at {name}`,
    );
  }

  /** Upcoming bookings of tables or spaces that are out of service, and tickets for shows in them. */
  outBookings(propertyId: string): Booking[] {
    const view = this.forProperty(propertyId);
    if (!view?.outOfService) return [];
    const spaceOf = (b: Booking): string | null => {
      const show = b.showId && this.shows().find((s) => s.id === b.showId);
      const event = show && this.events().find((e) => e.id === show.eventId);
      return (event && this.seatMaps().find((m) => m.id === mapIdOf(show, event))?.spaceId) || null;
    };
    return this.bookingsOf(view)
      .filter((b) => {
        const unitId = isUpcoming(b, today()) && (b.unitId ?? spaceOf(b));
        return !!unitId && isUnitOut(view, unitId);
      })
      .sort((a, b) => a.start.localeCompare(b.start));
  }

  private change(propertyId: string, fn: (v: BookingView) => BookingView): void {
    this.store.update('views', (list) =>
      list.map((v) => (v.propertyId === propertyId ? fn(v) : v)),
    );
  }
}
