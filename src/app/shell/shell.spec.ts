import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { routes } from '../app.routes';
import { MockStore } from '../core/data/mock-store';
import { DEFAULT_THEME } from '../core/data/themes';
import { DisplayService } from '../core/services/display.service';
import { SessionService } from '../core/services/session.service';
import { ThemeService } from '../core/services/theme.service';

const ADMIN = 'admin@bookyourhour.example';

const start = (email: string, propertyId?: string): SessionService => {
  localStorage.clear();
  TestBed.configureTestingModule({
    providers: [provideRouter(routes, withComponentInputBinding())],
  });
  const session = TestBed.inject(SessionService);
  if (email === ADMIN) session.signInAdmin(email, 'demo-admin');
  else session.signIn(email);
  if (propertyId) session.openProperty(propertyId);
  return session;
};

describe('breadcrumbs', () => {
  const trail = async (path: string): Promise<string[]> => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(path);
    harness.detectChanges();
    return [...harness.fixture.nativeElement.querySelectorAll('app-breadcrumbs li')].map((li) =>
      li.textContent.trim(),
    );
  };

  it('shows only the home page on the home page', async () => {
    start('anjali@marina.example', 'marina');
    expect(await trail('/today')).toEqual(['Today']);
  });

  it('names the open record', async () => {
    start('anjali@marina.example', 'marina');
    const booking = TestBed.inject(MockStore)
      .select('bookings')()
      .find((b) => b.propertyId === 'marina')!;
    expect(await trail(`/bookings/${booking.id}?from=today`)).toEqual([
      'Today',
      'Bookings',
      booking.code,
    ]);
  });

  it('puts a listing between its list and its step', async () => {
    start('anjali@marina.example', 'marina');
    const name = TestBed.inject(SessionService).property()!.name;
    expect(await trail('/properties/marina/listing/basic')).toEqual([
      'Today',
      'Properties',
      name,
      'Listing',
    ]);
  });

  it('falls back to the page title', async () => {
    start(ADMIN);
    expect(await trail('/admin/vendors/new')).toEqual(['Overview', 'Vendors', 'Add a vendor']);
    TestBed.resetTestingModule();
    start(ADMIN);
    expect(await trail('/admin/vendors/nobody')).toEqual(['Overview', 'Vendors', 'Vendor']);
  });

  it('shows a waiting vendor under registrations', async () => {
    start(ADMIN);
    const vendor = TestBed.inject(MockStore)
      .select('vendors')()
      .find((v) => v.status === 'pending')!;
    expect(await trail(`/admin/vendors/${vendor.id}`)).toEqual([
      'Overview',
      'New registrations',
      vendor.businessName,
    ]);
  });
});

describe('how the app looks', () => {
  it('remembers the mode and the sidebar for each person', () => {
    const session = start('anjali@marina.example');
    const display = TestBed.inject(DisplayService);
    expect([display.scheme(), display.slim()]).toEqual(['light', false]);
    display.setMode('dark');
    display.toggleSlim();
    session.signOut();
    session.signIn('rahul@marina.example');
    expect([display.scheme(), display.slim()]).toEqual(['light', false]);
    session.signOut();
    session.signIn('anjali@marina.example');
    expect([display.scheme(), display.slim()]).toEqual(['dark', true]);
  });

  it('saves the colours for everyone, logs it, and goes back on reset', () => {
    start(ADMIN);
    const service = TestBed.inject(ThemeService);
    const store = TestBed.inject(MockStore);
    expect(service.theme()).toEqual(DEFAULT_THEME);
    service.save({ main: '#14284b', accent: '#c2410c' });
    expect(service.theme()).toEqual({ main: '#14284b', accent: '#c2410c' });
    expect(store.select('activity')()[0].text).toBe('Changed the app colours to Navy and orange');
    store.reset();
    expect(service.theme()).toEqual(DEFAULT_THEME);
  });
});
