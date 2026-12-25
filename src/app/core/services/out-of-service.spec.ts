import { TestBed } from '@angular/core/testing';
import { ALL_IN_SERVICE, allUnits, takeOut } from '@byh/layout';

import { MockStore } from '../data/mock-store';
import { addDays, today } from '../dates';
import { BookingViewService } from './booking-view.service';
import { EventsService } from './events.service';
import { SessionService } from './session.service';
import { SpacesService } from './spaces.service';
import { TablesService } from './tables.service';

const setup = (kind: string) => {
  localStorage.clear();
  TestBed.resetTestingModule();
  const store = TestBed.inject(MockStore);
  const property = store
    .select('properties')()
    .find((p) => p.kind === kind && p.status === 'live')!;
  const session = TestBed.inject(SessionService);
  vi.spyOn(session, 'property').mockReturnValue(property as never);
  return { store, property };
};

describe('out of service', () => {
  it('stops new bookings of a table at once, and lists the ones already made', () => {
    const { store, property } = setup('restaurant');
    const views = TestBed.inject(BookingViewService);
    const tables = TestBed.inject(TablesService);
    const layout = views.forProperty(property.id)!.versions[0].layout;
    const day = addDays(today(), 40);
    const problem = (unitId: string) =>
      tables.problem({
        propertyId: property.id,
        unitId,
        date: day,
        time: '19:30',
        guests: 1,
        payMethod: 'UPI',
      });
    const [a, b] = layout.floors[0].units;
    expect(problem(a.unitId)).toBeNull();
    const made = tables.book({
      propertyId: property.id,
      unitId: a.unitId,
      date: day,
      time: '13:00',
      guests: 1,
      payMethod: 'UPI',
    });
    if ('problem' in made) throw new Error(made.problem);
    const out = takeOut(ALL_IN_SERVICE, { units: [a.unitId] }, 'Broken');
    views.setOutOfService(property.id, out);
    expect(problem(a.unitId)).toBe(`Table ${a.label} is out of service.`);
    expect(problem(b.unitId)).toBeNull();
    expect(views.outBookings(property.id).map((x) => x.id)).toContain(made.bookingId);
    expect(
      store
        .select('bookings')()
        .find((x) => x.id === made.bookingId)!.status,
    ).toBe('confirmed');
    views.setOutOfService(property.id, takeOut(out, { floors: [layout.floors[0].id] }));
    expect(problem(b.unitId)).toBe(`Table ${b.label} is out of service.`);
    views.setOutOfService(property.id, ALL_IN_SERVICE);
    expect(problem(a.unitId)).toBeNull();
  });

  it('refuses broken seats and closed stands of a match that is already on sale', () => {
    setup('stadium');
    const events = TestBed.inject(EventsService);
    const show = events.shows().find((s) => s.status === 'on-sale' && s.date > today())!;
    const map = events.mapOf(show);
    const taken = events.statuses(show);
    const free = allUnits(events.layoutOf(show)).filter((u) => !taken[u.unitId]);
    const before = events.sales(show);
    events.setOutOfService(map.id, takeOut(ALL_IN_SERVICE, { units: [free[0].unitId] }));
    expect(events.buy(show.id, [free[0].unitId, free[1].unitId])).toEqual({
      problem: `${free[0].label} is out of service. Nothing was charged.`,
    });
    expect(events.sales(show)).toMatchObject({ sold: before.sold, held: before.held, out: 1 });
    expect(events.buy(show.id, [free[1].unitId])).toHaveProperty('bookingId');

    const stand = events
      .layoutOf(show)
      .floors.find((f) => f.units.some((u) => events.orderFor(show.id, u.unitId)))!;
    expect(events.outOrders(map.id)).toEqual([]);
    events.setOutOfService(map.id, takeOut(ALL_IN_SERVICE, { floors: [stand.id] }));
    const open = stand.units.find((u) => !events.statuses(show)[u.unitId])!;
    expect(events.buy(show.id, [open.unitId])).toHaveProperty('problem');
    expect(events.outOrders(map.id).length).toBeGreaterThan(0);
    // Holding back a stand leaves its broken seats alone.
    events.holdStand(show.id, stand.id, true);
    expect(events.show(show.id)!.heldSeats).not.toContain(open.unitId);
  });

  it('stops rentals and ticket sales in a space that is out', () => {
    const { property } = setup('hall');
    const views = TestBed.inject(BookingViewService);
    const events = TestBed.inject(EventsService);
    const show = events.shows().find((s) => s.status === 'on-sale' && s.date > today())!;
    const { spaceId } = events.mapOf(show);
    const seat = allUnits(events.layoutOf(show)).find((u) => !events.statuses(show)[u.unitId])!;
    views.setOutOfService(property.id, takeOut(ALL_IN_SERVICE, { units: [spaceId] }));
    expect(TestBed.inject(SpacesService).isOut(property.id, spaceId)).toBe(true);
    expect(events.saleProblem(show)).toContain('out of service');
    expect(events.buy(show.id, [seat.unitId])).toHaveProperty('problem');
    expect(views.outBookings(property.id).some((b) => b.showId === show.id)).toBe(true);
  });
});
