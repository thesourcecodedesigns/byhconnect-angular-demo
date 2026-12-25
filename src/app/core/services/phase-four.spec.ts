import { TestBed } from '@angular/core/testing';

import { nightState } from '../data/availability';
import { calendarClashes } from '../data/calendar-clash';
import { listingQuality } from '../data/listing-quality';
import { MockStore } from '../data/mock-store';
import { dailyFigures } from '../data/performance';
import { aspectAverages, reviewerName } from '../data/ratings';
import { sourceTexts, textState } from '../data/translations';
import { addDays, today } from '../dates';
import type { Property } from '../models';
import { BookingViewService } from './booking-view.service';
import { CalendarSyncService } from './calendar-sync.service';
import { HomepageService } from './homepage.service';
import { InterestService } from './interest.service';
import { ReportsService } from './reports.service';
import { SessionService } from './session.service';
import { SettingsService } from './settings.service';
import { SpacesService } from './spaces.service';
import { TablesService, type TableRequest } from './tables.service';
import { TranslationsService } from './translations.service';

const setup = (email = 'admin@bookyourhour.example', propertyId?: string) => {
  const store = TestBed.inject(MockStore);
  store.reset();
  const session = TestBed.inject(SessionService);
  session.signIn(email);
  if (propertyId) session.openProperty(propertyId);
  const property = (id: string) =>
    store
      .select('properties')()
      .find((p) => p.id === id)!;
  const edit = (id: string, part: Partial<Property>) =>
    store.update('properties', (list) => list.map((p) => (p.id === id ? { ...p, ...part } : p)));
  return { store, session, property, edit };
};

describe('listing details', () => {
  it('counts neither room plans as photos nor dishes that are off', () => {
    const { property } = setup();
    const missing = (p: Property) => listingQuality(p, 5).missing.map((m) => m.text);
    const stay = property('marina');
    const plans = stay.photos.map((p) => ({ ...p, category: 'Room plan' as const }));
    expect(missing(stay)).not.toContain('Add at least 3 photos');
    expect(missing({ ...stay, photos: plans })).toContain('Add at least 3 photos');
    const place = property('amber');
    const off = place.menu.map((m) => ({ ...m, on: false }));
    expect(missing({ ...place, menu: off }).join()).toContain('3 dishes');
  });

  it('gives every kind of listing a score out of 100', () => {
    const { property } = setup();
    for (const id of ['marina', 'amber', 'amber-hall', 'marina-cinemas']) {
      const { score, missing } = listingQuality(property(id), 5);
      expect(score + missing.reduce((sum, m) => sum + m.points, 0)).toBe(100);
    }
  });

  it('lets a hall refuse events it does not accept', () => {
    const { edit } = setup();
    edit('amber-hall', { eventTypes: ['Conference'] });
    const result = TestBed.inject(SpacesService).book({
      propertyId: 'amber-hall',
      spaceId: 'amber-hall-main-hall',
      date: addDays(today(), 60),
      time: '10:00',
      duration: '4-hours',
      guests: 20,
      eventType: 'Wedding',
    });
    expect('problem' in result && result.problem).toContain('Wedding');
  });
});

describe('two calendars', () => {
  it('finds nights sold twice, and clears them when the other site is read again', () => {
    const { store } = setup('anjali@marina.example', 'courtyard');
    const sync = TestBed.inject(CalendarSyncService);
    const [clash] = sync.clashes();
    expect(clash.booking).not.toBeNull();
    expect(clash.from < clash.to).toBe(true);
    const room = store
      .select('properties')()
      .flatMap((p) => p.roomTypes)
      .find((r) => r.id === clash.roomTypeId)!;
    const night = (date: string) => nightState(room, date, {}, [], store.select('calendarLinks')());
    expect(night(clash.from)).toMatchObject({ free: 0, outside: clash.link.name });

    expect(sync.sync(clash.link.id)).toBe('cleared');
    expect(sync.clashes()).toEqual([]);
    expect(night(clash.from).free).toBe(1);
  });

  it('does not call two stays a clash when one leaves as the other arrives', () => {
    const day = today();
    const link = (id: string, from: number, to: number) => ({
      id,
      roomTypeId: 'r',
      name: id,
      url: '',
      lastSyncedAt: null,
      busy: [{ id: `${id}-1`, from: addDays(day, from), to: addDays(day, to) }],
    });
    expect(calendarClashes([link('a', 1, 3), link('b', 3, 5)], [], day)).toEqual([]);
    expect(calendarClashes([link('a', 1, 3), link('b', 2, 5)], [], day)).toHaveLength(1);
  });
});

