import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { routes } from './app.routes';
import { SessionService } from './core/services/session.service';

describe('who can open what', () => {
  const url = async (email: string | null, path: string, propertyId?: string): Promise<string> => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    const session = TestBed.inject(SessionService);
    if (email) session.signIn(email);
    if (propertyId) session.openProperty(propertyId);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(path);
    return TestBed.inject(Router).url;
  };

  it('sends a signed-out visitor to sign in', async () => {
    expect(await url(null, '/payments')).toBe('/sign-in');
  });

  it('keeps payments away from the front desk', async () => {
    expect(await url('rahul@marina.example', '/payments', 'marina')).toBe('/today');
  });

  it('opens payments for the owner', async () => {
    expect(await url('anjali@marina.example', '/payments', 'marina')).toBe('/payments');
  });

  it('keeps partners out of the admin area and staff out of partner screens', async () => {
    expect(await url('anjali@marina.example', '/staff')).toBe('/today');
    TestBed.resetTestingModule();
    expect(await url('meera@bookyourhour.example', '/today')).toBe('/admin');
  });

  it('opens for staff only what a super admin allows', async () => {
    expect(await url(null, '/admin')).toBe('/admin/sign-in');
    TestBed.resetTestingModule();
    expect(await url('anjali@marina.example', '/admin/payments')).toBe('/today');
    TestBed.resetTestingModule();
    expect(await url('meera@bookyourhour.example', '/admin/users')).toBe('/admin');
    TestBed.resetTestingModule();
    expect(await url('meera@bookyourhour.example', '/admin/access')).toBe('/admin');
    TestBed.resetTestingModule();
    expect(await url('meera@bookyourhour.example', '/admin/vendors/new')).toBe('/admin');
    TestBed.resetTestingModule();
    expect(await url('meera@bookyourhour.example', '/admin/disputes')).toBe('/admin/disputes');
    TestBed.resetTestingModule();
    expect(await url('meera@bookyourhour.example', '/staff')).toBe('/admin/listings');
  });

  it('opens the oversight pages for staff who have them, and notices for every partner', async () => {
    expect(await url('meera@bookyourhour.example', '/admin/guests')).toBe('/admin/guests');
    TestBed.resetTestingModule();
    expect(await url('meera@bookyourhour.example', '/admin/reviews')).toBe('/admin/reviews');
    TestBed.resetTestingModule();
    expect(await url('meera@bookyourhour.example', '/admin/settings')).toBe('/admin');
    TestBed.resetTestingModule();
    expect(await url('meera@bookyourhour.example', '/admin/announcements')).toBe('/admin');
    TestBed.resetTestingModule();
    expect(await url('rahul@marina.example', '/notices', 'marina')).toBe('/notices');
  });

  it('leaves the app from a page that needs a property', async () => {
    expect(await url('anjali@marina.example', '/payments', 'marina')).toBe('/payments');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl');
    TestBed.inject(SessionService).signOut();
    TestBed.tick();
    // The menu must not send them to Today while they are on the way out.
    expect(navigate).not.toHaveBeenCalled();
  });

  it('closes a page that is switched off for the vendor', async () => {
    expect(await url('suresh@kovalampalm.example', '/promotions')).toBe('/today');
    TestBed.resetTestingModule();
    expect(await url('suresh@kovalampalm.example', '/reviews')).toBe('/reviews');
  });

  it('lets only the owner of a business add a property', async () => {
    expect(await url('rahul@marina.example', '/properties/new')).toBe('/properties');
    TestBed.resetTestingModule();
    expect(await url('anjali@marina.example', '/properties/new')).toBe('/properties/new');
  });

  it("does not open another partner's listing", async () => {
    expect(await url('anjali@marina.example', '/properties/slate/listing/basic')).toBe(
      '/properties',
    );
  });
});
