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

  it('keeps partners out of the staff area and staff out of partner screens', async () => {
    expect(await url('anjali@marina.example', '/staff')).toBe('/today');
    TestBed.resetTestingModule();
    expect(await url('meera@bookyourhour.example', '/today')).toBe('/staff');
  });

  it("does not open another partner's listing", async () => {
    expect(await url('anjali@marina.example', '/properties/slate/listing/basic')).toBe(
      '/properties',
    );
  });
});