describe('tables', () => {
  const request = (patch: Partial<TableRequest> = {}): TableRequest => {
    const view = TestBed.inject(BookingViewService).forProperty('amber')!;
    const table = view.versions[0].layout.floors[0].units.find((u) => u.seats >= 2)!;
    return {
      propertyId: 'amber',
      unitId: table.unitId,
      date: addDays(today(), 40),
      time: '19:30',
      guests: 2,
      payMethod: 'UPI',
      ...patch,
    };
  };

  it('books a table once, with the hold paid in the app', () => {
    const { store } = setup();
    const tables = TestBed.inject(TablesService);
    const result = tables.book(request());
    if ('problem' in result) throw new Error(result.problem);
    const booking = store
      .select('bookings')()
      .find((b) => b.id === result.bookingId)!;
    const hold = TestBed.inject(SettingsService).all().tableHold;
    expect(booking).toMatchObject({ kind: 'table', payment: 'hold', amount: hold, bill: null });
    expect(tables.problem(request())).toContain('just been booked');
    expect(tables.problem(request({ guests: 40 }))).toContain('people');
    expect(tables.problem(request({ time: '03:00' }))).toContain('between');
  });

  it('closes a restaurant for a few hours only', () => {
    setup();
    const views = TestBed.inject(BookingViewService);
    const tables = TestBed.inject(TablesService);
    const { date } = request();
    const closure = {
      target: 'all' as const,
      targetId: '',
      label: 'All',
      from: date,
      to: date,
      hours: { from: '18:00', to: '21:00' },
      reason: 'Private party',
    };
    tables.book(request());
    expect(views.bookedDuring('amber', closure)).toHaveLength(1);
    expect(
      views.bookedDuring('amber', { ...closure, hours: { from: '12:00', to: '13:00' } }),
    ).toEqual([]);
    expect(views.closureProblem({ ...closure, hours: { from: '21:00', to: '18:00' } })).toContain(
      'after',
    );
    expect(views.closureProblem(closure)).toBeNull();
    views.close('amber', closure);
    expect(tables.problem(request({ time: '20:00' }))).toContain('closed');
    // The hours end as this visit starts, and the earlier booking has another table.
    const other = views
      .forProperty('amber')!
      .versions[0].layout.floors[0].units.filter((u) => u.seats >= 2)[1].unitId;
    expect(tables.problem(request({ time: '21:00', unitId: other }))).toBeNull();
    expect(tables.problem(request({ time: '20:00', date: addDays(date, 1) }))).toBeNull();
  });
});

describe('performance', () => {
  it('spreads a stay over its nights and counts it once', () => {
    const { store, property } = setup();
    const stay = store
      .select('bookings')()
      .find((b) => b.propertyId === 'marina' && b.kind === 'stay' && b.status === 'confirmed')!;
    const booking = { ...stay, start: '2026-03-01', end: '2026-03-04', units: 2, amount: 9000 };
    const days = dailyFigures(property('marina'), [booking], '2026-03-02', 5);
    expect(days.map((d) => d.revenue)).toEqual([3000, 3000, 0, 0, 0]);
    expect(days.map((d) => d.volume)).toEqual([2, 2, 0, 0, 0]);
    expect(days.every((d) => d.bookings === 0)).toBe(true);
    const cancelled = { ...booking, status: 'cancelled' as const };
    expect(dailyFigures(property('marina'), [cancelled], '2026-03-01', 3)[0].revenue).toBe(0);
  });

  it('counts guests who want a sold-out date, once each', () => {
    setup();
    const interest = TestBed.inject(InterestService);
    const from = addDays(today(), 20);
    const mine = () => interest.asked('marina').filter((a) => a.from === from);
    interest.notifyMe('marina', 'marina-grand', from, addDays(from, 1));
    interest.notifyMe('marina', 'marina-grand', from, addDays(from, 1));
    expect(mine()).toEqual([{ roomTypeId: 'marina-grand', from, to: addDays(from, 1), guests: 1 }]);
    const before = interest.saved('marina').all;
    interest.toggleSaved('marina');
    expect(interest.isSaved('marina')).toBe(true);
    expect(interest.saved('marina').all).toBe(before + 1);
  });
});

describe('cities and categories', () => {
  it('deletes a city only when no listing uses it', () => {
    setup();
    const settings = TestBed.inject(SettingsService);
    const city = (name: string) => settings.all().cities.find((c) => c.name === name)!;
    expect(settings.removeCity(city('Kochi'))).toContain('listing');
    const added = { ...settings.newCity(), name: 'Varkala', lat: 8.73, lng: 76.71 };
    expect(settings.saveCity(added)).toBeNull();
    expect(settings.saveCity(added)).toContain('already');
    expect(settings.setCityOn(city('Varkala').id, false)).toBeNull();
    expect(settings.cities().map((c) => c.name)).not.toContain('Varkala');
    expect(settings.removeCity(city('Varkala'))).toBeNull();
    expect(city('Varkala')).toBeUndefined();
  });

  it('carries a new name to listings, popular areas and search tiles', () => {
    const { store, property } = setup();
    const settings = TestBed.inject(SettingsService);
    const kochi = settings.all().cities.find((c) => c.name === 'Kochi')!;
    expect(settings.saveCity({ ...kochi, name: 'Cochin' })).toBeNull();
    expect(property('marina').location.city).toBe('Cochin');
    expect(
      store
        .select('homepage')()
        .areas.map((a) => a.city),
    ).toContain('Cochin');
    expect(settings.editType('Homestay', 'Hotel', '')).toContain('already');
    expect(settings.editType('Homestay', 'Family home', 'Stay with us')).toBeNull();
    expect(
      store
        .select('properties')()
        .some((p) => p.type === 'Homestay'),
    ).toBe(false);
    expect(
      store
        .select('homepage')()
        .tiles.map((t) => t.rule.value),
    ).toContain('Family home');
  });
});

