import { TestBed } from '@angular/core/testing';

import { importedDetails } from '../data/imported-details';
import { listingKey, parseListingLink } from '../data/listing-links';
import { listingQuality } from '../data/listing-quality';
import { AMENITIES } from '../data/reference.data';
import type { ImportPart } from '../models';
import { ListingImportService } from './listing-import.service';
import { PartnerSitesService } from './partner-sites.service';
import { PropertiesService } from './properties.service';
import { SessionService } from './session.service';

const ALL: ImportPart[] = [
  'about',
  'location',
  'rooms',
  'prices',
  'amenities',
  'photos',
  'policies',
];

describe('importing a listing by link', () => {
  let importer: ListingImportService;
  let sites: PartnerSitesService;
  let properties: PropertiesService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.inject(SessionService).signIn('anjali@marina.example');
    importer = TestBed.inject(ListingImportService);
    sites = TestBed.inject(PartnerSitesService);
    properties = TestBed.inject(PropertiesService);
  });

  const bringIn = async (link: string, parts = ALL): Promise<string> => {
    const check = importer.check(link);
    if (!check.ok) throw new Error(check.reason);
    const listing = await importer.fetch(check.url, check.site);
    return properties.create({
      type: listing.type,
      kind: 'stay',
      listingChoice: listing.listingChoice,
      externalLink: listing.link,
      details: importedDetails(listing, new Set(parts), '2026-12-25T00:00:00.000Z'),
    });
  };

  it.each([
    ['https://www.airbnb.co.in/rooms/12345?check_in=2027-01-02&adults=2', 'Airbnb'],
    ['booking.com/hotel/in/sample.en-gb.html', 'Booking.com'],
    [
      'https://www.makemytrip.com/hotels/hotel-details/?hotelId=2026&checkin=01022027',
      'MakeMyTrip',
    ],
    ['https://www.oyorooms.com/h/98765/', 'OYO'],
    ['https://www.goibibo.com/hotels/sample-hotel-in-kochi-123/', 'Goibibo'],
  ])('knows the site of %s', (link, name) => {
    const check = importer.check(link);
    expect(check.ok && check.site.name).toBe(name);
  });

  it.each([
    'not a link',
    'javascript:alert(1)',
    'https://www.airbnb.com/',
    'https://airbnb.com.example.net/rooms/1',
    'https://notairbnb.com/rooms/1',
    'https://user:pw@airbnb.com/rooms/1',
  ])('turns away %s', (link) => expect(importer.check(link).ok).toBe(false));

  it('keeps what tells listings apart and ignores dates and domains', () => {
    const [airbnb] = sites.all();
    const key = (link: string) => listingKey(parseListingLink(link)!, airbnb);
    expect(key('https://www.airbnb.com/rooms/1?adults=2')).toBe(key('airbnb.co.in/rooms/1/'));
    expect(key('https://airbnb.com/rooms/1')).not.toBe(key('https://airbnb.com/rooms/2'));
    expect(key('https://airbnb.com/h/?hotelId=1')).not.toBe(key('https://airbnb.com/h/?hotelId=2'));
  });

  it('fills in a listing that still needs checking, and refuses the same link twice', async () => {
    const id = await bringIn('https://www.booking.com/hotel/in/sample.html');
    const p = properties.byId(id)!;
    expect(p).toMatchObject({ status: 'draft', savedSteps: [] });
    expect(p.importedFrom!.steps).toHaveLength(7);
    expect(p.basic.emailVerified).toBe(true);
    expect(p.policies.idRules).not.toBe('');
    const offered = AMENITIES.stay.flatMap((g) => g.items);
    expect(p.amenities.filter((a) => !offered.includes(a))).toEqual([]);
    const required = listingQuality(p, 0).missing.filter((m) => m.required);
    expect(new Set(required.map((m) => m.step))).toEqual(new Set(['basic', 'documents']));

    const again = importer.check('https://booking.com/hotel/in/sample.html?aid=7');
    expect(!again.ok && again.existing?.id).toBe(id);
  });

  it('leaves out the parts the partner unticked', async () => {
    const p = properties.byId(await bringIn('https://www.oyorooms.com/h/5', ['about', 'rooms']))!;
    expect(p.photos).toEqual([]);
    expect(p.location.city).toBe('');
    expect(p.roomTypes.length).toBeGreaterThan(0);
    expect(p.roomTypes.every((r) => r.basePrice === 0)).toBe(true);
  });

  it('reports a page that cannot be read', async () => {
    await expect(bringIn('https://www.airbnb.com/rooms/private-1')).rejects.toThrow('read');
  });

  it('follows the list of partner sites', () => {
    const link = 'https://www.agoda.com/sample/hotel/kochi-in.html';
    expect(importer.check(link).ok).toBe(false);
    expect(sites.problem('Agoda', ['https://www.Agoda.com/'])).toBeNull();
    sites.add('Agoda', ['https://www.Agoda.com/']);
    expect(importer.check(link).ok).toBe(true);

    const id = sites.all().at(-1)!.id;
    sites.setActive(id, false);
    expect(importer.check(link).ok).toBe(false);
    sites.remove(id);
    expect(sites.all().map((s) => s.name)).not.toContain('Agoda');
  });

  it('refuses a duplicate or invalid site', () => {
    expect(sites.problem('airbnb', ['example.com'])).toContain('already');
    expect(sites.problem('Other', ['in.booking.com'])).toContain('Booking.com');
    expect(sites.problem('Other', ['nonsense'])).toContain('not a web address');
    expect(sites.problem('Other', [])).not.toBeNull();
  });
});
