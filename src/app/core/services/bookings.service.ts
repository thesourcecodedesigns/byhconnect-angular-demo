import { DestroyRef, Injectable, computed, inject } from '@angular/core';
import { allUnits, sectionKey } from '@byh/layout';

import {
  heldUntil,
  holdsStock,
  isClosed,
  isTableTaken,
  nightState,
  openingProblem,
  visitSlot,
} from '../data/availability';
import { MockStore } from '../data/mock-store';
import { countOf } from '../data/app-settings';
import { eachDate, today } from '../dates';
import type { Booking, ChangeProposal, LayoutUnit, RoomType, VenuePayMethod } from '../models';
import { billOf, toCollect } from '../data/bill';
import { drinksLeft, handOverProblem } from '../data/drinks';
import { isUnitOut } from '../data/out-of-service';
import { removeOldIds } from '../data/privacy';
import { mapIdOf, seatsLabel, showLayout } from '../data/event-rules';
import { type GateScan, gateScan } from '../data/gate';
import { payDeadline } from '../data/vendor-rules';
import { inr } from '../../ui/inr.pipe';
import { ActivityService } from './activity.service';
import { BookingUpdatesService } from './booking-updates.service';
import { PaymentAttemptsService } from './payment-attempts.service';
import { SessionService } from './session.service';
import { SettingsService } from './settings.service';
import { SpacesService } from './spaces.service';

/** What the property records when the guest pays it. The food bill is for tables only. */
export interface Collection {
  method: VenuePayMethod;
  bill?: number;
}

/** Another table a booking could move to. */
export interface FreeTable {
  unitId: string;
  label: string;
  seats: number;
  floor: string;
}

const now = (): string => new Date().toISOString();

@Injectable({ providedIn: 'root' })
export class BookingsService {
  private readonly store = inject(MockStore);
  private readonly session = inject(SessionService);
  private readonly activity = inject(ActivityService);
  private readonly settings = inject(SettingsService);
  private readonly spaces = inject(SpacesService);
  private readonly updates = inject(BookingUpdatesService);
  private readonly attempts = inject(PaymentAttemptsService);
  private readonly bookings = this.store.select('bookings');
  private readonly properties = this.store.select('properties');
  private readonly views = this.store.select('views');

  /** Bookings of the property that is open now, earliest first. */
  readonly mine = computed(() => {
    const id = this.session.property()?.id;
    return this.bookings()
      .filter((b) => b.propertyId === id)
      .sort((a, b) => (a.start + (a.time ?? '')).localeCompare(b.start + (b.time ?? '')));
  });

  readonly awaiting = computed(() => this.mine().filter((b) => b.status === 'awaiting'));