describe('search in the app', () => {
  it('shows at most eight tiles under a tab', () => {
    setup();
    const home = TestBed.inject(HomepageService);
    const tile = {
      id: '',
      tab: 'stay' as const,
      label: 'Villas',
      icon: 'trees' as const,
      opens: 'stay' as const,
      rule: { by: 'type' as const, value: 'Villa' },
      on: true,
    };
    expect(home.saveTile(tile)).toContain('8 tiles');
    expect(home.saveTile({ ...tile, on: false })).toBeNull();
    expect(
      home.saveTile({ ...tile, label: 'Empty', rule: { by: 'type', value: '' } }),
    ).not.toBeNull();
  });

  it('moves a tile among the tiles of its own tab', () => {
    setup();
    const home = TestBed.inject(HomepageService);
    const labels = () =>
      home
        .tiles()
        .filter((t) => t.tab === 'hall')
        .map((t) => t.label);
    const [first, second] = home.tiles().filter((t) => t.tab === 'hall');
    home.moveIn('tiles', second.id, -1);
    expect(labels().slice(0, 2)).toEqual([second.label, first.label]);
  });

  it('counts fewer guests at every step, and a new booking at each of them', () => {
    setup();
    const reports = TestBed.inject(ReportsService);
    const counts = () => reports.searchSteps(30, 'restaurant').map((s) => s.count);
    const before = counts();
    expect([...before].sort((a, b) => b - a)).toEqual(before);
    const view = TestBed.inject(BookingViewService).forProperty('amber')!;
    const result = TestBed.inject(TablesService).book({
      propertyId: 'amber',
      unitId: view.versions[0].layout.floors[0].units[0].unitId,
      date: addDays(today(), 41),
      time: '19:30',
      guests: 1 + (view.options.minParty > 1 ? 1 : 0),
      payMethod: 'UPI',
    });
    expect(result).toHaveProperty('bookingId');
    expect(counts()).toEqual(before.map((n) => n + 1));
  });
});

describe('translations', () => {
  it('shows a translation only while it is approved and matches the English', () => {
    const { property, edit } = setup();
    const service = TestBed.inject(TranslationsService);
    const key = 'property/marina/description';
    const english = property('marina').basic.description;
    const source = () => service.rows('ml').find((r) => r.source.key === key)!;
    service.save(source().source, 'ml', 'പുതിയ വിവരണം', false);
    expect(source().state).toBe('waiting');
    expect(service.read(key, 'ml', english)).toBe(english);
    service.save(source().source, 'ml', 'പുതിയ വിവരണം', true);
    expect(service.read(key, 'ml', english)).toBe('പുതിയ വിവരണം');

    const basic = { ...property('marina').basic, description: 'A new description.' };
    edit('marina', { basic });
    expect(source().state).toBe('old');
    expect(service.read(key, 'ml', 'A new description.')).toBe('A new description.');
    service.save(source().source, 'ml', '  ', true);
    expect(source().state).toBe('missing');
  });

  it('leaves out listings guests cannot see', () => {
    const { store, edit } = setup();
    edit('marina', { status: 'suspended' });
    const list = sourceTexts(store.select('properties')(), [], { articles: [] });
    expect(list.some((t) => t.key.startsWith('property/marina/'))).toBe(false);
    expect(textState(list[0], undefined)).toBe('missing');
  });
});

describe('reviews', () => {
  it('hides the last name when the guest asks, and averages each point', () => {
    const { store } = setup();
    expect(reviewerName({ guestName: 'Aisha Khan', hideName: true })).toBe('Aisha K.');
    expect(reviewerName({ guestName: 'Aisha', hideName: true })).toBe('Aisha');
    expect(reviewerName({ guestName: 'Aisha Khan', hideName: false })).toBe('Aisha Khan');
    const [review] = store.select('reviews')();
    const rate = (stars: number, hidden = false) => ({
      ...review,
      aspects: [{ name: 'Cleanliness', stars }],
      hidden: hidden ? { at: '', by: '', reason: '' } : null,
    });
    expect(aspectAverages([rate(5), rate(4), rate(1, true)])).toEqual([
      { name: 'Cleanliness', average: 4.5, count: 2 },
    ]);
  });
});