  constructor() {
    removeOldIds(this.store);
    this.expireOld();
    const timer = setInterval(() => this.expireOld(), 30_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  byId(id: string): Booking | undefined {
    return this.mine().find((b) => b.id === id);
  }

  byCode(code: string): Booking | undefined {
    const wanted = code.replace(/\s/g, '').toUpperCase();
    return this.mine().find((b) => b.code === wanted);
  }

  /** The room type, table, space or seats a booking is for. */
  unitName(b: Booking): string {
    if (b.kind === 'ticket') {
      const show = this.store
        .select('shows')()
        .find((s) => s.id === b.showId);
      const event = this.store
        .select('events')()
        .find((e) => e.id === show?.eventId);
      const map = this.store
        .select('seatMaps')()
        .find((m) => !!show && !!event && m.id === mapIdOf(show, event));
      if (!show || !event || !map) return $localize`Tickets`;
      const screen = show.seatMapId ? `, ${map.name}` : '';
      return `${event.title}${screen}: ${seatsLabel(showLayout(show, map), b.seatIds)}`;
    }
    if (b.kind === 'table' || b.kind === 'space') {
      const word = b.kind === 'space' ? $localize`Space` : $localize`Table`;
      const unit = this.unitOf(b);
      return !unit ? word : b.kind === 'space' ? unit.label : $localize`Table ${unit.label}:label:`;
    }
    const room = this.roomOf(b);
    return `${room?.name ?? $localize`Room`}${b.units > 1 ? ` × ${b.units}` : ''}`;
  }

  /** The most guests this booking can hold, or null when it cannot be told. */
  capacity(b: Booking): number | null {
    if (b.kind === 'ticket') return b.seatIds.length;
    if (b.kind !== 'stay') return this.unitOf(b)?.seats ?? null;
    const room = this.roomOf(b);
    return room ? room.maxGuests * b.units : null;
  }

  /** The most rooms of one type already sold on any night from today. */
  peakSold(roomTypeId: string): number {
    const day = today();
    const upcoming = this.bookings().filter(
      (b) => b.roomTypeId === roomTypeId && holdsStock(b) && heldUntil(b) > day,
    );
    const nights = new Map<string, number>();
    for (const b of upcoming) {
      for (const d of eachDate(b.start > day ? b.start : day, heldUntil(b)))
        nights.set(d, (nights.get(d) ?? 0) + b.units);
    }
    return Math.max(0, ...nights.values());
  }

  accept(id: string): void {
    const b = this.byId(id);
    if (!b) return;
    const property = this.properties().find((p) => p.id === b.propertyId);
    const rules = this.settings.rules(property, b);
    const expiresAt = payDeadline(b, property?.policies.checkOut ?? '00:00', rules);
    this.log(id, $localize`Accepted`);
    this.change(id, (b) =>
      b.payment === 'prepaid'
        ? {
            ...b,
            status: 'awaiting-payment',
            expiresAt,
            events: [
              ...b.events,
              {
                at: now(),
                text: rules.payTime.enabled
                  ? $localize`Accepted by ${this.me()}:me:. The guest has ${countOf(rules.payTime.hours, $localize`hour`)}:hours: to pay.`
                  : $localize`Accepted by ${this.me()}:me:. The guest can pay until the booking ends.`,
              },
            ],
          }
        : {
            ...b,
            status: 'confirmed',
            expiresAt: null,
            events: [...b.events, { at: now(), text: $localize`Accepted by ${this.me()}:me:` }],
          },
    );
  }

  /** Demo only: the payment gateway will report this once it exists. */
  markPaid(id: string): void {
    this.attempts.pay(id);
  }

  decline(id: string, reason: string): void {
    this.log(id, $localize`Declined`);
    this.change(id, (b) => ({
      ...b,
      status: 'declined',
      cancelled: { by: this.me(), reason },
      paymentStatus: 'none',
      expiresAt: null,
      events: [
        ...b.events,
        { at: now(), text: $localize`Declined by ${this.me()}:me:: ${reason}:reason:` },
      ],
    }));
  }

  /** When a partner cancels, the guest gets everything back. */
  cancel(id: string, reason: string): void {
    this.log(id, $localize`Cancelled`);
    this.change(id, (b) => ({
      ...b,
      status: 'cancelled',
      cancelled: { by: this.me(), reason },
      paymentStatus: b.paymentStatus === 'paid' ? 'refunded' : 'none',
      expiresAt: null,
      change: null,
      extend: null,
      events: [
        ...b.events,
        { at: now(), text: $localize`Cancelled by ${this.me()}:me:: ${reason}:reason:` },
      ],
    }));
  }

  checkIn(id: string): void {
    this.log(id, $localize`Checked in`);
    this.move(id, 'checked-in', $localize`Checked in by ${this.me()}:me:`, { arrivedAt: now() });
  }

  /**
   * A ticket scanned at the gate: in on the first scan, out on the second, then refused.
   * `ask` changes nothing, because the code was read twice within a moment.
   */
  scanTicket(id: string): GateScan {
    const b = this.byId(id);
    if (!b) return { problem: $localize`This ticket is not for this property.` };
    const scan = gateScan(b, today(), new Date());
    if (scan === 'enter') this.checkIn(id);
    if (scan === 'leave') this.complete(id);
    return scan;
  }

  /** Hands drinks over at the counter, or takes some back when the number is below zero. */
  handOver(id: string, drinkId: string, count: number): string | null {
    const b = this.byId(id);
    const line = b?.drinks.find((d) => d.drinkId === drinkId);
    if (!b || !line) return $localize`This drink is not on the order.`;
    const problem = handOverProblem(b);
    if (problem) return problem;
    const collected = Math.min(line.quantity, Math.max(0, line.collected + count));
    const moved = collected - line.collected;
    if (!moved) return null;
    const text =
      moved > 0
        ? $localize`${moved}:moved: × ${line.name}:name: collected, given by ${this.me()}:me:`
        : $localize`${-moved}:moved: × ${line.name}:name: put back by ${this.me()}:me:`;
    this.change(id, (x) => ({
      ...x,
      drinks: x.drinks.map((d) => (d.drinkId === drinkId ? { ...d, collected } : d)),
      events: [...x.events, { at: now(), text }],
    }));
    return null;
  }

  /** Gives the group everything that is still waiting. */
  handOverAll(id: string): string | null {
    const b = this.byId(id);
    if (!b || !drinksLeft(b.drinks)) return null;
    for (const d of b.drinks) {
      const problem = this.handOver(id, d.drinkId, d.quantity - d.collected);
      if (problem) return problem;
    }
    return null;
  }

  noShow(id: string): void {
    this.log(id, $localize`Marked as a no-show`);
    this.move(id, 'no-show', $localize`Marked as a no-show by ${this.me()}:me:`);
  }

  /** Ends a visit. Without a payment, anything still to collect stays on the list of bills. */
  complete(id: string, paid?: Collection): void {
    this.log(id, $localize`Finished`);
    const kind = this.byId(id)?.kind;
    const text =
      kind === 'stay' || kind === 'ticket' ? $localize`Checked out` : $localize`Visit finished`;
    this.move(id, 'completed', $localize`${text}:value:, recorded by ${this.me()}:me:`, {
      leftAt: now(),
    });
    if (paid) this.collect(id, paid);
  }

  /** Why this food bill cannot be entered, or null when it can. */
  foodBillProblem(bill: number | undefined): string | null {
    return Number.isInteger(bill) && bill! >= 1 && bill! <= 1_000_000
      ? null
      : $localize`Enter the food bill in whole rupees.`;
  }

  /** Records what the guest paid at the property. The whole of what is left is paid at once. */
  collect(id: string, paid: Collection): void {
    const old = this.byId(id);
    if (!old || !toCollect(old)) return;
    if (old.kind === 'table' && this.foodBillProblem(paid.bill)) return;
    this.change(id, (b) => {
      const next = b.kind === 'table' ? { ...b, bill: paid.bill! } : b;
      const amount = billOf(next).pending ?? 0;
      const at = now();
      const text = amount
        ? $localize`${inr(amount)}:amount: paid at the property by ${paid.method === 'UPI' ? $localize`UPI` : paid.method.toLowerCase()}:word:, recorded by ${this.me()}:me:`
        : $localize`Food bill of ${inr(paid.bill ?? 0)}:amount: covered by the hold, recorded by ${this.me()}:me:`;
      return {
        ...next,
        paymentStatus: b.payment === 'at-property' ? 'paid' : b.paymentStatus,
        collected: { amount, method: amount ? paid.method : null, at },
        events: [...b.events, { at, text }],
      };
    });
    this.log(id, $localize`Recorded a payment`);
  }

  /** Why the new dates or time cannot be offered, or null when they can. */
  changeProblem(b: Booking, start: string, end: string, time: string | null): string | null {
    const others = this.bookings().filter((o) => o.id !== b.id);
    if (start < today()) return $localize`Choose a date from today onwards.`;
    const property = this.properties().find((p) => p.id === b.propertyId);
    const early = property && openingProblem(property, start);
    if (early) return early;
    if (b.kind === 'stay') {
      if (end <= start) return $localize`Check-out must be after check-in.`;
      const room = this.roomOf(b);
      if (!room) return $localize`This room type no longer exists.`;
      const full = eachDate(start, end).find(
        (d) =>
          nightState(
            room,
            d,
            this.store.select('rates')(),
            others,
            this.store.select('calendarLinks')(),
          ).free < b.units,
      );
      return full
        ? $localize`${room.name}:name: is full on ${full.split('-').reverse().join('/')}:reverse:.`
        : null;
    }
    if (b.kind === 'ticket') return $localize`Tickets are for one show and cannot move.`;
    if (b.kind === 'space') {
      if (!b.duration || !time) return $localize`Choose a time.`;
      return (
        this.spaces.problem(
          {
            propertyId: b.propertyId,
            spaceId: b.unitId!,
            date: start,
            time,
            duration: b.duration,
            hours: b.hours ?? undefined,
            guests: b.guests,
          },
          b.id,
        )?.text ?? null
      );
    }
    const view = this.views().find((v) => v.propertyId === b.propertyId);
    if (!view || !time || !b.unitId) return $localize`Choose a time.`;
    if (time < view.options.firstSlot || time > view.options.lastSlot) {
      return $localize`Choose a time between ${view.options.firstSlot}:firstSlot: and ${view.options.lastSlot}:lastSlot:.`;
    }
    if (isUnitOut(view, b.unitId)) return $localize`This table is out of service.`;
    const floor = (view.versions[0]?.layout ?? view.draft).floors.find((f) =>
      f.units.some((u) => u.unitId === b.unitId),
    );
    const unit = floor?.units.find((u) => u.unitId === b.unitId);
    if (
      unit &&
      isClosed(
        unit.unitId,
        sectionKey(floor!.id, unit.sectionId),
        start,
        view.closures,
        visitSlot(time, view.options.visitMinutes),
      )
    ) {
      return $localize`This table is closed at that time.`;
    }
    return isTableTaken(b.unitId, start, time, view.options.visitMinutes, others)
      ? $localize`This table is already booked then.`
      : null;
  }

  /** Tables that are open, free at this time and big enough for the party. */
  freeTables(b: Booking): FreeTable[] {
    const view = this.views().find((v) => v.propertyId === b.propertyId);
    if (b.kind !== 'table' || !b.time || !view?.versions.length) return [];
    const others = this.bookings().filter((o) => o.id !== b.id);
    return view.versions[0].layout.floors.flatMap((f) =>
      f.units
        .filter(
          (u) =>
            u.unitId !== b.unitId &&
            u.seats >= b.guests &&
            !isUnitOut(view, u.unitId) &&
            !isClosed(
              u.unitId,
              sectionKey(f.id, u.sectionId),
              b.start,
              view.closures,
              visitSlot(b.time!, view.options.visitMinutes),
            ) &&
            !isTableTaken(u.unitId, b.start, b.time!, view.options.visitMinutes, others),
        )
        .map((u) => ({ unitId: u.unitId, label: u.label, seats: u.seats, floor: f.label })),
    );
  }

  /** Why this booking cannot change tables, or null when it can. */
  moveProblem(b: Booking): string | null {
    if (b.kind !== 'table') return $localize`Only table bookings can move.`;
    if (!['confirmed', 'checked-in'].includes(b.status))
      return $localize`This booking is not open.`;
    return this.freeTables(b).length
      ? null
      : $localize`No other table is free then for this many guests.`;
  }

  /** The time and the price stay the same, so the guest does not have to agree. */
  moveTable(id: string, unitId: string): string | null {
    const b = this.byId(id);
    if (!b) return $localize`This booking no longer exists.`;
    const problem = this.moveProblem(b);
    if (problem) return problem;
    const to = this.freeTables(b).find((t) => t.unitId === unitId);
    if (!to) return $localize`This table has just been taken. Choose another one.`;
    const from = this.unitName(b);
    this.change(id, (x) => ({
      ...x,
      unitId,
      events: [
        ...x.events,
        {
          at: now(),
          text: $localize`Moved from ${from}:from: to Table ${to.label}:label: by ${this.me()}:me:`,
        },
      ],
    }));
    this.log(id, $localize`Moved to another table`);
    return null;
  }

  proposeChange(id: string, change: Omit<ChangeProposal, 'status'>): void {
    this.change(id, (b) => ({
      ...b,
      change: { ...change, status: 'waiting' },
      events: [
        ...b.events,
        {
          at: now(),
          text: $localize`Change proposed by ${this.me()}:me:. Waiting for the guest to agree.`,
        },
      ],
    }));
  }

  withdrawChange(id: string): void {
    this.change(id, (b) => ({
      ...b,
      change: null,
      events: [...b.events, { at: now(), text: $localize`Proposed change withdrawn` }],
    }));
  }

  /** Demo only: the guest agrees in the Book Your Hour app. Returns the reason when the slot has since gone. */
  agreeChange(id: string): string | null {
    const b = this.byId(id);
    if (!b?.change) return $localize`There is no change to agree to.`;
    const { start, end, time } = b.change;
    const problem = this.changeProblem(b, start, end, time);
    if (problem) return problem;
    this.change(id, (x) => ({
      ...x,
      start,
      end,
      time,
      change: null,
      extend: null,
      events: [...x.events, { at: now(), text: $localize`The guest agreed to the change` }],
    }));
    return null;
  }

  private roomOf(b: Booking): RoomType | undefined {
    return this.properties()
      .find((p) => p.id === b.propertyId)
      ?.roomTypes.find((r) => r.id === b.roomTypeId);
  }

  /** The table or space, on the published plan first, then on the draft and older plans. */
  private unitOf(b: Booking): LayoutUnit | undefined {
    const view = this.views().find((v) => v.propertyId === b.propertyId);
    const layouts = [
      view?.versions[0]?.layout,
      view?.draft,
      ...(view?.versions.slice(1).map((v) => v.layout) ?? []),
    ];
    for (const layout of layouts) {
      const unit = layout && allUnits(layout).find((u) => u.unitId === b.unitId);
      if (unit) return unit;
    }
    return undefined;
  }

  private expireOld(): void {
    const at = now();
    const late = (b: Booking) => !!b.expiresAt && b.expiresAt <= at;
    const unpaid = (b: Booking) => !!b.extend?.payBy && b.extend.payBy <= at;
    if (!this.bookings().some((b) => late(b) || unpaid(b))) return;
    this.updates.save((list) =>
      list.map((b) =>
        late(b)
          ? {
              ...b,
              status: 'expired',
              paymentStatus: 'none',
              expiresAt: null,
              events: [
                ...b.events,
                {
                  at: b.expiresAt!,
                  text:
                    b.status === 'awaiting'
                      ? $localize`Expired: not accepted in time`
                      : $localize`Expired: not paid in time`,
                },
              ],
            }
          : unpaid(b)
            ? {
                ...b,
                extend: null,
                events: [
                  ...b.events,
                  {
                    at: b.extend!.payBy!,
                    text: $localize`The longer visit was not paid in time. The booking stays as it was.`,
                  },
                ],
              }
            : b,
      ),
    );
  }

  private log(id: string, verb: string): void {
    const b = this.byId(id);
    if (b)
      this.activity.logFor(
        b.propertyId,
        'bookings',
        $localize`${verb}:verb:: booking ${b.code}:code: at {name}`,
      );
  }

  private me(): string {
    return this.session.account()?.name ?? $localize`Unknown`;
  }

  private move(
    id: string,
    status: Booking['status'],
    text: string,
    more: Partial<Booking> = {},
  ): void {
    this.change(id, (b) => ({
      ...b,
      ...more,
      status,
      extend: status === 'checked-in' ? b.extend : null,
      events: [...b.events, { at: now(), text }],
    }));
  }

  private change(id: string, fn: (b: Booking) => Booking): void {
    this.updates.save((list) => list.map((b) => (b.id === id ? fn(b) : b)));
  }
}
